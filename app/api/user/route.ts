import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";
import { requireAuth, getWorkspaceOwnerId } from "../../../src/lib/auth";
import { withDbRetry } from "../../../src/lib/dbRetry";
import { Role } from "../../../src/types";

// GET /api/user - List users belonging to the authenticated workspace
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER"]);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const { searchParams } = new URL(req.url);
    const roleParam = searchParams.get("role");
    const searchParam = searchParams.get("search")?.trim().toLowerCase();

    let users = await withDbRetry(async () =>
      await db.orm.public.User
        .where({ ownerId })
        .include("orders")
        .include("payments")
        .include("labourCharges")
        .orderBy((u) => u.name.asc())
        .all()
    );

    if (
      roleParam &&
      ["OWNER", "EMPLOYEE", "LABOUR", "SHOPKEEPER", "RETAILER"].includes(
        roleParam
      )
    ) {
      users = users.filter((u) => u.role === roleParam);
    }

    if (searchParam) {
      users = users.filter(
        (u) =>
          u.name.toLowerCase().includes(searchParam) ||
          (u.phone && u.phone.toLowerCase().includes(searchParam)) ||
          (u.email && u.email.toLowerCase().includes(searchParam))
      );
    }

    const formatted = users.map((u) => {
      const labourPayable = u.labourCharges?.reduce((sum, lc) => sum + lc.chargeAmount, 0) || 0;
      return {
        id: u.id,
        name: u.name,
        phone: u.phone,
        email: u.email,
        address: u.address,
        role: u.role,
        dueAmount: u.dueAmount,
        ordersCount: u.orders.length,
        paymentsCount: u.payments.length,
        labourChargesCount: u.labourCharges.length,
        totalLabourPayable: labourPayable,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      };
    });

    return NextResponse.json({
      message: "Users retrieved successfully",
      data: formatted,
    });
  } catch (error) {
    console.error("Get users error:", error);
    return NextResponse.json(
      { message: "Failed to retrieve users" },
      { status: 500 }
    );
  }
}

// POST /api/user - Create a new contact inside the current owner workspace
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER"]);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const body = await req.json();
    const { name, phone, email, address, role } = body as {
      name?: string;
      phone?: string;
      email?: string;
      address?: string;
      role?: Role;
    };

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json(
        { message: "A valid name is required" },
        { status: 400 }
      );
    }

    if (
      !role ||
      !["EMPLOYEE", "LABOUR", "SHOPKEEPER", "RETAILER"].includes(role)
    ) {
      return NextResponse.json(
        { message: "Role must be EMPLOYEE, LABOUR, SHOPKEEPER, or RETAILER" },
        { status: 400 }
      );
    }

    const cleanPhone = phone?.trim() || null;
    const cleanEmail = email?.trim().toLowerCase() || null;
    const cleanAddress = address?.trim() || null;

    if (cleanPhone) {
      const existing = await db.orm.public.User.where({ ownerId, phone: cleanPhone }).first();
      if (existing) {
        return NextResponse.json(
          { message: "A contact with this phone number already exists" },
          { status: 400 }
        );
      }
    }

    if (cleanEmail) {
      const existing = await db.orm.public.User.where({ email: cleanEmail }).first();
      if (existing) {
        return NextResponse.json(
          { message: "A user with this email already exists" },
          { status: 400 }
        );
      }
    }

    const created = await db.orm.public.User.create({
      name: name.trim(),
      phone: cleanPhone,
      email: cleanEmail,
      address: cleanAddress,
      role,
      ownerId,
      dueAmount: 0,
    });

    return NextResponse.json(
      { message: "User created successfully", data: created },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create user error:", error);
    return NextResponse.json(
      { message: "Failed to create user" },
      { status: 500 }
    );
  }
}
