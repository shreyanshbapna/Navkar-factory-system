"use client";

import React, { useState, useEffect, useCallback } from "react";
import { User, Order, Payment, Role, LabourCharge } from "../types";
import {
  isPaymentGiven,
  cleanPaymentNote,
  isRawMaterialUsagePayment,
} from "../lib/paymentUtils";
import { isRateSheetCharge } from "../lib/labourRates";
import { CreditCardIcon, RefreshCwIcon, FileTextIcon, HammerIcon } from "./icons";
import { ModalShell } from "./ModalShell";

type PaymentWithType = Payment & { type?: string };

const formatInr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

export function CustomerLedgerModal({
  userId,
  onClose,
  onOpenPayment,
  refreshTrigger,
}: {
  userId: number | null;
  onClose: () => void;
  onOpenPayment: (user: User) => void;
  refreshTrigger?: unknown;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"payments" | "statement" | "labour">(
    "payments"
  );

  const fetchUserDetails = useCallback(async () => {
    if (!userId) {
      setUser(null);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      setUser((prev) => (prev?.id === userId ? prev : null));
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
      setError(err instanceof Error ? err.message : "Error loading ledger.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchUserDetails();
  }, [fetchUserDetails, refreshTrigger]);

  const roleLabels: Record<Role, string> = {
    OWNER: "Owner",
    EMPLOYEE: "Employee",
    LABOUR: "Craftsman",
    SHOPKEEPER: "Shopkeeper",
    RETAILER: "Retailer",
  };

  type LedgerEntry = {
    date: Date;
    type: "ORDER" | "PAYMENT" | "LABOUR";
    id: number;
    description: string;
    debit: number;
    credit: number;
    statusOrMethod: string;
    isMoneyGiven?: boolean;
  };

  const ledgerEntries: LedgerEntry[] = [];
  const orders = user?.orders || [];
  const payments = (user?.payments || []).filter(
    (p) => !isRawMaterialUsagePayment(p.note)
  );
  const labourCharges = (user?.labourCharges || []).filter(
    (lc) => !isRateSheetCharge(lc)
  );

  const totalPaymentsAmount = payments.reduce((sum, p) => sum + p.amount, 0);

  orders.forEach((o: Order) => {
    ledgerEntries.push({
      date: new Date(o.createdAt),
      type: "ORDER",
      id: o.id,
      description: `Order #${o.id} (${o.items?.length || 0} furniture items)`,
      debit: o.totalAmount,
      credit: 0,
      statusOrMethod: o.status,
    });
  });

  payments.forEach((p: PaymentWithType) => {
    const isGiven = isPaymentGiven(p.note, user?.role, p.type);
    const cleanNote = cleanPaymentNote(p.note, isGiven);
    ledgerEntries.push({
      date: new Date(p.paidAt),
      type: "PAYMENT",
      id: p.id,
      description: isGiven ? `Payout: ${cleanNote}` : `Received: ${cleanNote}`,
      debit: 0,
      credit: p.amount,
      statusOrMethod: p.method,
      isMoneyGiven: Boolean(isGiven),
    });
  });

  labourCharges.forEach((lc: LabourCharge) => {
    ledgerEntries.push({
      date: new Date(lc.workDate),
      type: "LABOUR",
      id: lc.id,
      description: `Production: ${lc.product?.name || `Product #${lc.productId}`}`,
      debit: lc.chargeAmount,
      credit: 0,
      statusOrMethod: "COMPLETED",
    });
  });

  ledgerEntries.sort((a, b) => b.date.getTime() - a.date.getTime());

  const isLabour = user?.role === "LABOUR";
  const rawLabourBalance = user && isLabour ? user.dueAmount : 0;

  const subtitleParts = [
    user ? roleLabels[user.role] || user.role : "",
    user?.phone || "",
    user?.email || "",
  ].filter(Boolean);

  return (
    <ModalShell
      isOpen={Boolean(userId)}
      onClose={onClose}
      title={user ? user.name : "Loading ledger…"}
      subtitle={subtitleParts.join(" · ")}
      maxWidth="max-w-4xl"
      closeLabel="Close ledger modal"
      headerActions={
        <div className="flex items-center gap-2">
          {user && (
            <button
              type="button"
              onClick={() => onOpenPayment(user)}
              className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <CreditCardIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Record Payment</span>
              <span className="sm:hidden">Pay</span>
            </button>
          )}
          <button
            type="button"
            onClick={fetchUserDetails}
            disabled={loading}
            aria-label="Refresh ledger details"
            className="p-2 rounded-lg text-[#B8B5AD] hover:text-[#F3F2EE] hover:bg-[#202736] transition-colors cursor-pointer"
            title="Refresh ledger details"
          >
            <RefreshCwIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      }
    >
      <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-[#2C1618] border border-[#5F262A] text-[#F87171] text-xs font-medium"
          >
            {error}
          </div>
        )}

        {loading && !user && (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs text-[#8D8A82]">
            <div
              className="w-6 h-6 border-2 border-[#52B79B] border-t-transparent rounded-full animate-spin"
              aria-hidden="true"
            />
            <span>Loading party ledger…</span>
          </div>
        )}

        {user && (
          <>
            {/* Financial Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#181D28] border border-white/[0.08]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#8D8A82]">
                    Khata Balance
                  </span>
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                      isLabour
                        ? rawLabourBalance > 0
                          ? "bg-[#2C1618] text-[#F87171] border-[#5F262A]"
                          : rawLabourBalance < 0
                          ? "bg-[#172B25] text-[#52B79B] border-[#2B4F45]"
                          : "bg-[#202736] text-[#B8B5AD] border-white/[0.08]"
                        : user.dueAmount > 0
                        ? "bg-[#2B2113] text-[#FBBF24] border-[#5C411A]"
                        : "bg-[#172B25] text-[#52B79B] border-[#2B4F45]"
                    }`}
                  >
                    {isLabour
                      ? rawLabourBalance > 0
                        ? "Wages Payable"
                        : rawLabourBalance < 0
                        ? "Advance Paid"
                        : "Settled"
                      : user.dueAmount > 0
                      ? "To Collect"
                      : "Cleared"}
                  </span>
                </div>

                <p
                  className={`text-2xl font-heading font-bold mt-2 tabular-nums ${
                    isLabour
                      ? rawLabourBalance > 0
                        ? "text-[#F87171]"
                        : "text-[#52B79B]"
                      : user.dueAmount > 0
                      ? "text-[#FBBF24]"
                      : "text-[#52B79B]"
                  }`}
                >
                  {isLabour
                    ? rawLabourBalance > 0
                      ? `- ${formatInr(rawLabourBalance)}`
                      : rawLabourBalance < 0
                      ? `+ ${formatInr(Math.abs(rawLabourBalance))}`
                      : formatInr(0)
                    : user.dueAmount > 0
                    ? `+ ${formatInr(user.dueAmount)}`
                    : user.dueAmount < 0
                    ? `- ${formatInr(Math.abs(user.dueAmount))}`
                    : formatInr(0)}
                </p>

                <p className="text-xs text-[#8D8A82] mt-1">
                  {isLabour
                    ? rawLabourBalance > 0
                      ? "Wages owed for production work"
                      : rawLabourBalance < 0
                      ? "Advance paid beyond logged work"
                      : "All wages settled"
                    : user.dueAmount > 0
                    ? "Cumulative unpaid balance"
                    : "All dues settled"}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#181D28] border border-white/[0.08]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#8D8A82]">
                    Total Payments Logged
                  </span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#131720] border border-white/[0.08] text-[#B8B5AD] tabular-nums">
                    {payments.length} {payments.length === 1 ? "receipt" : "receipts"}
                  </span>
                </div>
                <p className="text-2xl font-heading font-bold text-[#F3F2EE] mt-2 tabular-nums">
                  {formatInr(totalPaymentsAmount)}
                </p>
                <p className="text-xs text-[#8D8A82] mt-1">
                  Recorded in ledger statement
                </p>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-3" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "payments"}
                onClick={() => setActiveTab("payments")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === "payments"
                    ? "bg-[#2B6E5C] text-white"
                    : "bg-[#181D28] text-[#B8B5AD] border border-white/[0.08] hover:bg-[#202736]"
                }`}
              >
                <CreditCardIcon className="w-3.5 h-3.5" />
                <span>Payments ({payments.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "statement"}
                onClick={() => setActiveTab("statement")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === "statement"
                    ? "bg-[#2B6E5C] text-white"
                    : "bg-[#181D28] text-[#B8B5AD] border border-white/[0.08] hover:bg-[#202736]"
                }`}
              >
                <FileTextIcon className="w-3.5 h-3.5" />
                <span>Ledger Statement</span>
              </button>

              {isLabour && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "labour"}
                  onClick={() => setActiveTab("labour")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === "labour"
                      ? "bg-[#2B6E5C] text-white"
                      : "bg-[#181D28] text-[#B8B5AD] border border-white/[0.08] hover:bg-[#202736]"
                  }`}
                >
                  <HammerIcon className="w-3.5 h-3.5" />
                  <span>Work Tickets ({labourCharges.length})</span>
                </button>
              )}
            </div>

            {/* Payments Tab */}
            {activeTab === "payments" && (
              <div>
                {payments.length > 0 ? (
                  <div className="border border-white/[0.08] rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse min-w-[600px]">
                      <thead>
                        <tr className="bg-[#181D28] text-[#8D8A82] font-medium border-b border-white/[0.08]">
                          <th className="py-2.5 px-4">Receipt</th>
                          <th className="py-2.5 px-4">Date</th>
                          <th className="py-2.5 px-4">Direction</th>
                          <th className="py-2.5 px-4">Method</th>
                          <th className="py-2.5 px-4">Note</th>
                          <th className="py-2.5 px-4 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.07] text-[#B8B5AD]">
                        {payments.map((p: PaymentWithType) => {
                          const isGiven = isPaymentGiven(p.note, user?.role, p.type);
                          const cleanNote = cleanPaymentNote(p.note, isGiven);
                          return (
                            <tr key={p.id} className="hover:bg-[#181D28]">
                              <td className="py-3 px-4 font-semibold text-[#8D8A82] tabular-nums">
                                #{p.id}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap text-[#F3F2EE] tabular-nums">
                                {new Intl.DateTimeFormat("en-IN", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                }).format(new Date(p.paidAt))}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                    isGiven
                                      ? "bg-[#2C1618] text-[#F87171]"
                                      : "bg-[#172B25] text-[#52B79B]"
                                  }`}
                                >
                                  {isGiven ? "Given" : "Received"}
                                </span>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">{p.method}</td>
                              <td className="py-3 px-4 max-w-[220px] truncate text-[#8D8A82]">
                                {cleanNote}
                              </td>
                              <td
                                className={`py-3 px-4 text-right font-semibold tabular-nums whitespace-nowrap ${
                                  isGiven ? "text-[#F87171]" : "text-[#52B79B]"
                                }`}
                              >
                                {isGiven ? "- " : "+ "}
                                {formatInr(p.amount)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-8 text-center rounded-xl border border-dashed border-white/[0.08] bg-[#181D28] space-y-2">
                    <p className="text-sm font-medium text-[#F3F2EE]">
                      No payments recorded yet
                    </p>
                    <p className="text-xs text-[#8D8A82]">
                      Log a payment received from or paid to {user.name}.
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenPayment(user)}
                      className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer mt-2"
                    >
                      <CreditCardIcon className="w-3.5 h-3.5" />
                      <span>Record Payment</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Statement Tab */}
            {activeTab === "statement" && (
              <div className="border border-white/[0.08] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-[#181D28] text-[#8D8A82] font-medium border-b border-white/[0.08]">
                      <th className="py-2.5 px-4">#</th>
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Type</th>
                      <th className="py-2.5 px-4">Description</th>
                      <th className="py-2.5 px-4 text-right">Amount</th>
                      <th className="py-2.5 px-4 text-right">Mode / Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.07] text-[#B8B5AD]">
                    {ledgerEntries.length > 0 ? (
                      ledgerEntries.map((entry, idx) => (
                        <tr key={idx} className="hover:bg-[#181D28]">
                          <td className="py-3 px-4 text-[#8D8A82] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-[#F3F2EE] tabular-nums">
                            {new Intl.DateTimeFormat("en-IN", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            }).format(entry.date)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                entry.type === "ORDER" || entry.type === "LABOUR"
                                  ? "bg-[#2B2113] text-[#FBBF24]"
                                  : entry.isMoneyGiven
                                  ? "bg-[#2C1618] text-[#F87171]"
                                  : "bg-[#172B25] text-[#52B79B]"
                              }`}
                            >
                              {entry.type === "ORDER"
                                ? "Order"
                                : entry.type === "LABOUR"
                                ? "Labour"
                                : entry.isMoneyGiven
                                ? "Given"
                                : "Received"}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-medium text-[#F3F2EE]">
                            {entry.description}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-semibold tabular-nums whitespace-nowrap ${
                              entry.type === "ORDER" || entry.type === "LABOUR"
                                ? "text-[#FBBF24]"
                                : entry.isMoneyGiven
                                ? "text-[#F87171]"
                                : "text-[#52B79B]"
                            }`}
                          >
                            {entry.type === "ORDER" || entry.type === "LABOUR"
                              ? `+ ${formatInr(entry.debit)}`
                              : `${entry.isMoneyGiven ? "- " : "+ "}${formatInr(entry.credit)}`}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap text-[#8D8A82]">
                            {entry.statusOrMethod}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-[#8D8A82]">
                          No ledger entries recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Work Tickets Tab */}
            {activeTab === "labour" && isLabour && (
              <div>
                {labourCharges.length > 0 ? (
                  <div className="border border-white/[0.08] rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse min-w-[460px]">
                      <thead>
                        <tr className="bg-[#181D28] text-[#8D8A82] font-medium border-b border-white/[0.08]">
                          <th className="py-2.5 px-4">#</th>
                          <th className="py-2.5 px-4">Date</th>
                          <th className="py-2.5 px-4">Furniture Piece</th>
                          <th className="py-2.5 px-4 text-right">Wage Earned</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.07] text-[#B8B5AD]">
                        {labourCharges.map((lc, idx) => (
                          <tr key={lc.id} className="hover:bg-[#181D28]">
                            <td className="py-3 px-4 text-[#8D8A82] tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                              {new Intl.DateTimeFormat("en-IN", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              }).format(new Date(lc.workDate))}
                            </td>
                            <td className="py-3 px-4 font-semibold text-[#F3F2EE]">
                              {lc.product?.name || `Furniture #${lc.productId}`}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-[#F3F2EE] tabular-nums whitespace-nowrap">
                              {formatInr(lc.chargeAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-8 text-center rounded-xl border border-dashed border-white/[0.08] bg-[#181D28]">
                    <p className="text-sm font-medium text-[#F3F2EE]">
                      No work tickets logged
                    </p>
                    <p className="text-xs text-[#8D8A82] mt-1">
                      Completed furniture pieces logged in Labour Operations will appear here.
                    </p>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </ModalShell>
  );
}
