import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../../src/prisma/db";
import { requireAuth } from "../../../../src/lib/auth";
import { parseOrderPayment } from "../../../../src/lib/orderUtils";
import { OrderStatus, PaymentMethod } from "../../../../src/types";

type Context = {
  params: Promise<{ id: string }>;
};

// GET /api/order/[id] - Retrieve single order with user & item details (RBAC protected)
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const auth = await requireAuth(_req);
    if (auth.error) return auth.error;
    const currentUser = auth.user;

    const { id } = await params;
    const orderId = Number(id);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json(
        { message: "Invalid order ID" },
        { status: 400 }
      );
    }

    const order = await db.orm.public.Order
      .where({ id: orderId })
      .include("user")
      .include("items", (items) => items.include("product"))
      .first();

    if (!order) {
      return NextResponse.json(
        { message: "Order not found" },
        { status: 404 }
      );
    }

    // RBAC: Buyers/Customers can only view their own orders
    if (currentUser.role === "USER" || currentUser.role === "SHOPKEEPER") {
      if (order.userId !== currentUser.id) {
        return NextResponse.json(
          { error: "Forbidden", message: "You are not authorized to view this order" },
          { status: 403 }
        );
      }
    }

    const fin = parseOrderPayment(order.paymentMethod, order.totalAmount);
    const enrichedOrder = {
      ...order,
      paymentMethod: fin.method,
      paidAmount: fin.paidAmount,
      dueAmount: fin.dueAmount,
    };

    return NextResponse.json({
      message: "Order retrieved successfully",
      data: enrichedOrder,
    });
  } catch (error) {
    console.error("Get order error:", error);
    return NextResponse.json(
      { message: "Failed to retrieve order" },
      { status: 500 }
    );
  }
}

