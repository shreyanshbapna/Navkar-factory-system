"use client";

import React, { useState, useEffect, useId } from "react";
import { Product } from "../types";
import { PackageIcon, AlertCircleIcon } from "./icons";
import { isRawMaterialProduct } from "../lib/productUtils";
import { ModalShell } from "./ModalShell";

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
  const [quantity, setQuantity] = useState<number | "">(editingProduct?.quantity || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameId = useId();
  const qtyId = useId();

  useEffect(() => {
    if (isOpen) {
      setError(null);
      if (editingProduct) {
        setName(editingProduct.name || "");
        const isRaw = isRawMaterialProduct(editingProduct);
        setProductType(isRaw ? "RAW_MATERIAL" : "FURNITURE");
        setQuantity(editingProduct.quantity || 0);
      } else {
        setName("");
        setProductType("FURNITURE");
        setQuantity(0);
      }
    }
  }, [isOpen, editingProduct]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Product name is required.");
      return;
    }

    try {
      setSubmitting(true);
      const isEdit = Boolean(editingProduct);
      const method = isEdit ? "PUT" : "POST";

      const finalCategory =
        productType === "RAW_MATERIAL" ? "Raw Material" : "Furniture";

      const payload = isEdit
        ? {
            id: editingProduct!.id,
            name: name.trim(),
            category: finalCategory,
            quantity: typeof quantity === "number" ? quantity : 0,
          }
        : {
            name: name.trim(),
            productType,
            category: finalCategory,
            price: 0,
            quantity: typeof quantity === "number" ? quantity : 0,
          };

      const res = await fetch("/api/product", {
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
          ? `'${name.trim()}' updated.`
          : `'${name.trim()}' added to catalog.`
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error saving product.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={editingProduct ? "Edit Inventory Item" : "Add Inventory Item"}
      icon={<PackageIcon className="w-4 h-4" />}
      closeLabel="Close inventory item modal"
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
            htmlFor={nameId}
            className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
          >
            Product Name *
          </label>
          <input
            id={nameId}
            name="productName"
            type="text"
            required
            placeholder="e.g. Teak Wood Dining Chair…"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="field-input w-full px-3 py-2 text-xs"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-[#B8B5AD] mb-1.5">
            Inventory Type *
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setProductType("FURNITURE")}
              aria-pressed={productType === "FURNITURE"}
              className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                productType === "FURNITURE"
                  ? "bg-[#172B25] border-[#52B79B] text-[#52B79B]"
                  : "bg-[#131720] border-white/[0.08] text-[#B8B5AD] hover:bg-[#181D28]"
              }`}
            >
              Furniture
            </button>
            <button
              type="button"
              onClick={() => setProductType("RAW_MATERIAL")}
              aria-pressed={productType === "RAW_MATERIAL"}
              className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                productType === "RAW_MATERIAL"
                  ? "bg-[#2B2113] border-[#D97706] text-[#FBBF24]"
                  : "bg-[#131720] border-white/[0.08] text-[#B8B5AD] hover:bg-[#181D28]"
              }`}
            >
              Raw Material
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor={qtyId}
            className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
          >
            Stock Quantity
          </label>
          <input
            id={qtyId}
            name="productQuantity"
            type="number"
            min="0"
            placeholder="e.g. 24…"
            value={quantity}
            onChange={(e) =>
              setQuantity(e.target.value === "" ? "" : Number(e.target.value))
            }
            className="field-input w-full px-3 py-2 text-xs tabular-nums"
          />
        </div>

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
            {submitting ? "Saving…" : editingProduct ? "Update Item" : "Create Item"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
