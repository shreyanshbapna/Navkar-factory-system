import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";
import { requireAuth, getWorkspaceOwnerId } from "../../../src/lib/auth";
import { withDbRetry } from "../../../src/lib/dbRetry";
import { PaymentMethod } from "../../../src/types";

// GET /api/payment - List payments belonging to current owner workspace
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER"]);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const { searchParams } = new URL(req.url);
    const userIdParam = searchParams.get("userId");

    let payments = await withDbRetry(async () =>
      await db.orm.public.Payment
        .where({ ownerId })
        .include("user")
        .orderBy((p) => p.paidAt.desc())
        .all()
    );

    if (userIdParam) {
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

// POST /api/payment - Record a received payment or an expenditure entry
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER"]);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const body = await req.json();
    const {
      amount,
      userId,
      method,
      note,
      type = "RECEIVED",
      expenseDetail,
      expenseType,
    } = body as {
      amount?: number;
      userId?: number;
      method?: PaymentMethod;
      note?: string;
      type?: "RECEIVED" | "GIVEN" | "EXPENSE";
      expenseDetail?: string;
      expenseType?: string;
    };

    const isExpense = type === "EXPENSE";
    const resolvedTargetUserId = isExpense && !userId ? auth.user.id : userId;

    if (
      !resolvedTargetUserId ||
      !Number.isInteger(resolvedTargetUserId) ||
      resolvedTargetUserId <= 0
    ) {
      return NextResponse.json(
        { message: "A valid party/userId is required" },
        { status: 400 }
      );
    }

    if (isExpense && (!expenseDetail || !expenseDetail.trim())) {
      return NextResponse.json(
        { message: "Expenditure detail is required" },
        { status: 400 }
      );
    }

    if (!amount || typeof amount !== "number" || amount <= 0) {
      return NextResponse.json(
        { message: "Amount must be greater than 0" },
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
      const user = await tx.orm.public.User.where({ id: resolvedTargetUserId }).first();

      if (!user || (user.ownerId !== ownerId && user.id !== ownerId)) {
        throw new Error("USER_NOT_FOUND");
      }

      const roundedAmount = Math.round(amount);
      let newDue = user.dueAmount;

      if (isExpense) {
        if (user.role === "LABOUR") {
          newDue = user.dueAmount - roundedAmount;
        }
      } else if (type === "GIVEN") {
        if (user.role === "LABOUR") {
          newDue = user.dueAmount - roundedAmount;
        } else {
          newDue = user.dueAmount + roundedAmount;
        }
      } else {
        // RECEIVED: Party paid us money, so their due balance decreases
        newDue = user.dueAmount - roundedAmount;
      }

      if (newDue !== user.dueAmount) {
        await tx.orm.public.User.where({ id: resolvedTargetUserId }).update({
          dueAmount: newDue,
        });
      }

      let formattedNote: string | null = note?.trim() || null;
      if (isExpense) {
        const cleanType = (expenseType?.trim() || "Other").replace(/[|\]]/g, "");
        const cleanDetail = expenseDetail!.trim();
        const extraNote = note?.trim();
        formattedNote = extraNote
          ? `[EXPENSE|${cleanType}] ${cleanDetail} — ${extraNote}`
          : `[EXPENSE|${cleanType}] ${cleanDetail}`;
      } else if (type === "GIVEN") {
        formattedNote = note?.trim()
          ? `[Paid / Given] ${note.trim()}`
          : "[Paid / Given to Party]";
      }

      const payment = await tx.orm.public.Payment.create({
        ownerId,
        userId: resolvedTargetUserId,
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
        message: isExpense
          ? "Expenditure recorded successfully"
          : "Payment recorded successfully",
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
