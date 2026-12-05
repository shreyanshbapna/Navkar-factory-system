"use client";

import React, { useState, useId } from "react";
import { LabourCharge, User, Product } from "../types";
import { SearchIcon, HammerIcon, CheckIcon, CloseIcon, UsersIcon, PlusIcon } from "./icons";
import {
  getWorkerProductRate,
  setWorkerProductRate,
  getDefaultWorkerPieceRate,
  buildWorkerRateLookup,
  isRateSheetCharge,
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
  onOpenAddLabourCharge,
  onLabourCreated,
}: {
  labourCharges: LabourCharge[];
  users: User[];
  products: Product[];
  onOpenAddLabourCharge: (defaults?: { labourId?: number; productId?: number }) => void;
  onLabourCreated?: (msg: string) => void;
}) {
  const [activeSubView, setActiveSubView] = useState<"LOGS" | "RATES">("LOGS");
  const [selectedWorker, setSelectedWorker] = useState<string>("ALL");
  const [selectedProduct, setSelectedProduct] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const [selectedRateWorkerId, setSelectedRateWorkerId] = useState<number | null>(null);
  const [editingRateKey, setEditingRateKey] = useState<string | null>(null);
  const [editingRateValue, setEditingRateValue] = useState<number | "">("");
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
  const [newProdRetailPrice, setNewProdRetailPrice] = useState<number | "">("");
  const [newProdLabourCharge, setNewProdLabourCharge] = useState<number | "">("");
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [addProductError, setAddProductError] = useState<string | null>(null);

  const workerSelectId = useId();
  const productSelectId = useId();
  const logSearchId = useId();
  const profileSelectId = useId();
  const newProdNameId = useId();
  const newProdWageId = useId();
  const newProdPriceId = useId();

  const labourWorkers = users.filter((u) => u.role === "LABOUR");
  const furnitureProducts = products.filter((p) => !isRawMaterialProduct(p));
  const dbRatesMap = buildWorkerRateLookup(labourCharges);

  const productionLogs = labourCharges.filter((c) => !isRateSheetCharge(c));

  const filteredCharges = productionLogs.filter((c) => {
    if (selectedWorker !== "ALL" && c.labourId.toString() !== selectedWorker) return false;
    if (selectedProduct !== "ALL" && c.productId.toString() !== selectedProduct) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchWorker = c.labour?.name?.toLowerCase().includes(q);
      const matchProduct = c.product?.name?.toLowerCase().includes(q);
      if (!matchWorker && !matchProduct) return false;
    }
    return true;
  });

  const handleSaveInlineRate = (workerId: number, productId: number) => {
    if (typeof editingRateValue === "number" && editingRateValue > 0) {
      setWorkerProductRate(workerId, productId, editingRateValue);
      setEditingRateKey(null);
      setEditingRateValue("");
      setRatesRefreshCounter((prev) => prev + 1);
    }
  };

  const handleOpenCreateLabourModal = (existingWorker?: User) => {
    setModalError(null);

    if (existingWorker) {
      setSelectedProfileUserId(existingWorker.id);
      setCreateWorkerName(existingWorker.name);
      setCreateWorkerPhone(existingWorker.phone || "");
      const initialRates: Record<number, number> = {};
      furnitureProducts.forEach((p) => {
        initialRates[p.id] = getWorkerProductRate(
          existingWorker.id,
          p.id,
          existingWorker.name,
          p.price || 10000,
          p.category || "",
          dbRatesMap
        );
      });
      setCreateWorkerRates(initialRates);
    } else {
      setSelectedProfileUserId("");
      setCreateWorkerName("");
      setCreateWorkerPhone("");
      const initialRates: Record<number, number> = {};
      furnitureProducts.forEach((p) => {
        initialRates[p.id] = getDefaultWorkerPieceRate("", p.price || 10000, p.category || "");
      });
      setCreateWorkerRates(initialRates);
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

      furnitureProducts.forEach((p) => {
        const rate = createWorkerRates[p.id];
        if (typeof rate === "number" && rate > 0) {
          setWorkerProductRate(targetWorkerId!, p.id, rate);
        }
      });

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
          price: typeof newProdRetailPrice === "number" ? newProdRetailPrice : 0,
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
        setWorkerProductRate(selectedRateWorkerId, createdProduct.id, newProdLabourCharge);
        setRatesRefreshCounter((prev) => prev + 1);
      }

      setIsAddNewProductModalOpen(false);
      setNewProdName("");
      setNewProdRetailPrice("");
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

  return (
    <div className="space-y-5 md:flex-1 md:min-h-0 flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F2EE]">
            Labour Operations
          </h1>
          <p className="text-sm text-[#8D8A82] mt-1">
            Daily workshop production logs and craftsman piece-rate schedules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenAddLabourCharge()}
            className="btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer"
          >
            <HammerIcon className="w-4 h-4" />
            <span>Build</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreateLabourModal()}
            className="btn-secondary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer"
          >
            <UsersIcon className="w-4 h-4" />
            <span>Create Labour &amp; Price List</span>
          </button>
        </div>
      </div>

      {/* Sub-view Tabs */}
      <div className="flex flex-wrap items-center gap-2 shrink-0" role="tablist" aria-label="Labour views">
        <button
          type="button"
          role="tab"
          aria-selected={activeSubView === "LOGS"}
          onClick={() => setActiveSubView("LOGS")}
          className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${
            activeSubView === "LOGS"
              ? "bg-[#2B6E5C] text-white"
              : "bg-[#16181C] text-[#B8B5AD] border border-[#2B2F38] hover:bg-[#252931]"
          }`}
        >
          Daily Production Logs ({productionLogs.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubView === "RATES"}
          onClick={() => {
            setActiveSubView("RATES");
            setSelectedRateWorkerId(null);
          }}
          className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${
            activeSubView === "RATES"
              ? "bg-[#2B6E5C] text-white"
              : "bg-[#16181C] text-[#B8B5AD] border border-[#2B2F38] hover:bg-[#252931]"
          }`}
        >
          Worker-Specific Price Rates
        </button>
      </div>

      {/* Sub-view 1: Daily Production Logs */}
      {activeSubView === "LOGS" && (
        <div className="surface-card overflow-hidden flex flex-col min-h-0">
          <div className="p-4 border-b border-[#2B2F38] flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor={workerSelectId} className="sr-only">
                Filter by craftsman
              </label>
              <select
                id={workerSelectId}
                name="workerFilter"
                value={selectedWorker}
                onChange={(e) => setSelectedWorker(e.target.value)}
                className="field-input px-3 py-2 text-xs font-medium bg-[#16181C] text-[#F3F2EE]"
              >
                <option value="ALL">All Craftsmen ({labourWorkers.length})</option>
                {labourWorkers.map((l) => (
                  <option key={l.id} value={l.id.toString()}>
                    {l.name}
                  </option>
                ))}
              </select>

              <label htmlFor={productSelectId} className="sr-only">
                Filter by product
              </label>
              <select
                id={productSelectId}
                name="productFilter"
                value={selectedProduct}
                onChange={(e) => setSelectedProduct(e.target.value)}
                className="field-input px-3 py-2 text-xs font-medium bg-[#16181C] text-[#F3F2EE]"
              >
                <option value="ALL">All Furniture Products</option>
                {furnitureProducts.map((p) => (
                  <option key={p.id} value={p.id.toString()}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-full lg:w-72">
              <label htmlFor={logSearchId} className="sr-only">
                Search craftsman or product
              </label>
              <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8D8A82]" />
              <input
                id={logSearchId}
                name="logSearch"
                type="search"
                placeholder="Search craftsman or product…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="field-input w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="table-scroll">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#1E2127] text-[#8D8A82] font-medium border-b border-[#2B2F38]">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Craftsman</th>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-5 text-right">Built</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B2F38] text-[#B8B5AD]">
                {filteredCharges.length > 0 ? (
                  filteredCharges.map((c) => {
                    const units = c.unitsBuilt || 1;
                    return (
                      <tr key={c.id} className="hover:bg-[#1E2127] transition-colors">
                        <td className="py-3.5 px-5 whitespace-nowrap font-medium text-[#F3F2EE] tabular-nums">
                          {new Intl.DateTimeFormat("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          }).format(new Date(c.workDate))}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#F3F2EE]">
                          {c.labour?.name || `Craftsman #${c.labourId}`}
                        </td>
                        <td className="py-3.5 px-4 text-[#F3F2EE]">
                          {c.product?.name || `Product #${c.productId}`}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#172B25] text-[#52B79B] tabular-nums">
                            +{units} pcs
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-[#8D8A82]">
                      No production logs found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-view 2: Worker-Specific Price Rates */}
      {activeSubView === "RATES" && (
        <div className="md:flex-1 md:min-h-0 flex flex-col">
          {selectedRateWorkerId === null ? (
            <div className="surface-card p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#2B2F38] pb-3">
                <h2 className="text-sm font-semibold text-[#F3F2EE]">
                  Registered Craftsmen
                </h2>
                <span className="text-xs text-[#8D8A82]">
                  Select a worker to view or edit rates
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {labourWorkers.map((worker) => (
                  <button
                    key={worker.id}
                    type="button"
                    onClick={() => setSelectedRateWorkerId(worker.id)}
                    className="p-4 rounded-xl bg-[#1E2127] border border-[#2B2F38] hover:border-[#52B79B] hover:bg-[#16181C] transition-colors text-left cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#52B79B]"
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
            </div>
          ) : (
            <div className="surface-card p-6 space-y-5 flex flex-col min-h-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#2B2F38] pb-4 shrink-0">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedRateWorkerId(null)}
                    className="btn-secondary px-3 py-1.5 text-xs font-medium cursor-pointer"
                  >
                    &larr; Back
                  </button>
                  <h2 className="text-base font-semibold text-[#F3F2EE]">
                    {activeWorkerObj?.name}&apos;s Price List
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setIsAddNewProductModalOpen(true)}
                  className="btn-primary px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span>Add New Product</span>
                </button>
              </div>

              <div className="border border-[#2B2F38] rounded-xl overflow-hidden flex flex-col min-h-0">
                <div className="table-scroll">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#1E2127] text-[#8D8A82] font-medium border-b border-[#2B2F38]">
                        <th className="py-3 px-4">Product Name</th>
                      <th className="py-3 px-4 text-right">Piece Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2B2F38] text-[#B8B5AD]">
                    {furnitureProducts.map((product) => {
                      if (!activeWorkerObj) return null;
                      const rateKey = `${activeWorkerObj.id}_${product.id}`;
                      const isEditing = editingRateKey === rateKey;
                      const currentRate = getWorkerProductRate(
                        activeWorkerObj.id,
                        product.id,
                        activeWorkerObj.name,
                        product.price || 10000,
                        product.category || "",
                        dbRatesMap
                      );

                      return (
                        <tr key={rateKey} className="hover:bg-[#1E2127] transition-colors">
                          <td className="py-3.5 px-4 font-medium text-[#F3F2EE]">
                            {product.name}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {isEditing ? (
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
                                  className="field-input w-24 px-2 py-1 text-xs font-semibold tabular-nums"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSaveInlineRate(activeWorkerObj.id, product.id)
                                  }
                                  aria-label="Save rate"
                                  className="p-1.5 rounded-lg bg-[#2B6E5C] text-white hover:bg-[#152B26] cursor-pointer"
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
                                  className="p-1.5 rounded-lg bg-[#252931] text-[#B8B5AD] hover:text-[#F3F2EE] cursor-pointer"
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
                                className="px-3 py-1 rounded-lg bg-[#1E2127] border border-[#2B2F38] hover:border-[#52B79B] font-semibold text-xs text-[#52B79B] tabular-nums transition-colors cursor-pointer"
                                title="Click to edit rate"
                              >
                                {formatInr(currentRate)}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal: Create Labour & Price List */}
      <ModalShell
        isOpen={isCreateLabourModalOpen}
        onClose={() => setIsCreateLabourModalOpen(false)}
        title="Create Labour & Price List"
        subtitle="Select a craftsman and set piece-rate wages per product"
        maxWidth="max-w-lg"
        closeLabel="Close create labour modal"
      >
        <form onSubmit={handleSaveCreateLabour} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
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
                  const initialRates: Record<number, number> = {};
                  furnitureProducts.forEach((p) => {
                    initialRates[p.id] = getDefaultWorkerPieceRate(
                      "",
                      p.price || 10000,
                      p.category || ""
                    );
                  });
                  setCreateWorkerRates(initialRates);
                } else if (val) {
                  const uid = Number(val);
                  setSelectedProfileUserId(uid);
                  const worker = labourWorkers.find((w) => w.id === uid);
                  if (worker) {
                    setCreateWorkerName(worker.name);
                    setCreateWorkerPhone(worker.phone || "");
                    const initialRates: Record<number, number> = {};
                    furnitureProducts.forEach((p) => {
                      initialRates[p.id] = getWorkerProductRate(
                        worker.id,
                        p.id,
                        worker.name,
                        p.price || 10000,
                        p.category || "",
                        dbRatesMap
                      );
                    });
                    setCreateWorkerRates(initialRates);
                  }
                } else {
                  setSelectedProfileUserId("");
                  setCreateWorkerName("");
                  setCreateWorkerPhone("");
                }
              }}
              className="field-input w-full px-3 py-2 text-xs bg-[#16181C] text-[#F3F2EE]"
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
            <div className="border border-[#2B2F38] rounded-xl overflow-hidden divide-y divide-[#2B2F38] max-h-56 overflow-y-auto">
              {furnitureProducts.map((p) => (
                <div
                  key={p.id}
                  className="p-2.5 bg-[#1E2127] flex items-center justify-between gap-2"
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

          <div className="shrink-0 px-4 sm:px-5 py-3.5 border-t border-[#2B2F38] bg-[#16181C] flex items-center justify-end gap-2">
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

          <div>
            <label
              htmlFor={newProdPriceId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1"
            >
              Retail Price (Optional)
            </label>
            <input
              id={newProdPriceId}
              name="newProductRetailPrice"
              type="number"
              min="0"
              placeholder="e.g. 15000…"
              value={newProdRetailPrice}
              onChange={(e) =>
                setNewProdRetailPrice(e.target.value ? parseFloat(e.target.value) : "")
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
