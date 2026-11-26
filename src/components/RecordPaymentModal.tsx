"use client";

import React, { useState, useEffect, useRef, useId } from "react";
import { User, PaymentMethod } from "../types";
import { CreditCardIcon, AlertCircleIcon, SearchIcon } from "./icons";
import { ModalShell } from "./ModalShell";

const formatInr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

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

  const [customerSearchQuery, setCustomerSearchQuery] = useState(
    preselectedUser?.name || ""
  );
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const partyInputId = useId();
  const amountInputId = useId();
  const noteInputId = useId();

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
      setError("Select a customer or party.");
      return;
    }

    if (!amount || amount <= 0) {
      setError("Payment amount must be greater than 0.");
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
          ? `Recorded ${formatInr(payAmount)} paid to ${currentCustomer?.name || "party"}.`
          : `Recorded ${formatInr(payAmount)} received from ${currentCustomer?.name || "party"}.`
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to record payment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Record Payment"
      subtitle="Log money received or paid to a party"
      icon={<CreditCardIcon className="w-4 h-4" />}
      maxWidth="max-w-lg"
      zIndex="z-[60]"
      closeLabel="Close payment dialog"
    >
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 p-3 rounded-lg bg-[#2C1618] border border-[#5F262A] text-[#F87171] text-xs font-medium"
          >
            <AlertCircleIcon className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <span className="block text-xs font-medium text-[#B8B5AD] mb-1.5">
            Payment Direction *
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPaymentType("RECEIVED")}
              aria-pressed={paymentType === "RECEIVED"}
              className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                paymentType === "RECEIVED"
                  ? "bg-[#172B25] text-[#52B79B] border-[#52B79B]"
                  : "bg-[#16181C] text-[#B8B5AD] border-[#2B2F38] hover:bg-[#1E2127]"
              }`}
            >
              Received (Money In)
            </button>

            <button
              type="button"
              onClick={() => setPaymentType("GIVEN")}
              aria-pressed={paymentType === "GIVEN"}
              className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                paymentType === "GIVEN"
                  ? "bg-[#2B2113] text-[#FBBF24] border-[#D97706]"
                  : "bg-[#16181C] text-[#B8B5AD] border-[#2B2F38] hover:bg-[#1E2127]"
              }`}
            >
              Paid (Money Out)
            </button>
          </div>
        </div>

        {/* Searchable Party Selector */}
        <div ref={dropdownRef}>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor={partyInputId}
              className="block text-xs font-medium text-[#B8B5AD]"
            >
              Party / Contact *
            </label>
            {currentCustomer && (
              <span className="text-[11px] font-medium text-[#52B79B] bg-[#172B25] px-2 py-0.5 rounded truncate max-w-[180px]">
                Selected: {currentCustomer.name}
              </span>
            )}
          </div>

          <div className="relative flex items-center">
            <SearchIcon className="w-4 h-4 text-[#8D8A82] absolute left-3 pointer-events-none" />
            <input
              id={partyInputId}
              name="partySearch"
              type="text"
              autoComplete="off"
              placeholder="Search person by name or phone…"
              value={customerSearchQuery}
              onFocus={(e) => {
                setIsCustomerDropdownOpen(true);
                e.target.select();
              }}
              onChange={(e) => {
                setCustomerSearchQuery(e.target.value);
                setIsCustomerDropdownOpen(true);
              }}
              className="field-input w-full pl-9 pr-8 py-2 text-xs font-medium"
            />
            {customerSearchQuery && (
              <button
                type="button"
                aria-label="Clear selected party"
                onClick={() => {
                  setCustomerSearchQuery("");
                  setSelectedUserId("");
                  setIsCustomerDropdownOpen(true);
                }}
                className="absolute right-2.5 text-[#8D8A82] hover:text-[#F3F2EE] p-1 text-base leading-none cursor-pointer"
              >
                &times;
              </button>
            )}
          </div>

          {isCustomerDropdownOpen && (
            <div className="mt-1.5 bg-[#1E2127] rounded-xl border border-[#2B2F38] max-h-44 overflow-y-auto divide-y divide-[#2B2F38]">
              {filteredParties.length > 0 ? (
                filteredParties.map((u) => {
                  const isSelected = u.id === selectedUserId;
                  const due = u.dueAmount || 0;
                  const balanceLabel =
                    u.role === "LABOUR"
                      ? due > 0
                        ? `Payable: ${formatInr(due)}`
                        : due < 0
                        ? `Advance: ${formatInr(Math.abs(due))}`
                        : "Settled"
                      : `Due: ${formatInr(due)}`;

                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setSelectedUserId(u.id);
                        setCustomerSearchQuery(u.name);
                        setIsCustomerDropdownOpen(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left flex items-center justify-between transition-colors cursor-pointer ${
                        isSelected ? "bg-[#172B25] text-[#52B79B]" : "hover:bg-[#16181C] text-[#F3F2EE]"
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-semibold text-xs block truncate">
                          {u.name}
                        </span>
                        {u.phone && (
                          <span className="text-[11px] text-[#8D8A82] tabular-nums">
                            {u.phone}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-xs font-medium tabular-nums shrink-0 ${
                          due > 0 ? "text-[#FBBF24]" : "text-[#8D8A82]"
                        }`}
                      >
                        {balanceLabel}
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="p-3 text-center text-xs text-[#8D8A82]">
                  No party matches &ldquo;{customerSearchQuery}&rdquo;.
                </div>
              )}
            </div>
          )}
        </div>

        {currentCustomer && (
          <div className="bg-[#1E2127] border border-[#2B2F38] p-3 rounded-lg flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-[#8D8A82]">
                {currentCustomer.role === "LABOUR"
                  ? currentDue < 0
                    ? "Advance Paid"
                    : "Wages Payable"
                  : "Current Outstanding Balance"}
              </p>
              <p className="text-base font-semibold text-[#F3F2EE] tabular-nums mt-0.5">
                {formatInr(Math.abs(currentDue))}
              </p>
            </div>
            {currentDue > 0 && (
              <button
                type="button"
                onClick={() => setAmount(currentDue)}
                className="btn-secondary px-2.5 py-1 text-xs font-medium cursor-pointer shrink-0"
              >
                Pay Full ({formatInr(currentDue)})
              </button>
            )}
          </div>
        )}

        <div>
          <label
            htmlFor={amountInputId}
            className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
          >
            Amount to {paymentType === "RECEIVED" ? "Collect" : "Pay"} (₹) *
          </label>
          <input
            id={amountInputId}
            name="paymentAmount"
            type="number"
            min="1"
            required
            placeholder="e.g. 15000…"
            value={amount}
            onChange={(e) =>
              setAmount(e.target.value === "" ? "" : Number(e.target.value))
            }
            className="field-input w-full px-3 py-2 text-sm tabular-nums"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-[#B8B5AD] mb-1.5">
            Payment Method *
          </span>
          <div className="grid grid-cols-2 gap-2">
            {paymentMethods.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMethod(m.id)}
                aria-pressed={method === m.id}
                className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  method === m.id
                    ? "bg-[#172B25] border-[#52B79B] text-[#52B79B]"
                    : "bg-[#16181C] border-[#2B2F38] text-[#B8B5AD] hover:bg-[#1E2127]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor={noteInputId}
            className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
          >
            Reference Note (Optional)
          </label>
          <input
            id={noteInputId}
            name="paymentNote"
            type="text"
            placeholder="e.g. UPI Ref #893247 or Bank Transfer…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="field-input w-full px-3 py-2 text-xs"
          />
        </div>

        <div className="p-3 rounded-lg bg-[#1E2127] border border-[#2B2F38] flex items-center justify-between text-xs">
          <span className="text-[#B8B5AD]">Balance after payment</span>
          <span className="font-semibold text-[#F3F2EE] tabular-nums">
            {formatInr(Math.max(0, remainingDue))}
          </span>
        </div>
        </div>

        <div className="shrink-0 px-4 sm:px-5 py-3.5 border-t border-[#2B2F38] bg-[#16181C] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="btn-secondary px-4 py-2 text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? "Saving…"
              : paymentType === "RECEIVED"
              ? "Record Receipt"
              : "Record Payment"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
