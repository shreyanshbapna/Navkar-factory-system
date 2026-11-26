"use client";

import React, { useState, useEffect, useCallback } from "react";
import { OrderAnalytics } from "../types";
import { TrendingUpIcon } from "./icons";

const formatInr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

export function OrderAnalysisBoard() {
  const [analytics, setAnalytics] = useState<OrderAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [activeMonth, setActiveMonth] = useState<number | null>(null);

  const fetchAnalytics = useCallback(async (year: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/order/analytics?year=${year}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load sales summary.");
      setAnalytics(json.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to load sales summary.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics(selectedYear);
  }, [fetchAnalytics, selectedYear]);

  if (loading && !analytics) {
    return (
      <div className="surface-card flex flex-col items-center justify-center py-24 gap-3">
        <div
          className="w-6 h-6 border-2 border-[#52B79B] border-t-transparent rounded-full animate-spin"
          aria-hidden="true"
        />
        <p className="text-sm text-[#8D8A82]">Loading sales summary…</p>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="surface-card p-8 text-center space-y-3">
        <p className="text-sm font-medium text-[#F87171]">
          {error || "Unable to load sales data."}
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
  const maxMonthlyRevenue = Math.max(
    ...fullYear.monthlyBreakdown.map((m) =>
      Math.max(m.retailRevenue, m.shopkeeperRevenue, m.totalRevenue)
    ),
    1000
  );

  const inspectedMonth =
    activeMonth !== null
      ? fullYear.monthlyBreakdown.find((x) => x.monthIndex === activeMonth) || null
      : null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#52B79B] mb-1">
            <TrendingUpIcon className="w-4 h-4" />
            <span>Sales Overview</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F2EE]">
            Analysis Board
          </h1>
          <p className="text-sm text-[#8D8A82] mt-1">
            Monthly and annual revenue across retail customers and wholesale shopkeepers.
          </p>
        </div>

        <div
          className="inline-flex items-center bg-[#16181C] border border-[#2B2F38] rounded-lg p-1 self-start sm:self-auto"
          role="group"
          aria-label="Select financial year"
        >
          {[2025, 2026, 2027].map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setSelectedYear(yr)}
              aria-pressed={selectedYear === yr}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${
                selectedYear === yr
                  ? "bg-[#2B6E5C] text-white"
                  : "text-[#B8B5AD] hover:text-[#F3F2EE] hover:bg-[#252931]"
              }`}
            >
              {yr}
            </button>
          ))}
        </div>
      </div>

      {/* Asymmetric Editorial KPI Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Featured Left Panel: This Month + Channel Split */}
        <section className="lg:col-span-7 surface-card p-6 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#8D8A82]">
                This Month ({thisMonth.monthName})
              </p>
              <p className="text-3xl sm:text-4xl font-heading font-bold text-[#F3F2EE] tabular-nums mt-1.5">
                {formatInr(thisMonth.totalRevenue)}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#172B25] text-[#52B79B] whitespace-nowrap">
              {thisMonth.totalOrdersCount} {thisMonth.totalOrdersCount === 1 ? "order" : "orders"}
            </span>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#2B2F38]">
            {/* Visual Split Bar */}
            <div className="h-2.5 w-full rounded-full bg-[#252931] overflow-hidden flex">
              <div
                style={{ width: `${thisMonth.retail.percentage}%` }}
                className="bg-[#2B6E5C] transition-[width] duration-300"
              />
              <div
                style={{ width: `${thisMonth.shopkeeper.percentage}%` }}
                className="bg-[#D97706] transition-[width] duration-300"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#B8B5AD]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#2B6E5C] shrink-0" aria-hidden="true" />
                  <span>Retail Buyers ({thisMonth.retail.percentage}%)</span>
                </div>
                <span className="text-sm font-semibold text-[#F3F2EE] tabular-nums">
                  {formatInr(thisMonth.retail.revenue)}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#B8B5AD]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706] shrink-0" aria-hidden="true" />
                  <span>Shopkeepers ({thisMonth.shopkeeper.percentage}%)</span>
                </div>
                <span className="text-sm font-semibold text-[#F3F2EE] tabular-nums">
                  {formatInr(thisMonth.shopkeeper.revenue)}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Right Panel: Annual Summary */}
        <section className="lg:col-span-5 surface-card p-6 flex flex-col justify-between gap-5 bg-[#16181C]">
          <div>
            <p className="text-xs font-medium text-[#8D8A82]">
              Full Year Revenue (FY {selectedYear})
            </p>
            <p className="text-3xl font-heading font-bold text-[#52B79B] tabular-nums mt-1.5">
              {formatInr(fullYear.totalYearRevenue)}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-4 pt-4 border-t border-[#2B2F38]">
            <div>
              <dt className="text-xs text-[#8D8A82]">Orders Placed</dt>
              <dd className="text-base font-semibold text-[#F3F2EE] tabular-nums mt-0.5">
                {fullYear.totalYearOrdersCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#8D8A82]">Units Sold</dt>
              <dd className="text-base font-semibold text-[#F3F2EE] tabular-nums mt-0.5">
                {fullYear.totalYearUnitsSold} pcs
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-[#8D8A82]">Strongest Month</dt>
              <dd className="text-sm font-semibold text-[#F3F2EE] mt-0.5 tabular-nums">
                {fullYear.bestMonth.monthName} &mdash; {formatInr(fullYear.bestMonth.revenue)}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* 12-Month Trajectory Chart */}
      <section className="surface-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#2B2F38] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#F3F2EE]">
              12-Month Revenue Breakdown
            </h2>
            <p className="text-xs text-[#8D8A82] mt-0.5">
              Hover or focus a month to inspect retail and wholesale totals.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#B8B5AD]">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#2B6E5C]" aria-hidden="true" />
              Retail
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706]" aria-hidden="true" />
              Wholesale
            </span>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-1.5 sm:gap-3 h-52 items-end pt-3 pb-1">
          {fullYear.monthlyBreakdown.map((m, idx) => {
            const retailH = Math.round((m.retailRevenue / maxMonthlyRevenue) * 160);
            const shopkeeperH = Math.round((m.shopkeeperRevenue / maxMonthlyRevenue) * 160);
            const isCurrent = idx === thisMonth.monthIndex;
            const isActive = activeMonth === m.monthIndex;

            return (
              <button
                key={m.monthIndex}
                type="button"
                onMouseEnter={() => setActiveMonth(m.monthIndex)}
                onMouseLeave={() => setActiveMonth(null)}
                onFocus={() => setActiveMonth(m.monthIndex)}
                onBlur={() => setActiveMonth(null)}
                aria-label={`${m.fullMonthName}: Retail ${formatInr(m.retailRevenue)}, Wholesale ${formatInr(m.shopkeeperRevenue)}, Total ${formatInr(m.totalRevenue)}`}
                className={`group flex flex-col items-center h-full justify-end rounded-lg p-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${
                  isActive ? "bg-[#252931]" : "hover:bg-[#1E2127]"
                }`}
              >
                <div className="w-full flex items-end justify-center gap-1 h-44">
                  <div
                    style={{ height: `${Math.max(retailH, 4)}px` }}
                    className="w-full max-w-[14px] bg-[#2B6E5C] rounded-t-sm transition-opacity group-hover:opacity-90"
                  />
                  <div
                    style={{ height: `${Math.max(shopkeeperH, 4)}px` }}
                    className="w-full max-w-[14px] bg-[#D97706] rounded-t-sm transition-opacity group-hover:opacity-90"
                  />
                </div>
                <span
                  className={`text-[11px] mt-2 ${
                    isCurrent || isActive
                      ? "font-semibold text-[#52B79B]"
                      : "text-[#8D8A82]"
                  }`}
                >
                  {m.monthName.slice(0, 3)}
                </span>
              </button>
            );
          })}
        </div>

        <div
          aria-live="polite"
          className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#1E2127] border border-[#2B2F38] flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-xs text-[#B8B5AD]"
        >
          {inspectedMonth ? (
            <>
              <span className="font-semibold text-[#F3F2EE]">
                {inspectedMonth.fullMonthName} {selectedYear}
              </span>
              <span className="tabular-nums">
                Retail:{" "}
                <strong className="text-[#52B79B]">
                  {formatInr(inspectedMonth.retailRevenue)}
                </strong>
              </span>
              <span className="tabular-nums">
                Wholesale:{" "}
                <strong className="text-[#FBBF24]">
                  {formatInr(inspectedMonth.shopkeeperRevenue)}
                </strong>
              </span>
              <span className="tabular-nums">
                Total:{" "}
                <strong className="text-[#F3F2EE]">
                  {formatInr(inspectedMonth.totalRevenue)}
                </strong>
              </span>
            </>
          ) : (
            <span className="text-[#8D8A82]">
              Hover or select any month column to inspect revenue details.
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
