"use client";

import React, { useState, useEffect, useRef, useId } from "react";
import { Product, User, LabourCharge } from "../types";
import { isRawMaterialProduct } from "../lib/productUtils";
import { PackageIcon, AlertCircleIcon, SearchIcon } from "./icons";
import { ModalShell } from "./ModalShell";

export function LogRawMaterialModal({
  isOpen,
  onClose,
  products,
  users,
  labourCharges = [],
  onLogged,
}: {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  users: User[];
  labourCharges?: LabourCharge[];
  onLogged: (msg: string) => void;
}) {
  const rawMaterials = products.filter((p) => isRawMaterialProduct(p));
  const craftsmen = users.filter(
    (u) => u.role === "LABOUR" && labourCharges.some((c) => c.labourId === u.id)
  );

  const [usedDate, setUsedDate] = useState("");
  const [productId, setProductId] = useState<number | "">("");
  const [materialSearch, setMaterialSearch] = useState("");
  const [isMaterialDropdownOpen, setIsMaterialDropdownOpen] = useState(false);
  const [quantityUsed, setQuantityUsed] = useState<number | "">("");
  const [craftsmanId, setCraftsmanId] = useState<number | "">("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const materialRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);

  const dateId = useId();
  const materialInputId = useId();
  const qtyInputId = useId();
  const craftsmanSelectId = useId();
  const noteInputId = useId();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (materialRef.current && !materialRef.current.contains(e.target as Node)) {
        setIsMaterialDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (justOpened) {
      setError(null);
      setUsedDate(new Date().toISOString().split("T")[0]);
      setProductId("");
      setMaterialSearch("");
      setIsMaterialDropdownOpen(false);
      setQuantityUsed("");
      setCraftsmanId("");
      setNote("");
    }
  }, [isOpen]);

  const selectedMaterial = rawMaterials.find((p) => p.id === Number(productId));
  const qtyNum = typeof quantityUsed === "number" ? quantityUsed : 0;

  const filteredMaterials = rawMaterials.filter((m) => {
    const q = materialSearch.trim().toLowerCase();
    if (!q || (selectedMaterial && q === selectedMaterial.name.toLowerCase())) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      Boolean(m.category && m.category.toLowerCase().includes(q))
    );
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedMaterial) {
      setError("Please select a raw material.");
      return;
    }
    if (!qtyNum || !Number.isInteger(qtyNum) || qtyNum <= 0) {
      setError("Quantity used must be a whole number greater than 0.");
      return;
    }
    if (qtyNum > selectedMaterial.quantity) {
      setError(
        `Insufficient stock for '${selectedMaterial.name}'. Available: ${selectedMaterial.quantity}.`
      );
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/raw-material-usage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedMaterial.id,
          quantityUsed: qtyNum,
          craftsmanId: typeof craftsmanId === "number" ? craftsmanId : undefined,
          usedDate,
          note: note.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to log raw material usage.");

      onLogged(json.message);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error logging usage.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Log Raw Material Used"
      icon={<PackageIcon className="w-4 h-4" />}
      closeLabel="Close raw material usage dialog"
    >
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4">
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
              htmlFor={dateId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
            >
              Date *
            </label>
            <input
              id={dateId}
              name="usedDate"
              type="date"
              required
              value={usedDate}
              onChange={(e) => setUsedDate(e.target.value)}
              className="field-input w-full px-3 py-2 text-xs tabular-nums"
            />
          </div>

          <div ref={materialRef}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor={materialInputId}
                className="block text-xs font-medium text-[#B8B5AD]"
              >
                Raw Material *
              </label>
              {selectedMaterial && (
                <span className="text-[11px] font-medium text-[#52B79B] bg-[#172B25] px-2 py-0.5 rounded truncate max-w-[200px]">
                  {selectedMaterial.quantity} units available
                </span>
              )}
            </div>

            <div className="relative flex items-center">
              <SearchIcon className="w-4 h-4 text-[#8D8A82] absolute left-3 pointer-events-none" />
              <input
                id={materialInputId}
                name="rawMaterialSearch"
                type="text"
                autoComplete="off"
                placeholder={
                  rawMaterials.length > 0
                    ? "Search raw material…"
                    : "No raw materials in inventory yet…"
                }
                value={materialSearch}
                onFocus={(e) => {
                  setIsMaterialDropdownOpen(true);
                  e.target.select();
                }}
                onChange={(e) => {
                  setMaterialSearch(e.target.value);
                  setIsMaterialDropdownOpen(true);
                }}
                className="field-input w-full pl-9 pr-8 py-2 text-xs font-medium"
              />
              {materialSearch && (
                <button
                  type="button"
                  aria-label="Clear raw material selection"
                  onClick={() => {
                    setMaterialSearch("");
                    setProductId("");
                    setIsMaterialDropdownOpen(true);
                  }}
                  className="absolute right-2.5 text-[#8D8A82] hover:text-[#F3F2EE] p-1 text-base leading-none cursor-pointer"
                >
                  &times;
                </button>
              )}
            </div>

            {isMaterialDropdownOpen && (
              <div className="mt-1.5 bg-[#181D28] rounded-xl border border-white/[0.08] max-h-44 overflow-y-auto divide-y divide-white/[0.07]">
                {filteredMaterials.length > 0 ? (
                  filteredMaterials.map((m) => {
                    const isSelected = m.id === productId;
                    const outOfStock = m.quantity <= 0;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setProductId(m.id);
                          setMaterialSearch(m.name);
                          setIsMaterialDropdownOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left flex items-center justify-between transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-[#172B25] text-[#52B79B] font-semibold"
                            : "hover:bg-[#131720] text-[#F3F2EE]"
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <span className="font-medium text-xs block truncate">
                            {m.name}
                          </span>
                        </div>
                        <span
                          className={`text-xs font-semibold tabular-nums shrink-0 ${
                            outOfStock ? "text-[#F87171]" : "text-[#52B79B]"
                          }`}
                        >
                          {m.quantity} in stock
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <div className="p-3 text-center text-xs text-[#8D8A82]">
                    {rawMaterials.length === 0
                      ? "Add raw materials under Products & Stock -> Add Item first."
                      : `No raw materials match "${materialSearch}".`}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor={qtyInputId}
                className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
              >
                Quantity Used *
              </label>
              <input
                id={qtyInputId}
                name="quantityUsed"
                type="number"
                min="1"
                step="1"
                required
                value={quantityUsed}
                onChange={(e) =>
                  setQuantityUsed(e.target.value === "" ? "" : Number(e.target.value))
                }
                placeholder="e.g. 5…"
                className="field-input w-full px-3 py-2 text-xs tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor={craftsmanSelectId}
                className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
              >
                Used By (Optional)
              </label>
              <select
                id={craftsmanSelectId}
                name="craftsmanId"
                value={craftsmanId}
                onChange={(e) =>
                  setCraftsmanId(e.target.value ? Number(e.target.value) : "")
                }
                className="field-input w-full px-3 py-2 text-xs"
              >
                <option value="">General Workshop</option>
                {craftsmen.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor={noteInputId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
            >
              Note (Optional)
            </label>
            <input
              id={noteInputId}
              name="usageNote"
              type="text"
              placeholder="e.g. Used for 3 Door Almirah batch…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="field-input w-full px-3 py-2 text-xs"
            />
          </div>

          {selectedMaterial && (
            <div className="p-3 bg-[#181D28] border border-white/[0.08] rounded-xl text-xs space-y-1">
              <div className="flex justify-between text-[#B8B5AD]">
                <span>Current stock</span>
                <span className="font-medium text-[#F3F2EE] tabular-nums">
                  {selectedMaterial.quantity} units
                </span>
              </div>
              {qtyNum > 0 && (
                <div
                  className={`flex justify-between font-semibold pt-1 border-t border-white/[0.08] tabular-nums ${
                    selectedMaterial.quantity - qtyNum < 0
                      ? "text-[#F87171]"
                      : "text-[#52B79B]"
                  }`}
                >
                  <span>Stock after deduction</span>
                  <span>{selectedMaterial.quantity - qtyNum} units</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-white/[0.07] bg-[#0F131A]/90 flex items-center justify-end gap-2">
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
            disabled={submitting || rawMaterials.length === 0}
            className="btn-primary px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-60"
          >
            {submitting ? "Saving…" : "Deduct Stock & Log"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
