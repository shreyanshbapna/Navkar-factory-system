import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";
import { requireAuth, getWorkspaceOwnerId } from "../../../src/lib/auth";
import { Temporal } from "temporal-polyfill";

// GET /api/labour-charge - List labour charges for the current workspace (RBAC: OWNER, EMPLOYEE, ADMIN)
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER"]);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const { searchParams } = new URL(req.url);
    const labourIdParam = searchParams.get("labourId");
    const productIdParam = searchParams.get("productId");

    let charges = await db.orm.public.LabourCharge
      .where({ ownerId })
      .include("labour")
      .include("product")
      .orderBy((c) => c.workDate.desc())
      .all();

    if (labourIdParam) {
      const lId = Number(labourIdParam);
      if (Number.isInteger(lId) && lId > 0) {
        charges = charges.filter((c) => c.labourId === lId);
      }
    }

    if (productIdParam) {
      const pId = Number(productIdParam);
      if (Number.isInteger(pId) && pId > 0) {
        charges = charges.filter((c) => c.productId === pId);
      }
    }

    const enrichedCharges = charges.map((c) => {
      const productPrice = c.product?.price || 10000;
      let defaultRate = 1200;
      const workerName = c.labour?.name?.toLowerCase() || "";
      if (workerName.includes("cutter") || workerName.includes("tailor")) {
        defaultRate = 1200;
      } else if (workerName.includes("polisher") || workerName.includes("finish")) {
        defaultRate = 800;
      } else if (workerName.includes("carpenter") || workerName.includes("wood")) {
        defaultRate = 1500;
      } else {
        defaultRate = Math.max(600, Math.round(productPrice * 0.1));
      }

      let units = Math.max(1, Math.round(c.chargeAmount / defaultRate));
      if (units <= 0) units = 1;
      const effectiveRate = Math.round(c.chargeAmount / units);

      return {
        ...c,
        unitsBuilt: units,
        ratePerUnit: effectiveRate,
      };
    });

    return NextResponse.json({
      message: "Labour charges retrieved successfully",
      data: enrichedCharges,
    });
  } catch (error) {
    console.error("Get labour charges error:", error);
    return NextResponse.json(
      { message: "Failed to retrieve labour charges" },
      { status: 500 }
    );
  }
}

// POST /api/labour-charge - Record daily production, update worker ledger balance & increment product stock
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER"]);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const body = await req.json();
    const { labourId, productId, chargeAmount, unitsBuilt, ratePerUnit, addProductStock, workDate } = body as {
      labourId?: number;
      productId?: number;
      chargeAmount?: number;
      unitsBuilt?: number;
      ratePerUnit?: number;
      addProductStock?: number;
      workDate?: string;
    };

    if (!labourId || !Number.isInteger(labourId) || labourId <= 0) {
      return NextResponse.json(
        { message: "Valid labourId is required" },
        { status: 400 }
      );
    }

    if (!productId || !Number.isInteger(productId) || productId <= 0) {
      return NextResponse.json(
        { message: "Valid productId is required" },
        { status: 400 }
      );
    }

    const units = typeof unitsBuilt === "number" && unitsBuilt > 0
      ? Math.round(unitsBuilt)
      : typeof addProductStock === "number" && addProductStock > 0
      ? Math.round(addProductStock)
      : 1;

    let computedCharge = chargeAmount;
    if (!computedCharge && typeof ratePerUnit === "number" && ratePerUnit > 0) {
      computedCharge = units * ratePerUnit;
    }

    if (!computedCharge || typeof computedCharge !== "number" || computedCharge <= 0) {
      return NextResponse.json(
        { message: "Valid labour charge or rate per unit is required" },
        { status: 400 }
      );
    }

    const finalCharge = Math.round(computedCharge);

    const result = await db.transaction(async (tx) => {
      const labour = await tx.orm.public.User.where({ id: labourId }).first();
      if (!labour || (labour.ownerId !== ownerId && labour.id !== ownerId)) {
        throw new Error("LABOUR_NOT_FOUND");
      }

      const product = await tx.orm.public.Product.where({ id: productId, ownerId }).first();
      if (!product) {
        throw new Error("PRODUCT_NOT_FOUND");
      }

      // 1. Automatic stock tracking: increase product inventory by units built
      const updatedProduct = await tx.orm.public.Product.where({ id: productId }).update({
        quantity: product.quantity + units,
      });

      // 2. Add amount to worker's corresponding account (Khatabook payable wages)
      const updatedLabour = await tx.orm.public.User.where({ id: labourId }).update({
        dueAmount: (labour.dueAmount || 0) + finalCharge,
      });

      // 3. Create the LabourCharge record with Temporal.Instant for Prisma 8 pg/timestamptz codec
      let chargeInstant: Temporal.Instant | undefined;
      if (workDate) {
        try {
          const dateObj = new Date(workDate);
          if (!isNaN(dateObj.getTime())) {
            chargeInstant = Temporal.Instant.from(dateObj.toISOString());
          }
        } catch {
          chargeInstant = undefined;
        }
      }

      const charge = await tx.orm.public.LabourCharge.create({
        ownerId,
        labourId,
        productId,
        chargeAmount: finalCharge,
        ...(chargeInstant ? { workDate: chargeInstant } : {}),
      });

      return {
        ...charge,
        unitsBuilt: units,
        ratePerUnit: ratePerUnit || Math.round(finalCharge / units),
        labour: updatedLabour,
        product: updatedProduct,
      };
    });

    const workerName = result.labour?.name || "worker";
    return NextResponse.json(
      {
        message: `Logged ${units} units built! Credited ₹${finalCharge.toLocaleString("en-IN")} to ${workerName}'s account and added +${units} to stock.`,
        data: result,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "LABOUR_NOT_FOUND") {
        return NextResponse.json({ message: "Labour worker not found" }, { status: 404 });
      }
      if (error.message === "PRODUCT_NOT_FOUND") {
        return NextResponse.json({ message: "Product not found" }, { status: 404 });
      }
    }
    console.error("Create labour charge error:", error);
    return NextResponse.json(
      { message: "Failed to record labour charge" },
      { status: 500 }
    );
  }
}
