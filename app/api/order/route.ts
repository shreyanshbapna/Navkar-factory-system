import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";
import { requireAuth } from "../../../src/lib/auth";
import { parseOrderPayment } from "../../../src/lib/orderUtils";
import { withDbRetry } from "../../../src/lib/dbRetry";
import { OrderStatus, PaymentMethod } from "../../../src/types";

type OrderItemInput = {
  productId: number;
  quantity: number;
  unitPrice: number;
};

type CreateOrderInput = {
  userId?: number;
  newCustomer?: {
    name: string;
    phone?: string;
    address?: string;
    role?: "USER" | "SHOPKEEPER";
  };
  items: OrderItemInput[];
  shippingAddress?: string;
  paymentMethod?: string;
  paidAmount?: number;
};

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const isPositiveInt = (n: unknown): n is number =>
  Number.isInteger(n) && (n as number) > 0;

// GET /api/order - Retrieve all orders with customer and line items (RBAC protected)
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    if (auth.error) return auth.error;
    const currentUser = auth.user;

    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status") as OrderStatus | null;
    const userIdParam = searchParams.get("userId");

    let orders = await withDbRetry(async () =>
      await db.orm.public.Order
        .include("user")
        .include("items", (items) => items.include("product"))
        .orderBy((o) => o.createdAt.desc())
        .all()
    );

    // RBAC: Buyers/Customers can ONLY view their own orders
    if (currentUser.role === "USER" || currentUser.role === "SHOPKEEPER") {
      orders = orders.filter((o) => o.userId === currentUser.id);
    } else if (userIdParam) {
      const uId = Number(userIdParam);
      if (Number.isInteger(uId) && uId > 0) {
        orders = orders.filter((o) => o.userId === uId);
      }
    }

    if (
      statusParam &&
      ["PENDING", "IN_PRODUCTION", "READY", "DELIVERED", "CANCELLED"].includes(
        statusParam
      )
    ) {
      orders = orders.filter((o) => o.status === statusParam);
    }

    const enrichedOrders = orders.map((o) => {
      const fin = parseOrderPayment(o.paymentMethod, o.totalAmount);
      return {
        ...o,
        paymentMethod: fin.method,
        paidAmount: fin.paidAmount,
        dueAmount: fin.dueAmount,
      };
    });

    return NextResponse.json({
      message: "Orders retrieved successfully",
      data: enrichedOrders,
    });
  } catch (error) {
    console.error("Get orders error:", error);
    return NextResponse.json(
      { message: "Failed to retrieve orders" },
      { status: 500 }
    );
  }
}

