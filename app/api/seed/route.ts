import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";
import { hashPassword, requireAuth } from "../../../src/lib/auth";

export async function POST(req: NextRequest) {
  try {
    if (process.env.NODE_ENV === "production") {
      const auth = await requireAuth(req, ["OWNER", "ADMIN"]);
      if (auth.error) return auth.error;
    }

    // 1. Ensure or update Owner, Employee, and User accounts
    const ownerPass = hashPassword("owner123");
    const empPass = hashPassword("employee123");
    const userPass = hashPassword("user123");

    let owner = await db.orm.public.User.where({ email: "owner@furnish.com" }).first();
    if (!owner) {
      owner = await db.orm.public.User.create({
        name: "Pooja Agarwal (Furniture Studio Owner)",
        email: "owner@furnish.com",
        phone: "9900000001",
        role: "OWNER",
        address: "100 Grand Boulevard, Design District",
        password: ownerPass,
        dueAmount: 0,
      });
    }

    let employee = await db.orm.public.User.where({ email: "employee@furnish.com" }).first();
    if (!employee) {
      employee = await db.orm.public.User.create({
        name: "Rajesh Verma (Production & Floor Manager)",
        email: "employee@furnish.com",
        phone: "9900000002",
        role: "EMPLOYEE",
        address: "Workshop Bay 4, Industrial Area",
        password: empPass,
        dueAmount: 0,
      });
    }

    let customer = await db.orm.public.User.where({ email: "user@furnish.com" }).first();
    if (!customer) {
      customer = await db.orm.public.User.create({
        name: "Aakash Sharma",
        email: "user@furnish.com",
        phone: "9900000003",
        role: "USER",
        address: "Flat 402, Green Meadows, Sector 45",
        password: userPass,
        dueAmount: 0,
      });
    }

    // 2. Seed High-End Furniture Products
    const furnitureItems = [
      {
        name: "Royal Chesterfield 3-Seater Velvet Sofa",
        category: "Living Room",
        price: 42500,
        description:
          "Deep button-tufted craftsmanship, premium velvet upholstery, high-resilience foam, handcrafted solid teakwood frame.",
        imageUrl:
          "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80",
        quantity: 14,
      },
      {
        name: "Scandinavian Oak 6-Seater Dining Table",
        category: "Dining",
        price: 36900,
        description:
          "Solid natural white oak wood, beveled edges, weather-resistant matte lacquer, includes 6 ergonomic dining chairs.",
        imageUrl:
          "https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=800&q=80",
        quantity: 8,
      },
      {
        name: "Ergonomic High-Back Executive Mesh Chair",
        category: "Office",
        price: 15400,
        description:
          "Adjustable 3D armrests, dynamic lumbar support, breathable German mesh, heavy-duty pneumatic gas lift class 4.",
        imageUrl:
          "https://images.unsplash.com/photo-1580481077195-c3c1266e74b3?auto=format&fit=crop&w=800&q=80",
        quantity: 26,
      },
      {
        name: "King-Size Sheesham Wood Floating Platform Bed",
        category: "Bedroom",
        price: 44000,
        description:
          "Handcrafted seasoned Sheesham hardwood, acoustic slat foundation, cushioned headboard with dual integrated warm LED sconces.",
        imageUrl:
          "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80",
        quantity: 6,
      },
      {
        name: "Minimalist Walnut Geometric Bookshelf Unit",
        category: "Storage",
        price: 18500,
        description:
          "5-tier architectural shelving, walnut veneer over engineered solid core, anti-tipping hardware included.",
        imageUrl:
          "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=80",
        quantity: 16,
      },
      {
        name: "Italian Carrara Marble Mid-Century Coffee Table",
        category: "Living Room",
        price: 21000,
        description:
          "Authentic polished Carrara marble top with brass electroplated hairpin steel legs, stain-resistant nano coating.",
        imageUrl:
          "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=800&q=80",
        quantity: 18,
      },
      {
        name: "Motorized Dual-Motor Height Adjustable Desk",
        category: "Office",
        price: 28500,
        description:
          "Solid rubberwood top, ultra-quiet dual motors, 4 memory height presets, integrated cable management tray.",
        imageUrl:
          "https://images.unsplash.com/photo-1595515106969-1ce29566ff1c?auto=format&fit=crop&w=800&q=80",
        quantity: 11,
      },
      {
        name: "Solid Teak 3-Door Wardrobe with Full Mirror",
        category: "Bedroom",
        price: 34500,
        description:
          "Spacious dual-level hanger rods, 4 velvet-lined organizer drawers, soft-close hydraulic German hinges.",
        imageUrl:
          "https://images.unsplash.com/photo-1558997519-83ea9252def8?auto=format&fit=crop&w=800&q=80",
        quantity: 4,
      },
    ];

    for (const item of furnitureItems) {
      const existing = await db.orm.public.Product.where({ name: item.name }).first();
      if (!existing) {
        await db.orm.public.Product.create(item);
      } else {
        await db.orm.public.Product.where({ id: existing.id }).update({
          category: item.category,
          price: item.price,
          description: item.description,
          imageUrl: item.imageUrl,
          quantity: item.quantity,
        });
      }
    }

    // 3. Create Sample Furniture Orders if none exist
    const sofa = await db.orm.public.Product.where({ name: "Royal Chesterfield 3-Seater Velvet Sofa" }).first();
    const desk = await db.orm.public.Product.where({ name: "Motorized Dual-Motor Height Adjustable Desk" }).first();
    const chair = await db.orm.public.Product.where({ name: "Ergonomic High-Back Executive Mesh Chair" }).first();

    if (sofa && desk && chair && customer) {
      const existingOrder = await db.orm.public.Order.where({ userId: customer.id }).first();
      if (!existingOrder) {
        const o1 = await db.orm.public.Order.create({
          userId: customer.id,
          status: "DELIVERED",
          totalAmount: 42500,
          shippingAddress: "Flat 402, Green Meadows, Sector 45",
          paymentMethod: "UPI",
        });
        await db.orm.public.OrderItem.create({
          orderId: o1.id,
          productId: sofa.id,
          quantity: 1,
          unitPrice: 42500,
        });

        const o2 = await db.orm.public.Order.create({
          userId: customer.id,
          status: "IN_PRODUCTION",
          totalAmount: 43900,
          shippingAddress: "Flat 402, Green Meadows, Sector 45",
          paymentMethod: "CARD",
        });
        await db.orm.public.OrderItem.create({
          orderId: o2.id,
          productId: desk.id,
          quantity: 1,
          unitPrice: 28500,
        });
        await db.orm.public.OrderItem.create({
          orderId: o2.id,
          productId: chair.id,
          quantity: 1,
          unitPrice: 15400,
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: "Database seeded successfully with furniture catalogue, accounts, and sample orders.",
    });
  } catch (error) {
    console.error("Seed error:", error);
    return NextResponse.json(
      { error: "Internal Server Error", message: (error as Error).message },
      { status: 500 }
    );
  }
}
