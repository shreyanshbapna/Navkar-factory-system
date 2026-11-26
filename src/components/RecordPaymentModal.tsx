"use client";

import React, { useState, useEffect, useRef } from "react";
import { User, PaymentMethod } from "../types";
import { CloseIcon, CreditCardIcon, AlertCircleIcon, SearchIcon } from "./icons";

export function RecordPaymentModal({
  isOpen,
  onClose,
  users,
  preselectedUser,
  onPaymentRecorded,
}: {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  preselectedUser?: User | null;
  onPaymentRecorded: (msg: string) => void;
}) {
  const initialUserId = preselectedUser?.id || "";

  const [paymentType, setPaymentType] = useState<"RECEIVED" | "GIVEN">(
    preselectedUser?.role === "LABOUR" ? "GIVEN" : "RECEIVED"
  );
  const [selectedUserId, setSelectedUserId] = useState<number | "">(initialUserId);
  const [amount, setAmount] = useState<number | "">("");
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [customerSearchQuery, setCustomerSearchQuery] = useState(preselectedUser?.name || "");
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsCustomerDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      if (preselectedUser) {
        setSelectedUserId(preselectedUser.id);
        setCustomerSearchQuery(preselectedUser.name);
        setPaymentType(preselectedUser.role === "LABOUR" ? "GIVEN" : "RECEIVED");
      } else {
        setSelectedUserId("");
        setCustomerSearchQuery("");
        setPaymentType("RECEIVED");
      }
      setAmount("");
      setIsCustomerDropdownOpen(false);
      setNote("");
      setError(null);
    }
  }, [isOpen, preselectedUser]);

  if (!isOpen) return null;

  const currentCustomer = users.find((u) => u.id === selectedUserId);
  const currentDue = currentCustomer?.dueAmount || 0;
  const payAmount = typeof amount === "number" ? amount : 0;
  const remainingDue =
    paymentType === "RECEIVED"
      ? currentDue - payAmount
      : currentCustomer?.role === "LABOUR"
      ? currentDue - payAmount
      : currentDue + payAmount;

  const paymentMethods: { id: PaymentMethod; label: string }[] = [
    { id: "UPI", label: "UPI / QR" },
    { id: "CASH", label: "Cash" },
    { id: "CARD", label: "Card / POS" },
    { id: "CHEQUE", label: "Cheque / Bank" },
  ];

  // Alphabetically sorted all users for complete person search (matches screenshot)
  const allUsersSorted = [...users].sort((a, b) => a.name.localeCompare(b.name));

  const filteredParties = allUsersSorted.filter((u) => {
    const q = customerSearchQuery.trim().toLowerCase();
    if (!q || (currentCustomer && q === currentCustomer.name.toLowerCase())) {
      return true;
    }
    const matchName = u.name.toLowerCase().includes(q);
    const matchPhone = u.phone && u.phone.toLowerCase().includes(q);
    const roleLabel = (u.role || "").toLowerCase();
    return matchName || matchPhone || roleLabel.includes(q);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedUserId) {
      setError("Please select a customer");
      return;
    }

    if (!amount || amount <= 0) {
      setError("Payment amount must be greater than 0");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: Number(selectedUserId),
          amount: Number(amount),
          method,
          type: paymentType,
          note: note.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Failed to record payment");
      }

      onPaymentRecorded(
        paymentType === "GIVEN"
          ? `Payment of ₹${payAmount.toLocaleString("en-IN")} given to ${currentCustomer?.name || "party"} recorded successfully!`
          : `Payment of ₹${payAmount.toLocaleString("en-IN")} received from ${currentCustomer?.name || "party"} recorded successfully!`
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to record payment");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-[#111319] rounded-2xl shadow-2xl max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden border border-[rgba(255,255,255,0.08)] text-[#F3F4F6]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(255,255,255,0.08)] bg-[#0E0E16]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#5E6AD2]/10 text-[#7C86E0] rounded-xl border border-[#5E6AD2]/20">
              <CreditCardIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#F3F4F6] tracking-tight">
                Pay
              </h3>
              
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#6B7280] hover:text-white transition cursor-pointer"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#EF4444] text-xs">
              <AlertCircleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Payment Type: Received vs Given */}
          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1.5">
              Payment Direction *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentType("RECEIVED")}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition flex items-center justify-center gap-2 cursor-pointer ${
                  paymentType === "RECEIVED"
                    ? "bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40 shadow-xs"
                    : "bg-[#181B24] text-[#9CA3AF] border-[rgba(255,255,255,0.08)] hover:text-white"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                <span>Received</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentType("GIVEN")}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition flex items-center justify-center gap-2 cursor-pointer ${
                  paymentType === "GIVEN"
                    ? "bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40 shadow-xs"
                    : "bg-[#181B24] text-[#9CA3AF] border-[rgba(255,255,255,0.08)] hover:text-white"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
                <span>Paid</span>
              </button>
            </div>
          </div>

          {/* Customer Selection: SEARCH BAR (matching Search person by name design) */}
          <div ref={dropdownRef}>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-[#9CA3AF]">
                Customer / Shopkeeper *
              </label>
              {currentCustomer && (
                <span className="text-[10px] font-mono font-bold text-[#22C55E] bg-[#22C55E]/10 px-2 py-0.5 rounded border border-[#22C55E]/20">
                  Selected: {currentCustomer.name}
                </span>
              )}
            </div>

            <div className="relative">
              <div
                className={`flex items-center px-3.5 py-2.5 rounded-2xl border-2 transition-all ${
                  isCustomerDropdownOpen
                    ? "border-emerald-500 bg-[#181B24] shadow-[0_0_15px_rgba(16,185,129,0.18)] ring-2 ring-emerald-500/20"
                    : "border-[rgba(255,255,255,0.12)] bg-[#181B24] hover:border-[rgba(255,255,255,0.22)]"
                }`}
              >
                <SearchIcon className="w-4 h-4 text-gray-400 shrink-0 mr-2.5" />
                <input
                  type="text"
                  placeholder="Search person by name..."
                  value={customerSearchQuery}
                  onFocus={(e) => {
                    setIsCustomerDropdownOpen(true);
                    e.target.select();
                  }}
                  onChange={(e) => {
                    setCustomerSearchQuery(e.target.value);
                    setIsCustomerDropdownOpen(true);
                  }}
                  className="w-full bg-transparent text-sm font-semibold text-[#F3F4F6] placeholder-gray-400 focus:outline-none"
                />
                {customerSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerSearchQuery("");
                      setSelectedUserId("");
                      setIsCustomerDropdownOpen(true);
                    }}
                    className="p-1 text-gray-400 hover:text-white transition shrink-0 cursor-pointer text-lg leading-none"
                    title="Clear search"
                  >
                    &times;
                  </button>
                )}
              </div>

              {/* Dropdown list matching mockup */}
              {isCustomerDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-2 z-50 bg-[#181B24] rounded-2xl shadow-2xl border border-[rgba(255,255,255,0.12)] max-h-60 overflow-y-auto divide-y divide-[rgba(255,255,255,0.06)]">
                  {filteredParties.length > 0 ? (
                    filteredParties.map((u) => {
                      const isSelected = u.id === selectedUserId;
                      const due = u.dueAmount || 0;

                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setSelectedUserId(u.id);
                            setCustomerSearchQuery(u.name);
                            setIsCustomerDropdownOpen(false);
                          }}
                          className={`w-full px-4 py-3 text-left flex items-center justify-between transition cursor-pointer ${
                            isSelected
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "hover:bg-[#202430] text-[#F3F4F6]"
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <span className="font-bold text-sm block truncate">
                              {u.name}
                            </span>
                            {u.phone && (
                              <span className="text-[11px] text-gray-400 font-mono">
                                {u.phone}
                              </span>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <span
                              className={`text-xs font-mono font-semibold tabular-nums block ${
                                due > 0 ? "text-amber-400" : "text-gray-400"
                              }`}
                            >
                              Due: ₹{due.toLocaleString("en-IN")}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <div className="p-4 text-center text-xs text-gray-400">
                      No person found matching &quot;{customerSearchQuery}&quot;
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Current Outstanding Due Banner */}
          {currentCustomer && (
            <div className="bg-[#181B24] border border-[rgba(255,255,255,0.08)] p-3 rounded-lg flex items-center justify-between">
              <div>
                <p className="text-[11px] text-[#9CA3AF]">Current Outstanding Due</p>
                <p className="text-base font-bold font-mono text-[#F59E0B] tabular-nums mt-0.5">
                  ₹{currentDue.toLocaleString("en-IN")}
                </p>
              </div>
              {currentDue > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(currentDue)}
                  className="px-2.5 py-1 text-xs font-semibold text-[#7C86E0] bg-[#5E6AD2]/10 hover:bg-[#5E6AD2]/20 rounded-md border border-[#5E6AD2]/30 transition"
                >
                  Pay Full (₹{currentDue})
                </button>
              )}
            </div>
          )}

          {/* Amount Input */}
          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
              Amount to {paymentType === "RECEIVED" ? "Collect" : "Pay"} (₹) *
            </label>
            <input
              type="number"
              min="1"
              required
              placeholder="e.g. 15000"
              value={amount}
              onChange={(e) => setAmount(e.target.value === "" ? "" : Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-sm font-mono text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
            />
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1.5">
              Payment Method *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {paymentMethods.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center transition cursor-pointer ${
                    method === m.id
                      ? "bg-[#5E6AD2]/20 border-[#5E6AD2] text-white"
                      : "bg-[#181B24] border-[rgba(255,255,255,0.08)] text-[#9CA3AF] hover:text-white"
                  }`}
                >
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Payment Note */}
          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
              Payment Note / Reference (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. UPI Ref #893247 / Bank Transfer"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
            />
          </div>

          {/* Remaining Balance Preview */}
          <div className="p-3 rounded-lg bg-[#181B24]/60 border border-[rgba(255,255,255,0.06)] flex items-center justify-between text-xs">
            <span className="text-[#9CA3AF]">Remaining balance after payment:</span>
            <span className="font-mono font-bold text-[#F3F4F6] tabular-nums">
              ₹{Math.max(0, remainingDue).toLocaleString("en-IN")}
            </span>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[rgba(255,255,255,0.06)]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#181B24] text-[#9CA3AF] hover:text-white text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bs-btn-primary px-5 py-2 rounded-lg text-xs font-semibold"
            >
              {submitting ? "Processing..." : `Record ${paymentType === "RECEIVED" ? "Receipt" : "Payment"}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
