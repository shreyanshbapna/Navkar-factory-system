import { NextRequest, NextResponse } from "next/server";

import { db } from "../../../src/prisma/db";

type role = "LABOUR" | "SHOPKEEPER" | "ADMIN"; // Define the role type with possible values

export async function POST(req: NextRequest) {
  const body = await req.json();

  const { name, phone, email, address, role }: 
    { 
        name: string,
        phone: string, 
        email: string | null, 
        address: string | null,
        role: role 
    } = body;

  const result = await db.orm.public.User.create({
    name,
    phone,
    email,
    address,
    role
  });

  
  console.log("User created:", result);
  
  return NextResponse.json({ message: "User data received successfully" });
}


// Get all the order of particular user
export async function GET(req: NextRequest) {
  try {
    const { userId } = await req.json();
    
    if (!userId) {
      return NextResponse.json(
        { message: "User ID is required" },
        { status: 400 }
      );
    }

    const user = await db.orm.public.User.where({ id: userId }).first();

    if (!user) {
      return NextResponse.json(
        { message: "User not found" },
        { status: 404 }
      );  
    }
    
    const orders = await db.orm.public.Order.where({ userId: user.id }).all();

    if (orders.length === 0) {
      return NextResponse.json(
        { message: "No orders found for this user" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "User retrieved successfully",
      data: user,
      orders: orders
    });

  } catch (error) {
    console.error("Get orders error:", error);
    return NextResponse.json(
      { message: "Failed to retrieve orders" },
      { status: 500 }
    );
  }
}