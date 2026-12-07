"use client";

import React, { useState, useId } from "react";
import { LabourCharge, User, Product } from "../types";
import {
  SearchIcon,
  CheckIcon,
  CloseIcon,
  UsersIcon,
  PlusIcon,
  EditIcon,
  TrashIcon,
} from "./icons";
import {
  getWorkerProductRate,
  setWorkerProductRate,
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

export function LabourTab({
  labourCharges,
  users,
  products,
  onLabourCreated,
}: {
  labourCharges: LabourCharge[];
  users: User[];
  products: Product[];
  onLabourCreated?: (msg: string) => void;
}) {

  const [selectedRateWorkerId, setSelectedRateWorkerId] = useState<number | null>(null);
  const [rateListSearch, setRateListSearch] = useState("");
  const [rateListError, setRateListError] = useState<string | null>(null);
  const [editingRateKey, setEditingRateKey] = useState<string | null>(null);
  const [editingRateValue, setEditingRateValue] = useState<number | "">("");
  const [editingNameProductId, setEditingNameProductId] = useState<number | null>(null);
  const [editingNameValue, setEditingNameValue] = useState("");
  const [savingInlineAction, setSavingInlineAction] = useState(false);
  const [confirmRemoveProductId, setConfirmRemoveProductId] = useState<number | null>(null);
  const [, setRatesRefreshCounter] = useState(0);

  // Create Labour & Price List Modal
  const [isCreateLabourModalOpen, setIsCreateLabourModalOpen] = useState(false);
  const [selectedProfileUserId, setSelectedProfileUserId] = useState<number | "NEW" | "">("");
  const [createWorkerName, setCreateWorkerName] = useState("");
  const [createWorkerPhone, setCreateWorkerPhone] = useState("");
  const [createWorkerRates, setCreateWorkerRates] = useState<Record<number, number>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Add New Product Modal within Price List
  const [isAddNewProductModalOpen, setIsAddNewProductModalOpen] = useState(false);
  const [newProdName, setNewProdName] = useState("");
  const [newProdLabourCharge, setNewProdLabourCharge] = useState<number | "">("");
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [addProductError, setAddProductError] = useState<string | null>(null);

  const rateSearchId = useId();
  const profileSelectId = useId();
  const newProdNameId = useId();
  const newProdWageId = useId();

  const labourWorkers = users.filter((u) => u.role === "LABOUR");
  const furnitureProducts = products.filter((p) => !isRawMaterialProduct(p));
  const dbRatesMap = buildWorkerRateLookup(labourCharges);
  const previousRatesMap = buildProductRateLookup(labourCharges);

  const buildInitialScheduleRates = (worker?: User): Record<number, number> => {
    const initialRates: Record<number, number> = {};
    furnitureProducts.forEach((p) => {
      initialRates[p.id] = getWorkerProductRate(
        worker?.id ?? 0,
        p.id,
        worker?.name ?? "",
        p.price || 10000,
        p.category || "",
        dbRatesMap,
        previousRatesMap
      );
    });
    return initialRates;
  };

  const handleSaveInlineRate = async (workerId: number, productId: number) => {
    if (typeof editingRateValue !== "number" || editingRateValue <= 0) return;

    setRateListError(null);
    setSavingInlineAction(true);
    try {
      const res = await fetch("/api/labour-charge", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          labourId: workerId,
          productId,
          ratePerUnit: editingRateValue,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to update piece rate");

      setWorkerProductRate(workerId, productId, editingRateValue);
      setEditingRateKey(null);
      setEditingRateValue("");
      setRatesRefreshCounter((prev) => prev + 1);
      onLabourCreated?.("Piece rate updated.");
    } catch (err: unknown) {
      setRateListError(err instanceof Error ? err.message : "Failed to update rate.");
    } finally {
      setSavingInlineAction(false);
    }
  };

  const handleSaveProductName = async (productId: number) => {
    const cleanName = editingNameValue.trim();
    if (!cleanName) {
      setRateListError("Product name cannot be empty.");
      return;
    }

    setRateListError(null);
    setSavingInlineAction(true);
    try {
      const res = await fetch("/api/product", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: productId, name: cleanName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to rename product");

      setEditingNameProductId(null);
      setEditingNameValue("");
      onLabourCreated?.(`Renamed product to '${cleanName}'.`);
    } catch (err: unknown) {
      setRateListError(err instanceof Error ? err.message : "Failed to rename product.");
    } finally {
      setSavingInlineAction(false);
    }
  };

  const handleRemoveProductFromList = async (product: Product) => {
    setRateListError(null);
    setSavingInlineAction(true);
    try {
      const res = await fetch(`/api/product?id=${product.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to remove product");

      setConfirmRemoveProductId(null);
      onLabourCreated?.(`Removed '${product.name}' from price list.`);
    } catch (err: unknown) {
      setRateListError(err instanceof Error ? err.message : "Failed to remove product.");
      setConfirmRemoveProductId(null);
    } finally {
      setSavingInlineAction(false);
    }
  };

  const handleOpenCreateLabourModal = (existingWorker?: User) => {
    setModalError(null);

    if (existingWorker) {
      setSelectedProfileUserId(existingWorker.id);
      setCreateWorkerName(existingWorker.name);
      setCreateWorkerPhone(existingWorker.phone || "");
      setCreateWorkerRates(buildInitialScheduleRates(existingWorker));
    } else {
      setSelectedProfileUserId("");
      setCreateWorkerName("");
      setCreateWorkerPhone("");
      setCreateWorkerRates(buildInitialScheduleRates());
    }

    setIsCreateLabourModalOpen(true);
  };

  const handleSaveCreateLabour = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    let targetWorkerId: number | null = null;
    let workerName = createWorkerName.trim();

    try {
      setIsSubmitting(true);

      if (selectedProfileUserId === "NEW") {
        if (!workerName) {
          setModalError("Enter the craftsman's full name.");
          return;
        }

        const res = await fetch("/api/user", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: workerName,
            phone: createWorkerPhone.trim() || undefined,
            role: "LABOUR",
          }),
        });

        const json = await res.json();
        if (!res.ok) throw new Error(json.message || "Failed to create craftsman");
        targetWorkerId = json.data?.id;
      } else if (typeof selectedProfileUserId === "number") {
        targetWorkerId = selectedProfileUserId;
        const found = labourWorkers.find((w) => w.id === targetWorkerId);
        if (found) workerName = found.name;
      } else {
        setModalError("Select a craftsman profile.");
        return;
      }

      if (!targetWorkerId) {
        setModalError("Craftsman ID could not be resolved.");
        return;
      }

      const batchRates: Array<{ productId: number; ratePerUnit: number }> = [];
      furnitureProducts.forEach((p) => {
        const rate = createWorkerRates[p.id];
        if (typeof rate === "number" && rate > 0) {
          setWorkerProductRate(targetWorkerId!, p.id, rate);
          batchRates.push({ productId: p.id, ratePerUnit: rate });
        }
      });

      if (batchRates.length > 0) {
        const rateRes = await fetch("/api/labour-charge", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ labourId: targetWorkerId, rates: batchRates }),
        });
        if (!rateRes.ok) {
          const rateJson = await rateRes.json().catch(() => ({}));
          throw new Error(rateJson.message || "Failed to save price list");
        }
      }

      setRatesRefreshCounter((prev) => prev + 1);
      setIsCreateLabourModalOpen(false);
      if (onLabourCreated) {
        onLabourCreated(`Price list saved for '${workerName}'.`);
      }
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : "Error saving profile");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddNewProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddProductError(null);

    if (!newProdName.trim()) {
      setAddProductError("Enter a product name.");
      return;
    }

    try {
      setIsAddingProduct(true);
      const res = await fetch("/api/product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newProdName.trim(),
          category: "Furniture",
          productType: "FURNITURE",
          price: 0,
          quantity: 0,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to create product");

      const createdProduct = json.data;
      if (
        createdProduct?.id &&
        selectedRateWorkerId &&
        typeof newProdLabourCharge === "number" &&
        newProdLabourCharge > 0
      ) {
        await fetch("/api/labour-charge", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            labourId: selectedRateWorkerId,
            productId: createdProduct.id,
            ratePerUnit: newProdLabourCharge,
          }),
        });
        setWorkerProductRate(selectedRateWorkerId, createdProduct.id, newProdLabourCharge);
        setRatesRefreshCounter((prev) => prev + 1);
      }

      setIsAddNewProductModalOpen(false);
      setNewProdName("");
      setNewProdLabourCharge("");

      if (onLabourCreated) {
        onLabourCreated(`'${newProdName.trim()}' added to price list.`);
      }
    } catch (err: unknown) {
      setAddProductError(err instanceof Error ? err.message : "Error adding product");
    } finally {
      setIsAddingProduct(false);
    }
  };

  const activeWorkerObj = labourWorkers.find((w) => w.id === selectedRateWorkerId);
  const workingLabourWorkers = labourWorkers.filter((w) =>
    labourCharges.some((c) => c.labourId === w.id)
  );
  const filteredRateProducts = furnitureProducts.filter((p) => {
    const q = rateListSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      Boolean(p.category && p.category.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-5 md:flex-1 md:min-h-0 flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F2EE]">
          Labour Operations
        </h1>

        <button
          type="button"
          onClick={() => handleOpenCreateLabourModal()}
          className="btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer self-start sm:self-auto"
        >
          <UsersIcon className="w-4 h-4" />
          <span>Create Labour &amp; Price List</span>
        </button>
      </div>

      {/* Worker-Specific Price Rates */}
      <div className="md:flex-1 md:min-h-0 flex flex-col">
          {selectedRateWorkerId === null ? (
            <div className="surface-card p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <h2 className="text-sm font-semibold text-[#F3F2EE]">
                  Working Craftsmen ({workingLabourWorkers.length})
                </h2>
                <span className="text-xs text-[#8D8A82]">
                  Select a working craftsman to view or edit rates
                </span>
              </div>

              {workingLabourWorkers.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {workingLabourWorkers.map((worker) => (
                    <button
                      key={worker.id}
                      type="button"
                      onClick={() => {
                        setSelectedRateWorkerId(worker.id);
                        setRateListSearch("");
                        setRateListError(null);
                        setEditingNameProductId(null);
                        setConfirmRemoveProductId(null);
                      }}
                      className="p-4 rounded-xl bg-[#181D28] border border-white/[0.08] hover:border-[#52B79B] hover:bg-[#131720] transition-colors text-left cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#52B79B]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-[#F3F2EE] group-hover:text-[#52B79B]">
                          {worker.name}
                        </span>
                        <span className="text-xs text-[#8D8A82] group-hover:text-[#52B79B]" aria-hidden="true">
                          &rarr;
                        </span>
                      </div>
                      <span className="text-xs text-[#8D8A82] block mt-1 tabular-nums">
                        {worker.phone || "Craftsman"}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-[#8D8A82]">
                  No active craftsmen with price lists yet. Click &ldquo;Create Labour &amp; Price List&rdquo; or &ldquo;Build&rdquo; to get started.
                </div>
              )}
            </div>
          ) : (
            <div className="surface-card p-6 space-y-4 flex flex-col min-h-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4 shrink-0">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRateWorkerId(null);
                      setRateListSearch("");
                      setRateListError(null);
                      setEditingNameProductId(null);
                      setConfirmRemoveProductId(null);
                    }}
                    className="btn-secondary px-3 py-1.5 text-xs font-medium cursor-pointer"
                  >
                    &larr; Back
                  </button>
                  <div>
                    <h2 className="text-base font-semibold text-[#F3F2EE]">
                      {activeWorkerObj?.name}&apos;s Price List
                    </h2>
                    <span className="text-[11px] text-[#8D8A82]">
                      Click any product name or rate to edit inline
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative w-full sm:w-64">
                    <label htmlFor={rateSearchId} className="sr-only">
                      Search product in price list
                    </label>
                    <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8D8A82]" />
                    <input
                      id={rateSearchId}
                      name="rateListSearch"
                      type="search"
                      placeholder="Search product name…"
                      value={rateListSearch}
                      onChange={(e) => setRateListSearch(e.target.value)}
                      className="field-input w-full pl-9 pr-3 py-2 text-xs"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsAddNewProductModalOpen(true)}
                    className="btn-primary px-3.5 py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <PlusIcon className="w-3.5 h-3.5" />
                    <span>Add New Product</span>
                  </button>
                </div>
              </div>

              {rateListError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[#2C1618] border border-[#5F262A] text-xs text-[#F87171] shrink-0"
                >
                  {rateListError}
                </div>
              )}

              <div className="border border-white/[0.08] rounded-xl overflow-hidden flex flex-col min-h-0">
                <div className="table-scroll">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#181D28] text-[#8D8A82] font-medium border-b border-white/[0.08]">
                        <th className="py-3 px-4">Product Name</th>
                        <th className="py-3 px-4 text-right">Piece Rate</th>
                        <th className="py-3 px-4 text-right w-32">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.07] text-[#B8B5AD]">
                      {filteredRateProducts.length > 0 ? (
                        filteredRateProducts.map((product) => {
                          if (!activeWorkerObj) return null;
                          const rateKey = `${activeWorkerObj.id}_${product.id}`;
                          const isEditingRate = editingRateKey === rateKey;
                          const isEditingName = editingNameProductId === product.id;
                          const isConfirmingRemove = confirmRemoveProductId === product.id;
                          const currentRate = getWorkerProductRate(
                            activeWorkerObj.id,
                            product.id,
                            activeWorkerObj.name,
                            product.price || 10000,
                            product.category || "",
                            dbRatesMap,
                            previousRatesMap
                          );

                          return (
                            <tr key={rateKey} className="hover:bg-[#181D28] transition-colors">
                              <td className="py-3 px-4 font-medium text-[#F3F2EE]">
                                {isEditingName ? (
                                  <div className="flex items-center gap-1.5 max-w-md">
                                    <label htmlFor={`name-${rateKey}`} className="sr-only">
                                      Edit name for {product.name}
                                    </label>
                                    <input
                                      id={`name-${rateKey}`}
                                      name={`name-${rateKey}`}
                                      type="text"
                                      autoFocus
                                      value={editingNameValue}
                                      onChange={(e) => setEditingNameValue(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          e.preventDefault();
                                          handleSaveProductName(product.id);
                                        } else if (e.key === "Escape") {
                                          setEditingNameProductId(null);
                                          setEditingNameValue("");
                                        }
                                      }}
                                      className="field-input flex-1 px-2.5 py-1 text-xs font-medium"
                                    />
                                    <button
                                      type="button"
                                      disabled={savingInlineAction}
                                      onClick={() => handleSaveProductName(product.id)}
                                      aria-label="Save product name"
                                      className="p-1.5 rounded-lg bg-[#2B6E5C] text-white hover:bg-[#152B26] cursor-pointer disabled:opacity-50"
                                    >
                                      <CheckIcon className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingNameProductId(null);
                                        setEditingNameValue("");
                                      }}
                                      aria-label="Cancel editing product name"
                                      className="p-1.5 rounded-lg bg-[#202736] text-[#B8B5AD] hover:text-[#F3F2EE] cursor-pointer"
                                    >
                                      <CloseIcon className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingNameProductId(product.id);
                                      setEditingNameValue(product.name);
                                      setConfirmRemoveProductId(null);
                                    }}
                                    className="group inline-flex items-center gap-2 text-left hover:text-[#52B79B] transition-colors cursor-pointer"
                                    title="Click to edit product name"
                                  >
                                    <span>{product.name}</span>
                                    <EditIcon className="w-3.5 h-3.5 text-[#8D8A82] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                                  </button>
                                )}
                              </td>

                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                {isEditingRate ? (
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <label htmlFor={`rate-${rateKey}`} className="sr-only">
                                      Piece rate for {product.name}
                                    </label>
                                    <span className="text-[#8D8A82]">₹</span>
                                    <input
                                      id={`rate-${rateKey}`}
                                      name={`rate-${rateKey}`}
                                      type="number"
                                      min="1"
                                      value={editingRateValue}
                                      onChange={(e) =>
                                        setEditingRateValue(
                                          e.target.value ? parseFloat(e.target.value) : ""
                                        )
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          e.preventDefault();
                                          handleSaveInlineRate(activeWorkerObj.id, product.id);
                                        } else if (e.key === "Escape") {
                                          setEditingRateKey(null);
                                          setEditingRateValue("");
                                        }
                                      }}
                                      className="field-input w-24 px-2 py-1 text-xs font-semibold tabular-nums"
                                    />
                                    <button
                                      type="button"
                                      disabled={savingInlineAction}
                                      onClick={() =>
                                        handleSaveInlineRate(activeWorkerObj.id, product.id)
                                      }
                                      aria-label="Save rate"
                                      className="p-1.5 rounded-lg bg-[#2B6E5C] text-white hover:bg-[#152B26] cursor-pointer disabled:opacity-50"
                                    >
                                      <CheckIcon className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingRateKey(null);
                                        setEditingRateValue("");
                                      }}
                                      aria-label="Cancel editing rate"
                                      className="p-1.5 rounded-lg bg-[#202736] text-[#B8B5AD] hover:text-[#F3F2EE] cursor-pointer"
                                    >
                                      <CloseIcon className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingRateKey(rateKey);
                                      setEditingRateValue(currentRate);
                                    }}
                                    className="px-3 py-1 rounded-lg bg-[#181D28] border border-white/[0.08] hover:border-[#52B79B] font-semibold text-xs text-[#52B79B] tabular-nums transition-colors cursor-pointer"
                                    title="Click to edit rate"
                                  >
                                    {formatInr(currentRate)}
                                  </button>
                                )}
                              </td>

                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                {isConfirmingRemove ? (
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      disabled={savingInlineAction}
                                      onClick={() => handleRemoveProductFromList(product)}
                                      className="px-2.5 py-1 rounded-md bg-[#7F1D1D] hover:bg-[#991B1B] text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmRemoveProductId(null)}
                                      className="px-2 py-1 rounded-md bg-[#202736] text-[#B8B5AD] hover:text-[#F3F2EE] text-[11px] font-medium cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmRemoveProductId(product.id);
                                      setEditingNameProductId(null);
                                    }}
                                    aria-label={`Remove ${product.name}`}
                                    title="Remove product"
                                    className="p-1.5 rounded-lg text-[#8D8A82] hover:text-[#F87171] hover:bg-[#2C1618] transition-colors cursor-pointer"
                                  >
                                    <TrashIcon className="w-4 h-4" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={3} className="py-10 text-center text-[#8D8A82]">
                            No products match &ldquo;{rateListSearch}&rdquo;.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
      </div>

      {/* Modal: Create Labour & Price List */}
      <ModalShell
        isOpen={isCreateLabourModalOpen}
        onClose={() => setIsCreateLabourModalOpen(false)}
        title="Create Labour & Price List"
        maxWidth="max-w-lg"
        closeLabel="Close create labour modal"
      >
        <form onSubmit={handleSaveCreateLabour} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4">
          {modalError && (
            <div
              role="alert"
              className="p-2.5 rounded-lg bg-[#2C1618] border border-[#5F262A] text-xs text-[#F87171]"
            >
              {modalError}
            </div>
          )}

          <div>
            <label
              htmlFor={profileSelectId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
            >
              Craftsman Profile *
            </label>
            <select
              id={profileSelectId}
              name="craftsmanProfile"
              value={selectedProfileUserId}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "NEW") {
                  setSelectedProfileUserId("NEW");
                  setCreateWorkerName("");
                  setCreateWorkerPhone("");
                  setCreateWorkerRates(buildInitialScheduleRates());
                } else if (val) {
                  const uid = Number(val);
                  setSelectedProfileUserId(uid);
                  const worker = labourWorkers.find((w) => w.id === uid);
                  if (worker) {
                    setCreateWorkerName(worker.name);
                    setCreateWorkerPhone(worker.phone || "");
                    setCreateWorkerRates(buildInitialScheduleRates(worker));
                  }
                } else {
                  setSelectedProfileUserId("");
                  setCreateWorkerName("");
                  setCreateWorkerPhone("");
                  setCreateWorkerRates(buildInitialScheduleRates());
                }
              }}
              className="field-input w-full px-3 py-2 text-xs bg-[#131720] text-[#F3F2EE]"
              required
            >
              <option value="">-- Select Craftsman --</option>
              {labourWorkers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
              <option value="NEW">+ Register New Craftsman</option>
            </select>

            {selectedProfileUserId === "NEW" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2.5">
                <input
                  type="text"
                  name="newWorkerName"
                  aria-label="Craftsman Name"
                  placeholder="Craftsman name…"
                  value={createWorkerName}
                  onChange={(e) => setCreateWorkerName(e.target.value)}
                  className="field-input px-3 py-2 text-xs"
                  required
                />
                <input
                  type="tel"
                  name="newWorkerPhone"
                  aria-label="Craftsman Phone"
                  placeholder="Phone (optional)…"
                  value={createWorkerPhone}
                  onChange={(e) => setCreateWorkerPhone(e.target.value)}
                  className="field-input px-3 py-2 text-xs"
                />
              </div>
            )}
          </div>

          <div>
            <span className="block text-xs font-medium text-[#B8B5AD] mb-1.5">
              Piece-Rate Schedule (₹ / Unit)
            </span>
            <div className="border border-white/[0.08] rounded-xl overflow-hidden divide-y divide-white/[0.07] max-h-56 overflow-y-auto">
              {furnitureProducts.map((p) => (
                <div
                  key={p.id}
                  className="p-2.5 bg-[#181D28] flex items-center justify-between gap-2"
                >
                  <label
                    htmlFor={`create-rate-${p.id}`}
                    className="text-xs text-[#F3F2EE] font-medium truncate"
                  >
                    {p.name}
                  </label>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-xs text-[#8D8A82]">₹</span>
                    <input
                      id={`create-rate-${p.id}`}
                      name={`create-rate-${p.id}`}
                      type="number"
                      min="1"
                      value={createWorkerRates[p.id] || ""}
                      onChange={(e) =>
                        setCreateWorkerRates((prev) => ({
                          ...prev,
                          [p.id]: e.target.value ? parseFloat(e.target.value) : 0,
                        }))
                      }
                      className="field-input w-20 px-2 py-1 text-xs text-right tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          </div>

          <div className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-white/[0.07] bg-[#0F131A]/90 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsCreateLabourModalOpen(false)}
              className="btn-secondary px-4 py-2 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? "Saving…" : "Save Profile & Rates"}
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Modal: Add New Product */}
      <ModalShell
        isOpen={isAddNewProductModalOpen}
        onClose={() => setIsAddNewProductModalOpen(false)}
        title="Add New Product"
        maxWidth="max-w-sm"
        closeLabel="Close add product modal"
      >
        <form onSubmit={handleAddNewProductSubmit} className="p-5 space-y-3.5">
          {addProductError && (
            <div
              role="alert"
              className="p-2.5 rounded-lg bg-[#2C1618] border border-[#5F262A] text-xs text-[#F87171]"
            >
              {addProductError}
            </div>
          )}

          <div>
            <label
              htmlFor={newProdNameId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1"
            >
              Product Name *
            </label>
            <input
              id={newProdNameId}
              name="newProductName"
              type="text"
              required
              placeholder="e.g. Royal Teak Wardrobe…"
              value={newProdName}
              onChange={(e) => setNewProdName(e.target.value)}
              className="field-input w-full px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label
              htmlFor={newProdWageId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1"
            >
              Labour Charge (₹ / pc)
            </label>
            <input
              id={newProdWageId}
              name="newProductLabourCharge"
              type="number"
              min="1"
              placeholder="e.g. 1500…"
              value={newProdLabourCharge}
              onChange={(e) =>
                setNewProdLabourCharge(e.target.value ? parseFloat(e.target.value) : "")
              }
              className="field-input w-full px-3 py-2 text-xs tabular-nums"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAddNewProductModalOpen(false)}
              className="btn-secondary px-4 py-2 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isAddingProduct}
              className="btn-primary px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              {isAddingProduct ? "Adding…" : "Add Product"}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
