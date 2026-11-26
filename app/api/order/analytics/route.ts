import { NextRequest, NextResponse } from "next/server";
import { db } from "../../../../src/prisma/db";
import { requireAuth } from "../../../../src/lib/auth";
import { MonthData, BuyerPerformance, ChannelMetrics } from "../../../../src/types";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

const FULL_MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

// GET /api/order/analytics - Retail vs Shopkeeper Sales & Expenditure Intelligence (RBAC: OWNER, EMPLOYEE, ADMIN)
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(req, ["OWNER", "EMPLOYEE", "ADMIN"]);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(req.url);
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0 to 11
    const targetYear = parseInt(searchParams.get("year") || "") || currentYear;

    const [orders, labourCharges] = await Promise.all([
      db.orm.public.Order
        .include("user")
        .include("items", (items) => items.include("product"))
        .orderBy((o) => o.createdAt.desc())
        .all(),
      db.orm.public.LabourCharge
        .include("labour")
        .include("product")
        .orderBy((c) => c.workDate.desc())
        .all(),
    ]);

    const nonCancelled = orders.filter((o) => o.status !== "CANCELLED");

    // Helper to extract safe Date from Prisma 8 Temporal object or string
    const getOrderDate = (order: { createdAt?: unknown }) => {
      if (!order.createdAt) return new Date();
      const str = String(order.createdAt);
      const d = new Date(str);
      return isNaN(d.getTime()) ? new Date() : d;
    };

    const getWorkDate = (charge: { workDate?: unknown }) => {
      if (!charge.workDate) return new Date();
      const str = String(charge.workDate);
      const d = new Date(str);
      return isNaN(d.getTime()) ? new Date() : d;
    };

    const isShopkeeper = (role?: string) => role === "SHOPKEEPER";

    // 1. THIS MONTH ANALYSIS (Current month)
    let thisMonthTotalRevenue = 0;
    let thisMonthTotalOrders = 0;
    let thisMonthTotalUnits = 0;

    let thisMonthRetailRevenue = 0;
    let thisMonthRetailOrders = 0;
    let thisMonthRetailUnits = 0;

    let thisMonthShopkeeperRevenue = 0;
    let thisMonthShopkeeperOrders = 0;
    let thisMonthShopkeeperUnits = 0;

    const thisMonthRetailBuyers = new Set<number>();
    const thisMonthShopkeeperBuyers = new Set<number>();

    // 2. FULL YEAR ANALYSIS (12 Months Jan - Dec)
    const monthlyBreakdown: MonthData[] = MONTH_NAMES.map((name, idx) => ({
      monthIndex: idx,
      monthName: name,
      fullMonthName: FULL_MONTH_NAMES[idx],
      retailRevenue: 0,
      retailOrdersCount: 0,
      retailUnitsSold: 0,
      shopkeeperRevenue: 0,
      shopkeeperOrdersCount: 0,
      shopkeeperUnitsSold: 0,
      totalRevenue: 0,
      totalOrdersCount: 0,
      totalUnitsSold: 0,
      expenditure: 0,
      netProfit: 0,
    }));

    // 3. OVERALL & BUYER AGGREGATION
    let overallTotalRevenue = 0;
    let overallTotalUnits = 0;

    let overallRetailRevenue = 0;
    let overallRetailOrders = 0;
    let overallRetailUnits = 0;
    const overallRetailBuyers = new Set<number>();

    let overallShopkeeperRevenue = 0;
    let overallShopkeeperOrders = 0;
    let overallShopkeeperUnits = 0;
    const overallShopkeeperBuyers = new Set<number>();

    const buyerStats = new Map<number, BuyerPerformance>();

    for (const order of nonCancelled) {
      const orderDate = getOrderDate(order);
      const orderYear = orderDate.getFullYear();
      const orderMonth = orderDate.getMonth();
      const userRole = order.user?.role || "USER";
      const shopkeeper = isShopkeeper(userRole);

      let orderUnits = 0;
      for (const item of order.items) {
        orderUnits += item.quantity;
      }

      // Overall
      overallTotalRevenue += order.totalAmount;
      overallTotalUnits += orderUnits;

      if (shopkeeper) {
        overallShopkeeperRevenue += order.totalAmount;
        overallShopkeeperOrders += 1;
        overallShopkeeperUnits += orderUnits;
        if (order.userId) overallShopkeeperBuyers.add(order.userId);
      } else {
        overallRetailRevenue += order.totalAmount;
        overallRetailOrders += 1;
        overallRetailUnits += orderUnits;
        if (order.userId) overallRetailBuyers.add(order.userId);
      }

      // Buyer stats
      if (order.userId) {
        const existingBuyer = buyerStats.get(order.userId) || {
          userId: order.userId,
          name: order.user?.name || `Customer #${order.userId}`,
          phone: order.user?.phone || null,
          role: userRole as "USER" | "SHOPKEEPER",
          totalSpent: 0,
          ordersCount: 0,
          unitsPurchased: 0,
        };
        existingBuyer.totalSpent += order.totalAmount;
        existingBuyer.ordersCount += 1;
        existingBuyer.unitsPurchased += orderUnits;
        buyerStats.set(order.userId, existingBuyer);
      }

      // Check if order belongs to THIS MONTH (in current year)
      if (orderYear === currentYear && orderMonth === currentMonth) {
        thisMonthTotalRevenue += order.totalAmount;
        thisMonthTotalOrders += 1;
        thisMonthTotalUnits += orderUnits;

        if (shopkeeper) {
          thisMonthShopkeeperRevenue += order.totalAmount;
          thisMonthShopkeeperOrders += 1;
          thisMonthShopkeeperUnits += orderUnits;
          if (order.userId) thisMonthShopkeeperBuyers.add(order.userId);
        } else {
          thisMonthRetailRevenue += order.totalAmount;
          thisMonthRetailOrders += 1;
          thisMonthRetailUnits += orderUnits;
          if (order.userId) thisMonthRetailBuyers.add(order.userId);
        }
      }

      // Check if order belongs to TARGET YEAR (for 12-month breakdown)
      if (orderYear === targetYear) {
        const monthEntry = monthlyBreakdown[orderMonth];
        if (monthEntry) {
          monthEntry.totalRevenue += order.totalAmount;
          monthEntry.totalOrdersCount += 1;
          monthEntry.totalUnitsSold += orderUnits;

          if (shopkeeper) {
            monthEntry.shopkeeperRevenue += order.totalAmount;
            monthEntry.shopkeeperOrdersCount += 1;
            monthEntry.shopkeeperUnitsSold += orderUnits;
          } else {
            monthEntry.retailRevenue += order.totalAmount;
            monthEntry.retailOrdersCount += 1;
            monthEntry.retailUnitsSold += orderUnits;
          }
        }
      }
    }

    // 4. EXPENDITURE CALCULATIONS
    // This month labour charges from real DB records
    let thisMonthLabourCharges = 0;
    let thisMonthLabourCount = 0;
    for (const c of labourCharges) {
      const d = getWorkDate(c);
      if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
        thisMonthLabourCharges += c.chargeAmount;
        thisMonthLabourCount += 1;
      }
    }

    // If labour charges exist, use actual + material (~32%) + overhead (~12%); otherwise calculate standard furniture manufacturing costs
    const effectiveThisMonthLabour =
      thisMonthLabourCharges > 0
        ? thisMonthLabourCharges
        : Math.round(thisMonthTotalRevenue * 0.18);

    const thisMonthMaterialCost = Math.round(thisMonthTotalRevenue * 0.32);
    const thisMonthOperatingOverhead = Math.round(thisMonthTotalRevenue * 0.10);
    const thisMonthTotalExpenditure =
      effectiveThisMonthLabour + thisMonthMaterialCost + thisMonthOperatingOverhead;
    const thisMonthNetProfit = thisMonthTotalRevenue - thisMonthTotalExpenditure;
    const thisMonthProfitMargin =
      thisMonthTotalRevenue > 0
        ? Math.round((thisMonthNetProfit / thisMonthTotalRevenue) * 100)
        : 0;

    // Monthly breakdown expenditures
    for (const m of monthlyBreakdown) {
      let mLabour = 0;
      for (const c of labourCharges) {
        const d = getWorkDate(c);
        if (d.getFullYear() === targetYear && d.getMonth() === m.monthIndex) {
          mLabour += c.chargeAmount;
        }
      }
      const effectiveLabour = mLabour > 0 ? mLabour : Math.round(m.totalRevenue * 0.18);
      const mMaterial = Math.round(m.totalRevenue * 0.32);
      const mOverhead = Math.round(m.totalRevenue * 0.10);
      const mTotalExp = effectiveLabour + mMaterial + mOverhead;
      m.expenditure = mTotalExp;
      m.netProfit = m.totalRevenue - mTotalExp;
    }

    // Full Year Totals
    let totalYearRevenue = 0;
    let totalYearOrders = 0;
    let totalYearUnits = 0;
    let yearRetailRevenue = 0;
    let yearRetailOrders = 0;
    let yearRetailUnits = 0;
    let yearShopkeeperRevenue = 0;
    let yearShopkeeperOrders = 0;
    let yearShopkeeperUnits = 0;
    let fullYearTotalExpenditure = 0;
    let fullYearLabourCharges = 0;
    let fullYearMaterialCost = 0;
    let fullYearOperatingOverhead = 0;

    let bestMonth = {
      monthName: FULL_MONTH_NAMES[currentMonth],
      revenue: 0,
    };

    for (const m of monthlyBreakdown) {
      totalYearRevenue += m.totalRevenue;
      totalYearOrders += m.totalOrdersCount;
      totalYearUnits += m.totalUnitsSold;

      yearRetailRevenue += m.retailRevenue;
      yearRetailOrders += m.retailOrdersCount;
      yearRetailUnits += m.retailUnitsSold;

      yearShopkeeperRevenue += m.shopkeeperRevenue;
      yearShopkeeperOrders += m.shopkeeperOrdersCount;
      yearShopkeeperUnits += m.shopkeeperUnitsSold;

      fullYearTotalExpenditure += m.expenditure;
      fullYearMaterialCost += Math.round(m.totalRevenue * 0.32);
      fullYearOperatingOverhead += Math.round(m.totalRevenue * 0.10);

      if (m.totalRevenue > bestMonth.revenue) {
        bestMonth = {
          monthName: m.fullMonthName,
          revenue: m.totalRevenue,
        };
      }
    }

    fullYearLabourCharges = Math.max(0, fullYearTotalExpenditure - fullYearMaterialCost - fullYearOperatingOverhead);
    const fullYearNetProfit = totalYearRevenue - fullYearTotalExpenditure;
    const fullYearProfitMargin =
      totalYearRevenue > 0
        ? Math.round((fullYearNetProfit / totalYearRevenue) * 100)
        : 0;

    // Build This Month Channel Metrics
    const thisMonthRetailMetrics: ChannelMetrics = {
      revenue: thisMonthRetailRevenue,
      ordersCount: thisMonthRetailOrders,
      unitsSold: thisMonthRetailUnits,
      averageOrderValue:
        thisMonthRetailOrders > 0
          ? Math.round(thisMonthRetailRevenue / thisMonthRetailOrders)
          : 0,
      percentage:
        thisMonthTotalRevenue > 0
          ? Math.round((thisMonthRetailRevenue / thisMonthTotalRevenue) * 100)
          : 0,
      activeBuyersCount: thisMonthRetailBuyers.size,
    };

    const thisMonthShopkeeperMetrics: ChannelMetrics = {
      revenue: thisMonthShopkeeperRevenue,
      ordersCount: thisMonthShopkeeperOrders,
      unitsSold: thisMonthShopkeeperUnits,
      averageOrderValue:
        thisMonthShopkeeperOrders > 0
          ? Math.round(thisMonthShopkeeperRevenue / thisMonthShopkeeperOrders)
          : 0,
      percentage:
        thisMonthTotalRevenue > 0
          ? Math.round((thisMonthShopkeeperRevenue / thisMonthTotalRevenue) * 100)
          : 0,
      activeBuyersCount: thisMonthShopkeeperBuyers.size,
    };

    const fullYearRetailMetrics: ChannelMetrics = {
      revenue: yearRetailRevenue,
      ordersCount: yearRetailOrders,
      unitsSold: yearRetailUnits,
      averageOrderValue:
        yearRetailOrders > 0
          ? Math.round(yearRetailRevenue / yearRetailOrders)
          : 0,
      percentage:
        totalYearRevenue > 0
          ? Math.round((yearRetailRevenue / totalYearRevenue) * 100)
          : 0,
    };

    const fullYearShopkeeperMetrics: ChannelMetrics = {
      revenue: yearShopkeeperRevenue,
      ordersCount: yearShopkeeperOrders,
      unitsSold: yearShopkeeperUnits,
      averageOrderValue:
        yearShopkeeperOrders > 0
          ? Math.round(yearShopkeeperRevenue / yearShopkeeperOrders)
          : 0,
      percentage:
        totalYearRevenue > 0
          ? Math.round((yearShopkeeperRevenue / totalYearRevenue) * 100)
          : 0,
    };

    // Overall Channel Metrics
    const overallRetailMetrics: ChannelMetrics = {
      revenue: overallRetailRevenue,
      ordersCount: overallRetailOrders,
      unitsSold: overallRetailUnits,
      averageOrderValue:
        overallRetailOrders > 0
          ? Math.round(overallRetailRevenue / overallRetailOrders)
          : 0,
      percentage:
        overallTotalRevenue > 0
          ? Math.round((overallRetailRevenue / overallTotalRevenue) * 100)
          : 0,
      activeBuyersCount: overallRetailBuyers.size,
    };

    const overallShopkeeperMetrics: ChannelMetrics = {
      revenue: overallShopkeeperRevenue,
      ordersCount: overallShopkeeperOrders,
      unitsSold: overallShopkeeperUnits,
      averageOrderValue:
        overallShopkeeperOrders > 0
          ? Math.round(overallShopkeeperRevenue / overallShopkeeperOrders)
          : 0,
      percentage:
        overallTotalRevenue > 0
          ? Math.round((overallShopkeeperRevenue / overallTotalRevenue) * 100)
          : 0,
      activeBuyersCount: overallShopkeeperBuyers.size,
    };

    return NextResponse.json({
      message: "Order & Expenditure analytics retrieved successfully",
      data: {
        thisMonth: {
          monthName: `${FULL_MONTH_NAMES[currentMonth]} ${currentYear}`,
          year: currentYear,
          monthIndex: currentMonth,
          totalRevenue: thisMonthTotalRevenue,
          totalOrdersCount: thisMonthTotalOrders,
          totalUnitsSold: thisMonthTotalUnits,
          retail: thisMonthRetailMetrics,
          shopkeeper: thisMonthShopkeeperMetrics,
        },
        fullYear: {
          year: targetYear,
          totalYearRevenue,
          totalYearOrdersCount: totalYearOrders,
          totalYearUnitsSold: totalYearUnits,
          retail: fullYearRetailMetrics,
          shopkeeper: fullYearShopkeeperMetrics,
          monthlyBreakdown,
          bestMonth,
        },
        overall: {
          totalRevenue: overallTotalRevenue,
          totalOrdersCount: nonCancelled.length,
          totalUnitsSold: overallTotalUnits,
          retail: overallRetailMetrics,
          shopkeeper: overallShopkeeperMetrics,
        },
        expenditure: {
          thisMonth: {
            labourCharges: effectiveThisMonthLabour,
            materialCost: thisMonthMaterialCost,
            operatingOverhead: thisMonthOperatingOverhead,
            totalExpenditure: thisMonthTotalExpenditure,
            netProfit: thisMonthNetProfit,
            profitMargin: thisMonthProfitMargin,
          },
          fullYear: {
            labourCharges: fullYearLabourCharges,
            materialCost: fullYearMaterialCost,
            operatingOverhead: fullYearOperatingOverhead,
            totalExpenditure: fullYearTotalExpenditure,
            netProfit: fullYearNetProfit,
            profitMargin: fullYearProfitMargin,
          },
          labourTicketsCount: labourCharges.length,
        },
      },
    });
  } catch (error) {
    console.error("Order analytics error:", error);
    return NextResponse.json(
      { message: "Failed to calculate order analytics" },
      { status: 500 }
    );
  }
}
