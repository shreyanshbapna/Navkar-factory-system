import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../src/prisma/db";
import { requireAuth } from "../../../src/lib/auth";

// GET /api/dashboard - Aggregate KPI metrics & recent activity (RBAC: OWNER, EMPLOYEE, ADMIN)
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER", "EMPLOYEE", "ADMIN"]);
    if (auth.error) return auth.error;

    const [users, products, orders, payments, labourCharges] = await Promise.all([
      db.orm.public.User.all(),
      db.orm.public.Product.all(),
      db.orm.public.Order.include("user").orderBy((o) => o.createdAt.desc()).all(),
      db.orm.public.Payment.include("user").orderBy((p) => p.paidAt.desc()).all(),
      db.orm.public.LabourCharge.include("labour").include("product").orderBy((c) => c.workDate.desc()).all(),
    ]);

    // Financial Metrics
    const nonCancelledOrders = orders.filter((o) => o.status !== "CANCELLED");
    const totalRevenue = nonCancelledOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const totalDueAmount = users.reduce((sum, u) => sum + (u.dueAmount > 0 ? u.dueAmount : 0), 0);
    const totalPayments = payments.reduce((sum, p) => sum + p.amount, 0);
    const totalLabourCharges = labourCharges.reduce((sum, c) => sum + c.chargeAmount, 0);

    // Inventory Metrics
    const totalStock = products.reduce((sum, p) => sum + p.quantity, 0);
    const lowStockProducts = products
      .filter((p) => p.quantity <= 10)
      .sort((a, b) => a.quantity - b.quantity);

    // Status breakdown
    const orderStatusCounts = {
      PENDING: orders.filter((o) => o.status === "PENDING").length,
      IN_PRODUCTION: orders.filter((o) => o.status === "IN_PRODUCTION").length,
      READY: orders.filter((o) => o.status === "READY").length,
      DELIVERED: orders.filter((o) => o.status === "DELIVERED").length,
      CANCELLED: orders.filter((o) => o.status === "CANCELLED").length,
    };

    const activeOrdersCount =
      orderStatusCounts.PENDING +
      orderStatusCounts.IN_PRODUCTION +
      orderStatusCounts.READY;

    // Top Debtors / Highest Due Customers
    const topDueCustomers = users
      .filter((u) => u.dueAmount > 0)
      .sort((a, b) => b.dueAmount - a.dueAmount)
      .slice(0, 5)
      .map((u) => ({
        id: u.id,
        name: u.name,
        phone: u.phone,
        role: u.role,
        dueAmount: u.dueAmount,
      }));

    return NextResponse.json({
      message: "Dashboard metrics retrieved successfully",
      data: {
        kpis: {
          totalRevenue,
          totalDueAmount,
          totalPayments,
          totalLabourCharges,
          totalProducts: products.length,
          totalStock,
          lowStockCount: lowStockProducts.length,
          totalOrders: orders.length,
          activeOrdersCount,
        },
        orderStatusCounts,
        recentOrders: orders.slice(0, 6).map((o) => ({
          id: o.id,
          userName: o.user?.name || "Unknown",
          userPhone: o.user?.phone || "",
          status: o.status,
          totalAmount: o.totalAmount,
          createdAt: o.createdAt,
        })),
        recentPayments: payments.slice(0, 6).map((p) => ({
          id: p.id,
          userName: p.user?.name || "Unknown",
          amount: p.amount,
          method: p.method,
          note: p.note,
          paidAt: p.paidAt,
        })),
        recentLabourCharges: labourCharges.slice(0, 6).map((c) => ({
          id: c.id,
          labourName: c.labour?.name || "Unknown",
          productName: c.product?.name || "Unknown",
          chargeAmount: c.chargeAmount,
          workDate: c.workDate,
        })),
        topDueCustomers,
        lowStockProducts: lowStockProducts.slice(0, 5).map((p) => ({
          id: p.id,
          name: p.name,
          quantity: p.quantity,
        })),
      },
    });
  } catch (error) {
    console.error("Get dashboard metrics error:", error);
    return NextResponse.json(
      { message: "Failed to retrieve dashboard metrics" },
      { status: 500 }
    );
  }
}
