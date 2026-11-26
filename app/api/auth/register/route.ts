import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../../src/prisma/db";
import { hashPassword } from "../../../../src/lib/auth";
import { Role } from "../../../../src/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, phone, address, password, role } = body as {
      name?: string;
      email?: string;
      phone?: string;
      address?: string;
      password?: string;
      role?: Role;
    };

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json(
        { message: "Full name is required" },
        { status: 400 }
      );
    }

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { message: "A valid email address is required" },
        { status: 400 }
      );
    }

    if (!password || password.length < 4) {
      return NextResponse.json(
        { message: "Password must be at least 4 characters" },
        { status: 400 }
      );
    }

    const assignedRole: Role =
      role && ["USER", "EMPLOYEE", "OWNER"].includes(role) ? role : "USER";

    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone?.trim() || null;

    // Check existing email
    const existingEmail = await db.orm.public.User
      .where({ email: cleanEmail })
      .first();

    if (existingEmail) {
      return NextResponse.json(
        { message: "An account with this email already exists" },
        { status: 400 }
      );
    }

    // Check existing phone
    if (cleanPhone) {
      const existingPhone = await db.orm.public.User
        .where({ phone: cleanPhone })
        .first();

      if (existingPhone) {
        return NextResponse.json(
          { message: "An account with this phone number already exists" },
          { status: 400 }
        );
      }
    }

    const passwordHash = hashPassword(password);

    const user = await db.orm.public.User.create({
      name: name.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      address: address?.trim() || null,
      password: passwordHash,
      role: assignedRole,
      dueAmount: 0,
    });

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      role: user.role,
      dueAmount: user.dueAmount,
    };

    const response = NextResponse.json(
      { message: "Registration successful!", user: safeUser },
      { status: 201 }
    );

    // Set auth cookie
    response.cookies.set("auth_session", JSON.stringify(safeUser), {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { message: "Failed to register user" },
      { status: 500 }
    );
  }
}
