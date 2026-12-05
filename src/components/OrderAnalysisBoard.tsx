"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { OrderAnalytics, User, Payment } from "../types";
import { isExpensePayment } from "../lib/paymentUtils";

const formatInr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

const formatCompactInr = (value: number) => {
  if (value === 0) return "₹0";
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${Math.round(value / 1000)}k`;
  return `₹${value}`;
};

export function OrderAnalysisBoard({
  users = [],
  payments = [],
}: {
  users?: User[];
  payments?: Payment[];
}) {
  const currentYear = new Date().getFullYear();
  const [analytics, setAnalytics] = useState<OrderAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [activeMonth, setActiveMonth] = useState<number | null>(null);

  const fetchAnalytics = useCallback(async (year: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/order/analytics?year=${year}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load analysis.");
      setAnalytics(json.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to load analysis.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics(selectedYear);
  }, [fetchAnalytics, selectedYear]);

  const { totalToCollect, buyersOwingCount, totalToPay, labourToPayCount } =
    useMemo(() => {
      const buyers = users.filter(
        (u) => u.role === "RETAILER" || u.role === "SHOPKEEPER"
      );
      const labour = users.filter((u) => u.role === "LABOUR");
      return {
        totalToCollect: buyers.reduce(
          (sum, u) => sum + (u.dueAmount > 0 ? u.dueAmount : 0),
          0
        ),
        buyersOwingCount: buyers.filter((u) => u.dueAmount > 0).length,
        totalToPay: labour.reduce(
          (sum, u) => sum + (u.dueAmount > 0 ? u.dueAmount : 0),
          0
        ),
        labourToPayCount: labour.filter((u) => u.dueAmount > 0).length,
      };
    }, [users]);

  const { totalSpent, expensesCount, monthlyExpenses } = useMemo(() => {
    let spent = 0;
    let count = 0;
    const byMonth = Array<number>(12).fill(0);

    for (const p of payments) {
      if (!isExpensePayment(p.note)) continue;
      spent += p.amount;
      count += 1;
      const d = new Date(p.paidAt);
      if (!isNaN(d.getTime()) && d.getFullYear() === selectedYear) {
        byMonth[d.getMonth()] += p.amount;
      }
    }

    return { totalSpent: spent, expensesCount: count, monthlyExpenses: byMonth };
  }, [payments, selectedYear]);

  if (loading && !analytics) {
    return (
      <div className="surface-card flex flex-col items-center justify-center py-20 gap-3">
        <div
          className="w-6 h-6 border-2 border-[#52B79B] border-t-transparent rounded-full animate-spin"
          aria-hidden="true"
        />
        <p className="text-sm text-[#8D8A82]">Loading analysis…</p>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="surface-card p-6 text-center space-y-3">
        <p className="text-sm font-medium text-[#F87171]">
          {error || "Unable to load analysis data."}
        </p>
        <button
          type="button"
          onClick={() => fetchAnalytics(selectedYear)}
          className="btn-primary px-4 py-2 text-xs font-medium cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const { thisMonth, fullYear } = analytics;
  const maxBar = Math.max(
    ...fullYear.monthlyBreakdown.map((m, i) =>
      Math.max(m.retailRevenue, m.shopkeeperRevenue, monthlyExpenses[i] || 0)
    ),
    0
  );
  const hasChartData = maxBar > 0;
  const scaleTop = Math.max(maxBar, 1000);

  const selectedMonthIdx =
    activeMonth !== null
      ? activeMonth
      : selectedYear === thisMonth.year
      ? thisMonth.monthIndex
      : 0;
  const inspectedMonth = fullYear.monthlyBreakdown[selectedMonthIdx];
  const inspectedExpense = monthlyExpenses[selectedMonthIdx] || 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F2EE]">
            Analysis Board
          </h1>
          <p className="text-xs sm:text-sm text-[#8D8A82] mt-1">
            Live balances, workshop expenditure, and sales performance.
          </p>
        </div>

        <div
          className="inline-flex items-center bg-[#16181C] border border-[#2B2F38] rounded-lg p-1 self-start sm:self-auto"
          role="group"
          aria-label="Select financial year"
        >
          {[currentYear - 1, currentYear, currentYear + 1].map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => {
                setSelectedYear(yr);
                setActiveMonth(null);
              }}
              aria-pressed={selectedYear === yr}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${
                selectedYear === yr
                  ? "bg-[#2B6E5C] text-white"
                  : "text-[#B8B5AD] hover:text-[#F3F2EE]"
              }`}
            >
              {yr}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Unified Balances & Expenditure Strip */}
      <div className="surface-card overflow-hidden grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#2B2F38]">
        <div className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-[#8D8A82]">
              <span className="w-2 h-2 rounded-full bg-[#52B79B]" aria-hidden="true" />
              Receivable from Customers
            </span>
            {buyersOwingCount > 0 && (
              <span className="text-[11px] font-medium text-[#52B79B] bg-[#172B25] px-2 py-0.5 rounded-full tabular-nums">
                {buyersOwingCount} {buyersOwingCount === 1 ? "party" : "parties"}
              </span>
            )}
          </div>
          <p
            className={`text-2xl sm:text-3xl font-heading font-bold tabular-nums mt-2.5 ${
              totalToCollect > 0 ? "text-[#52B79B]" : "text-[#F3F2EE]"
            }`}
          >
            {totalToCollect > 0 ? `+ ${formatInr(totalToCollect)}` : formatInr(0)}
          </p>
        </div>

        <div className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-[#8D8A82]">
              <span className="w-2 h-2 rounded-full bg-[#FBBF24]" aria-hidden="true" />
              Payable to Craftsmen
            </span>
            {labourToPayCount > 0 && (
              <span className="text-[11px] font-medium text-[#FBBF24] bg-[#2B2113] px-2 py-0.5 rounded-full tabular-nums">
                {labourToPayCount} {labourToPayCount === 1 ? "craftsman" : "craftsmen"}
              </span>
            )}
          </div>
          <p
            className={`text-2xl sm:text-3xl font-heading font-bold tabular-nums mt-2.5 ${
              totalToPay > 0 ? "text-[#FBBF24]" : "text-[#F3F2EE]"
            }`}
          >
            {totalToPay > 0 ? `- ${formatInr(totalToPay)}` : formatInr(0)}
          </p>
        </div>

        <div className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-[#8D8A82]">
              <span className="w-2 h-2 rounded-full bg-[#F87171]" aria-hidden="true" />
              Total Expenditure
            </span>
            {expensesCount > 0 && (
              <span className="text-[11px] font-medium text-[#F87171] bg-[#2C1618] px-2 py-0.5 rounded-full tabular-nums">
                {expensesCount} {expensesCount === 1 ? "entry" : "entries"}
              </span>
            )}
          </div>
          <p
            className={`text-2xl sm:text-3xl font-heading font-bold tabular-nums mt-2.5 ${
              totalSpent > 0 ? "text-[#F87171]" : "text-[#F3F2EE]"
            }`}
          >
            {totalSpent > 0 ? `- ${formatInr(totalSpent)}` : formatInr(0)}
          </p>
        </div>
      </div>

      {/* 2. Monthly & Annual Revenue Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="surface-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-[#8D8A82]">
                This Month &middot; {thisMonth.monthName}
              </span>
              <p className="text-3xl font-heading font-bold text-[#F3F2EE] tabular-nums mt-1.5">
                {formatInr(thisMonth.totalRevenue)}
              </p>
            </div>
            {thisMonth.totalOrdersCount > 0 && (
              <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#172B25] text-[#52B79B] tabular-nums">
                {thisMonth.totalOrdersCount}{" "}
                {thisMonth.totalOrdersCount === 1 ? "order" : "orders"}
              </span>
            )}
          </div>

          {thisMonth.totalRevenue > 0 ? (
            <div className="space-y-2.5 pt-3 border-t border-[#2B2F38]">
              <div className="h-2 w-full rounded-full bg-[#252931] overflow-hidden flex">
                {thisMonth.retail.percentage > 0 && (
                  <div
                    style={{ width: `${thisMonth.retail.percentage}%` }}
                    className="bg-[#2B6E5C]"
                  />
                )}
                {thisMonth.shopkeeper.percentage > 0 && (
                  <div
                    style={{ width: `${thisMonth.shopkeeper.percentage}%` }}
                    className="bg-[#D97706]"
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-[#B8B5AD]">
                {thisMonth.retail.revenue > 0 && (
                  <span>
                    Retail:{" "}
                    <strong className="text-[#F3F2EE]">
                      {formatInr(thisMonth.retail.revenue)}
                    </strong>{" "}
                    <span className="text-[#8D8A82]">
                      ({thisMonth.retail.percentage}%)
                    </span>
                  </span>
                )}
                {thisMonth.shopkeeper.revenue > 0 && (
                  <span>
                    Shopkeepers:{" "}
                    <strong className="text-[#F3F2EE]">
                      {formatInr(thisMonth.shopkeeper.revenue)}
                    </strong>{" "}
                    <span className="text-[#8D8A82]">
                      ({thisMonth.shopkeeper.percentage}%)
                    </span>
                  </span>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#8D8A82] pt-3 border-t border-[#2B2F38]">
              No orders recorded this month yet.
            </p>
          )}
        </section>

        <section className="surface-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-[#8D8A82]">
                Annual Revenue &middot; FY {selectedYear}
              </span>
              <p className="text-3xl font-heading font-bold text-[#52B79B] tabular-nums mt-1.5">
                {formatInr(fullYear.totalYearRevenue)}
              </p>
            </div>
            {fullYear.bestMonth.revenue > 0 && (
              <span className="text-xs text-[#8D8A82] tabular-nums">
                Peak: <strong className="text-[#F3F2EE]">{fullYear.bestMonth.monthName}</strong>
              </span>
            )}
          </div>

          {fullYear.totalYearOrdersCount > 0 ? (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-[#2B2F38] text-xs text-[#B8B5AD] tabular-nums">
              <span>
                Orders:{" "}
                <strong className="text-[#F3F2EE]">
                  {fullYear.totalYearOrdersCount}
                </strong>
              </span>
              {fullYear.totalYearUnitsSold > 0 && (
                <span>
                  Units Sold:{" "}
                  <strong className="text-[#F3F2EE]">
                    {fullYear.totalYearUnitsSold} pcs
                  </strong>
                </span>
              )}
              {(fullYear.retail.percentage > 0 ||
                fullYear.shopkeeper.percentage > 0) && (
                <span>
                  Split:{" "}
                  <strong className="text-[#F3F2EE]">
                    {fullYear.retail.percentage}% Retail /{" "}
                    {fullYear.shopkeeper.percentage}% Wholesale
                  </strong>
                </span>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#8D8A82] pt-3 border-t border-[#2B2F38]">
              No sales recorded for {selectedYear} yet.
            </p>
          )}
        </section>
      </div>

      {/* 3. Monthly Trend */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#F3F2EE]">
            Monthly Trend ({selectedYear})
          </h2>
          <div className="flex items-center gap-4 text-xs text-[#B8B5AD]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#2B6E5C]" aria-hidden="true" />
              Retail
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#D97706]" aria-hidden="true" />
              Wholesale
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F87171]" aria-hidden="true" />
              Expense
            </span>
          </div>
        </div>

        {hasChartData ? (
          <>
            <div className="relative pt-2">
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-2 bottom-7 flex flex-col justify-between pointer-events-none"
              >
                {[1, 0.5, 0].map((ratio) => (
                  <div
                    key={ratio}
                    className="w-full border-b border-dashed border-[#2B2F38]/70 flex items-end"
                  >
                    <span className="text-[10px] text-[#8D8A82] tabular-nums pr-2 -translate-y-1 bg-[#16181C]">
                      {formatCompactInr(Math.round(scaleTop * ratio))}
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-12 gap-1 sm:gap-2 h-44 items-end pl-10 relative z-10">
                {fullYear.monthlyBreakdown.map((m, idx) => {
                  const retailH = Math.round((m.retailRevenue / scaleTop) * 132);
                  const shopH = Math.round((m.shopkeeperRevenue / scaleTop) * 132);
                  const expH = Math.round(
                    ((monthlyExpenses[idx] || 0) / scaleTop) * 132
                  );
                  const isActive = selectedMonthIdx === m.monthIndex;

                  return (
                    <button
                      key={m.monthIndex}
                      type="button"
                      onMouseEnter={() => setActiveMonth(m.monthIndex)}
                      onClick={() => setActiveMonth(m.monthIndex)}
                      className="group flex flex-col items-center h-full justify-end py-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] rounded-md"
                    >
                      <div className="w-full flex items-end justify-center gap-1 h-36">
                        {m.retailRevenue > 0 && (
                          <div
                            style={{ height: `${Math.max(retailH, 6)}px` }}
                            className={`w-2 sm:w-2.5 bg-[#2B6E5C] rounded-t transition-opacity ${
                              isActive ? "opacity-100" : "opacity-80 group-hover:opacity-100"
                            }`}
                          />
                        )}
                        {m.shopkeeperRevenue > 0 && (
                          <div
                            style={{ height: `${Math.max(shopH, 6)}px` }}
                            className={`w-2 sm:w-2.5 bg-[#D97706] rounded-t transition-opacity ${
                              isActive ? "opacity-100" : "opacity-80 group-hover:opacity-100"
                            }`}
                          />
                        )}
                        {(monthlyExpenses[idx] || 0) > 0 && (
                          <div
                            style={{ height: `${Math.max(expH, 6)}px` }}
                            className={`w-2 sm:w-2.5 bg-[#F87171] rounded-t transition-opacity ${
                              isActive ? "opacity-100" : "opacity-80 group-hover:opacity-100"
                            }`}
                          />
                        )}
                      </div>
                      <span
                        className={`text-[11px] mt-2 px-1.5 py-0.5 rounded transition-colors ${
                          isActive
                            ? "font-semibold text-[#52B79B] bg-[#172B25]"
                            : "text-[#8D8A82] group-hover:text-[#F3F2EE]"
                        }`}
                      >
                        {m.monthName.slice(0, 3)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {inspectedMonth && (
              <div className="px-4 py-2.5 rounded-lg bg-[#1E2127] border border-[#2B2F38] flex flex-wrap items-center justify-between gap-2 text-xs text-[#B8B5AD] tabular-nums">
                <span className="font-semibold text-[#F3F2EE]">
                  {inspectedMonth.fullMonthName} {selectedYear}
                </span>
                <div className="flex flex-wrap items-center gap-4">
                  <span>
                    Retail:{" "}
                    <strong className="text-[#52B79B]">
                      {formatInr(inspectedMonth.retailRevenue)}
                    </strong>
                  </span>
                  <span>
                    Wholesale:{" "}
                    <strong className="text-[#FBBF24]">
                      {formatInr(inspectedMonth.shopkeeperRevenue)}
                    </strong>
                  </span>
                  <span>
                    Expense:{" "}
                    <strong className="text-[#F87171]">
                      {formatInr(inspectedExpense)}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-lg bg-[#1E2127]/60 border border-dashed border-[#2B2F38] px-4 py-10 text-center">
            <p className="text-sm font-medium text-[#F3F2EE]">
              No activity recorded in {selectedYear} yet
            </p>
            <p className="text-xs text-[#8D8A82] mt-1">
              Create orders or log workshop expenses to view monthly trends here.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
