"use client";

import React, { useState, useEffect, useCallback } from "react";
import { OrderAnalytics } from "../types";
import { TrendingUpIcon, RefreshCwIcon } from "./icons";

export function OrderAnalysisBoard() {
  const [analytics, setAnalytics] = useState<OrderAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const fetchAnalytics = useCallback(async (year: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/order/analytics?year=${year}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load order analytics");
      setAnalytics(json.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error fetching analytics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics(selectedYear);
  }, [fetchAnalytics, selectedYear]);

  if (loading && !analytics) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <div className="w-8 h-8 border-2 border-[#5E6AD2] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-semibold text-[#6B7280] uppercase tracking-wider font-mono">
          Computing Sales &amp; Expenditure Analysis...
        </p>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="p-6 bg-[#111319] border border-[#EF4444]/20 rounded-2xl text-center space-y-3">
        <p className="text-sm font-semibold text-[#EF4444]">{error || "Failed to load data"}</p>
        <button
          onClick={() => fetchAnalytics(selectedYear)}
          className="bs-btn-primary px-4 py-2 text-xs font-semibold rounded-lg"
        >
          Retry
        </button>
      </div>
    );
  }

  const { thisMonth, fullYear, expenditure } = analytics;
  const maxMonthlyRevenue = Math.max(
    ...fullYear.monthlyBreakdown.map((m) => Math.max(m.retailRevenue, m.shopkeeperRevenue, m.totalRevenue)),
    1000
  );

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-[#111319] p-6 sm:p-7 rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 bg-[#5E6AD2]/10 text-[#7C86E0] rounded-lg border border-[#5E6AD2]/20">
              <TrendingUpIcon className="w-4 h-4" />
            </span>
            <h2 className="text-xl font-bold tracking-tight text-[#F3F4F6]">
              Analysis Board
            </h2>
          </div>
        </div>

        <div className="flex items-center bg-[#181B24] border border-[rgba(255,255,255,0.08)] rounded-lg p-1 text-xs">
          {[2025, 2026, 2027].map((yr) => (
            <button
              key={yr}
              onClick={() => setSelectedYear(yr)}
              className={`px-3 py-1 rounded font-semibold transition cursor-pointer ${
                selectedYear === yr
                  ? "bg-[#5E6AD2] text-white shadow-xs"
                  : "text-[#9CA3AF] hover:text-[#F3F4F6]"
              }`}
            >
              {yr}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Key Metrics Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Monthly Total Revenue */}
        <div className="bs-card-surface p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#9CA3AF]">This Month Revenue</span>
            <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#F3F4F6] tabular-nums">
            ₹{thisMonth.totalRevenue.toLocaleString("en-IN")}
          </div>
        
        </div>

        {/* Metric 2: Retail Revenue Split */}
        <div className="bs-card-surface p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#9CA3AF]">Retail (Home Buyers)</span>
            <span className="text-[10px] font-mono text-[#7C86E0]">{thisMonth.retail.percentage}%</span>
          </div>
          <div className="text-2xl font-bold font-mono text-[#7C86E0] tabular-nums">
            ₹{thisMonth.retail.revenue.toLocaleString("en-IN")}
          </div>
          
        </div>

        {/* Metric 3: Shopkeeper Revenue Split */}
        <div className="bs-card-surface p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#9CA3AF]">Shopkeeper (Wholesale)</span>
            <span className="text-[10px] font-mono text-[#F59E0B]">{thisMonth.shopkeeper.percentage}%</span>
          </div>
          <div className="text-2xl font-bold font-mono text-[#F59E0B] tabular-nums">
            ₹{thisMonth.shopkeeper.revenue.toLocaleString("en-IN")}
          </div>
          
        </div>

        {/* Metric 4: Annual Net Profit Margin */}
        <div className="bs-card-surface p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#9CA3AF]">Full Year Revenue</span>
            <span className="text-[10px] font-mono text-[#22C55E]">FY {selectedYear}</span>
          </div>
          <div className="text-2xl font-bold font-mono text-[#22C55E] tabular-nums">
            ₹{fullYear.totalYearRevenue.toLocaleString("en-IN")}
          </div>
          
        </div>
      </div>

      {/* 3. 12-Month Trajectory Chart */}
      <div className="bg-[#111319] p-6 rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 space-y-6">
        <div className="flex items-center justify-between border-b border-[rgba(255,255,255,0.06)] pb-4">
          <div>
            <h3 className="text-sm font-bold text-[#F3F4F6]">12-Month Performance Trajectory</h3>
            <p className="text-xs text-[#9CA3AF]">Monthly revenue breakdown: Retail vs Wholesale</p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono">
            <span className="flex items-center gap-1.5 text-[#7C86E0]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#5E6AD2]" /> Retail
            </span>
            <span className="flex items-center gap-1.5 text-[#F59E0B]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" /> Wholesale
            </span>
          </div>
        </div>

        {/* Chart Bars */}
        <div className="grid grid-cols-12 gap-2 sm:gap-3 h-52 items-end pt-4 pb-2">
          {fullYear.monthlyBreakdown.map((m, idx) => {
            const retailH = Math.round((m.retailRevenue / maxMonthlyRevenue) * 160);
            const shopkeeperH = Math.round((m.shopkeeperRevenue / maxMonthlyRevenue) * 160);
            const isCurrent = idx === thisMonth.monthIndex;

            return (
              <div
                key={m.monthIndex}
                onMouseEnter={() => setHoveredMonth(m.monthIndex)}
                onMouseLeave={() => setHoveredMonth(null)}
                className="flex flex-col items-center h-full justify-end group cursor-pointer"
              >
                <div className="w-full flex items-end justify-center gap-1 h-44">
                  <div
                    style={{ height: `${Math.max(retailH, 4)}px` }}
                    className="w-full max-w-[14px] bg-[#5E6AD2] rounded-t-sm group-hover:bg-[#6E7AE2] transition"
                  />
                  <div
                    style={{ height: `${Math.max(shopkeeperH, 4)}px` }}
                    className="w-full max-w-[14px] bg-[#F59E0B] rounded-t-sm group-hover:bg-amber-400 transition"
                  />
                </div>
                <span
                  className={`text-[10px] font-mono mt-2 ${
                    isCurrent ? "font-bold text-[#5E6AD2]" : "text-[#6B7280]"
                  }`}
                >
                  {m.monthName.slice(0, 3)}
                </span>
              </div>
            );
          })}
        </div>

        {hoveredMonth !== null && (
          <div className="p-3 bg-[#181B24] border border-[rgba(255,255,255,0.08)] rounded-xl text-xs font-mono text-center text-[#9CA3AF] animate-in fade-in duration-100">
            {(() => {
              const m = fullYear.monthlyBreakdown.find((x) => x.monthIndex === hoveredMonth);
              if (!m) return null;
              return (
                <div className="flex items-center justify-center gap-6">
                  <span className="text-[#F3F4F6] font-bold">{m.monthName}:</span>
                  <span>Retail: <strong className="text-[#7C86E0]">₹{m.retailRevenue.toLocaleString("en-IN")}</strong></span>
                  <span>Wholesale: <strong className="text-[#F59E0B]">₹{m.shopkeeperRevenue.toLocaleString("en-IN")}</strong></span>
                  <span>Total: <strong className="text-[#22C55E]">₹{m.totalRevenue.toLocaleString("en-IN")}</strong></span>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
