"use client";

import React, { useState, useId } from "react";
import { Product } from "../types";
import { isRawMaterialProduct } from "../lib/productUtils";
import { PlusIcon, SearchIcon } from "./icons";
import { ModalShell } from "./ModalShell";

export function ProductsTab({
  products,
  onOpenAddProduct,
  onStockAdjusted,
}: {
  products: Product[];
  onOpenAddProduct: () => void;
  onStockAdjusted: (msg: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "FURNITURE" | "RAW_MATERIAL">("FURNITURE");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Stock adjustment modal state
  const [adjustAmount, setAdjustAmount] = useState<number | "">("");
  const [rawMaterialAction, setRawMaterialAction] = useState<"ADD" | "SUBTRACT">("ADD");
  const [submitting, setSubmitting] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const searchId = useId();
  const adjustInputId = useId();

  const furnitureProducts = products.filter((p) => !isRawMaterialProduct(p));
  const rawMaterials = products.filter((p) => isRawMaterialProduct(p));

  const filtered = products.filter((p) => {
    const raw = isRawMaterialProduct(p);
    if (typeFilter === "FURNITURE" && raw) return false;
    if (typeFilter === "RAW_MATERIAL" && !raw) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = p.name.toLowerCase().includes(q);
      const matchCat = p.category && p.category.toLowerCase().includes(q);
      if (!matchName && !matchCat) return false;
    }
    return true;
  });

  const handleOpenAdjust = (p: Product) => {
    if (!isRawMaterialProduct(p)) return;
    setSelectedProduct(p);
    setAdjustAmount("");
    setRawMaterialAction("ADD");
    setAdjustError(null);
  };

  const handleCloseAdjust = () => {
    setSelectedProduct(null);
    setAdjustAmount("");
    setAdjustError(null);
  };

  const handleApplyAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setAdjustError(null);

    const qty = typeof adjustAmount === "number" ? adjustAmount : 0;
    if (qty <= 0) {
      setAdjustError("Enter a quantity greater than 0.");
      return;
    }

    const raw = isRawMaterialProduct(selectedProduct);
    const delta = !raw ? qty : rawMaterialAction === "ADD" ? qty : -qty;

    if (delta < 0 && selectedProduct.quantity + delta < 0) {
      setAdjustError(`Cannot reduce below 0. Current stock is ${selectedProduct.quantity}.`);
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/product", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedProduct.id,
          adjustStock: delta,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to adjust stock");

      const actionText = delta > 0 ? `added ${delta}` : `reduced ${Math.abs(delta)}`;
      onStockAdjusted(`Stock for ${selectedProduct.name} (${actionText}) updated.`);
      handleCloseAdjust();
    } catch (err: unknown) {
      setAdjustError(err instanceof Error ? err.message : "Error adjusting stock.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 md:flex-1 md:min-h-0 flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F2EE]">
          Products &amp; Stock
        </h1>

        <button
          type="button"
          onClick={onOpenAddProduct}
          className="btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer self-start sm:self-auto"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Add Item</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter inventory by type">
          <button
            type="button"
            onClick={() => setTypeFilter("ALL")}
            aria-pressed={typeFilter === "ALL"}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${typeFilter === "ALL"
              ? "bg-[#2B6E5C] text-white"
              : "bg-[#181D28] text-[#B8B5AD] hover:text-[#F3F2EE] hover:bg-[#202736] border border-white/[0.08]"
              }`}
          >
            All Items ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTypeFilter("FURNITURE")}
            aria-pressed={typeFilter === "FURNITURE"}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${typeFilter === "FURNITURE"
              ? "bg-[#2B6E5C] text-white"
              : "bg-[#181D28] text-[#B8B5AD] hover:text-[#F3F2EE] hover:bg-[#202736] border border-white/[0.08]"
              }`}
          >
            Furniture ({furnitureProducts.length})
          </button>
          <button
            type="button"
            onClick={() => setTypeFilter("RAW_MATERIAL")}
            aria-pressed={typeFilter === "RAW_MATERIAL"}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${typeFilter === "RAW_MATERIAL"
              ? "bg-[#D97706] text-white"
              : "bg-[#181D28] text-[#B8B5AD] hover:text-[#F3F2EE] hover:bg-[#202736] border border-white/[0.08]"
              }`}
          >
            Raw Materials ({rawMaterials.length})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor={searchId} className="sr-only">
            Search inventory items
          </label>
          <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8D8A82]" />
          <input
            id={searchId}
            name="productSearch"
            type="search"
            placeholder={
              typeFilter === "ALL"
                ? "Search product or category…"
                : "Search item name…"
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="field-input w-full pl-9 pr-3 py-2 text-xs"
          />
        </div>
      </div>

      {/* Inventory Table */}
      <div className="surface-card overflow-hidden flex flex-col min-h-0">
        <div className="table-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#181D28] text-[#8D8A82] font-medium border-b border-white/[0.08]">
                <th className="py-3 px-5">Item</th>
                {typeFilter === "ALL" && (
                  <th className="py-3 px-4 hidden sm:table-cell">Category</th>
                )}
                <th className="py-3 px-5 text-right">In Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07] text-[#B8B5AD]">
              {filtered.length > 0 ? (
                filtered.map((p, index) => {
                  const raw = isRawMaterialProduct(p);
                  const isZero = p.quantity <= 0;
                  const isLow = p.quantity <= 10 && !isZero;

                  return (
                    <tr key={p.id} className="hover:bg-[#181D28] transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-md flex items-center justify-center font-semibold text-xs text-[#8D8A82] bg-[#202736] shrink-0 tabular-nums">
                            {index + 1}
                          </span>
                          <div className="min-w-0">
                            <span className="font-semibold text-[#F3F2EE] text-sm block truncate">
                              {p.name}
                            </span>
                            {(raw || (typeFilter === "ALL" && p.category)) && (
                              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                {typeFilter === "ALL" && p.category && (
                                  <span className="sm:hidden text-[11px] text-[#8D8A82]">
                                    {p.category}
                                  </span>
                                )}
                                {raw && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenAdjust(p)}
                                    className="text-[11px] font-medium text-[#FBBF24] hover:underline cursor-pointer"
                                  >
                                    Adjust stock
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {typeFilter === "ALL" && (
                        <td className="py-3.5 px-4 hidden sm:table-cell whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${raw
                              ? "bg-[#2B2113] text-[#FBBF24] border-[#5C411A]"
                              : "bg-[#202736] text-[#B8B5AD] border-white/[0.08]"
                              }`}
                          >
                            {p.category || (raw ? "Raw Material" : "Furniture")}
                          </span>
                        </td>
                      )}

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <span
                          className={`font-semibold text-sm tabular-nums block ${isZero
                            ? "text-[#F87171]"
                            : isLow
                              ? "text-[#FBBF24]"
                              : "text-[#52B79B]"
                            }`}
                        >
                          {Math.max(0, p.quantity).toLocaleString("en-IN")} units
                        </span>
                        {p.quantity < 0 && (
                          <span className="text-[11px] font-medium text-[#FBBF24] tabular-nums block mt-0.5">
                            {Math.abs(p.quantity)} to build
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={typeFilter === "ALL" ? 3 : 2}
                    className="py-12 text-center text-[#8D8A82]"
                  >
                    No items match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Adjustment Modal */}
      <ModalShell
        isOpen={Boolean(selectedProduct)}
        onClose={handleCloseAdjust}
        title="Adjust Raw Stock"
        subtitle={selectedProduct?.name}
        maxWidth="max-w-sm"
        closeLabel="Close stock adjustment dialog"
      >
        <form onSubmit={handleApplyAdjustment} className="p-5 space-y-4">
          {adjustError && (
            <div
              role="alert"
              className="p-2.5 rounded-lg bg-[#2C1618] border border-[#5F262A] text-xs text-[#F87171]"
            >
              {adjustError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRawMaterialAction("ADD")}
              aria-pressed={rawMaterialAction === "ADD"}
              className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${rawMaterialAction === "ADD"
                ? "bg-[#172B25] text-[#52B79B] border-[#52B79B]"
                : "bg-[#131720] text-[#B8B5AD] border-white/[0.08]"
                }`}
            >
              + Add Stock
            </button>
            <button
              type="button"
              onClick={() => setRawMaterialAction("SUBTRACT")}
              aria-pressed={rawMaterialAction === "SUBTRACT"}
              className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${rawMaterialAction === "SUBTRACT"
                ? "bg-[#2C1618] text-[#F87171] border-[#EF4444]"
                : "bg-[#131720] text-[#B8B5AD] border-white/[0.08]"
                }`}
            >
              - Deduct Stock
            </button>
          </div>

          <div>
            <label
              htmlFor={adjustInputId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
            >
              Quantity
            </label>
            <input
              id={adjustInputId}
              name="adjustQuantity"
              type="number"
              min="1"
              value={adjustAmount}
              onChange={(e) =>
                setAdjustAmount(e.target.value === "" ? "" : Number(e.target.value))
              }
              placeholder="e.g. 50…"
              className="field-input w-full px-3 py-2 text-sm tabular-nums"
              required
            />
          </div>

          <div className="flex gap-2 pt-2 justify-end">
            <button
              type="button"
              onClick={handleCloseAdjust}
              className="btn-secondary px-4 py-2 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Updating…" : "Save Adjustment"}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
