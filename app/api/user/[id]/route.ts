import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../../src/prisma/db";
import { requireAuth } from "../../../../src/lib/auth";
import { Role } from "../../../../src/types";

type Context = {
  params: Promise<{ id: string }>;
};

// GET /api/user/[id] - Get user details with full order & payment history (RBAC protected)
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const auth = await requireAuth(_req);
    if (auth.error) return auth.error;
    const currentUser = auth.user;

    const { id } = await params;
    const userId = Number(id);

    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { message: "Invalid user ID" },
        { status: 400 }
      );
    }

    // RBAC: Standard users can only inspect their own account profile
    if (currentUser.role === "USER" || currentUser.role === "SHOPKEEPER") {
      if (currentUser.id !== userId) {
        return NextResponse.json(
          { error: "Forbidden", message: "You can only view your own user profile" },
          { status: 403 }
        );
      }
    }

    const user = await db.orm.public.User
      .where({ id: userId })
      .include("orders", (orders) =>
        orders
          .include("items", (items) => items.include("product"))
          .orderBy((o) => o.createdAt.desc())
      )
      .include("payments", (payments) =>
        payments.orderBy((p) => p.paidAt.desc())
      )
      .include("labourCharges", (charges) =>
        charges.include("product").orderBy((c) => c.workDate.desc())
      )
      .first();

    if (!user) {
      return NextResponse.json(
        { message: "User not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "User retrieved successfully",
      data: user,
    });
  } catch (error) {
    console.error("Get user error:", error);
    return NextResponse.json(
      { message: "Failed to retrieve user" },
      { status: 500 }
    );
  }
}

// PUT /api/user/[id] - Update user details (RBAC protected)
export async function PUT(req: NextRequest, { params }: Context) {
  try {
    const auth = await requireAuth(req);
    if (auth.error) return auth.error;
    const currentUser = auth.user;

    const { id } = await params;
    const userId = Number(id);

    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { message: "Invalid user ID" },
        { status: 400 }
      );
    }

    // RBAC: Standard users can only update their own account
    if (currentUser.role === "USER" || currentUser.role === "SHOPKEEPER") {
      if (currentUser.id !== userId) {
        return NextResponse.json(
          { error: "Forbidden", message: "You can only update your own profile" },
          { status: 403 }
        );
      }
    }

    const body = await req.json();
    const { name, phone, email, address, role } = body as {
      name?: string;
      phone?: string;
      email?: string;
      address?: string;
      role?: Role;
    };

    const existingUser = await db.orm.public.User.where({ id: userId }).first();
    if (!existingUser) {
      return NextResponse.json(
        { message: "User not found" },
        { status: 404 }
      );
    }

    const updateData: {
      name?: string;
      phone?: string | null;
      email?: string | null;
      address?: string | null;
      role?: Role;
    } = {};

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length === 0) {
        return NextResponse.json(
          { message: "Name cannot be empty" },
          { status: 400 }
        );
      }
      updateData.name = name.trim();
    }

    if (phone !== undefined) {
      const cleanPhone = phone?.trim() || null;
      if (cleanPhone && cleanPhone !== existingUser.phone) {
        const phoneOwner = await db.orm.public.User.where({ phone: cleanPhone }).first();
        if (phoneOwner && phoneOwner.id !== userId) {
          return NextResponse.json(
            { message: "This phone number is already registered" },
            { status: 400 }
          );
        }
      }
      updateData.phone = cleanPhone;
    }

    if (email !== undefined) {
      const cleanEmail = email?.trim() || null;
      if (cleanEmail && cleanEmail !== existingUser.email) {
        const emailOwner = await db.orm.public.User.where({ email: cleanEmail }).first();
        if (emailOwner && emailOwner.id !== userId) {
          return NextResponse.json(
            { message: "This email is already registered" },
            { status: 400 }
          );
        }
      }
      updateData.email = cleanEmail;
    }

    if (address !== undefined) {
      updateData.address = address?.trim() || null;
    }

    if (role !== undefined) {
      if (currentUser.role === "USER" || currentUser.role === "SHOPKEEPER") {
        // Prevent users from elevating their own permissions
      } else {
        if (!["USER", "EMPLOYEE", "OWNER", "LABOUR", "SHOPKEEPER", "ADMIN"].includes(role)) {
          return NextResponse.json(
            { message: "Invalid role" },
            { status: 400 }
          );
        }
        updateData.role = role;
      }
    }

    const updated = await db.orm.public.User.where({ id: userId }).update(updateData);

    return NextResponse.json({
      message: "User updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json(
      { message: "Failed to update user" },
      { status: 500 }
    );
  }
}

// DELETE /api/user/[id] - Delete user (RBAC: OWNER, ADMIN only)
export async function DELETE(req: NextRequest, { params }: Context) {
  try {
    const auth = await requireAuth(req, ["OWNER", "ADMIN"]);
    if (auth.error) return auth.error;

    const { id } = await params;
    const userId = Number(id);

    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { message: "Invalid user ID" },
        { status: 400 }
      );
    }

    const user = await db.orm.public.User
      .where({ id: userId })
      .include("orders")
      .include("payments")
      .include("labourCharges")
      .first();

    if (!user) {
      return NextResponse.json(
        { message: "User not found" },
        { status: 404 }
      );
    }

    if (user.orders.length > 0 || user.payments.length > 0 || user.labourCharges.length > 0) {
      return NextResponse.json(
        {
          message:
            "Cannot delete user with existing orders, payments, or labour charges. Clear or archive related records first.",
        },
        { status: 400 }
      );
    }

    await db.orm.public.User.where({ id: userId }).delete();

    return NextResponse.json({
      message: "User deleted successfully",
    });
  } catch (error) {
    console.error("Delete user error:", error);
    return NextResponse.json(
      { message: "Failed to delete user" },
      { status: 500 }
    );
  }
}