// POST /api/order - Place a new order with stock reduction & due amount update (RBAC protected)
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    if (auth.error) return auth.error;
    const currentUser = auth.user;

    const body = (await req.json()) as CreateOrderInput;
    const { userId, newCustomer, items, shippingAddress, paymentMethod, paidAmount } = body;

    // RBAC: Customers can ONLY place orders for themselves; staff/owners can place for any valid user or new customer
    let targetUserId = userId;
    if (currentUser.role === "USER" || currentUser.role === "SHOPKEEPER") {
      targetUserId = currentUser.id;
    } else if (!isPositiveInt(targetUserId) && (!newCustomer || !newCustomer.name?.trim())) {
      targetUserId = currentUser.id;
    }

    if (!isPositiveInt(targetUserId) && (!newCustomer || !newCustomer.name?.trim())) {
      return NextResponse.json(
        { message: "A valid customer (userId or new customer details) is required" },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { message: "At least one product item is required" },
        { status: 400 }
      );
    }

    for (const item of items) {
      if (
        !isPositiveInt(item.productId) ||
        !isPositiveInt(item.quantity) ||
        typeof item.unitPrice !== "number" ||
        item.unitPrice < 0
      ) {
        return NextResponse.json(
          {
            message:
              "Each item needs a valid productId, positive quantity, and non-negative unitPrice",
          },
          { status: 400 }
        );
      }
    }

    // Aggregate required quantities per product
    const aggregatedQty = new Map<number, number>();
    for (const item of items) {
      aggregatedQty.set(
        item.productId,
        (aggregatedQty.get(item.productId) ?? 0) + item.quantity
      );
    }

    const totalAmount = items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );

    if (!Number.isSafeInteger(totalAmount) || totalAmount < 0) {
      return NextResponse.json(
        { message: "Invalid total order amount" },
        { status: 400 }
      );
    }

    // Determine upfront payment and remaining due balance
    let upfrontPayment = 0;
    if (typeof paidAmount === "number" && !isNaN(paidAmount) && paidAmount > 0) {
      upfrontPayment = Math.min(Math.round(paidAmount), totalAmount);
    }
    const remainingDue = totalAmount - upfrontPayment;

    // Execute transaction atomically
    const order = await db.transaction(async (tx) => {
      let resolvedUserId = targetUserId;
      if (!isPositiveInt(resolvedUserId) && newCustomer?.name?.trim()) {
        const createdCustomer = await tx.orm.public.User.create({
          name: newCustomer.name.trim(),
          phone: newCustomer.phone?.trim() || null,
          address: newCustomer.address?.trim() || shippingAddress?.trim() || null,
          role: newCustomer.role === "SHOPKEEPER" ? "SHOPKEEPER" : "USER",
          dueAmount: 0,
        });
        resolvedUserId = createdCustomer.id;
      }

      const user = await tx.orm.public.User.where({ id: resolvedUserId }).first();
      if (!user) throw new HttpError(404, "User not found");

      // Verify stock availability
      for (const [productId, qty] of aggregatedQty) {
        const product = await tx.orm.public.Product.where({ id: productId }).first();
        if (!product) {
          throw new HttpError(404, `Product ID ${productId} not found`);
        }
        if (product.quantity < qty) {
          throw new HttpError(
            400,
            `Insufficient stock for '${product.name}'. Available: ${product.quantity}, Requested: ${qty}`
          );
        }
      }

      // Store structured payment details JSON so specific order due & paid amounts are preserved
      const paymentData = {
        method: paymentMethod || "UPI",
        paidAmount: upfrontPayment,
        dueAmount: remainingDue,
      };

      // Create Order
      const createdOrder = await tx.orm.public.Order.create({
        userId: resolvedUserId,
        status: "PENDING",
        totalAmount,
        shippingAddress: shippingAddress?.trim() || null,
        paymentMethod: JSON.stringify(paymentData),
      });

      // Create Order items
      const createdItems = [];
      for (const item of items) {
        const orderItem = await tx.orm.public.OrderItem.create({
          orderId: createdOrder.id,
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: Math.round(item.unitPrice),
        });
        createdItems.push(orderItem);
      }

      // Reduce product stock
      for (const [productId, qty] of aggregatedQty) {
        const product = await tx.orm.public.Product.where({ id: productId }).first();
        await tx.orm.public.Product.where({ id: productId }).update({
          quantity: product!.quantity - qty,
        });
      }

      // Update customer due amount with only the remaining unpaid balance!
      await tx.orm.public.User.where({ id: resolvedUserId }).update({
        dueAmount: user.dueAmount + remainingDue,
      });

      // If upfront payment was made, record it in the Payment ledger
      let paymentRecord = null;
      if (upfrontPayment > 0) {
        const validMethods: readonly PaymentMethod[] = ["CASH", "UPI", "CARD", "CHEQUE"];
        const upperMethod = (paymentMethod?.toUpperCase() || "UPI") as PaymentMethod;
        const finalMethod: PaymentMethod = validMethods.includes(upperMethod) ? upperMethod : "UPI";

        paymentRecord = await tx.orm.public.Payment.create({
          userId: resolvedUserId,
          amount: upfrontPayment,
          method: finalMethod,
          note: remainingDue > 0
            ? `Partial advance for Order #${createdOrder.id} (Paid: ₹${upfrontPayment}, Remaining Due: ₹${remainingDue})`
            : `Full payment for Order #${createdOrder.id}`,
        });
      }

      return {
        ...createdOrder,
        paymentMethod: paymentMethod || "UPI",
        paidAmount: upfrontPayment,
        dueAmount: remainingDue,
        items: createdItems,
        user,
        upfrontPayment,
        remainingDue,
        paymentRecord,
      };
    });

    const confirmationMsg =
      upfrontPayment > 0
        ? remainingDue > 0
          ? `Order #${order.id} placed! ₹${upfrontPayment.toLocaleString("en-IN")} received via ${paymentMethod || "UPI"}, and ₹${remainingDue.toLocaleString("en-IN")} added to customer due balance.`
          : `Order #${order.id} placed with full payment of ₹${upfrontPayment.toLocaleString("en-IN")}!`
        : `Order #${order.id} placed on credit! ₹${remainingDue.toLocaleString("en-IN")} added to customer due balance.`;

    return NextResponse.json(
      { message: confirmationMsg, data: order },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status }
      );
    }
    console.error("Create order error:", error);
    return NextResponse.json(
      { message: "Failed to place order" },
      { status: 500 }
    );
  }
}
