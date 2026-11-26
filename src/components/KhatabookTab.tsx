"use client";

import React, { useState, useId } from "react";
import { User, Payment, LabourCharge } from "../types";
import { isPaymentGiven } from "../lib/paymentUtils";
import { SearchIcon, CreditCardIcon, UsersIcon } from "./icons";

type PaymentWithType = Payment & { type?: string };

const formatInr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

export function KhatabookTab({
  users,
  payments,
  labourCharges = [],
  onOpenLedger,
  onOpenRecordPayment,
}: {
  users: User[];
  payments: Payment[];
  labourCharges?: LabourCharge[];
  onOpenLedger: (userId: number) => void;
  onOpenRecordPayment: (preselectUser?: User) => void;
}) {
  const [activeSubTab, setActiveSubTab] = useState<"parties" | "transactions">("parties");
  const [partyFilter, setPartyFilter] = useState<string>("ALL");
  const [partySearch, setPartySearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [txSearch, setTxSearch] = useState("");
  const partySearchId = useId();
  const txSearchId = useId();

  const getLabourPayable = (u: User): number => {
    if (u.dueAmount !== 0 || (u.paymentsCount || 0) > 0) {
      return u.dueAmount;
    }
    if (typeof u.totalLabourPayable === "number" && u.totalLabourPayable > 0) {
      return u.totalLabourPayable;
    }
    return labourCharges
      .filter((lc) => lc.labourId === u.id)
      .reduce((sum, lc) => sum + lc.chargeAmount, 0);
  };

  const buyersList = users.filter((u) => u.role === "USER" || u.role === "SHOPKEEPER");
  const totalToCollect = buyersList.reduce(
    (sum, u) => sum + (u.dueAmount > 0 ? u.dueAmount : 0),
    0
  );
  const buyersOwingCount = buyersList.filter((u) => u.dueAmount > 0).length;

  const labourList = users.filter((u) => u.role === "LABOUR");
  const totalToPay = labourList.reduce((sum, u) => {
    const bal = getLabourPayable(u);
    return sum + (bal > 0 ? bal : 0);
  }, 0);
  const labourToPayCount = labourList.filter((u) => getLabourPayable(u) > 0).length;

  const filteredParties = users.filter((u) => {
    if (partyFilter === "TO_COLLECT" && (u.dueAmount <= 0 || u.role === "LABOUR")) return false;
    if (partyFilter === "TO_PAY" && (getLabourPayable(u) <= 0 || u.role !== "LABOUR")) return false;

    if (partySearch.trim()) {
      const q = partySearch.toLowerCase();
      const matchName = u.name.toLowerCase().includes(q);
      const matchPhone = u.phone && u.phone.toLowerCase().includes(q);
      const matchRole = u.role.toLowerCase().includes(q);
      if (!matchName && !matchPhone && !matchRole) return false;
    }
    return true;
  });

  const filteredTransactions = payments.filter((p) => {
    if (methodFilter !== "ALL" && p.method !== methodFilter) return false;
    if (txSearch.trim()) {
      const q = txSearch.toLowerCase();
      const matchId = p.id.toString().includes(q) || `#${p.id}`.includes(q);
      const matchName = p.user?.name.toLowerCase().includes(q);
      const matchNote = p.note && p.note.toLowerCase().includes(q);
      if (!matchId && !matchName && !matchNote) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5 md:flex-1 md:min-h-0 flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F2EE]">
            Khatabook &amp; Cashflow
          </h1>
          <p className="text-sm text-[#8D8A82] mt-1">
            Outstanding receivables, craftsman wages payable, and payment receipts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenRecordPayment()}
          className="btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer self-start sm:self-auto"
        >
          <CreditCardIcon className="w-4 h-4" />
          <span>Record Payment</span>
        </button>
      </div>

      {/* Receivable / Payable Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 shrink-0">
        <div className="surface-card p-5 border-l-4 border-l-[#1E3A34]">
          <span className="text-xs font-medium text-[#8D8A82]">
            Receivable from Customers
          </span>
          <p className="text-2xl sm:text-3xl font-heading font-bold text-[#52B79B] tabular-nums mt-1.5">
            + {formatInr(totalToCollect)}
          </p>
          <p className="text-xs text-[#8D8A82] mt-1">
            Across {buyersOwingCount} {buyersOwingCount === 1 ? "party" : "parties"}
          </p>
        </div>

        <div className="surface-card p-5 border-l-4 border-l-[#B45309]">
          <span className="text-xs font-medium text-[#8D8A82]">
            Payable to Craftsmen
          </span>
          <p className="text-2xl sm:text-3xl font-heading font-bold text-[#FBBF24] tabular-nums mt-1.5">
            - {formatInr(totalToPay)}
          </p>
          <p className="text-xs text-[#8D8A82] mt-1">
            Across {labourToPayCount} {labourToPayCount === 1 ? "craftsman" : "craftsmen"}
          </p>
        </div>
      </div>

      {/* Sub-view Switcher */}
      <div className="flex flex-wrap items-center gap-2 shrink-0" role="tablist" aria-label="Khatabook sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === "parties"}
          onClick={() => setActiveSubTab("parties")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${
            activeSubTab === "parties"
              ? "bg-[#2B6E5C] text-white"
              : "bg-[#16181C] text-[#B8B5AD] border border-[#2B2F38] hover:bg-[#252931]"
          }`}
        >
          <UsersIcon className="w-3.5 h-3.5" />
          <span>Party Accounts ({users.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === "transactions"}
          onClick={() => setActiveSubTab("transactions")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${
            activeSubTab === "transactions"
              ? "bg-[#2B6E5C] text-white"
              : "bg-[#16181C] text-[#B8B5AD] border border-[#2B2F38] hover:bg-[#252931]"
          }`}
        >
          <CreditCardIcon className="w-3.5 h-3.5" />
          <span>Payment Log ({payments.length})</span>
        </button>
      </div>

      {/* Sub-view 1: Party Accounts */}
      {activeSubTab === "parties" && (
        <div className="surface-card overflow-hidden flex flex-col min-h-0 md:min-h-[260px]">
          <div className="p-4 border-b border-[#2B2F38] flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter parties">
              {[
                { id: "ALL", label: `All (${users.length})` },
                { id: "TO_COLLECT", label: `To Collect (${buyersOwingCount})` },
                { id: "TO_PAY", label: `To Pay (${labourToPayCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPartyFilter(tab.id)}
                  aria-pressed={partyFilter === tab.id}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    partyFilter === tab.id
                      ? "bg-[#2B6E5C] text-white"
                      : "bg-[#1E2127] text-[#B8B5AD] hover:text-[#F3F2EE] border border-[#2B2F38]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <label htmlFor={partySearchId} className="sr-only">
                Search party name or phone
              </label>
              <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8D8A82]" />
              <input
                id={partySearchId}
                name="partySearch"
                type="search"
                placeholder="Search party name or phone…"
                value={partySearch}
                onChange={(e) => setPartySearch(e.target.value)}
                className="field-input w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="table-scroll">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#1E2127] text-[#8D8A82] font-medium border-b border-[#2B2F38]">
                  <th className="py-3 px-5">Party</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Account Type</th>
                  <th className="py-3 px-5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B2F38] text-[#B8B5AD]">
                {filteredParties.length > 0 ? (
                  filteredParties.map((u, index) => {
                    const isLabour = u.role === "LABOUR";
                    const balance = isLabour ? getLabourPayable(u) : u.dueAmount;

                    return (
                      <tr key={u.id} className="hover:bg-[#1E2127] transition-colors">
                        <td className="py-3.5 px-5">
                          <button
                            type="button"
                            onClick={() => onOpenLedger(u.id)}
                            className="flex items-center gap-3 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] rounded-md"
                          >
                            <span className="w-7 h-7 rounded-md flex items-center justify-center font-semibold text-xs text-[#8D8A82] bg-[#252931] shrink-0 tabular-nums">
                              {index + 1}
                            </span>
                            <span className="min-w-0">
                              <span className="font-semibold text-sm text-[#F3F2EE] group-hover:text-[#52B79B] group-hover:underline block">
                                {u.name}
                              </span>
                              <span className="text-[11px] text-[#8D8A82] block tabular-nums">
                                {u.phone || "No phone"}
                              </span>
                            </span>
                          </button>
                        </td>

                        <td className="py-3.5 px-4 hidden sm:table-cell whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                              u.role === "USER"
                                ? "bg-[#172B25] text-[#52B79B] border-[#2B4F45]"
                                : u.role === "SHOPKEEPER"
                                ? "bg-[#2B2113] text-[#FBBF24] border-[#5C411A]"
                                : "bg-[#252931] text-[#B8B5AD] border-[#2B2F38]"
                            }`}
                          >
                            {u.role === "USER"
                              ? "Retailer"
                              : u.role === "SHOPKEEPER"
                              ? "Shopkeeper"
                              : u.role === "LABOUR"
                              ? "Craftsman"
                              : u.role === "OWNER"
                              ? "Owner"
                              : u.role === "EMPLOYEE"
                              ? "Staff"
                              : "Admin"}
                          </span>
                        </td>

                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <span
                            className={`font-semibold text-sm tabular-nums ${
                              balance > 0
                                ? isLabour
                                  ? "text-[#F87171]"
                                  : "text-[#52B79B]"
                                : balance < 0
                                ? isLabour
                                  ? "text-[#52B79B]"
                                  : "text-[#F87171]"
                                : "text-[#8D8A82]"
                            }`}
                          >
                            {balance > 0
                              ? `${isLabour ? "- " : "+ "}${formatInr(balance)}`
                              : balance < 0
                              ? `${isLabour ? "+ " : "- "}${formatInr(Math.abs(balance))}`
                              : formatInr(0)}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={3} className="py-12 text-center text-[#8D8A82]">
                      No parties match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-view 2: Transactions Log */}
      {activeSubTab === "transactions" && (
        <div className="surface-card overflow-hidden flex flex-col min-h-0 md:min-h-[260px]">
          <div className="p-4 border-b border-[#2B2F38] flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter payments by method">
              {["ALL", "UPI", "CASH", "CARD", "CHEQUE"].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethodFilter(m)}
                  aria-pressed={methodFilter === m}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    methodFilter === m
                      ? "bg-[#2B6E5C] text-white"
                      : "bg-[#1E2127] text-[#B8B5AD] hover:text-[#F3F2EE] border border-[#2B2F38]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <label htmlFor={txSearchId} className="sr-only">
                Search transactions
              </label>
              <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8D8A82]" />
              <input
                id={txSearchId}
                name="transactionSearch"
                type="search"
                placeholder="Search party, receipt #, or note…"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                className="field-input w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="table-scroll">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#1E2127] text-[#8D8A82] font-medium border-b border-[#2B2F38]">
                  <th className="py-3 px-5">Receipt</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Party</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B2F38] text-[#B8B5AD]">
                {filteredTransactions.length > 0 ? (
                  filteredTransactions.map((tx: PaymentWithType) => {
                    const isGiven = isPaymentGiven(tx.note, tx.user?.role, tx.type);

                    return (
                      <tr key={tx.id} className="hover:bg-[#1E2127] transition-colors">
                        <td className="py-3.5 px-5">
                          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md font-semibold text-xs text-[#8D8A82] bg-[#252931] tabular-nums">
                            #{tx.id}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-[#F3F2EE] tabular-nums">
                          {new Intl.DateTimeFormat("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          }).format(new Date(tx.paidAt))}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#F3F2EE]">
                          {tx.user?.name || "Customer"}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#252931] text-[#B8B5AD]">
                            {tx.method}
                          </span>
                        </td>
                        <td
                          className={`py-3.5 px-5 text-right font-semibold text-sm tabular-nums whitespace-nowrap ${
                            isGiven ? "text-[#F87171]" : "text-[#52B79B]"
                          }`}
                        >
                          {isGiven ? "- " : "+ "}
                          {formatInr(tx.amount)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-[#8D8A82]">
                      No transactions found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
