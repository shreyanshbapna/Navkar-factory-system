"use client";

import React, { useState, useEffect } from "react";
import { Product } from "../types";
import { CloseIcon, PackageIcon, AlertCircleIcon } from "./icons";

export function AddProductModal({
  isOpen,
  onClose,
  editingProduct,
  onProductSaved,
}: {
  isOpen: boolean;
  onClose: () => void;
  editingProduct?: Product | null;
  onProductSaved: (msg: string) => void;
}) {
  const [name, setName] = useState(editingProduct?.name || "");
  const [productType, setProductType] = useState<"FURNITURE" | "RAW_MATERIAL">(
    editingProduct?.productType === "RAW_MATERIAL" ? "RAW_MATERIAL" : "FURNITURE"
  );
  const [category, setCategory] = useState(editingProduct?.category || "");
  const [price, setPrice] = useState<number | "">(editingProduct?.price || "");
  const [quantity, setQuantity] = useState<number | "">(editingProduct?.quantity || "");
  const [description, setDescription] = useState(editingProduct?.description || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      if (editingProduct) {
        setName(editingProduct.name || "");
        const isRaw =
          editingProduct.productType === "RAW_MATERIAL" ||
          (editingProduct.category || "").toLowerCase().includes("raw");
        setProductType(isRaw ? "RAW_MATERIAL" : "FURNITURE");
        setCategory(editingProduct.category || (isRaw ? "Raw Material" : "Furniture"));
        setPrice(typeof editingProduct.price === "number" ? editingProduct.price : "");
        setQuantity(editingProduct.quantity || 0);
        setDescription(editingProduct.description || "");
      } else {
        setName("");
        setProductType("FURNITURE");
        setCategory("Furniture");
        setPrice("");
        setQuantity(0);
        setDescription("");
      }
    }
  }, [isOpen, editingProduct]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Product name is required");
      return;
    }

    try {
      setSubmitting(true);
      const isEdit = !!editingProduct;
      const url = isEdit ? "/api/product" : "/api/product";
      const method = isEdit ? "PUT" : "POST";

      const finalPrice = productType === "RAW_MATERIAL" ? 0 : typeof price === "number" ? price : 0;
      const finalCategory = productType === "RAW_MATERIAL" ? "Raw Material" : category.trim() || "Furniture";

      const payload = isEdit
        ? {
            id: editingProduct.id,
            name: name.trim(),
            category: finalCategory,
            price: finalPrice,
            quantity: typeof quantity === "number" ? quantity : 0,
            description: description.trim() || null,
          }
        : {
            name: name.trim(),
            productType,
            category: finalCategory,
            price: finalPrice,
            quantity: typeof quantity === "number" ? quantity : 0,
            description: description.trim() || null,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Failed to save product");
      }

      onProductSaved(
        isEdit
          ? `'${name.trim()}' updated successfully!`
          : `New item '${name.trim()}' added to catalog!`
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error saving product");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-[#111319] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-[rgba(255,255,255,0.08)] text-[#F3F4F6]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(255,255,255,0.08)] bg-[#0E0E16]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#5E6AD2]/10 text-[#7C86E0] rounded-lg border border-[#5E6AD2]/20">
              <PackageIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#F3F4F6]">
                {editingProduct ? "Edit Inventory Item" : "Add Inventory Item"}
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Configure catalog specifications &amp; stock volume
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#6B7280] hover:text-white transition"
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

          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
              Product Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Teak Wood Dining Chair"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
              Inventory Type *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setProductType("FURNITURE")}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition ${
                  productType === "FURNITURE"
                    ? "bg-[#5E6AD2]/20 border-[#5E6AD2] text-white"
                    : "bg-[#181B24] border-[rgba(255,255,255,0.08)] text-[#9CA3AF] hover:text-white"
                }`}
              >
                <span>🛋️</span>
                <span>Furniture</span>
              </button>
              <button
                type="button"
                onClick={() => setProductType("RAW_MATERIAL")}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition ${
                  productType === "RAW_MATERIAL"
                    ? "bg-[#F59E0B]/20 border-[#F59E0B] text-white"
                    : "bg-[#181B24] border-[rgba(255,255,255,0.08)] text-[#9CA3AF] hover:text-white"
                }`}
              >
                <span>🪵</span>
                <span>Raw Material</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {productType === "FURNITURE" ? (
              <div>
                <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
                  Retail Price (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 12500"
                  value={price}
                  onChange={(e) => setPrice(e.target.value === "" ? "" : Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] font-mono focus:outline-none focus:border-[#5E6AD2]"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
                  Unit Type
                </label>
                <div className="px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#6B7280]">
                  Standard Raw Unit
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
                Stock Quantity
              </label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 24"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value === "" ? "" : Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] font-mono focus:outline-none focus:border-[#5E6AD2]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
              Description / Notes
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Solid Sheesham wood with brass accents..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
            />
          </div>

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
              className="bs-btn-primary px-4 py-2 rounded-lg text-xs font-semibold"
            >
              {submitting ? "Saving..." : editingProduct ? "Update Item" : "Create Item"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
