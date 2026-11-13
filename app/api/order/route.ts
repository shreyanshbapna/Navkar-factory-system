
import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";
import { CANCELLED } from "dns/promises";

type OrderItemInput = {
  productId: number;
  quantity: number;
  unitPrice: number;
};

type CreateOrderInput = {
  userId: number;
  items: OrderItemInput[];
};


// create new order and add products to the order
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CreateOrderInput;
    const { userId, items } = body;

    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { message: "A valid userId is required" },
        { status: 400 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { message: "At least one product is required" },
        { status: 400 }
      );
    }

    // Verify that the user exists.
    const users = await db.orm.public.User.where({ id: userId }).all();

    if (users.length === 0) {
      return NextResponse.json(
        { message: "User not found" },
        { status: 404 }
      );
    }

    // Fetch products and calculate the total on the server.
    const selectedProducts = [];

    for (const item of items) {
      const products = await db.orm.public.Product
        .where({ id: item.productId })
        .all();

      if (products.length === 0) {
        return NextResponse.json(
          { message: `Product ${item.productId} not found` },
          { status: 404 }
        );
      }

  

      const product = products[0];

      if (product.quantity < item.quantity) {
        return NextResponse.json(
          { message: `Product ${item.productId} has only ${product.quantity} in stock` },
          { status: 400 }
        );
      }

      selectedProducts.push({
        productId: product.id,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      });
    }

    const totalAmount = selectedProducts.reduce(
      (total, item) => total + item.quantity * item.unitPrice,
      0
    );

    if (!Number.isSafeInteger(totalAmount)) {
      return NextResponse.json(
        { message: "Order total exceeds the supported range" },
        { status: 400 }
      );
    }

    // Create one order.
    const order = await db.orm.public.Order.create({
      userId,
      status: "PENDING",
      totalAmount,
    });

    // Attach all selected products to the created order.
    const createdItems = [];

    for (const item of selectedProducts) {
      const orderItem = await db.orm.public.OrderItem.create({
        orderId: order.id,
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      });

      createdItems.push(orderItem);
    }

    return NextResponse.json(
      {
        message: "Order created successfully",
        data: {
          ...order,
          items: createdItems,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create order error:", error);

    return NextResponse.json(
      { message: "Failed to create order" },
      { status: 500 }
    );
  }
}


// GET all orders
export async function GET() {
  try {
    const orders = await db.orm.public.Order.all();

    return NextResponse.json({
      message: "Orders retrieved successfully",
      data: orders,
    });
  } catch (error) {
    console.error("Get orders error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve orders" },
      { status: 500 }
    );
  }
}



