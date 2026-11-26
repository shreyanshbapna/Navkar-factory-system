"use client";

import React, { useState } from "react";
import { User, Payment, LabourCharge, Role, PaymentMethod, Order } from "../types";
import {
  SearchIcon,
  FilterIcon,
  CreditCardIcon,
  FileTextIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  AlertCircleIcon,
  UsersIcon,
  EyeIcon,
  TrashIcon,
} from "./icons";

export function KhatabookTab({
  users,
  payments,
  labourCharges = [],
  orders = [],
  onOpenAddUser,
  onOpenEditUser,
  onOpenLedger,
  onOpenRecordPayment,
  onUserDeleted,
}: {
  users: User[];
  payments: Payment[];
  labourCharges?: LabourCharge[];
  orders?: Order[];
  onOpenAddUser: () => void;
  onOpenEditUser: (u: User) => void;
  onOpenLedger: (userId: number) => void;
  onOpenRecordPayment: (preselectUser?: User) => void;
  onUserDeleted: (msg: string) => void;
}) {
  const [activeSubTab, setActiveSubTab] = useState<"parties" | "transactions">("parties");
  const [partyFilter, setPartyFilter] = useState<string>("ALL");
  const [partySearch, setPartySearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<string>("ALL");
  const [txSearch, setTxSearch] = useState("");
  const [selectedTxCustomer, setSelectedTxCustomer] = useState<string>("ALL");

  const getLabourPayable = (u: User): number => {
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
  const totalToPay = labourList.reduce((sum, u) => sum + getLabourPayable(u), 0);
  const labourToPayCount = labourList.filter((u) => getLabourPayable(u) > 0).length;

  const filteredParties = users.filter((u) => {
    if (partyFilter === "TO_COLLECT" && (u.dueAmount <= 0 || u.role === "LABOUR")) return false;
    if (partyFilter === "TO_PAY" && (getLabourPayable(u) <= 0 || u.role !== "LABOUR")) return false;
    if (partyFilter === "SETTLED" && (u.dueAmount !== 0 || getLabourPayable(u) !== 0)) return false;
    if (partyFilter === "BUYERS" && u.role !== "USER" && u.role !== "SHOPKEEPER") return false;
    if (partyFilter === "LABOUR" && u.role !== "LABOUR") return false;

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
    if (selectedTxCustomer !== "ALL" && p.userId.toString() !== selectedTxCustomer) return false;
    if (txSearch.trim()) {
      const q = txSearch.toLowerCase();
      const matchId = p.id.toString().includes(q) || (`#${p.id}`).includes(q);
      const matchName = p.user?.name.toLowerCase().includes(q);
      const matchNote = p.note && p.note.toLowerCase().includes(q);
      if (!matchId && !matchName && !matchNote) return false;
    }
    return true;
  });

  const handleDeleteUser = async (u: User) => {
    if (!confirm(`Are you sure you want to remove '${u.name}' from Khatabook?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/user/${u.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to delete user");
      onUserDeleted(`'${u.name}' removed from Khatabook.`);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error deleting contact");
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-[#111319] p-5 sm:p-6 rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold tracking-tight text-[#F3F4F6]">
                Khatabook Ledger &amp; Cashflow
              </h2>
            </div>
            
          </div>

          <button
            onClick={() => onOpenRecordPayment()}
            className="bs-btn-primary flex items-center justify-center gap-2 px-5 py-2 rounded-lg text-xs font-semibold cursor-pointer shadow-md"
          >
            <CreditCardIcon className="w-4 h-4" />
            <span>Pay</span>
          </button>
        </div>
        

        {/* Sub-view Navigation Switcher */}
        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={() => setActiveSubTab("parties")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeSubTab === "parties"
                ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.12)] shadow-xs"
                : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
            }`}
          >
            <UsersIcon className="w-3.5 h-3.5" />
            <span>Party Accounts &amp; Khatas</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-[#111319] text-[#9CA3AF]">
              {users.length}
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab("transactions")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeSubTab === "transactions"
                ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.12)] shadow-xs"
                : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
            }`}
          >
            <CreditCardIcon className="w-3.5 h-3.5" />
            <span>Payment Transactions Log</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-[#111319] text-[#9CA3AF]">
              {payments.length}
            </span>
          </button>
        </div>
      </div>

        {/* Top Financial Health KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* To Collect Card */}
          <div className="p-4 rounded-xl bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                Receivable
              </span>
            </div>
            <p className="text-2xl font-mono font-bold text-[#22C55E] mt-2 tabular-nums">
              + ₹{totalToCollect.toLocaleString("en-IN")}
            </p>
            
          </div>

          {/* To Pay Card */}
          <div className="p-4 rounded-xl bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                Payable
              </span>
            </div>
            <p className="text-2xl font-mono font-bold text-[#EF4444] mt-2 tabular-nums">
              - ₹{totalToPay.toLocaleString("en-IN")}
            </p>
            
          </div>
        </div>

      {/* SUB-VIEW 1: Party Accounts & Khatas */}
      {activeSubTab === "parties" && (
        <div className="bg-[#111319] rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 overflow-hidden space-y-4 p-5">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "ALL", label: `All (${users.length})` },
                { id: "TO_COLLECT", label: `To Collect (${buyersOwingCount})` },
                { id: "TO_PAY", label: `To Pay (${labourToPayCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setPartyFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    partyFilter === tab.id
                      ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.15)] shadow-xs"
                      : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            

            <div className="relative w-full lg:w-72">
              <SearchIcon className="w-4 h-4 absolute left-3 top-2.5 text-[#6B7280]" />
              <input
                type="text"
                placeholder="Search party name or phone..."
                value={partySearch}
                onChange={(e) => setPartySearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] bg-[#181B24] focus:outline-none focus:border-[#5E6AD2]"
              />
            </div>
          </div>
          

          <div className="border border-[rgba(255,255,255,0.08)] rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#0E0E16] text-[#6B7280] font-semibold border-b border-[rgba(255,255,255,0.08)] text-[11px] uppercase tracking-wider">
                  <th className="py-3.5 px-5">Person / Party</th>
                  <th className="py-3.5 px-4 text-center">Account Role</th>
                  <th className="py-3.5 px-5 text-right">Khata Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(255,255,255,0.04)] text-[#9CA3AF]">
                {filteredParties.length > 0 ? (
                  filteredParties.map((u, index) => {
                    const isLabour = u.role === "LABOUR";
                    const balance = isLabour ? getLabourPayable(u) : u.dueAmount;

                    return (
                      <tr
                        key={u.id}
                        onClick={() => onOpenLedger(u.id)}
                        className="hover:bg-[#161922] transition cursor-pointer group"
                      >
                        <td className="py-4 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold text-xs text-[#9CA3AF] bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex-shrink-0 group-hover:text-[#F3F4F6] group-hover:border-[rgba(255,255,255,0.16)] transition">
                              {index + 1}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-sm text-[#F3F4F6] group-hover:text-[#7C86E0] transition underline-offset-2">
                                  {u.name}
                                </p>
                                <span className="text-[10px] text-[#6B7280] group-hover:text-[#7C86E0] transition opacity-0 group-hover:opacity-100 flex items-center font-medium">
                                  &rarr; View info
                                </span>
                              </div>
                              <p className="text-[11px] text-[#6B7280] font-mono">{u.phone || "No phone"}</p>
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              u.role === "USER"
                                ? "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/20"
                                : u.role === "SHOPKEEPER"
                                ? "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/20"
                                : "bg-[#5E6AD2]/10 text-[#7C86E0] border-[#5E6AD2]/20"
                            }`}
                          >
                            {u.role === "USER" ? "RETAILER" : u.role}
                          </span>
                        </td>

                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          <span
                            className={`font-mono font-bold text-sm tabular-nums ${
                              balance > 0
                                ? isLabour
                                  ? "text-[#EF4444]"
                                  : "text-[#22C55E]"
                                : "text-[#6B7280]"
                            }`}
                          >
                            {balance > 0 ? (isLabour ? "- " : "+ ") : ""}₹{balance.toLocaleString("en-IN")}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={3} className="py-12 text-center text-[#6B7280]">
                      No parties match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: Payment Transactions Log */}
      {activeSubTab === "transactions" && (
        <div className="bg-[#111319] rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 overflow-hidden space-y-4 p-5">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {["ALL", "UPI", "CASH", "CARD", "CHEQUE"].map((m) => (
                <button
                  key={m}
                  onClick={() => setMethodFilter(m)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    methodFilter === m
                      ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.15)] shadow-xs"
                      : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <SearchIcon className="w-4 h-4 absolute left-3 top-2.5 text-[#6B7280]" />
              <input
                type="text"
                placeholder="Search transaction..."
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] bg-[#181B24] focus:outline-none focus:border-[#5E6AD2]"
              />
            </div>
          </div>

          <div className="border border-[rgba(255,255,255,0.08)] rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#0E0E16] text-[#6B7280] font-semibold border-b border-[rgba(255,255,255,0.08)] text-[11px] uppercase tracking-wider">
                  <th className="py-3.5 px-5">Receipt ID</th>
                  <th className="py-3.5 px-4">Date &amp; Time</th>
                  <th className="py-3.5 px-4">Party</th>
                  <th className="py-3.5 px-4 text-center">Method</th>
                  <th className="py-3.5 px-5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(255,255,255,0.04)] text-[#9CA3AF]">
                {filteredTransactions.length > 0 ? (
                  filteredTransactions.map((tx) => {
                    const isGiven =
                      Boolean(tx.note?.toLowerCase().includes("paid / given")) ||
                      Boolean(tx.note?.toLowerCase().includes("payout")) ||
                      Boolean(tx.note?.toLowerCase().includes("money out")) ||
                      Boolean(tx.note?.toLowerCase().includes("given to party")) ||
                      (tx as any).type === "GIVEN" ||
                      tx.user?.role === "LABOUR";

                    return (
                      <tr key={tx.id} className="hover:bg-[#161922] transition group">
                        <td className="py-4 px-5">
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold text-xs text-[#9CA3AF] bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex-shrink-0 group-hover:text-[#F3F4F6] group-hover:border-[rgba(255,255,255,0.16)] transition">
                            {tx.id}
                          </div>
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap text-[#F3F4F6]">
                          {new Date(tx.paidAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        <td className="py-4 px-4 font-semibold text-[#F3F4F6]">
                          {tx.user?.name || "Customer"}
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-[#9CA3AF]">
                            {tx.method}
                          </span>
                        </td>
                        <td
                          className={`py-4 px-5 text-right font-mono font-bold text-sm tabular-nums whitespace-nowrap ${
                            isGiven ? "text-[#EF4444]" : "text-[#22C55E]"
                          }`}
                        >
                          {isGiven ? "- " : "+ "}₹{tx.amount.toLocaleString("en-IN")}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-[#6B7280]">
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
