import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";
import { requireAuth, getWorkspaceOwnerId } from "../../../src/lib/auth";
import { withDbRetry } from "../../../src/lib/dbRetry";
import { isRawMaterialProduct } from "../../../src/lib/productUtils";
import { isRateSheetCharge } from "../../../src/lib/labourRates";

// GET /api/product - Get products scoped to the authenticated person's workspace
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim().toLowerCase();
    const categoryParam = searchParams.get("category")?.trim();

    let products = await withDbRetry(async () =>
      await db.orm.public.Product
        .where({ ownerId })
        .include("orderItems")
        .include("labourCharges")
        .orderBy((p) => p.name.asc())
        .all()
    );

    if (categoryParam && categoryParam !== "ALL") {
      products = products.filter(
        (p) => p.category?.toLowerCase() === categoryParam.toLowerCase()
      );
    }

    if (search) {
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          (p.category && p.category.toLowerCase().includes(search)) ||
          (p.description && p.description.toLowerCase().includes(search))
      );
    }

    const formatted = products.map((p) => {
      const isRaw = isRawMaterialProduct({ category: p.category });
      return {
        id: p.id,
        name: p.name,
        category: p.category || (isRaw ? "Raw Material" : "Furniture"),
        productType: isRaw ? ("RAW_MATERIAL" as const) : ("FURNITURE" as const),
        price: p.price ?? 0,
        description: p.description || null,
        imageUrl: p.imageUrl || null,
        quantity: p.quantity,
        isLowStock: p.quantity <= 10,
        isOutOfStock: p.quantity <= 0,
        orderItemsCount: p.orderItems.length,
        labourChargesCount: p.labourCharges.length,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      };
    });

    return NextResponse.json({
      message: "Products retrieved successfully",
      data: formatted,
    });
  } catch (error) {
    console.error("Get products error:", error);
    return NextResponse.json(
      { message: "Failed to retrieve products" },
      { status: 500 }
    );
  }
}

// POST /api/product - Create a new furniture product (RBAC: OWNER, EMPLOYEE, ADMIN)
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER"]);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const body = await req.json();
    const { name, category, productType, price, description, imageUrl, quantity } = body as {
      name?: string;
      category?: string;
      productType?: "FURNITURE" | "RAW_MATERIAL";
      price?: number;
      description?: string;
      imageUrl?: string;
      quantity?: number;
    };

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json(
        { message: "A valid product name is required" },
        { status: 400 }
      );
    }

    const initialQuantity =
      typeof quantity === "number" && Number.isInteger(quantity) && quantity >= 0
        ? quantity
        : 0;

    const initialPrice =
      typeof price === "number" && price >= 0 ? Math.round(price) : 0;

    const finalCategory =
      productType === "RAW_MATERIAL" || isRawMaterialProduct({ category })
        ? "Raw Material"
        : "Furniture";

    const result = await db.orm.public.Product.create({
      ownerId,
      name: name.trim(),
      category: finalCategory,
      price: initialPrice,
      description: description?.trim() || null,
      imageUrl: imageUrl?.trim() || null,
      quantity: initialQuantity,
    });

    return NextResponse.json(
      { message: "Product created successfully", data: result },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create product error:", error);
    return NextResponse.json(
      { message: "Failed to create product" },
      { status: 500 }
    );
  }
}

// PUT /api/product - Update product details or adjust inventory stock (RBAC: OWNER, EMPLOYEE, ADMIN)
export async function PUT(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER"]);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const body = await req.json();
    const { id, name, category, price, description, imageUrl, quantity, adjustStock } = body as {
      id?: number;
      name?: string;
      category?: string;
      price?: number;
      description?: string;
      imageUrl?: string;
      quantity?: number;
      adjustStock?: number;
    };

    if (!id || !Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { message: "Valid product id is required" },
        { status: 400 }
      );
    }

    const existing = await db.orm.public.Product.where({ id, ownerId }).first();
    if (!existing) {
      return NextResponse.json(
        { message: "Product not found" },
        { status: 404 }
      );
    }

    const updatePayload: {
      name?: string;
      category?: string | null;
      price?: number | null;
      description?: string | null;
      imageUrl?: string | null;
      quantity?: number;
    } = {};

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length === 0) {
        return NextResponse.json(
          { message: "Product name cannot be empty" },
          { status: 400 }
        );
      }
      updatePayload.name = name.trim();
    }

    if (category !== undefined) {
      updatePayload.category = isRawMaterialProduct({ category })
        ? "Raw Material"
        : "Furniture";
    }

    if (price !== undefined) {
      updatePayload.price = typeof price === "number" && price >= 0 ? Math.round(price) : 0;
    }

    if (description !== undefined) {
      updatePayload.description = description?.trim() || null;
    }

    if (imageUrl !== undefined) {
      updatePayload.imageUrl = imageUrl?.trim() || null;
    }

    if (adjustStock !== undefined && Number.isInteger(adjustStock)) {
      const isRawMaterial = isRawMaterialProduct({ category: existing.category });

      if (!isRawMaterial && adjustStock < 0) {
        return NextResponse.json(
          {
            message:
              "Furniture product stock cannot be subtracted manually; deduction occurs automatically through customer orders.",
          },
          { status: 400 }
        );
      }

      const newStock = existing.quantity + adjustStock;
      if (newStock < 0) {
        return NextResponse.json(
          { message: `Cannot reduce stock below 0. Current stock: ${existing.quantity}` },
          { status: 400 }
        );
      }
      updatePayload.quantity = newStock;
    } else if (quantity !== undefined) {
      if (!Number.isInteger(quantity) || quantity < 0) {
        return NextResponse.json(
          { message: "Quantity must be a non-negative integer" },
          { status: 400 }
        );
      }
      updatePayload.quantity = quantity;
    }

    const updated = await db.orm.public.Product.where({ id }).update(updatePayload);

    return NextResponse.json({
      message: "Product updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("Update product error:", error);
    return NextResponse.json(
      { message: "Failed to update product" },
      { status: 500 }
    );
  }
}

// DELETE /api/product - Delete a product (RBAC: OWNER, ADMIN only)
export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER"]);
    if (auth.error) return auth.error;
    const ownerId = getWorkspaceOwnerId(auth.user);

    const body = await req.json().catch(() => ({}));
    const { searchParams } = new URL(req.url);
    const idParam = searchParams.get("id");
    const id = Number(body.id || idParam);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { message: "Valid product ID is required" },
        { status: 400 }
      );
    }

    const product = await db.orm.public.Product
      .where({ id, ownerId })
      .include("orderItems")
      .include("labourCharges")
      .first();

    if (!product) {
      return NextResponse.json(
        { message: "Product not found" },
        { status: 404 }
      );
    }

    const nonRateSheetCharges = product.labourCharges.filter(
      (c) => !isRateSheetCharge(c)
    );

    if (product.orderItems.length > 0 || nonRateSheetCharges.length > 0) {
      return NextResponse.json(
        {
          message:
            "Cannot delete product with existing customer orders or logged production work.",
        },
        { status: 400 }
      );
    }

    await db.transaction(async (tx) => {
      for (const rateRow of product.labourCharges) {
        await tx.orm.public.LabourCharge.where({ id: rateRow.id }).delete();
      }
      await tx.orm.public.Product.where({ id }).delete();
    });

    return NextResponse.json({
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("Delete product error:", error);
    return NextResponse.json(
      { message: "Failed to delete product" },
      { status: 500 }
    );
  }
}
