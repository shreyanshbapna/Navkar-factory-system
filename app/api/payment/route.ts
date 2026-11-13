import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";

// create a new payment
export async function POST(req: NextRequest) {
    const body = await req.json();
    const { orderId, amount }: { orderId: number, amount: number } = body;
    const result = await db.orm.public.Payment.create({
        orderId,
        amount
    });
    return NextResponse.json({ message: "Payment created successfully", data: result });
}