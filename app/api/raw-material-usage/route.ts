import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";
import { requireAuth, getWorkspaceOwnerId } from "../../../src/lib/auth";
import { isRawMaterialProduct } from "../../../src/lib/productUtils";
import {
  isRawMaterialUsagePayment,
  parseRawMaterialUsagePayment,
} from "../../../src/lib/paymentUtils";
import { Temporal } from "temporal-polyfill";

// POST /api/raw-material-usage - Deduct raw material stock and log usage
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER"]);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const body = await req.json();
    const { productId, quantityUsed, craftsmanId, usedDate, note } = body as {
      productId?: number;
      quantityUsed?: number;
      craftsmanId?: number;
      usedDate?: string;
      note?: string;
    };

    if (!productId || !Number.isInteger(productId) || productId <= 0) {
      return NextResponse.json(
        { message: "Please select a valid raw material." },
        { status: 400 }
      );
    }

    if (
      typeof quantityUsed !== "number" ||
      !Number.isInteger(quantityUsed) ||
      quantityUsed <= 0
    ) {
      return NextResponse.json(
        { message: "Quantity used must be a positive whole number." },
        { status: 400 }
      );
    }

    let usedInstant: Temporal.Instant | undefined;
    if (usedDate) {
      try {
        const d = new Date(usedDate);
        if (!isNaN(d.getTime())) {
          usedInstant = Temporal.Instant.from(d.toISOString());
        }
      } catch {
        usedInstant = undefined;
      }
    }

    const result = await db.transaction(async (tx) => {
      const product = await tx.orm.public.Product
        .where({ id: productId, ownerId })
        .first();

      if (!product) {
        throw new Error("PRODUCT_NOT_FOUND");
      }

      if (!isRawMaterialProduct({ category: product.category })) {
        throw new Error("NOT_RAW_MATERIAL");
      }

      if (product.quantity < quantityUsed) {
        throw new Error(`INSUFFICIENT_STOCK:${product.quantity}`);
      }

      let targetUserId = auth.user.id;
      if (craftsmanId && Number.isInteger(craftsmanId) && craftsmanId > 0) {
        const craftsman = await tx.orm.public.User
          .where({ id: craftsmanId })
          .first();
        if (!craftsman || (craftsman.ownerId !== ownerId && craftsman.id !== ownerId)) {
          throw new Error("CRAFTSMAN_NOT_FOUND");
        }
        targetUserId = craftsman.id;
      }

      const remainingQty = product.quantity - quantityUsed;
      const updatedProduct = await tx.orm.public.Product
        .where({ id: productId })
        .update({ quantity: remainingQty });

      const safeName = product.name.replace(/[|\]]/g, "").trim() || "Raw Material";
      const cleanNote = note?.trim() || "";
      const formattedNote = cleanNote
        ? `[RAW_USED|${product.id}|${quantityUsed}|${safeName}] — ${cleanNote}`
        : `[RAW_USED|${product.id}|${quantityUsed}|${safeName}]`;

      const logEntry = await tx.orm.public.Payment.create({
        ownerId,
        userId: targetUserId,
        amount: 0,
        method: "CASH",
        note: formattedNote,
        ...(usedInstant ? { paidAt: usedInstant } : {}),
      });

      return {
        updatedProduct: updatedProduct ?? { ...product, quantity: remainingQty },
        logEntry,
      };
    });

    return NextResponse.json(
      {
        message: `Deducted ${quantityUsed} from '${result.updatedProduct.name}'. Remaining stock: ${result.updatedProduct.quantity}.`,
        data: result,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "PRODUCT_NOT_FOUND") {
        return NextResponse.json({ message: "Raw material not found." }, { status: 404 });
      }
      if (error.message === "NOT_RAW_MATERIAL") {
        return NextResponse.json(
          { message: "Selected item is not categorized as Raw Material." },
          { status: 400 }
        );
      }
      if (error.message === "CRAFTSMAN_NOT_FOUND") {
        return NextResponse.json({ message: "Craftsman not found." }, { status: 404 });
      }
      if (error.message.startsWith("INSUFFICIENT_STOCK:")) {
        const available = error.message.split(":")[1];
        return NextResponse.json(
          { message: `Insufficient stock. Only ${available} unit(s) available.` },
          { status: 400 }
        );
      }
    }
    console.error("Raw material usage error:", error);
    return NextResponse.json(
      { message: "Failed to record raw material usage." },
      { status: 500 }
    );
  }
}

// DELETE /api/raw-material-usage - Revert a usage entry and restore raw material stock
export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER"]);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const body = await req.json().catch(() => ({}));
    const { searchParams } = new URL(req.url);
    const id = Number(body.id || searchParams.get("id"));

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { message: "Valid log ID is required." },
        { status: 400 }
      );
    }

    const restored = await db.transaction(async (tx) => {
      const entry = await tx.orm.public.Payment.where({ id, ownerId }).first();
      if (!entry || !isRawMaterialUsagePayment(entry.note)) {
        throw new Error("LOG_NOT_FOUND");
      }

      const parsed = parseRawMaterialUsagePayment(entry.note);
      if (parsed.productId && parsed.quantity > 0) {
        const product = await tx.orm.public.Product
          .where({ id: parsed.productId, ownerId })
          .first();
        if (product) {
          await tx.orm.public.Product
            .where({ id: product.id })
            .update({ quantity: product.quantity + parsed.quantity });
        }
      }

      await tx.orm.public.Payment.where({ id }).delete();
      return parsed;
    });

    return NextResponse.json({
      message: `Reverted '${restored.productName}' (-${restored.quantity}) and restored stock.`,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "LOG_NOT_FOUND") {
      return NextResponse.json(
        { message: "Raw material usage log not found." },
        { status: 404 }
      );
    }
    console.error("Delete raw material usage error:", error);
    return NextResponse.json(
      { message: "Failed to revert raw material usage." },
      { status: 500 }
    );
  }
}