// PUT /api/order/[id] - Update order status and/or due amount (RBAC: EMPLOYEE, OWNER, ADMIN only)
export async function PUT(req: NextRequest, { params }: Context) {
  try {
    const auth = await requireAuth(req, ["OWNER", "EMPLOYEE", "ADMIN"]);
    if (auth.error) return auth.error;
    const { id } = await params;
    const orderId = Number(id);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json(
        { message: "Invalid order ID" },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { status, dueAmount, paymentMethod } = body as {
      status?: OrderStatus;
      dueAmount?: number;
      paymentMethod?: string;
    };

    const validStatuses: OrderStatus[] = [
      "PENDING",
      "DELIVERED",
    ];

    if (status !== undefined && !validStatuses.includes(status)) {
      return NextResponse.json(
        {
          message:
            "Valid status is required ('PENDING', 'DELIVERED')",
        },
        { status: 400 }
      );
    }

    if (
      dueAmount !== undefined &&
      (typeof dueAmount !== "number" || !Number.isFinite(dueAmount) || dueAmount < 0)
    ) {
      return NextResponse.json(
        { message: "dueAmount must be a valid non-negative number" },
        { status: 400 }
      );
    }

    if (status === undefined && dueAmount === undefined) {
      return NextResponse.json(
        { message: "Provide status or dueAmount to update" },
        { status: 400 }
      );
    }

    const result = await db.transaction(async (tx) => {
      const existing = await tx.orm.public.Order
        .where({ id: orderId })
        .include("items")
        .include("user")
        .first();

      if (!existing) {
        throw new Error("ORDER_NOT_FOUND");
      }

      const oldFin = parseOrderPayment(existing.paymentMethod, existing.totalAmount);
      const nextStatus = status ?? (existing.status as OrderStatus);
      let nextPaymentMethodJson = existing.paymentMethod;
      let userDueBalance = existing.user?.dueAmount ?? 0;

      // Update order due & paid breakdown and keep user.dueAmount in sync
      if (dueAmount !== undefined && existing.status !== "CANCELLED" && nextStatus !== "CANCELLED") {
        const clampedDue = Math.max(0, Math.min(Math.round(dueAmount), existing.totalAmount));
        const newPaidAmount = existing.totalAmount - clampedDue;
        const dueDelta = clampedDue - oldFin.dueAmount;

        const validMethods: readonly PaymentMethod[] = ["CASH", "UPI", "CARD", "CHEQUE"];
        const requestedMethod = (paymentMethod || oldFin.method || "UPI").toUpperCase() as PaymentMethod;
        const resolvedMethod: PaymentMethod = validMethods.includes(requestedMethod)
          ? requestedMethod
          : "UPI";

        nextPaymentMethodJson = JSON.stringify({
          method: resolvedMethod,
          paidAmount: newPaidAmount,
          dueAmount: clampedDue,
        });

        if (dueDelta !== 0 && existing.user) {
          userDueBalance = Math.max(0, userDueBalance + dueDelta);
          await tx.orm.public.User.where({ id: existing.userId }).update({
            dueAmount: userDueBalance,
          });

          // Log positive collections in the Payment ledger so Khatabook & Order stay matched
          if (dueDelta < 0) {
            const collectedAmount = Math.abs(dueDelta);
            await tx.orm.public.Payment.create({
              userId: existing.userId,
              amount: collectedAmount,
              method: resolvedMethod,
              note:
                clampedDue === 0
                  ? `Order #${orderId} settled in full`
                  : `Payment for Order #${orderId} (Paid: ₹${collectedAmount}, Remaining Due: ₹${clampedDue})`,
            });
          }
        }
      }

      const wasCancelled = existing.status === "CANCELLED";
      const isNowCancelled = nextStatus === "CANCELLED";

      // If cancelling: return items to inventory and deduct unpaid order due from user due amount
      if (!wasCancelled && isNowCancelled) {
        for (const item of existing.items) {
          const prod = await tx.orm.public.Product.where({ id: item.productId }).first();
          if (prod) {
            await tx.orm.public.Product.where({ id: item.productId }).update({
              quantity: prod.quantity + item.quantity,
            });
          }
        }

        if (existing.user) {
          await tx.orm.public.User.where({ id: existing.userId }).update({
            dueAmount: Math.max(0, userDueBalance - oldFin.dueAmount),
          });
        }
      }
      // If un-cancelling: check stock and re-deduct, and add unpaid order due back to user due amount
      else if (wasCancelled && !isNowCancelled) {
        for (const item of existing.items) {
          const prod = await tx.orm.public.Product.where({ id: item.productId }).first();
          if (!prod || prod.quantity < item.quantity) {
            throw new Error(`INSUFFICIENT_STOCK_FOR_${item.productId}`);
          }
          await tx.orm.public.Product.where({ id: item.productId }).update({
            quantity: prod.quantity - item.quantity,
          });
        }

        if (existing.user) {
          await tx.orm.public.User.where({ id: existing.userId }).update({
            dueAmount: userDueBalance + oldFin.dueAmount,
          });
        }
      }

      const updated = await tx.orm.public.Order
        .where({ id: orderId })
        .update({
          status: nextStatus,
          ...(nextPaymentMethodJson !== existing.paymentMethod
            ? { paymentMethod: nextPaymentMethodJson }
            : {}),
        });

      if (!updated) {
        throw new Error("ORDER_NOT_FOUND");
      }

      const finalFin = parseOrderPayment(updated.paymentMethod, updated.totalAmount);
      return {
        ...updated,
        paymentMethod: finalFin.method,
        paidAmount: finalFin.paidAmount,
        dueAmount: finalFin.dueAmount,
      };
    });

    return NextResponse.json({
      message: "Order updated successfully",
      data: result,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "ORDER_NOT_FOUND") {
        return NextResponse.json({ message: "Order not found" }, { status: 404 });
      }
      if (error.message.startsWith("INSUFFICIENT_STOCK_FOR_")) {
        return NextResponse.json(
          { message: "Cannot reactivate order: insufficient stock for product" },
          { status: 400 }
        );
      }
    }
    console.error("Update order error:", error);
    return NextResponse.json(
      { message: "Failed to update order" },
      { status: 500 }
    );
  }
}

// DELETE /api/order/[id] - Delete an order (RBAC: OWNER, ADMIN only)
export async function DELETE(req: NextRequest, { params }: Context) {
  try {
    const auth = await requireAuth(req, ["OWNER", "ADMIN"]);
    if (auth.error) return auth.error;

    const { id } = await params;
    const orderId = Number(id);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json(
        { message: "Invalid order ID" },
        { status: 400 }
      );
    }

    await db.transaction(async (tx) => {
      const order = await tx.orm.public.Order
        .where({ id: orderId })
        .include("items")
        .include("user")
        .first();

      if (!order) {
        throw new Error("ORDER_NOT_FOUND");
      }

      // If active, restore product quantities and reverse user due
      if (order.status !== "CANCELLED") {
        for (const item of order.items) {
          const prod = await tx.orm.public.Product.where({ id: item.productId }).first();
          if (prod) {
            await tx.orm.public.Product.where({ id: item.productId }).update({
              quantity: prod.quantity + item.quantity,
            });
          }
        }
        if (order.user) {
          const orderFin = parseOrderPayment(order.paymentMethod, order.totalAmount);
          await tx.orm.public.User.where({ id: order.userId }).update({
            dueAmount: Math.max(0, order.user.dueAmount - orderFin.dueAmount),
          });
        }
      }

      await tx.orm.public.OrderItem.where({ orderId }).deleteAll();
      await tx.orm.public.Order.where({ id: orderId }).delete();
    });

    return NextResponse.json({
      message: "Order deleted successfully",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "ORDER_NOT_FOUND") {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }
    console.error("Delete order error:", error);
    return NextResponse.json(
      { message: "Failed to delete order" },
      { status: 500 }
    );
  }
}
