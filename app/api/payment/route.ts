import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";
import { requireAuth } from "../../../src/lib/auth";
import { withDbRetry } from "../../../src/lib/dbRetry";

export type PaymentMethod = "CASH" | "UPI" | "CARD" | "CHEQUE";

// GET /api/payment - List all payments or filter by customer (userId) (RBAC protected)
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    if (auth.error) return auth.error;
    const currentUser = auth.user;

    const { searchParams } = new URL(req.url);
    const userIdParam = searchParams.get("userId");

    let payments = await withDbRetry(async () =>
      await db.orm.public.Payment
        .include("user")
        .orderBy((p) => p.paidAt.desc())
        .all()
    );

    // RBAC: Buyers/Customers only see their own payment history
    if (currentUser.role === "USER" || currentUser.role === "SHOPKEEPER") {
      payments = payments.filter((p) => p.userId === currentUser.id);
    } else if (userIdParam) {
      const uId = Number(userIdParam);
      if (Number.isInteger(uId) && uId > 0) {
        payments = payments.filter((p) => p.userId === uId);
      }
    }

    return NextResponse.json({
      message: "Payments retrieved successfully",
      data: payments,
    });
  } catch (error) {
    console.error("Get payments error:", error);
    return NextResponse.json(
      { message: "Failed to retrieve payments" },
      { status: 500 }
    );
  }
}

// POST /api/payment - Record a payment and update customer due balance (RBAC: OWNER, ADMIN only)
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER", "ADMIN"]);
    if (auth.error) return auth.error;

    const body = await req.json();
    const { amount, userId, method, note, type = "RECEIVED" } = body as {
      amount?: number;
      userId?: number;
      method?: PaymentMethod;
      note?: string;
      type?: "RECEIVED" | "GIVEN";
    };

    if (!userId || !Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { message: "A valid userId is required" },
        { status: 400 }
      );
    }

    if (!amount || typeof amount !== "number" || amount <= 0) {
      return NextResponse.json(
        { message: "Payment amount must be greater than 0" },
        { status: 400 }
      );
    }

    const validMethods: PaymentMethod[] = ["CASH", "UPI", "CARD", "CHEQUE"];
    if (!method || !validMethods.includes(method)) {
      return NextResponse.json(
        { message: "Payment method must be CASH, UPI, CARD, or CHEQUE" },
        { status: 400 }
      );
    }

    const paymentRecord = await db.transaction(async (tx) => {
      const user = await tx.orm.public.User.where({ id: userId }).first();

      if (!user) {
        throw new Error("USER_NOT_FOUND");
      }

      // Update customer / party due balance based on whether payment was received or given
      let newDue = user.dueAmount;
      const roundedAmount = Math.round(amount);

      if (type === "GIVEN") {
        // If giving money to labour, it settles their pending wages
        if (user.role === "LABOUR") {
          newDue = user.dueAmount - roundedAmount;
        } else {
          // If giving cash / credit advance to a customer, their due balance increases
          newDue = user.dueAmount + roundedAmount;
        }
      } else {
        // RECEIVED: Buyer paid us money, so their due balance decreases
        newDue = user.dueAmount - roundedAmount;
      }

      await tx.orm.public.User.where({ id: userId }).update({
        dueAmount: newDue,
      });

      const formattedNote =
        type === "GIVEN"
          ? note?.trim()
            ? `[Paid / Given] ${note.trim()}`
            : "[Paid / Given to Party]"
          : note?.trim() || null;

      const payment = await tx.orm.public.Payment.create({
        userId,
        amount: roundedAmount,
        method,
        note: formattedNote,
      });

      return {
        payment,
        updatedDueAmount: newDue,
        user,
      };
    });

    return NextResponse.json(
      {
        message: "Payment recorded successfully",
        data: paymentRecord,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "USER_NOT_FOUND") {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }
    console.error("Create payment error:", error);
    return NextResponse.json(
      { message: "Failed to record payment" },
      { status: 500 }
    );
  }
}
