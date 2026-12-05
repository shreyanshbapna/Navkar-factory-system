import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../../src/prisma/db";
import { verifyPassword } from "../../../../src/lib/auth";
import { withDbRetry } from "../../../../src/lib/dbRetry";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { identifier, password } = body as {
      identifier?: string;
      password?: string;
    };

    if (!identifier?.trim() || !password) {
      return NextResponse.json(
        { message: "Please enter your email ID and password" },
        { status: 400 }
      );
    }

    const trimmed = identifier.trim();
    const clean = trimmed.toLowerCase();

    const user = await withDbRetry(async () => {
      const byEmail = await db.orm.public.User.where({ email: clean }).first();
      if (byEmail) return byEmail;

      const byPhone = await db.orm.public.User.where({ phone: trimmed }).all();
      return byPhone.find((u) => Boolean(u.password)) || null;
    });

    if (!user || !user.password) {
      return NextResponse.json(
        { message: "Invalid email ID or password" },
        { status: 401 }
      );
    }

    if (user.role !== "OWNER") {
      return NextResponse.json(
        { message: "Only owner accounts can sign in" },
        { status: 403 }
      );
    }

    const isValid = verifyPassword(password, user.password);
    if (!isValid) {
      return NextResponse.json(
        { message: "Invalid email ID or password" },
        { status: 401 }
      );
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      role: user.role,
      ownerId: user.ownerId ?? null,
      dueAmount: user.dueAmount,
    };

    const res = NextResponse.json({
      message: "Login successful!",
      user: safeUser,
    });

    res.cookies.set("auth_session", JSON.stringify(safeUser), {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { message: "Failed to authenticate" },
      { status: 500 }
    );
  }
}
