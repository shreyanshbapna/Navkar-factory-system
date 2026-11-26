"use client";

import React, { useState, useEffect, useRef } from "react";
import { User, Product } from "../types";
import { CloseIcon, HammerIcon, AlertCircleIcon, SearchIcon } from "./icons";
import { getWorkerProductRate } from "../lib/labourRates";

export function AddLabourChargeModal({
  isOpen,
  onClose,
  users,
  products,
  onChargeLogged,
  initialLabourId,
  initialProductId,
}: {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  products: Product[];
  onChargeLogged: (msg: string) => void;
  initialLabourId?: number;
  initialProductId?: number;
}) {
  const labourWorkers = users.filter((u) => u.role === "LABOUR");
  const furnitureProducts = products.filter(
    (p) =>
      p.productType !== "RAW_MATERIAL" &&
      (p.category || "").toLowerCase() !== "raw material" &&
      !(p.category || "").toLowerCase().includes("raw")
  );

  const [workDate, setWorkDate] = useState<string>("");
  const [labourId, setLabourId] = useState<number | "">("");
  const [productId, setProductId] = useState<number | "">("");
  const [quantity, setQuantity] = useState<number | "">("");

  // Search state for Craftsman
  const [craftsmanSearch, setCraftsmanSearch] = useState("");
  const [isCraftsmanDropdownOpen, setIsCraftsmanDropdownOpen] = useState(false);
  const craftsmanRef = useRef<HTMLDivElement>(null);

  // Search state for Product
  const [productSearch, setProductSearch] = useState("");
  const [isProductDropdownOpen, setIsProductDropdownOpen] = useState(false);
  const productRef = useRef<HTMLDivElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (craftsmanRef.current && !craftsmanRef.current.contains(e.target as Node)) {
        setIsCraftsmanDropdownOpen(false);
      }
      if (productRef.current && !productRef.current.contains(e.target as Node)) {
        setIsProductDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setWorkDate(new Date().toISOString().split("T")[0]);
      setQuantity("");
      setCraftsmanSearch("");
      setProductSearch("");
      setIsCraftsmanDropdownOpen(false);
      setIsProductDropdownOpen(false);

      const targetLabourId =
        initialLabourId && labourWorkers.some((l) => l.id === initialLabourId)
          ? initialLabourId
          : "";
      setLabourId(targetLabourId);
      const targetWorker = labourWorkers.find((l) => l.id === targetLabourId);
      setCraftsmanSearch(targetWorker ? targetWorker.name : "");

      const targetProductId =
        initialProductId && furnitureProducts.some((p) => p.id === initialProductId)
          ? initialProductId
          : "";
      setProductId(targetProductId);
      const targetProd =
        furnitureProducts.find((p) => p.id === targetProductId) ||
        products.find((p) => p.id === targetProductId);
      setProductSearch(targetProd ? targetProd.name : "");
    }
  }, [isOpen, initialLabourId, initialProductId]);

  if (!isOpen) return null;

  const selectedWorker = users.find((u) => u.id === Number(labourId));
  const selectedProduct = products.find((p) => p.id === Number(productId));

  const configuredRate =
    selectedWorker && selectedProduct
      ? getWorkerProductRate(
          selectedWorker.id,
          selectedProduct.id,
          selectedWorker.name,
          selectedProduct.price || 10000,
          selectedProduct.category || ""
        )
      : 1200;

  const units = typeof quantity === "number" ? quantity : 0;
  const calculatedTotal = configuredRate * units;

  const filteredCraftsmen = labourWorkers.filter((w) => {
    const q = craftsmanSearch.trim().toLowerCase();
    if (!q || (selectedWorker && q === selectedWorker.name.toLowerCase())) return true;
    const matchName = w.name.toLowerCase().includes(q);
    const matchPhone = w.phone && w.phone.toLowerCase().includes(q);
    return matchName || matchPhone;
  });

  const filteredProducts = furnitureProducts.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    if (!q || (selectedProduct && q === selectedProduct.name.toLowerCase())) return true;
    const matchName = p.name.toLowerCase().includes(q);
    const matchCategory = p.category && p.category.toLowerCase().includes(q);
    return matchName || matchCategory;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!workDate) {
      setError("Please select a date");
      return;
    }

    if (!labourId) {
      setError("Please select a craftsman");
      return;
    }

    if (!productId) {
      setError("Please select a product");
      return;
    }

    if (!units || units <= 0) {
      setError("Quantity must be at least 1");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/labour-charge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          labourId: Number(labourId),
          productId: Number(productId),
          unitsBuilt: units,
          workDate: workDate,
          chargeAmount: calculatedTotal,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to log daily production");

      onChargeLogged(
        `Logged ${units} unit(s) of '${selectedProduct?.name}' built by ${selectedWorker?.name}. Stock updated!`
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error logging production");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-[#111319] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-[rgba(255,255,255,0.08)] text-[#F3F4F6]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(255,255,255,0.08)] bg-[#0E0E16]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#5E6AD2]/10 text-[#7C86E0] rounded-lg border border-[#5E6AD2]/20">
              <HammerIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#F3F4F6]">
                Build
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Log completed units, credit craftsman wage, and update finished stock
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#6B7280] hover:text-white hover:bg-[#181B24] transition"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#EF4444] text-xs">
              <AlertCircleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Date */}
          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
              Date *
            </label>
            <input
              type="date"
              required
              value={workDate}
              onChange={(e) => setWorkDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
            />
          </div>

          {/* 2. Craftsman (Search Bar Dropdown matching mockup) */}
          <div ref={craftsmanRef}>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-[#9CA3AF]">
                Craftsman *
              </label>
              {selectedWorker && (
                <span className="text-[10px] font-mono font-bold text-[#22C55E] bg-[#22C55E]/10 px-2 py-0.5 rounded border border-[#22C55E]/20">
                  Selected: {selectedWorker.name}
                </span>
              )}
            </div>

            <div className="relative">
              <div
                className={`flex items-center px-3.5 py-2.5 rounded-2xl border-2 transition-all ${
                  isCraftsmanDropdownOpen
                    ? "border-emerald-500 bg-[#181B24] shadow-[0_0_15px_rgba(16,185,129,0.18)] ring-2 ring-emerald-500/20"
                    : "border-[rgba(255,255,255,0.12)] bg-[#181B24] hover:border-[rgba(255,255,255,0.22)]"
                }`}
              >
                <SearchIcon className="w-4 h-4 text-gray-400 shrink-0 mr-2.5" />
                <input
                  type="text"
                  placeholder="Search craftsman by name..."
                  value={craftsmanSearch}
                  onFocus={(e) => {
                    setIsCraftsmanDropdownOpen(true);
                    e.target.select();
                  }}
                  onChange={(e) => {
                    setCraftsmanSearch(e.target.value);
                    setIsCraftsmanDropdownOpen(true);
                  }}
                  className="w-full bg-transparent text-sm font-semibold text-[#F3F4F6] placeholder-gray-400 focus:outline-none"
                />
                {craftsmanSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setCraftsmanSearch("");
                      setLabourId("");
                      setIsCraftsmanDropdownOpen(true);
                    }}
                    className="p-1 text-gray-400 hover:text-white transition shrink-0 cursor-pointer text-lg leading-none"
                    title="Clear search"
                  >
                    &times;
                  </button>
                )}
              </div>

              {/* Dropdown List matching mockup */}
              {isCraftsmanDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-2 z-50 bg-[#181B24] rounded-2xl shadow-2xl border border-[rgba(255,255,255,0.12)] max-h-56 overflow-y-auto divide-y divide-[rgba(255,255,255,0.06)]">
                  {filteredCraftsmen.length > 0 ? (
                    filteredCraftsmen.map((w) => {
                      const isSelected = w.id === labourId;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => {
                            setLabourId(w.id);
                            setCraftsmanSearch(w.name);
                            setIsCraftsmanDropdownOpen(false);
                          }}
                          className={`w-full px-4 py-3 text-left flex items-center justify-between transition cursor-pointer ${
                            isSelected
                              ? "bg-emerald-500/15 text-emerald-400 font-bold"
                              : "hover:bg-[#202430] text-[#F3F4F6]"
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <span className="font-bold text-sm block truncate">
                              {w.name}
                            </span>
                            {w.phone && (
                              <span className="text-[11px] text-gray-400 font-mono">
                                Phone: {w.phone}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-mono font-bold text-[#7C86E0] bg-[#5E6AD2]/10 px-2 py-0.5 rounded border border-[#5E6AD2]/20 shrink-0">
                            CRAFTSMAN
                          </span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="p-4 text-center text-xs text-gray-400">
                      No craftsmen match &quot;{craftsmanSearch}&quot;
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 3. Product (Search Bar Dropdown matching mockup) */}
          <div ref={productRef}>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-[#9CA3AF]">
                Product *
              </label>
              {selectedProduct && (
                <span className="text-[10px] font-mono font-bold text-[#22C55E] bg-[#22C55E]/10 px-2 py-0.5 rounded border border-[#22C55E]/20 truncate max-w-[200px]">
                  Selected: {selectedProduct.name}
                </span>
              )}
            </div>

            <div className="relative">
              <div
                className={`flex items-center px-3.5 py-2.5 rounded-2xl border-2 transition-all ${
                  isProductDropdownOpen
                    ? "border-emerald-500 bg-[#181B24] shadow-[0_0_15px_rgba(16,185,129,0.18)] ring-2 ring-emerald-500/20"
                    : "border-[rgba(255,255,255,0.12)] bg-[#181B24] hover:border-[rgba(255,255,255,0.22)]"
                }`}
              >
                <SearchIcon className="w-4 h-4 text-gray-400 shrink-0 mr-2.5" />
                <input
                  type="text"
                  placeholder="Search product by name or category..."
                  value={productSearch}
                  onFocus={(e) => {
                    setIsProductDropdownOpen(true);
                    e.target.select();
                  }}
                  onChange={(e) => {
                    setProductSearch(e.target.value);
                    setIsProductDropdownOpen(true);
                  }}
                  className="w-full bg-transparent text-sm font-semibold text-[#F3F4F6] placeholder-gray-400 focus:outline-none"
                />
                {productSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setProductSearch("");
                      setProductId("");
                      setIsProductDropdownOpen(true);
                    }}
                    className="p-1 text-gray-400 hover:text-white transition shrink-0 cursor-pointer text-lg leading-none"
                    title="Clear search"
                  >
                    &times;
                  </button>
                )}
              </div>

              {/* Dropdown List matching mockup */}
              {isProductDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-2 z-50 bg-[#181B24] rounded-2xl shadow-2xl border border-[rgba(255,255,255,0.12)] max-h-56 overflow-y-auto divide-y divide-[rgba(255,255,255,0.06)]">
                  {filteredProducts.length > 0 ? (
                    filteredProducts.map((p) => {
                      const isSelected = p.id === productId;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setProductId(p.id);
                            setProductSearch(p.name);
                            setIsProductDropdownOpen(false);
                          }}
                          className={`w-full px-4 py-3 text-left flex items-center justify-between transition cursor-pointer ${
                            isSelected
                              ? "bg-emerald-500/15 text-emerald-400 font-bold"
                              : "hover:bg-[#202430] text-[#F3F4F6]"
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <span className="font-bold text-sm block truncate">
                              {p.name}
                            </span>
                            {p.category && (
                              <span className="text-[11px] text-gray-400">
                                {p.category}
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-mono font-semibold text-[#9CA3AF] tabular-nums shrink-0">
                            ₹{(p.price || 0).toLocaleString("en-IN")}
                          </span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="p-4 text-center text-xs text-gray-400">
                      No products match &quot;{productSearch}&quot;
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 4. Quantity */}
          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
              Quantity (Units Built) *
            </label>
            <input
              type="number"
              min="1"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="e.g. 5"
              className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs font-mono text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
            />
          </div>

          {/* Piece-Rate Summary */}
          {selectedWorker && selectedProduct && units > 0 && (
            <div className="p-3 bg-[#181B24] border border-[rgba(255,255,255,0.08)] rounded-xl text-xs space-y-1">
              <div className="flex justify-between text-[#9CA3AF]">
                <span>Configured rate:</span>
                <span className="font-mono text-[#F3F4F6]">₹{configuredRate.toLocaleString("en-IN")} / pc</span>
              </div>
              <div className="flex justify-between font-bold text-[#22C55E] pt-1 border-t border-[rgba(255,255,255,0.04)]">
                <span>Total wage to credit:</span>
                <span className="font-mono tabular-nums">₹{calculatedTotal.toLocaleString("en-IN")}</span>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[rgba(255,255,255,0.06)]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#181B24] text-[#9CA3AF] hover:text-white text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bs-btn-primary px-5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
            >
              {submitting ? "Logging..." : "Log Work & Credit Wage"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
