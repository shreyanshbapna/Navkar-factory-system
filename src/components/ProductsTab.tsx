"use client";

import React, { useState } from "react";
import { Product } from "../types";
import {
  PlusIcon,
  SearchIcon,
  PackageIcon,
  CloseIcon,
  AlertCircleIcon,
  EditIcon,
  TrashIcon,
} from "./icons";

export function ProductsTab({
  products,
  onOpenAddProduct,
  onOpenEditProduct,
  onProductDeleted,
  onStockAdjusted,
}: {
  products: Product[];
  onOpenAddProduct: () => void;
  onOpenEditProduct: (p: Product) => void;
  onProductDeleted: (msg: string) => void;
  onStockAdjusted: (msg: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "FURNITURE" | "RAW_MATERIAL">("ALL");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Stock adjustment modal state
  const [adjustAmount, setAdjustAmount] = useState<number | "">("");
  const [rawMaterialAction, setRawMaterialAction] = useState<"ADD" | "SUBTRACT">("ADD");
  const [submitting, setSubmitting] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const isRawMaterial = (p: Product): boolean => {
    return (
      p.productType === "RAW_MATERIAL" ||
      (p.category || "").toUpperCase() === "RAW_MATERIAL" ||
      (p.category || "").toLowerCase() === "raw material" ||
      (p.category || "").toLowerCase().includes("raw")
    );
  };

  const furnitureProducts = products.filter((p) => !isRawMaterial(p));
  const rawMaterials = products.filter((p) => isRawMaterial(p));

  const filtered = products.filter((p) => {
    const raw = isRawMaterial(p);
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
    if (!isRawMaterial(p)) return;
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
      setAdjustError("Please enter a valid quantity greater than 0");
      return;
    }

    const raw = isRawMaterial(selectedProduct);
    const delta = !raw ? qty : rawMaterialAction === "ADD" ? qty : -qty;

    if (delta < 0 && selectedProduct.quantity + delta < 0) {
      setAdjustError(`Cannot reduce below 0. Current stock is ${selectedProduct.quantity}`);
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
      if (onStockAdjusted) {
        onStockAdjusted(`Stock for '${selectedProduct.name}' ${actionText} successfully!`);
      }
      handleCloseAdjust();
    } catch (err: unknown) {
      setAdjustError(err instanceof Error ? err.message : "Error adjusting stock");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-[#111319] p-5 sm:p-6 rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              
              <h2 className="text-xl font-bold tracking-tight text-[#F3F4F6]">Products &amp; Inventory</h2>
            </div>
          </div>

          <button
            onClick={onOpenAddProduct}
            className="bs-btn-primary flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer shadow-md"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Add Item</span>
          </button>
        </div>

        {/* Filter Pills & Search Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-[rgba(255,255,255,0.06)]">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setTypeFilter("ALL")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                typeFilter === "ALL"
                  ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.15)] shadow-xs"
                  : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
              }`}
            >
              All Items ({products.length})
            </button>
            <button
              onClick={() => setTypeFilter("FURNITURE")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                typeFilter === "FURNITURE"
                  ? "bg-[#5E6AD2]/20 text-[#7C86E0] border border-[#5E6AD2]/40"
                  : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
              }`}
            >
              🛋️ Simple Furniture ({furnitureProducts.length})
            </button>
            <button
              onClick={() => setTypeFilter("RAW_MATERIAL")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                typeFilter === "RAW_MATERIAL"
                  ? "bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/40"
                  : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
              }`}
            >
              🪵 Raw Materials ({rawMaterials.length})
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <SearchIcon className="w-4 h-4 absolute left-3 top-2.5 text-[#6B7280]" />
            <input
              type="text"
              placeholder="Search product name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] bg-[#181B24] focus:outline-none focus:border-[#5E6AD2] focus:ring-1 focus:ring-[#5E6AD2]"
            />
          </div>
        </div>
      </div>

      {/* Clean Inventory Table */}
      <div className="bg-[#111319] rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 overflow-hidden">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#0E0E16] text-[#6B7280] font-semibold border-b border-[rgba(255,255,255,0.08)] text-[11px] uppercase tracking-wider">
              <th className="py-3.5 px-5">Product Name</th>
              <th className="py-3.5 px-5 text-right">In-Stock Quantity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgba(255,255,255,0.04)] text-[#9CA3AF]">
            {filtered.length > 0 ? (
              filtered.map((p, index) => {
                const raw = isRawMaterial(p);
                const isZero = p.quantity <= 0;
                const isLow = p.quantity <= 10 && !isZero;

                return (
                  <tr
                    key={p.id}
                    onClick={raw ? () => handleOpenAdjust(p) : undefined}
                    className={`transition ${
                      raw
                        ? "hover:bg-[#161922] cursor-pointer group"
                        : "hover:bg-[#161922] cursor-default"
                    }`}
                    title={raw ? `Click to adjust stock for ${p.name}` : undefined}
                  >
                    {/* Product Name with Numbering (replacing icon) */}
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold text-xs text-[#9CA3AF] bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex-shrink-0">
                          {index + 1}
                        </div>
                        <div className="min-w-0">
                          <span className="font-semibold text-[#F3F4F6] text-sm block">
                            {p.name}
                          </span>
                          {raw && (
                            <span className="text-[10px] text-[#6B7280] group-hover:text-[#F59E0B] transition">
                              Click to adjust stock &rarr;
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Quantity (without In Stock / Low Stock tags) */}
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <span
                        className={`font-mono font-bold text-sm tabular-nums ${
                          isZero
                            ? "text-[#EF4444]"
                            : isLow
                            ? "text-[#F59E0B]"
                            : "text-[#22C55E]"
                        }`}
                      >
                        {p.quantity.toLocaleString("en-IN")} units
                      </span>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={2} className="py-12 text-center text-[#6B7280]">
                  No items found matching your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Stock Adjustment Dialog */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-[#111319] border border-[rgba(255,255,255,0.08)] rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl text-[#F3F4F6]">
            <div className="flex items-center justify-between pb-3 border-b border-[rgba(255,255,255,0.08)]">
              <div>
                <h3 className="font-bold text-sm text-[#F3F4F6]">Adjust Stock</h3>
                <p className="text-xs text-[#9CA3AF]">{selectedProduct.name}</p>
              </div>
              <button onClick={handleCloseAdjust} className="text-[#6B7280] hover:text-white p-1">
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            {adjustError && (
              <div className="p-2.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/20 text-xs text-[#EF4444]">
                {adjustError}
              </div>
            )}

            <form onSubmit={handleApplyAdjustment} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRawMaterialAction("ADD")}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border transition ${
                    rawMaterialAction === "ADD"
                      ? "bg-[#22C55E]/20 text-[#22C55E] border-[#22C55E]/40"
                      : "bg-[#181B24] text-[#9CA3AF] border-[rgba(255,255,255,0.08)]"
                  }`}
                >
                  + Add Stock
                </button>
                <button
                  type="button"
                  onClick={() => setRawMaterialAction("SUBTRACT")}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border transition ${
                    rawMaterialAction === "SUBTRACT"
                      ? "bg-[#EF4444]/20 text-[#EF4444] border-[#EF4444]/40"
                      : "bg-[#181B24] text-[#9CA3AF] border-[rgba(255,255,255,0.08)]"
                  }`}
                >
                  - Deduct Stock
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Quantity</label>
                <input
                  type="number"
                  min="1"
                  autoFocus
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="e.g. 50"
                  className="w-full px-3 py-2 bg-[#181B24] border border-[rgba(255,255,255,0.08)] rounded-lg text-sm text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCloseAdjust}
                  className="flex-1 py-2 bg-[#181B24] hover:bg-[#202430] text-[#9CA3AF] text-xs font-semibold rounded-lg border border-[rgba(255,255,255,0.08)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bs-btn-primary py-2 text-xs font-semibold rounded-lg"
                >
                  {submitting ? "Updating..." : "Save Adjustment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
