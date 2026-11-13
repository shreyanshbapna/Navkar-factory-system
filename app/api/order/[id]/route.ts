
import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../../src/prisma/db";

type Context = {
  params: Promise<{ id: string }>;
};

// GET order by ID
export async function GET(
  _req: NextRequest,
  { params }: Context
) {
  try {
    const { id } = await params;
    const orderId = Number(id);

    // Validate order ID
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json(
        { message: "Invalid order ID" },
        { status: 400 }
      );
    }

    // Find the order
    const orders = await db.orm.public.Order
      .where({ id: orderId })
      .all();

    if (orders.length === 0) {
      return NextResponse.json(
        { message: "Order not found" },
        { status: 404 }
      );
    }

    // Find all items belonging to this order
    const items = await db.orm.public.OrderItem
      .where({ orderId })
      .all();

    return NextResponse.json({
      message: "Order retrieved successfully",
      data: {
        ...orders[0],
        items,
      },
    });
  } catch (error) {
    console.error("Get order error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve order" },
      { status: 500 }
    );
  }
}

// update order status
export async function PUT(req: NextRequest) {
    try {
        const body = await req.json();
        const { orderId, status }: { orderId: number; status: "PENDING" | "IN_PRODUCTION" | "READY" | "DELIVERED" | "CANCELLED" } = body;  
        
        if (!orderId || !status) {
            return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
        }

        const updatedOrder = await db.orm.public.Order.where({ id: orderId }).update({ status });
        
        if (updatedOrder === null || updatedOrder) {
            return NextResponse.json({ message: "Order not found" }, { status: 404 });
        }

        return NextResponse.json({ message: "Order status updated successfully", data: updatedOrder });
    } catch (error) {
        console.error("Update order error:", error);
        return NextResponse.json({ message: "Failed to update order status" }, { status: 500 });
    }
}   

