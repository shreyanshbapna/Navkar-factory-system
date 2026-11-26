"use client";

import React, { useState, useEffect, useCallback } from "react";
import { User, Order, Payment, Role } from "../types";
import {
  CloseIcon,
  CreditCardIcon,
  RefreshCwIcon,
  FileTextIcon,
  HammerIcon,
} from "./icons";

export function CustomerLedgerModal({
  userId,
  onClose,
  onOpenPayment,
  onOpenEditUser,
  refreshTrigger,
}: {
  userId: number | null;
  onClose: () => void;
  onOpenPayment: (user: User) => void;
  onOpenEditUser?: (user: User) => void;
  refreshTrigger?: any;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"payments" | "statement" | "labour">("payments");

  const fetchUserDetails = useCallback(async () => {
    if (!userId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/user/${userId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load user");
      setUser(json.data);

      if (json.data?.role === "LABOUR") {
        setActiveTab("labour");
      } else {
        setActiveTab("payments");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error loading ledger");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchUserDetails();
  }, [fetchUserDetails, refreshTrigger]);

  if (!userId) return null;

  const roleLabels: Record<Role, string> = {
    USER: "RETAILER",
    SHOPKEEPER: "SHOPKEEPER",
    LABOUR: "CRAFTSMAN LABOUR",
    EMPLOYEE: "STAFF",
    OWNER: "SHOWROOM OWNER",
    ADMIN: "ADMIN",
  };

  const roleBadgeColors: Record<Role, string> = {
    USER: "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/20",
    SHOPKEEPER: "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/20",
    LABOUR: "bg-[#5E6AD2]/10 text-[#7C86E0] border-[#5E6AD2]/20",
    EMPLOYEE: "bg-[#5E6AD2]/10 text-[#7C86E0] border-[#5E6AD2]/20",
    OWNER: "bg-[#5E6AD2]/20 text-white border-[#5E6AD2]/40",
    ADMIN: "bg-slate-500/10 text-slate-300 border-slate-500/20",
  };

  const isPaymentGiven = (note?: string | null, userRole?: string, type?: string): boolean => {
    if (type === "GIVEN") return true;
    if (!note && userRole === "LABOUR") return true;
    if (!note) return false;
    const lower = note.toLowerCase();
    return (
      lower.includes("paid / given") ||
      lower.includes("paid/given") ||
      lower.includes("payout") ||
      lower.includes("money out") ||
      lower.includes("given to party") ||
      userRole === "LABOUR"
    );
  };

  const cleanPaymentNote = (note?: string | null, isGiven?: boolean): string => {
    if (!note) return isGiven ? "Cash/UPI payout" : "Khata settlement";
    const cleaned = note
      .replace(/\[Paid \/ Given(?: to Party)?\]/gi, "")
      .replace(/\[Paid\/Given\]/gi, "")
      .replace(/\[Payout\]/gi, "")
      .trim();
    return cleaned || (isGiven ? "Cash/UPI payout" : "Khata settlement");
  };

  // Build combined chronological ledger events
  type LedgerEntry = {
    date: Date;
    type: "ORDER" | "PAYMENT" | "LABOUR";
    id: number;
    description: string;
    debit: number; // added to due (orders / labour payable)
    credit: number; // deducted from due (payments)
    statusOrMethod: string;
    isMoneyGiven?: boolean;
  };

  const ledgerEntries: LedgerEntry[] = [];

  const orders = user?.orders || [];
  const payments = user?.payments || [];
  const labourCharges = user?.labourCharges || [];

  const totalPaymentsAmount = payments.reduce((sum, p) => sum + p.amount, 0);

  orders.forEach((o: Order) => {
    ledgerEntries.push({
      date: new Date(o.createdAt),
      type: "ORDER",
      id: o.id,
      description: `Order #${o.id} (${o.items?.length || 0} furniture pieces)`,
      debit: o.status !== "CANCELLED" ? o.totalAmount : 0,
      credit: 0,
      statusOrMethod: o.status,
    });
  });

  payments.forEach((p: Payment) => {
    const isGiven = isPaymentGiven(p.note, user?.role, (p as any).type);
    const cleanNote = cleanPaymentNote(p.note, isGiven);
    ledgerEntries.push({
      date: new Date(p.paidAt),
      type: "PAYMENT",
      id: p.id,
      description: isGiven
        ? `Payment payout: ${cleanNote}`
        : `Payment received: ${cleanNote}`,
      debit: 0,
      credit: p.amount,
      statusOrMethod: p.method,
      isMoneyGiven: Boolean(isGiven),
    });
  });

  labourCharges.forEach((lc: any) => {
    ledgerEntries.push({
      date: new Date(lc.workDate),
      type: "LABOUR",
      id: lc.id,
      description: `Craftsman ticket: ${lc.product?.name || `Product #${lc.productId}`}`,
      debit: lc.chargeAmount,
      credit: 0,
      statusOrMethod: "COMPLETED",
    });
  });

  // Sort chronological descending (newest first)
  ledgerEntries.sort((a, b) => b.date.getTime() - a.date.getTime());

  const isLabour = user?.role === "LABOUR";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-[#111319] rounded-2xl shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-[rgba(255,255,255,0.08)] text-[#F3F4F6]">
        
        {/* MODAL HEADER */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between px-6 py-4 border-b border-[rgba(255,255,255,0.08)] bg-[#0E0E16] gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-[#F3F4F6] flex items-center justify-center font-bold text-base flex-shrink-0">
              {user ? user.name.charAt(0).toUpperCase() : "?"}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-[#F3F4F6] tracking-tight">
                  {user ? user.name : "Loading person..."}
                </h3>
                {user && (
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      roleBadgeColors[user.role] || "bg-[#181B24] text-[#9CA3AF] border-[rgba(255,255,255,0.08)]"
                    }`}
                  >
                    {roleLabels[user.role] || user.role}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 text-xs text-[#9CA3AF] mt-0.5 flex-wrap">
                {user?.phone && <span>📞 {user.phone}</span>}
                {user?.email && <span className="font-mono text-[#6B7280]">✉️ {user.email}</span>}
                {user?.address && <span className="hidden md:inline">📍 {user.address}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            {user && (
              <button
                onClick={() => onOpenPayment(user)}
                className="bs-btn-primary flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shadow-sm"
                title="Create payment (Money Received or Money Given)"
              >
                <CreditCardIcon className="w-3.5 h-3.5" />
                <span>Record Payment</span>
              </button>
            )}

            <button
              onClick={fetchUserDetails}
              disabled={loading}
              className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#181B24] border border-transparent hover:border-[rgba(255,255,255,0.08)] transition"
              title="Refresh ledger details"
            >
              <RefreshCwIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#6B7280] hover:text-white hover:bg-[#181B24] transition"
              title="Close modal"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* MODAL BODY */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {error && (
            <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#EF4444] text-xs font-semibold">
              ⚠️ {error}
            </div>
          )}

          {user && (
            <>
              {/* TOP FINANCIAL OVERVIEW TILES */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. Khata Balance */}
                <div className="p-4 rounded-xl bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                      Khata Balance
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                        isLabour
                          ? "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/20"
                          : user.dueAmount > 0
                          ? "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/20"
                          : "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/20"
                      }`}
                    >
                      {isLabour
                        ? "To Pay (Wages)"
                        : user.dueAmount > 0
                        ? "To Collect (Due)"
                        : "Cleared"}
                    </span>
                  </div>
                  <p
                    className={`text-2xl font-mono font-bold mt-2 tabular-nums ${
                      isLabour
                        ? "text-[#EF4444]"
                        : user.dueAmount > 0
                        ? "text-[#F59E0B]"
                        : "text-[#22C55E]"
                    }`}
                  >
                    {isLabour
                      ? `- ₹${(user.totalLabourPayable || user.dueAmount).toLocaleString("en-IN")}`
                      : user.dueAmount > 0
                      ? `+ ₹${user.dueAmount.toLocaleString("en-IN")}`
                      : "₹0"}
                  </p>
                  <p className="text-[11px] text-[#6B7280] font-medium mt-1">
                    {isLabour
                      ? "Wages owed for production work"
                      : user.dueAmount > 0
                      ? "Cumulative unpaid balance"
                      : "All dues fully settled"}
                  </p>
                </div>

                {/* 2. Total Payments Logged */}
                <div className="p-4 rounded-xl bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                      Total Payments
                    </span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#5E6AD2]/10 text-[#7C86E0] border border-[#5E6AD2]/20">
                      {payments.length} receipts
                    </span>
                  </div>
                  <p className="text-2xl font-mono font-bold text-[#F3F4F6] mt-2 tabular-nums">
                    ₹{totalPaymentsAmount.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11px] text-[#6B7280] font-medium mt-1">
                    Recorded in ledger statement
                  </p>
                </div>
              </div>

              {/* NAVIGATION TABS INSIDE MODAL */}
              <div className="flex items-center gap-2 border-b border-[rgba(255,255,255,0.06)] pt-2 pb-2">
                {/* Tab: Payments */}
                <button
                  onClick={() => setActiveTab("payments")}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    activeTab === "payments"
                      ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.15)] shadow-xs"
                      : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
                  }`}
                >
                  <CreditCardIcon className="w-3.5 h-3.5" />
                  <span>Payments</span>
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-[#111319] text-[#9CA3AF]">
                    {payments.length}
                  </span>
                </button>

                {/* Tab: Complete Statement */}
                <button
                  onClick={() => setActiveTab("statement")}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    activeTab === "statement"
                      ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.15)] shadow-xs"
                      : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
                  }`}
                >
                  <FileTextIcon className="w-3.5 h-3.5" />
                  <span>Ledger Statement</span>
                </button>

                {/* Tab: Craftsman Labour (if labour) */}
                {isLabour && (
                  <button
                    onClick={() => setActiveTab("labour")}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      activeTab === "labour"
                        ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.15)] shadow-xs"
                        : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
                    }`}
                  >
                    <HammerIcon className="w-3.5 h-3.5" />
                    <span>Work Tickets</span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-[#111319] text-[#9CA3AF]">
                      {labourCharges.length}
                    </span>
                  </button>
                )}
              </div>

              {/* TAB 1: PAYMENTS LIST */}
              {activeTab === "payments" && (
                <div className="space-y-4">
                  {payments.length > 0 ? (
                    <div className="border border-[rgba(255,255,255,0.08)] rounded-xl overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse min-w-[700px]">
                        <thead>
                          <tr className="bg-[#0E0E16] text-[#6B7280] font-semibold border-b border-[rgba(255,255,255,0.08)] text-[11px] uppercase tracking-wider">
                            <th className="py-3 px-4 w-14 text-center text-[#6B7280] font-mono">Receipt #</th>
                            <th className="py-3 px-4 whitespace-nowrap">Date &amp; Time</th>
                            <th className="py-3 px-4 whitespace-nowrap">Type</th>
                            <th className="py-3 px-4 whitespace-nowrap">Method</th>
                            <th className="py-3 px-4">Note / Reference</th>
                            <th className="py-3 px-5 text-right whitespace-nowrap">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[rgba(255,255,255,0.04)] text-[#9CA3AF]">
                          {payments.map((p) => {
                            const isGiven = isPaymentGiven(p.note, user?.role, (p as any).type);
                            const cleanNote = cleanPaymentNote(p.note, isGiven);
                            return (
                              <tr key={p.id} className="hover:bg-[#161922] transition group">
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <div className="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold text-xs text-[#9CA3AF] bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex-shrink-0 group-hover:text-[#F3F4F6] group-hover:border-[rgba(255,255,255,0.16)] transition mx-auto">
                                    {p.id}
                                  </div>
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <span className="font-semibold text-[#F3F4F6] block">
                                    {new Date(p.paidAt).toLocaleDateString("en-IN", {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                    })}
                                  </span>
                                  <span className="text-[10px] text-[#6B7280]">
                                    {new Date(p.paidAt).toLocaleTimeString("en-IN", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </span>
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  {isGiven ? (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#EF4444]/10 text-[#EF4444] border border-[#EF4444]/20">
                                      📤 GIVEN
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#22C55E]/10 text-[#22C55E] border border-[#22C55E]/20">
                                      📥 RECEIVED
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <span className="px-2.5 py-0.5 rounded text-[11px] font-mono bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-[#F3F4F6]">
                                    {p.method}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-[#9CA3AF] max-w-[240px] truncate">
                                  {cleanNote}
                                </td>
                                <td
                                  className={`py-3 px-5 text-right font-mono font-bold text-sm whitespace-nowrap tabular-nums ${
                                    isGiven ? "text-[#EF4444]" : "text-[#22C55E]"
                                  }`}
                                >
                                  {isGiven ? "- " : "+ "}₹{p.amount.toLocaleString("en-IN")}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-8 text-center rounded-xl border border-dashed border-[rgba(255,255,255,0.08)] bg-[#181B24]/40">
                      <CreditCardIcon className="w-8 h-8 text-[#6B7280] mx-auto mb-2" />
                      <p className="text-sm font-semibold text-[#F3F4F6]">No payments recorded</p>
                      <p className="text-xs text-[#6B7280] mt-0.5">
                        Record a payment received from or given to this person.
                      </p>
                      <button
                        onClick={() => onOpenPayment(user)}
                        className="mt-3 bs-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
                      >
                        <CreditCardIcon className="w-3.5 h-3.5" />
                        <span>Record Payment</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: CHRONOLOGICAL LEDGER STATEMENT */}
              {activeTab === "statement" && (
                <div className="border border-[rgba(255,255,255,0.08)] rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[700px]">
                    <thead>
                      <tr className="bg-[#0E0E16] text-[#6B7280] font-semibold border-b border-[rgba(255,255,255,0.08)] text-[11px] uppercase tracking-wider">
                        <th className="py-2.5 px-4 w-12 text-[#6B7280] font-mono">#</th>
                        <th className="py-2.5 px-4 whitespace-nowrap">Date</th>
                        <th className="py-2.5 px-4 whitespace-nowrap">Type</th>
                        <th className="py-2.5 px-4">Description</th>
                        <th className="py-2.5 px-5 text-right whitespace-nowrap">Amount</th>
                        <th className="py-2.5 px-5 text-center whitespace-nowrap">Status / Mode</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(255,255,255,0.04)] text-[#9CA3AF]">
                      {ledgerEntries.length > 0 ? (
                        ledgerEntries.map((entry, idx) => (
                          <tr key={idx} className="hover:bg-[#161922] transition group">
                            <td className="py-2.5 px-4 whitespace-nowrap">
                              <div className="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold text-xs text-[#9CA3AF] bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex-shrink-0 group-hover:text-[#F3F4F6] group-hover:border-[rgba(255,255,255,0.16)] transition">
                                {idx + 1}
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-[#6B7280] whitespace-nowrap">
                              {entry.date.toLocaleDateString("en-IN", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </td>
                            <td className="py-2.5 px-4 font-semibold whitespace-nowrap">
                              {entry.type === "ORDER" ? (
                                <span className="text-[#7C86E0] bg-[#5E6AD2]/10 border border-[#5E6AD2]/20 px-2 py-0.5 rounded text-[11px] font-bold">
                                  ORDER
                                </span>
                              ) : entry.type === "LABOUR" ? (
                                <span className="text-purple-400 bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded text-[11px] font-bold">
                                  LABOUR
                                </span>
                              ) : entry.isMoneyGiven ? (
                                <span className="text-[#EF4444] bg-[#EF4444]/10 border border-[#EF4444]/20 px-2 py-0.5 rounded text-[11px] font-bold">
                                  GIVEN
                                </span>
                              ) : (
                                <span className="text-[#22C55E] bg-[#22C55E]/10 border border-[#22C55E]/20 px-2 py-0.5 rounded text-[11px] font-bold">
                                  RECEIVED
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-[#F3F4F6]">
                              {entry.description}
                            </td>
                            <td
                              className={`py-2.5 px-5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                                entry.type === "ORDER" || entry.type === "LABOUR"
                                  ? "text-[#F59E0B]"
                                  : entry.isMoneyGiven
                                  ? "text-[#EF4444]"
                                  : "text-[#22C55E]"
                              }`}
                            >
                              {entry.type === "ORDER" || entry.type === "LABOUR"
                                ? `+ ₹${entry.debit.toLocaleString("en-IN")}`
                                : `${entry.isMoneyGiven ? "- " : "+ "}₹${entry.credit.toLocaleString("en-IN")}`}
                            </td>
                            <td className="py-2.5 px-5 text-center whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-[#9CA3AF]">
                                {entry.statusOrMethod}
                              </span>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-[#6B7280] font-medium">
                            No ledger transactions recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB 3: CRAFTSMAN WORK TICKETS */}
              {activeTab === "labour" && isLabour && (
                <div className="space-y-4">
                  {labourCharges.length > 0 ? (
                    <div className="border border-[rgba(255,255,255,0.08)] rounded-xl overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse min-w-[500px]">
                        <thead>
                          <tr className="bg-[#0E0E16] text-[#6B7280] font-semibold border-b border-[rgba(255,255,255,0.08)] text-[11px] uppercase tracking-wider">
                            <th className="py-3 px-4 w-12 text-[#6B7280] font-mono">#</th>
                            <th className="py-3 px-4 whitespace-nowrap">Ticket Date</th>
                            <th className="py-3 px-4">Furniture Piece</th>
                            <th className="py-3 px-5 text-right whitespace-nowrap">Labour Wage / Charge</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[rgba(255,255,255,0.04)] text-[#9CA3AF]">
                          {labourCharges.map((lc, idx) => (
                            <tr key={lc.id} className="hover:bg-[#161922] transition group">
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold text-xs text-[#9CA3AF] bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex-shrink-0 group-hover:text-[#F3F4F6] group-hover:border-[rgba(255,255,255,0.16)] transition">
                                  {idx + 1}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-[#6B7280] whitespace-nowrap">
                                {new Date(lc.workDate).toLocaleDateString("en-IN", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                })}
                              </td>
                              <td className="py-3 px-4 font-semibold text-[#F3F4F6]">
                                {lc.product?.name || `Furniture #${lc.productId}`}
                              </td>
                              <td className="py-3 px-5 text-right font-mono font-bold text-[#EF4444] tabular-nums whitespace-nowrap">
                                ₹{lc.chargeAmount.toLocaleString("en-IN")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-8 text-center rounded-xl border border-dashed border-[rgba(255,255,255,0.08)] bg-[#181B24]/40">
                      <HammerIcon className="w-8 h-8 text-[#6B7280] mx-auto mb-2" />
                      <p className="text-sm font-semibold text-[#F3F4F6]">No work tickets logged</p>
                      <p className="text-xs text-[#6B7280] mt-0.5">
                        Work assigned on furniture pieces will appear here.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
