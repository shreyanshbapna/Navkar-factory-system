"use client";

import React, { useState, useEffect, useRef, useId } from "react";
import { User, Product, LabourCharge } from "../types";
import { HammerIcon, AlertCircleIcon, SearchIcon } from "./icons";
import {
  getWorkerProductRate,
  buildWorkerRateLookup,
  buildProductRateLookup,
} from "../lib/labourRates";
import { isRawMaterialProduct } from "../lib/productUtils";
import { ModalShell } from "./ModalShell";

const formatInr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

export function AddLabourChargeModal({
  isOpen,
  onClose,
  users,
  products,
  labourCharges = [],
  onChargeLogged,
  initialLabourId,
  initialProductId,
}: {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  products: Product[];
  labourCharges?: LabourCharge[];
  onChargeLogged: (msg: string) => void;
  initialLabourId?: number;
  initialProductId?: number;
}) {
  const labourWorkers = users.filter(
    (u) =>
      u.role === "LABOUR" &&
      (labourCharges.some((c) => c.labourId === u.id) ||
        (initialLabourId ? u.id === initialLabourId : false))
  );
  const furnitureProducts = products.filter((p) => !isRawMaterialProduct(p));
  const dbRatesMap = buildWorkerRateLookup(labourCharges);
  const previousRatesMap = buildProductRateLookup(labourCharges);

  const [workDate, setWorkDate] = useState<string>("");
  const [labourId, setLabourId] = useState<number | "">("");
  const [productId, setProductId] = useState<number | "">("");
  const [quantity, setQuantity] = useState<number | "">("");

  const [craftsmanSearch, setCraftsmanSearch] = useState("");
  const [isCraftsmanDropdownOpen, setIsCraftsmanDropdownOpen] = useState(false);
  const craftsmanRef = useRef<HTMLDivElement>(null);

  const [productSearch, setProductSearch] = useState("");
  const [isProductDropdownOpen, setIsProductDropdownOpen] = useState(false);
  const productRef = useRef<HTMLDivElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const dateId = useId();
  const craftsmanInputId = useId();
  const productInputId = useId();
  const qtyInputId = useId();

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
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;

    if (justOpened) {
      setError(null);
      setWorkDate(new Date().toISOString().split("T")[0]);
      setQuantity("");
      setIsCraftsmanDropdownOpen(false);
      setIsProductDropdownOpen(false);

      const workers = users.filter(
        (u) =>
          u.role === "LABOUR" &&
          (labourCharges.some((c) => c.labourId === u.id) ||
            (initialLabourId ? u.id === initialLabourId : false))
      );
      const furniture = products.filter((p) => !isRawMaterialProduct(p));

      const targetLabourId =
        initialLabourId && workers.some((l) => l.id === initialLabourId)
          ? initialLabourId
          : "";
      setLabourId(targetLabourId);
      const targetWorker = workers.find((l) => l.id === targetLabourId);
      setCraftsmanSearch(targetWorker ? targetWorker.name : "");

      const targetProductId =
        initialProductId && furniture.some((p) => p.id === initialProductId)
          ? initialProductId
          : "";
      setProductId(targetProductId);
      const targetProd =
        furniture.find((p) => p.id === targetProductId) ||
        products.find((p) => p.id === targetProductId);
      setProductSearch(targetProd ? targetProd.name : "");
    }
  }, [isOpen, initialLabourId, initialProductId, users, products, labourCharges]);

  const selectedWorker = users.find((u) => u.id === Number(labourId));
  const selectedProduct = products.find((p) => p.id === Number(productId));

  const configuredRate =
    selectedWorker && selectedProduct
      ? getWorkerProductRate(
          selectedWorker.id,
          selectedProduct.id,
          selectedWorker.name,
          selectedProduct.price || 10000,
          selectedProduct.category || "",
          dbRatesMap,
          previousRatesMap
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
      setError("Select a work date.");
      return;
    }
    if (!labourId) {
      setError("Select a craftsman.");
      return;
    }
    if (!productId) {
      setError("Select a product.");
      return;
    }
    if (!units || units <= 0) {
      setError("Quantity must be at least 1.");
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
          workDate,
          chargeAmount: calculatedTotal,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to log daily production");

      onChargeLogged(
        `Logged ${units} unit(s) of '${selectedProduct?.name}' by ${selectedWorker?.name}.`
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error logging production.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Log Built Units"
      icon={<HammerIcon className="w-4 h-4" />}
      closeLabel="Close build modal"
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
            name="workDate"
            type="date"
            required
            value={workDate}
            onChange={(e) => setWorkDate(e.target.value)}
            className="field-input w-full px-3 py-2 text-xs tabular-nums"
          />
        </div>

        {/* Craftsman Search Selector */}
        <div ref={craftsmanRef}>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor={craftsmanInputId}
              className="block text-xs font-medium text-[#B8B5AD]"
            >
              Craftsman *
            </label>
            {selectedWorker && (
              <span className="text-[11px] font-medium text-[#52B79B] bg-[#172B25] px-2 py-0.5 rounded truncate max-w-[180px]">
                Selected: {selectedWorker.name}
              </span>
            )}
          </div>

          <div className="relative flex items-center">
            <SearchIcon className="w-4 h-4 text-[#8D8A82] absolute left-3 pointer-events-none" />
            <input
              id={craftsmanInputId}
              name="craftsmanSearch"
              type="text"
              autoComplete="off"
              placeholder="Search craftsman by name…"
              value={craftsmanSearch}
              onFocus={(e) => {
                setIsCraftsmanDropdownOpen(true);
                e.target.select();
              }}
              onChange={(e) => {
                setCraftsmanSearch(e.target.value);
                setIsCraftsmanDropdownOpen(true);
              }}
              className="field-input w-full pl-9 pr-8 py-2 text-xs font-medium"
            />
            {craftsmanSearch && (
              <button
                type="button"
                aria-label="Clear craftsman selection"
                onClick={() => {
                  setCraftsmanSearch("");
                  setLabourId("");
                  setIsCraftsmanDropdownOpen(true);
                }}
                className="absolute right-2.5 text-[#8D8A82] hover:text-[#F3F2EE] p-1 text-base leading-none cursor-pointer"
              >
                &times;
              </button>
            )}
          </div>

          {isCraftsmanDropdownOpen && (
            <div className="mt-1.5 bg-[#181D28] rounded-xl border border-white/[0.08] max-h-40 overflow-y-auto divide-y divide-white/[0.07]">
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
                      className={`w-full px-3.5 py-2 text-left flex items-center justify-between transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#172B25] text-[#52B79B] font-semibold"
                          : "hover:bg-[#131720] text-[#F3F2EE]"
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-medium text-xs block truncate">
                          {w.name}
                        </span>
                        {w.phone && (
                          <span className="text-[11px] text-[#8D8A82] tabular-nums">
                            {w.phone}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-[#B8B5AD] bg-[#202736] px-2 py-0.5 rounded shrink-0">
                        Craftsman
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="p-3 text-center text-xs text-[#8D8A82]">
                  {craftsmanSearch.trim()
                    ? `No working craftsmen match "${craftsmanSearch}".`
                    : "No working craftsmen yet. Add a price list via Create Labour & Price List first."}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Product Search Selector */}
        <div ref={productRef}>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor={productInputId}
              className="block text-xs font-medium text-[#B8B5AD]"
            >
              Product *
            </label>
            {selectedProduct && (
              <span className="text-[11px] font-medium text-[#52B79B] bg-[#172B25] px-2 py-0.5 rounded truncate max-w-[180px]">
                Selected: {selectedProduct.name}
              </span>
            )}
          </div>

          <div className="relative flex items-center">
            <SearchIcon className="w-4 h-4 text-[#8D8A82] absolute left-3 pointer-events-none" />
            <input
              id={productInputId}
              name="productSearch"
              type="text"
              autoComplete="off"
              placeholder="Search product by name or category…"
              value={productSearch}
              onFocus={(e) => {
                setIsProductDropdownOpen(true);
                e.target.select();
              }}
              onChange={(e) => {
                setProductSearch(e.target.value);
                setIsProductDropdownOpen(true);
              }}
              className="field-input w-full pl-9 pr-8 py-2 text-xs font-medium"
            />
            {productSearch && (
              <button
                type="button"
                aria-label="Clear product selection"
                onClick={() => {
                  setProductSearch("");
                  setProductId("");
                  setIsProductDropdownOpen(true);
                }}
                className="absolute right-2.5 text-[#8D8A82] hover:text-[#F3F2EE] p-1 text-base leading-none cursor-pointer"
              >
                &times;
              </button>
            )}
          </div>

          {isProductDropdownOpen && (
            <div className="mt-1.5 bg-[#181D28] rounded-xl border border-white/[0.08] max-h-44 overflow-y-auto divide-y divide-white/[0.07]">
              {filteredProducts.length > 0 ? (
                filteredProducts.map((p) => {
                  const isSelected = p.id === productId;
                  const rowRate = getWorkerProductRate(
                    selectedWorker?.id ?? 0,
                    p.id,
                    selectedWorker?.name ?? "",
                    p.price || 10000,
                    p.category || "",
                    dbRatesMap,
                    previousRatesMap
                  );

                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setProductId(p.id);
                        setProductSearch(p.name);
                        setIsProductDropdownOpen(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left flex items-center justify-between transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#172B25] text-[#52B79B] font-semibold"
                          : "hover:bg-[#131720] text-[#F3F2EE]"
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-medium text-xs block truncate">
                          {p.name}
                        </span>
                        {p.category && (
                          <span className="text-[11px] text-[#8D8A82]">
                            {p.category}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-[#52B79B] tabular-nums shrink-0">
                        {formatInr(rowRate)} / pc
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="p-3 text-center text-xs text-[#8D8A82]">
                  No products match &ldquo;{productSearch}&rdquo;.
                </div>
              )}
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor={qtyInputId}
            className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
          >
            Quantity (Units Built) *
          </label>
          <input
            id={qtyInputId}
            name="unitsBuilt"
            type="number"
            min="1"
            required
            value={quantity}
            onChange={(e) =>
              setQuantity(e.target.value === "" ? "" : Number(e.target.value))
            }
            placeholder="e.g. 5…"
            className="field-input w-full px-3 py-2 text-xs tabular-nums"
          />
        </div>

        {selectedWorker && selectedProduct && (
          <div className="p-3 bg-[#181D28] border border-white/[0.08] rounded-xl text-xs space-y-1">
            <div className="flex justify-between text-[#B8B5AD]">
              <span>Piece rate</span>
              <span className="font-medium text-[#F3F2EE] tabular-nums">
                {formatInr(configuredRate)} / pc
              </span>
            </div>
            {units > 0 && (
              <div className="flex justify-between font-semibold text-[#52B79B] pt-1 border-t border-white/[0.08]">
                <span>Total wage to credit</span>
                <span className="tabular-nums">{formatInr(calculatedTotal)}</span>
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
            disabled={submitting}
            className="btn-primary px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-60"
          >
            {submitting ? "Logging…" : "Log Work & Credit Wage"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
