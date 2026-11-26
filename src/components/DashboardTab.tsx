"use client";

import React from "react";
import { DashboardData, OrderStatus, User } from "../types";
import {
  CreditCardIcon,
  PackageIcon,
  ShoppingCartIcon,
  UsersIcon,
  HammerIcon,
  AlertCircleIcon,
  PlusIcon,
  ArrowUpRightIcon,
  CheckIcon,
} from "./icons";

export function DashboardTab({
  data,
  onNavigateTab,
  onOpenCreateOrder,
  onOpenRecordPayment,
  onOpenAddProduct,
  onOpenPaymentForUser,
}: {
  data: DashboardData | null;
  onNavigateTab: (tab: string, filter?: string) => void;
  onOpenCreateOrder: () => void;
  onOpenRecordPayment: () => void;
  onOpenAddProduct: () => void;
  onOpenPaymentForUser: (user: User) => void;
}) {
  if (!data) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-500">Loading business metrics...</p>
        </div>
      </div>
    );
  }

  const { kpis, orderStatusCounts, recentOrders, recentPayments, topDueCustomers, lowStockProducts } = data;

  const statusColors: Record<OrderStatus, string> = {
    PENDING: "bg-amber-100 text-amber-800 border-amber-300",
    IN_PRODUCTION: "bg-blue-100 text-blue-800 border-blue-300",
    READY: "bg-purple-100 text-purple-800 border-purple-300",
    DELIVERED: "bg-emerald-100 text-emerald-800 border-emerald-300",
    CANCELLED: "bg-rose-100 text-rose-800 border-rose-300",
  };

  return (
    <div className="space-y-6">
      {/* Quick Action Top Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 rounded-2xl shadow-lg border border-slate-800">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Executive Dashboard</h2>
          <p className="text-xs text-indigo-200 mt-0.5">
            Real-time overview of manufacturing, stock levels, orders, and customer khata
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onOpenCreateOrder}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-sm transition"
          >
            <PlusIcon className="w-4 h-4" />
            New Order
          </button>
          <button
            onClick={onOpenRecordPayment}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-sm transition"
          >
            <CreditCardIcon className="w-4 h-4" />
            Record Payment
          </button>
          <button
            onClick={onOpenAddProduct}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/15 transition"
          >
            <PackageIcon className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Revenue */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Order Sales
            </span>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <ShoppingCartIcon className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-slate-900">
              ₹{kpis.totalRevenue.toLocaleString("en-IN")}
            </p>
            <div className="flex items-center justify-between mt-1 text-xs">
              <span className="text-slate-500">{kpis.totalOrders} total orders placed</span>
              <button
                onClick={() => onNavigateTab("orders")}
                className="text-indigo-600 hover:underline font-semibold flex items-center gap-0.5"
              >
                View <ArrowUpRightIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Outstanding Khata / Due Balance */}
        <div className="bg-white p-5 rounded-2xl border border-amber-200 shadow-sm hover:shadow-md transition bg-gradient-to-b from-amber-50/40 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
              Outstanding Dues
            </span>
            <div className="p-2 bg-amber-100 text-amber-700 rounded-xl">
              <UsersIcon className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-amber-700">
              ₹{kpis.totalDueAmount.toLocaleString("en-IN")}
            </p>
            <div className="flex items-center justify-between mt-1 text-xs">
              <span className="text-amber-800/80">Pending from shopkeepers</span>
              <button
                onClick={() => onNavigateTab("khatabook")}
                className="text-amber-700 hover:underline font-semibold flex items-center gap-0.5"
              >
                Ledger <ArrowUpRightIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Collections */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Payments Collected
            </span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <CreditCardIcon className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-slate-900">
              ₹{kpis.totalPayments.toLocaleString("en-IN")}
            </p>
            <div className="flex items-center justify-between mt-1 text-xs">
              <span className="text-slate-500">Collected via Cash/UPI/Card</span>
              <button
                onClick={() => onNavigateTab("khatabook")}
                className="text-emerald-600 hover:underline font-semibold flex items-center gap-0.5"
              >
                History <ArrowUpRightIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Labour Payouts */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Labour Charges
            </span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <HammerIcon className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-slate-900">
              ₹{kpis.totalLabourCharges.toLocaleString("en-IN")}
            </p>
            <div className="flex items-center justify-between mt-1 text-xs">
              <span className="text-slate-500">Workshop worker wages</span>
              <button
                onClick={() => onNavigateTab("labour")}
                className="text-amber-600 hover:underline font-semibold flex items-center gap-0.5"
              >
                Workers <ArrowUpRightIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Order Status Pipeline Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-900">Order Fulfillment Pipeline</h3>
          <span className="text-xs font-semibold text-slate-500">
            {kpis.activeOrdersCount} active orders in progress
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {(
            [
              { status: "PENDING", label: "Pending", count: orderStatusCounts.PENDING, color: "border-amber-200 bg-amber-50 text-amber-900" },
              { status: "IN_PRODUCTION", label: "In Production", count: orderStatusCounts.IN_PRODUCTION, color: "border-blue-200 bg-blue-50 text-blue-900" },
              { status: "READY", label: "Ready to Dispatch", count: orderStatusCounts.READY, color: "border-purple-200 bg-purple-50 text-purple-900" },
              { status: "DELIVERED", label: "Delivered", count: orderStatusCounts.DELIVERED, color: "border-emerald-200 bg-emerald-50 text-emerald-900" },
              { status: "CANCELLED", label: "Cancelled", count: orderStatusCounts.CANCELLED, color: "border-rose-200 bg-rose-50 text-rose-900" },
            ] as const
          ).map((item) => (
            <button
              key={item.status}
              onClick={() => onNavigateTab("orders", item.status)}
              className={`p-3 rounded-xl border text-left transition hover:scale-[1.02] ${item.color}`}
            >
              <p className="text-xs font-semibold opacity-75">{item.label}</p>
              <p className="text-2xl font-black mt-0.5">{item.count}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Two Column Layout: Recent Orders & Alerts/Debtors */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Recent Orders (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recent Customer Orders</h3>
              <p className="text-xs text-slate-500">Latest activity in order pipeline</p>
            </div>
            <button
              onClick={() => onNavigateTab("orders")}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 transition"
            >
              View All Orders &rarr;
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200">
                  <th className="py-2.5 px-4">Order #</th>
                  <th className="py-2.5 px-4">Customer</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {recentOrders.length > 0 ? (
                  recentOrders.map((o) => (
                    <tr
                      key={o.id}
                      onClick={() => onNavigateTab("orders")}
                      className="hover:bg-slate-50/70 cursor-pointer transition"
                    >
                      <td className="py-3 px-4 font-bold text-slate-900">#{o.id}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{o.userName}</p>
                        {o.userPhone && <p className="text-[11px] text-slate-400">{o.userPhone}</p>}
                      </td>
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {new Date(o.createdAt).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                        })}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-slate-900">
                        ₹{o.totalAmount.toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            statusColors[o.status] || "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">
                      No orders placed yet. Click &quot;New Order&quot; to begin!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Debtors & Low Stock Alerts */}
        <div className="space-y-6">
          {/* Top Due Debtors */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Highest Outstanding Dues</h3>
                <p className="text-xs text-slate-500">Shopkeepers with pending khata balance</p>
              </div>
              <button
                onClick={() => onNavigateTab("khatabook")}
                className="text-xs font-bold text-amber-700 hover:underline"
              >
                All
              </button>
            </div>

            <div className="space-y-2.5">
              {topDueCustomers.length > 0 ? (
                topDueCustomers.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 bg-amber-50/40 rounded-xl border border-amber-200/50 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">{c.name}</p>
                      <p className="text-[11px] text-slate-500">{c.phone || "No phone"}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-black text-amber-800">
                        ₹{c.dueAmount.toLocaleString("en-IN")}
                      </p>
                      <button
                        onClick={() =>
                          onOpenPaymentForUser({
                            id: c.id,
                            name: c.name,
                            phone: c.phone,
                            email: null,
                            address: null,
                            role: c.role,
                            dueAmount: c.dueAmount,
                          })
                        }
                        className="text-[11px] font-bold text-emerald-700 hover:underline"
                      >
                        Collect &rarr;
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-4 text-center text-xs text-emerald-700 font-medium bg-emerald-50 rounded-xl border border-emerald-100 flex items-center justify-center gap-1.5">
                  <CheckIcon className="w-4 h-4" />
                  All customer accounts are settled!
                </div>
              )}
            </div>
          </div>

          {/* Low Stock Alerts */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5">
                <AlertCircleIcon className="w-4 h-4 text-rose-500" />
                <h3 className="text-sm font-bold text-slate-900">Low Stock Warnings</h3>
              </div>
              <button
                onClick={() => onNavigateTab("products")}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                Inventory
              </button>
            </div>

            <div className="space-y-2">
              {lowStockProducts.length > 0 ? (
                lowStockProducts.map((p) => (
                  <div
                    key={p.id}
                    className="p-2.5 bg-rose-50/50 rounded-xl border border-rose-200/60 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-[11px] text-rose-600 font-medium">
                        Only {p.quantity} units remaining
                      </p>
                    </div>
                    <button
                      onClick={() => onNavigateTab("products")}
                      className="px-2 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-700 shadow-2xs"
                    >
                      Restock
                    </button>
                  </div>
                ))
              ) : (
                <p className="py-3 text-center text-xs text-slate-400 font-medium">
                  All inventory stocks are healthy.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Payments Feed */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Recent Collections & Payments</h3>
            <p className="text-xs text-slate-500">Khata repayments logged by shopkeepers</p>
          </div>
          <button
            onClick={() => onNavigateTab("khatabook")}
            className="text-xs font-bold text-emerald-700 hover:underline"
          >
            All Collections &rarr;
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {recentPayments.length > 0 ? (
            recentPayments.map((p) => (
              <div
                key={p.id}
                className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-start justify-between"
              >
                <div>
                  <p className="text-xs font-bold text-slate-900">{p.userName}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {p.note || `Paid via ${p.method}`}
                  </p>
                  <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-white text-slate-700 border border-slate-200">
                    {p.method}
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black text-emerald-700">
                    +₹{p.amount.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {new Date(p.paidAt).toLocaleDateString("en-IN", {
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <p className="col-span-3 py-6 text-center text-xs text-slate-400">
              No payments collected yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
