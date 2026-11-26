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
  const [category, setCategory] = useState(editingProduct?.category || "");
  const [price, setPrice] = useState<number | "">(editingProduct?.price || "");
  const [quantity, setQuantity] = useState<number | "">(editingProduct?.quantity || "");
  const [description, setDescription] = useState(editingProduct?.description || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameId = useId();
  const priceId = useId();
  const qtyId = useId();
  const descId = useId();

  useEffect(() => {
    if (isOpen) {
      setError(null);
      if (editingProduct) {
        setName(editingProduct.name || "");
        const isRaw = isRawMaterialProduct(editingProduct);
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

      const finalPrice =
        productType === "RAW_MATERIAL" ? 0 : typeof price === "number" ? price : 0;
      const finalCategory =
        productType === "RAW_MATERIAL" ? "Raw Material" : category.trim() || "Furniture";

      const payload = isEdit
        ? {
            id: editingProduct!.id,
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
      subtitle="Add a furniture piece or raw workshop material"
      icon={<PackageIcon className="w-4 h-4" />}
      closeLabel="Close inventory item modal"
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
                  : "bg-[#16181C] border-[#2B2F38] text-[#B8B5AD] hover:bg-[#1E2127]"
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
                  : "bg-[#16181C] border-[#2B2F38] text-[#B8B5AD] hover:bg-[#1E2127]"
              }`}
            >
              Raw Material
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {productType === "FURNITURE" ? (
            <div>
              <label
                htmlFor={priceId}
                className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
              >
                Retail Price (₹)
              </label>
              <input
                id={priceId}
                name="productPrice"
                type="number"
                min="0"
                placeholder="e.g. 12500…"
                value={price}
                onChange={(e) =>
                  setPrice(e.target.value === "" ? "" : Number(e.target.value))
                }
                className="field-input w-full px-3 py-2 text-xs tabular-nums"
              />
            </div>
          ) : (
            <div>
              <span className="block text-xs font-medium text-[#B8B5AD] mb-1.5">
                Unit Type
              </span>
              <div className="px-3 py-2 rounded-lg bg-[#1E2127] border border-[#2B2F38] text-xs text-[#8D8A82]">
                Standard Raw Unit
              </div>
            </div>
          )}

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

        <div>
          <label
            htmlFor={descId}
            className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
          >
            Description / Notes
          </label>
          <textarea
            id={descId}
            name="productDescription"
            rows={2}
            placeholder="e.g. Solid Sheesham wood with brass hardware…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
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
            {submitting ? "Saving…" : editingProduct ? "Update Item" : "Create Item"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
