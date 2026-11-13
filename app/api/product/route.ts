import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";

// Create product
export async function POST(req: NextRequest) {
    const body = await req.json();
    const { name, quantity }: { name: string, quantity: number } = body;

    const result = await db.orm.public.Product.create({
        name,
        quantity
    });

    return NextResponse.json({ message: "Product data received successfully", data: result });
}


// get all the products
export async function GET(req: NextRequest) {
    const products = await db.orm.public.Product.all();
    return NextResponse.json({ message: "Products retrieved successfully", data: products });
}

// update the quantity of the product
export async function PUT(req: NextRequest) {
    const body = await req.json();
    const { id, quantity }: { id: number, quantity: number } = body;
    const result = await db.orm.public.Product.where({
        id
    }).update({
        quantity    
    });
    
    return NextResponse.json({ message: "Product quantity updated successfully", data: result });
}

// delete the product
export async function DELETE(req: NextRequest) {
    const body = await req.json();
    const { id }: { id: number } = body;
    const result = await db.orm.public.Product.where({ id }).delete();
    return NextResponse.json({ message: "Product deleted successfully", data: result });
}




