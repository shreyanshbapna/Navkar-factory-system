import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";
import { requireAuth, getWorkspaceOwnerId } from "../../../src/lib/auth";
import { isRateSheetCharge, getDefaultWorkerPieceRate } from "../../../src/lib/labourRates";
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

    // Build rate lookup from all saved rate-sheet entries before filtering
    const workerRateMap = new Map<string, number>();
    const productRateMap = new Map<number, number>();
    for (const c of charges) {
      if (isRateSheetCharge(c) && c.chargeAmount > 0) {
        const key = `${c.labourId}_${c.productId}`;
        if (!workerRateMap.has(key)) workerRateMap.set(key, c.chargeAmount);
        if (!productRateMap.has(c.productId)) productRateMap.set(c.productId, c.chargeAmount);
      }
    }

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
      if (isRateSheetCharge(c)) {
        return {
          ...c,
          unitsBuilt: 1,
          ratePerUnit: c.chargeAmount,
        };
      }

      const configuredRate =
        workerRateMap.get(`${c.labourId}_${c.productId}`) ??
        productRateMap.get(c.productId) ??
        getDefaultWorkerPieceRate(
          c.labour?.name || "",
          c.product?.price || 10000,
          c.product?.category || ""
        );

      const units = Math.max(1, Math.round(c.chargeAmount / Math.max(1, configuredRate)));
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

// PUT /api/labour-charge - Upsert single or batch worker-specific piece-rate entries
export async function PUT(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER"]);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const body = await req.json();
    const { labourId, productId, ratePerUnit, rates } = body as {
      labourId?: number;
      productId?: number;
      ratePerUnit?: number;
      rates?: Array<{ productId: number; ratePerUnit: number }>;
    };

    if (!labourId || !Number.isInteger(labourId) || labourId <= 0) {
      return NextResponse.json(
        { message: "Valid labourId is required" },
        { status: 400 }
      );
    }

    const rateItems: Array<{ productId: number; ratePerUnit: number }> = Array.isArray(rates)
      ? rates.filter(
          (r) =>
            Number.isInteger(r.productId) &&
            r.productId > 0 &&
            typeof r.ratePerUnit === "number" &&
            r.ratePerUnit > 0
        )
      : productId &&
        Number.isInteger(productId) &&
        productId > 0 &&
        typeof ratePerUnit === "number" &&
        ratePerUnit > 0
      ? [{ productId, ratePerUnit }]
      : [];

    if (rateItems.length === 0) {
      return NextResponse.json(
        { message: "Valid productId and piece rate (> 0) are required" },
        { status: 400 }
      );
    }

    const labour = await db.orm.public.User.where({ id: labourId }).first();
    if (!labour || (labour.ownerId !== ownerId && labour.id !== ownerId)) {
      return NextResponse.json({ message: "Craftsman not found" }, { status: 404 });
    }

    const saved = await db.transaction(async (tx) => {
      const existingAll = await tx.orm.public.LabourCharge
        .where({ ownerId, labourId })
        .all();
      const existingByProduct = new Map<number, (typeof existingAll)[number]>();
      for (const c of existingAll) {
        if (isRateSheetCharge(c) && !existingByProduct.has(c.productId)) {
          existingByProduct.set(c.productId, c);
        }
      }

      const results = [];
      for (const item of rateItems) {
        const finalRate = Math.round(item.ratePerUnit);
        const existingRow = existingByProduct.get(item.productId);
        if (existingRow) {
          results.push(
            await tx.orm.public.LabourCharge
              .where({ id: existingRow.id })
              .update({ chargeAmount: finalRate })
          );
        } else {
          results.push(
            await tx.orm.public.LabourCharge.create({
              ownerId,
              labourId,
              productId: item.productId,
              chargeAmount: finalRate,
              workDate: Temporal.Instant.from("1970-01-01T00:00:00.000Z"),
            })
          );
        }
      }
      return results;
    });

    return NextResponse.json({
      message: "Piece rate(s) updated successfully",
      data: saved.length === 1 ? saved[0] : saved,
    });
  } catch (error) {
    console.error("Update piece rate error:", error);
    return NextResponse.json(
      { message: "Failed to update piece rate" },
      { status: 500 }
    );
  }
}
