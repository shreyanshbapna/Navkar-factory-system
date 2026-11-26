"use client";

import React, { useState } from "react";
import { Payment, PaymentMethod, User } from "../types";
import { PlusIcon, SearchIcon, CreditCardIcon } from "./icons";

export function PaymentsTab({
  payments,
  users,
  onOpenRecordPayment,
}: {
  payments: Payment[];
  users: User[];
  onOpenRecordPayment: () => void;
}) {
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<string>("ALL");

  const totalCollected = payments.reduce((sum, p) => sum + p.amount, 0);

  const methodBreakdown = {
    UPI: payments.filter((p) => p.method === "UPI").reduce((sum, p) => sum + p.amount, 0),
    CASH: payments.filter((p) => p.method === "CASH").reduce((sum, p) => sum + p.amount, 0),
    CARD: payments.filter((p) => p.method === "CARD").reduce((sum, p) => sum + p.amount, 0),
    CHEQUE: payments.filter((p) => p.method === "CHEQUE").reduce((sum, p) => sum + p.amount, 0),
  };

  const filtered = payments.filter((p) => {
    if (methodFilter !== "ALL" && p.method !== methodFilter) return false;
    if (selectedCustomer !== "ALL" && p.userId.toString() !== selectedCustomer) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = p.user?.name.toLowerCase().includes(q);
      const matchNote = p.note && p.note.toLowerCase().includes(q);
      if (!matchName && !matchNote) return false;
    }
    return true;
  });

  const methodIcons: Record<PaymentMethod, string> = {
    UPI: "📱 UPI",
    CASH: "💵 CASH",
    CARD: "💳 CARD",
    CHEQUE: "🏦 CHEQUE",
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Summary Cards */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Payments & Collections Ledger</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Settlement history, bank receipts, and payment method reconciliations
            </p>
          </div>
          <button
            onClick={onOpenRecordPayment}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-100 transition"
          >
            <PlusIcon className="w-4 h-4" />
            Record Payment
          </button>
        </div>

        {/* Method Breakdown Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-100">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500 uppercase">Total Collected</p>
            <p className="text-lg font-black text-slate-900 mt-0.5">
              ₹{totalCollected.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200/60">
            <p className="text-[11px] font-semibold text-emerald-700 uppercase">📱 UPI</p>
            <p className="text-lg font-black text-emerald-900 mt-0.5">
              ₹{methodBreakdown.UPI.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-200/60">
            <p className="text-[11px] font-semibold text-blue-700 uppercase">💵 Cash</p>
            <p className="text-lg font-black text-blue-900 mt-0.5">
              ₹{methodBreakdown.CASH.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-200/60">
            <p className="text-[11px] font-semibold text-indigo-700 uppercase">💳 Card</p>
            <p className="text-lg font-black text-indigo-900 mt-0.5">
              ₹{methodBreakdown.CARD.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/60">
            <p className="text-[11px] font-semibold text-amber-700 uppercase">🏦 Cheque</p>
            <p className="text-lg font-black text-amber-900 mt-0.5">
              ₹{methodBreakdown.CHEQUE.toLocaleString("en-IN")}
            </p>
          </div>
        </div>
      </div>

      {/* Filters & Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden space-y-4 p-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {["ALL", "UPI", "CASH", "CARD", "CHEQUE"].map((m) => (
              <button
                key={m}
                onClick={() => setMethodFilter(m)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  methodFilter === m
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <select
              value={selectedCustomer}
              onChange={(e) => setSelectedCustomer(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-800 font-medium"
            >
              <option value="ALL">All Customers</option>
              {users.map((u) => (
                <option key={u.id} value={u.id.toString()}>
                  {u.name}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-60">
              <SearchIcon className="w-4 h-4 absolute left-3 top-2 text-slate-400" />
              <input
                type="text"
                placeholder="Search note or client..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Payments Table */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">Receipt #</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Payment Method</th>
                <th className="py-3 px-4">Note / Transaction Reference</th>
                <th className="py-3 px-4 text-right">Amount Paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filtered.length > 0 ? (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3.5 px-4 font-bold text-slate-400">PAY-{p.id}</td>
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                      {new Date(p.paidAt).toLocaleDateString("en-IN", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">{p.user?.name || "Customer"}</p>
                      {p.user?.phone && <p className="text-[11px] text-slate-400">{p.user.phone}</p>}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                        {methodIcons[p.method] || p.method}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate">
                      {p.note || "—"}
                    </td>
                    <td className="py-3.5 px-4 text-right font-black text-sm text-emerald-700">
                      ₹{p.amount.toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <CreditCardIcon className="w-8 h-8 text-slate-300" />
                      <p className="font-semibold text-sm">No payment records found</p>
                      <p className="text-xs">Collect dues or adjust filters</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
