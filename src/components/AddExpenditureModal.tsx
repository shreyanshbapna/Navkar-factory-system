"use client";

import React, { useState, useEffect, useId } from "react";
import { User, PaymentMethod } from "../types";
import { CreditCardIcon, AlertCircleIcon } from "./icons";
import { ModalShell } from "./ModalShell";

const EXPENSE_TYPES = [
  "Labour Wage",
  "Raw Material",
  "Transport",
  "Electricity",
  "Rent",
  "Maintenance",
  "Other",
] as const;

const formatInr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

export function AddExpenditureModal({
  isOpen,
  onClose,
  users,
  onExpenditureRecorded,
}: {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  onExpenditureRecorded: (msg: string) => void;
}) {
  const [detail, setDetail] = useState("");
  const [expenseType, setExpenseType] = useState<string>("Raw Material");
  const [selectedCraftsmanId, setSelectedCraftsmanId] = useState<number | "">("");
  const [amount, setAmount] = useState<number | "">("");
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detailId = useId();
  const craftsmanId = useId();
  const amountId = useId();
  const noteId = useId();

  const craftsmen = users.filter((u) => u.role === "LABOUR");
  const selectedCraftsman = craftsmen.find((u) => u.id === selectedCraftsmanId);

  useEffect(() => {
    if (isOpen) {
      setDetail("");
      setExpenseType("Raw Material");
      setSelectedCraftsmanId("");
      setAmount("");
      setMethod("CASH");
      setNote("");
      setError(null);
    }
  }, [isOpen]);

  const paymentMethods: { id: PaymentMethod; label: string }[] = [
    { id: "CASH", label: "Cash" },
    { id: "UPI", label: "UPI / QR" },
    { id: "CARD", label: "Card / POS" },
    { id: "CHEQUE", label: "Cheque / Bank" },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!detail.trim()) {
      setError("Enter expenditure detail.");
      return;
    }

    if (!amount || amount <= 0) {
      setError("Amount must be greater than 0.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "EXPENSE",
          expenseDetail: detail.trim(),
          expenseType,
          userId:
            expenseType === "Labour Wage" && selectedCraftsmanId
              ? Number(selectedCraftsmanId)
              : undefined,
          amount: Number(amount),
          method,
          note: note.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Failed to record expenditure");
      }

      onExpenditureRecorded(
        `Recorded ${formatInr(Number(amount))} expenditure (${expenseType}).`
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save expenditure.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Add Expenditure"
      subtitle="Log workshop expense and adjust payment ledger"
      icon={<CreditCardIcon className="w-4 h-4" />}
      maxWidth="max-w-lg"
      zIndex="z-[60]"
      closeLabel="Close expenditure modal"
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
            <label
              htmlFor={detailId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
            >
              Expenditure Detail *
            </label>
            <input
              id={detailId}
              name="expenseDetail"
              type="text"
              required
              placeholder="e.g. Plywood sheets, Workshop electricity bill…"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              className="field-input w-full px-3 py-2 text-xs"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#B8B5AD] mb-1.5">
              Expenditure Type *
            </span>
            <div className="flex flex-wrap gap-1.5">
              {EXPENSE_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setExpenseType(t);
                    if (t !== "Labour Wage") setSelectedCraftsmanId("");
                  }}
                  aria-pressed={expenseType === t}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    expenseType === t
                      ? "bg-[#2B2113] border-[#D97706] text-[#FBBF24]"
                      : "bg-[#16181C] border-[#2B2F38] text-[#B8B5AD] hover:bg-[#1E2127]"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {expenseType === "Labour Wage" && craftsmen.length > 0 && (
            <div className="p-3 rounded-lg bg-[#1E2127] border border-[#2B2F38] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={craftsmanId}
                  className="block text-xs font-medium text-[#B8B5AD]"
                >
                  Craftsman (Optional)
                </label>
                {selectedCraftsman && selectedCraftsman.dueAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmount(selectedCraftsman.dueAmount)}
                    className="text-[11px] font-medium text-[#52B79B] hover:underline cursor-pointer tabular-nums"
                  >
                    Pay full payable ({formatInr(selectedCraftsman.dueAmount)})
                  </button>
                )}
              </div>
              <select
                id={craftsmanId}
                value={selectedCraftsmanId}
                onChange={(e) =>
                  setSelectedCraftsmanId(e.target.value ? Number(e.target.value) : "")
                }
                className="field-input w-full px-3 py-2 text-xs bg-[#16181C] text-[#F3F2EE]"
              >
                <option value="">General labour expense (no specific craftsman)</option>
                {craftsmen.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.dueAmount > 0 ? ` (Payable: ${formatInr(c.dueAmount)})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor={amountId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
            >
              Amount (₹) *
            </label>
            <input
              id={amountId}
              name="expenseAmount"
              type="number"
              min="1"
              required
              placeholder="e.g. 2500…"
              value={amount}
              onChange={(e) =>
                setAmount(e.target.value === "" ? "" : Number(e.target.value))
              }
              className="field-input w-full px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#B8B5AD] mb-1.5">
              Payment Mode *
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
              htmlFor={noteId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
            >
              Note (Optional)
            </label>
            <input
              id={noteId}
              name="expenseNote"
              type="text"
              placeholder="e.g. Paid in cash, invoice #412…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="field-input w-full px-3 py-2 text-xs"
            />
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
            {submitting ? "Saving…" : "Save Expenditure"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
