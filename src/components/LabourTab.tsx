"use client";

import React, { useState } from "react";
import { LabourCharge, User, Product } from "../types";
import {
  SearchIcon,
  HammerIcon,
  CheckIcon,
  CloseIcon,
  UsersIcon,
  AlertCircleIcon,
  PlusIcon,
} from "./icons";
import {
  getWorkerProductRate,
  setWorkerProductRate,
  getDefaultWorkerPieceRate,
} from "../lib/labourRates";

export function LabourTab({
  labourCharges,
  users,
  products,
  onOpenAddLabourCharge,
  onLabourCreated,
  onOpenAddProduct,
}: {
  labourCharges: LabourCharge[];
  users: User[];
  products: Product[];
  onOpenAddLabourCharge: (defaults?: { labourId?: number; productId?: number }) => void;
  onLabourCreated?: (msg: string) => void;
  onOpenRecordPayment?: (user: User) => void;
  onOpenLedger?: (userId: number) => void;
  onOpenAddProduct?: () => void;
}) {
  const [activeSubView, setActiveSubView] = useState<"LOGS" | "RATES">("LOGS");
  const [selectedWorker, setSelectedWorker] = useState<string>("ALL");
  const [selectedProduct, setSelectedProduct] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  // Rate Matrix View: null = show list of labour workers; number = open that worker's price list
  const [selectedRateWorkerId, setSelectedRateWorkerId] = useState<number | null>(null);

  // Inline rate editing
  const [editingRateKey, setEditingRateKey] = useState<string | null>(null);
  const [editingRateValue, setEditingRateValue] = useState<number | "">("");
  const [ratesRefreshCounter, setRatesRefreshCounter] = useState(0);

  // UNIFIED MODAL: Create Labour & Price List
  const [isCreateLabourModalOpen, setIsCreateLabourModalOpen] = useState(false);
  const [selectedProfileUserId, setSelectedProfileUserId] = useState<number | "NEW" | "">("");
  const [createWorkerName, setCreateWorkerName] = useState("");
  const [createWorkerPhone, setCreateWorkerPhone] = useState("");
  const [createWorkerRates, setCreateWorkerRates] = useState<Record<number, number>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // MODAL: Add New Product within Labour Price List
  const [isAddNewProductModalOpen, setIsAddNewProductModalOpen] = useState(false);
  const [newProdName, setNewProdName] = useState("");
  const [newProdRetailPrice, setNewProdRetailPrice] = useState<number | "">("");
  const [newProdLabourCharge, setNewProdLabourCharge] = useState<number | "">("");
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [addProductError, setAddProductError] = useState<string | null>(null);

  const labourWorkers = users.filter((u) => u.role === "LABOUR");
  const furnitureProducts = products.filter(
    (p) =>
      p.productType !== "RAW_MATERIAL" &&
      (p.category || "").toLowerCase() !== "raw material" &&
      !(p.category || "").toLowerCase().includes("raw")
  );

  // Filter production logs
  const filteredCharges = labourCharges.filter((c) => {
    if (selectedWorker !== "ALL" && c.labourId.toString() !== selectedWorker)
      return false;
    if (selectedProduct !== "ALL" && c.productId.toString() !== selectedProduct)
      return false;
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
          p.category || ""
        );
      });
      setCreateWorkerRates(initialRates);
    } else {
      setSelectedProfileUserId("");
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
          setModalError("Please enter the craftsman's full name");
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
        setModalError("Please select a craftsman profile");
        return;
      }

      if (!targetWorkerId) {
        setModalError("Craftsman ID could not be resolved");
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
        onLabourCreated(`Price list configured successfully for '${workerName}'!`);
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
      setAddProductError("Please enter a product name");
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
        onLabourCreated(`'${newProdName}' added and linked to price list!`);
      }
    } catch (err: unknown) {
      setAddProductError(err instanceof Error ? err.message : "Error adding product");
    } finally {
      setIsAddingProduct(false);
    }
  };

  const activeWorkerObj = labourWorkers.find((w) => w.id === selectedRateWorkerId);

  return (
    <div className="space-y-6">
      {/* Top Controls Header Card */}
      <div className="bg-[#111319] p-5 sm:p-6 rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#F3F4F6]">
              Labour Operations
            </h2>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              onClick={() => onOpenAddLabourCharge()}
              className="bs-btn-primary flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer shadow-md"
            >
              <HammerIcon className="w-4 h-4" />
              <span>Build</span>
            </button>

            <button
              onClick={() => handleOpenCreateLabourModal()}
              className="bs-btn-secondary flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
            >
              <UsersIcon className="w-4 h-4" />
              <span>+ Create Labour &amp; Price List</span>
            </button>
          </div>
        </div>

        {/* Sub-view Navigation Tabs */}
        <div className="flex items-center gap-2 border-t border-[rgba(255,255,255,0.06)] pt-3">
          <button
            onClick={() => setActiveSubView("LOGS")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeSubView === "LOGS"
                ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.12)] shadow-xs"
                : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
            }`}
          >
            📋 Daily Production Logs ({labourCharges.length})
          </button>

          <button
            onClick={() => {
              setActiveSubView("RATES");
              setSelectedRateWorkerId(null);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeSubView === "RATES"
                ? "bg-[#5E6AD2]/20 text-[#7C86E0] border border-[#5E6AD2]/40"
                : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
            }`}
          >
            ⚙️ Worker-Specific Price Rates
          </button>
        </div>
      </div>

      {/* SUB-VIEW 1: DAILY PRODUCTION LOGS */}
      {activeSubView === "LOGS" && (
        <div className="bg-[#111319] rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedWorker}
                onChange={(e) => setSelectedWorker(e.target.value)}
                className="bs-input px-3 py-1.5 text-xs bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.08)] rounded-lg font-medium"
              >
                <option value="ALL">All Craftsmen ({labourWorkers.length})</option>
                {labourWorkers.map((l) => (
                  <option key={l.id} value={l.id.toString()}>
                    {l.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedProduct}
                onChange={(e) => setSelectedProduct(e.target.value)}
                className="bs-input px-3 py-1.5 text-xs bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.08)] rounded-lg font-medium"
              >
                <option value="ALL">All Furniture Products</option>
                {furnitureProducts.map((p) => (
                  <option key={p.id} value={p.id.toString()}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-full sm:w-64">
              <SearchIcon className="w-4 h-4 absolute left-3 top-2 text-[#6B7280]" />
              <input
                type="text"
                placeholder="Search craftsman or product..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] bg-[#181B24] focus:outline-none focus:border-[#5E6AD2]"
              />
            </div>
          </div>

          <div className="border border-[rgba(255,255,255,0.08)] rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#0E0E16] text-[#6B7280] font-semibold border-b border-[rgba(255,255,255,0.08)] text-[11px] uppercase tracking-wider">
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Craftsman</th>
                  <th className="py-3.5 px-4">Product</th>
                  <th className="py-3.5 px-4 text-center">Quantity (Stock Added)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(255,255,255,0.04)] text-[#9CA3AF]">
                {filteredCharges.length > 0 ? (
                  filteredCharges.map((c) => {
                    const units = c.unitsBuilt || 1;
                    return (
                      <tr key={c.id} className="hover:bg-[#161922] transition">
                        <td className="py-4 px-4 whitespace-nowrap font-medium text-[#F3F4F6]">
                          {new Date(c.workDate).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        <td className="py-4 px-4 font-semibold text-[#F3F4F6]">
                          {c.labour?.name || `Craftsman #${c.labourId}`}
                        </td>
                        <td className="py-4 px-4 font-semibold text-[#F3F4F6]">
                          {c.product?.name || `Product #${c.productId}`}
                        </td>
                        <td className="py-4 px-4 text-center whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-[#22C55E]/10 text-[#22C55E] border border-[#22C55E]/30">
                            +{units} pcs
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-[#6B7280]">
                      No production logs found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: WORKER-SPECIFIC PRICE RATES */}
      {activeSubView === "RATES" && (
        <div>
          {selectedRateWorkerId === null ? (
            <div className="bg-[#111319] rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[rgba(255,255,255,0.06)] pb-3">
                <h3 className="text-sm font-bold text-[#F3F4F6]">Registered Craftsmen</h3>
                <span className="text-xs text-[#6B7280]">Click worker to view price list</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {labourWorkers.map((worker) => (
                  <button
                    key={worker.id}
                    onClick={() => setSelectedRateWorkerId(worker.id)}
                    className="p-4 rounded-xl bg-[#181B24] border border-[rgba(255,255,255,0.08)] hover:border-[#5E6AD2]/50 hover:bg-[#161922] transition text-left cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-[#F3F4F6] group-hover:text-[#7C86E0] transition">
                        {worker.name}
                      </span>
                      <span className="text-xs text-[#6B7280] group-hover:text-white transition">→</span>
                    </div>
                    <span className="text-[11px] text-[#6B7280] block mt-1">
                      {worker.phone || "Craftsman"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-[#111319] rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-[rgba(255,255,255,0.06)] pb-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSelectedRateWorkerId(null)}
                    className="px-3 py-1.5 rounded-lg border border-[rgba(255,255,255,0.08)] bg-[#181B24] text-[#9CA3AF] hover:text-[#F3F4F6] text-xs font-semibold cursor-pointer"
                  >
                    &larr; Back
                  </button>
                  <h3 className="text-base font-bold text-[#F3F4F6]">
                    {activeWorkerObj?.name}&apos;s Price List
                  </h3>
                </div>

                <button
                  onClick={() => setIsAddNewProductModalOpen(true)}
                  className="bs-btn-primary px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span>Add New Product</span>
                </button>
              </div>

              <div className="border border-[rgba(255,255,255,0.08)] rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#0E0E16] text-[#6B7280] font-semibold border-b border-[rgba(255,255,255,0.08)] text-[11px] uppercase tracking-wider">
                      <th className="py-3.5 px-4">Product Name</th>
                      <th className="py-3.5 px-4 text-right">Labour Charge</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(255,255,255,0.04)] text-[#9CA3AF]">
                    {furnitureProducts.map((product) => {
                      if (!activeWorkerObj) return null;
                      const rateKey = `${activeWorkerObj.id}_${product.id}`;
                      const isEditing = editingRateKey === rateKey;
                      const currentRate = getWorkerProductRate(
                        activeWorkerObj.id,
                        product.id,
                        activeWorkerObj.name,
                        product.price || 10000,
                        product.category || ""
                      );

                      return (
                        <tr key={rateKey} className="hover:bg-[#161922] transition">
                          <td className="py-3.5 px-4 font-semibold text-[#F3F4F6]">
                            {product.name}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {isEditing ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <span className="text-[#6B7280]">₹</span>
                                <input
                                  type="number"
                                  min="1"
                                  value={editingRateValue}
                                  onChange={(e) =>
                                    setEditingRateValue(
                                      e.target.value ? parseFloat(e.target.value) : ""
                                    )
                                  }
                                  className="w-24 px-2 py-1 bg-[#181B24] border border-[#5E6AD2] rounded-lg text-xs font-bold font-mono text-[#F3F4F6] focus:outline-none"
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleSaveInlineRate(activeWorkerObj.id, product.id)}
                                  className="p-1 rounded-lg bg-[#5E6AD2] text-white hover:bg-[#6E7AE2]"
                                  title="Save Rate"
                                >
                                  <CheckIcon className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingRateKey(null);
                                    setEditingRateValue("");
                                  }}
                                  className="p-1 rounded-lg bg-[#181B24] text-[#9CA3AF] hover:text-white"
                                  title="Cancel"
                                >
                                  <CloseIcon className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => {
                                  setEditingRateKey(rateKey);
                                  setEditingRateValue(currentRate);
                                }}
                                className="px-3 py-1 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] hover:border-[#5E6AD2]/50 font-mono font-bold text-xs text-[#22C55E] hover:text-white transition cursor-pointer"
                                title="Click to edit rate"
                              >
                                ₹{currentRate.toLocaleString("en-IN")}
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
          )}
        </div>
      )}

      {/* UNIFIED MODAL: Create Labour & Price List */}
      {isCreateLabourModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-[#111319] rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-[rgba(255,255,255,0.08)] text-[#F3F4F6]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(255,255,255,0.08)] bg-[#0E0E16]">
              <div>
                <h3 className="text-base font-bold text-[#F3F4F6]">Create Labour &amp; Price List</h3>
                <p className="text-xs text-[#9CA3AF]">
                  Select craftsman and configure piece-rate charges for each product
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateLabourModalOpen(false)}
                className="text-[#6B7280] hover:text-white p-1 rounded-lg"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCreateLabour} className="p-6 space-y-4 overflow-y-auto">
              {modalError && (
                <div className="p-2.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/20 text-xs text-[#EF4444]">
                  {modalError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
                  Craftsman Profile *
                </label>
                <select
                  value={selectedProfileUserId}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "NEW") {
                      setSelectedProfileUserId("NEW");
                      setCreateWorkerName("");
                      setCreateWorkerPhone("");
                      const initialRates: Record<number, number> = {};
                      furnitureProducts.forEach((p) => {
                        initialRates[p.id] = getDefaultWorkerPieceRate("", p.price || 10000, p.category || "");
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
                          initialRates[p.id] = getWorkerProductRate(worker.id, p.id, worker.name, p.price || 10000, p.category || "");
                        });
                        setCreateWorkerRates(initialRates);
                      }
                    } else {
                      setSelectedProfileUserId("");
                      setCreateWorkerName("");
                      setCreateWorkerPhone("");
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
                  required
                >
                  <option value="">-- Select Craftsman --</option>
                  {labourWorkers.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                  <option value="NEW">+ Register New Craftsman</option>
                </select>

                {selectedProfileUserId === "NEW" && (
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <input
                      type="text"
                      placeholder="Craftsman Name *"
                      value={createWorkerName}
                      onChange={(e) => setCreateWorkerName(e.target.value)}
                      className="px-3 py-1.5 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6]"
                      required
                    />
                    <input
                      type="tel"
                      placeholder="Phone (Optional)"
                      value={createWorkerPhone}
                      onChange={(e) => setCreateWorkerPhone(e.target.value)}
                      className="px-3 py-1.5 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6]"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#9CA3AF] mb-1.5">
                  Piece-Rate Price List (₹ / Unit)
                </label>
                <div className="border border-[rgba(255,255,255,0.08)] rounded-xl overflow-hidden divide-y divide-[rgba(255,255,255,0.04)] max-h-56 overflow-y-auto">
                  {furnitureProducts.map((p) => (
                    <div key={p.id} className="p-2.5 bg-[#181B24]/50 flex items-center justify-between">
                      <span className="text-xs text-[#F3F4F6] font-medium">{p.name}</span>
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-[#6B7280]">₹</span>
                        <input
                          type="number"
                          min="1"
                          value={createWorkerRates[p.id] || ""}
                          onChange={(e) =>
                            setCreateWorkerRates((prev) => ({
                              ...prev,
                              [p.id]: e.target.value ? parseFloat(e.target.value) : 0,
                            }))
                          }
                          className="w-20 px-2 py-1 bg-[#181B24] border border-[rgba(255,255,255,0.12)] rounded text-xs font-mono text-[#F3F4F6] text-right"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[rgba(255,255,255,0.06)]">
                <button
                  type="button"
                  onClick={() => setIsCreateLabourModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-[#181B24] text-[#9CA3AF] hover:text-white text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bs-btn-primary px-4 py-2 rounded-lg text-xs font-semibold"
                >
                  {isSubmitting ? "Saving..." : "Save Profile & Rates"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD NEW PRODUCT */}
      {isAddNewProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-[#111319] rounded-2xl max-w-sm w-full p-5 space-y-4 border border-[rgba(255,255,255,0.08)] shadow-2xl text-[#F3F4F6]">
            <div className="flex items-center justify-between pb-3 border-b border-[rgba(255,255,255,0.08)]">
              <h3 className="font-bold text-sm text-[#F3F4F6]">Add New Product</h3>
              <button onClick={() => setIsAddNewProductModalOpen(false)} className="text-[#6B7280] hover:text-white p-1">
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddNewProductSubmit} className="space-y-3">
              {addProductError && (
                <div className="p-2 rounded bg-[#EF4444]/10 text-xs text-[#EF4444]">
                  {addProductError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Royal Teak Wardrobe"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  className="w-full px-3 py-1.5 bg-[#181B24] border border-[rgba(255,255,255,0.08)] rounded-lg text-xs text-[#F3F4F6]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Labour Charge (₹ / pc)</label>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 1500"
                  value={newProdLabourCharge}
                  onChange={(e) => setNewProdLabourCharge(e.target.value ? parseFloat(e.target.value) : "")}
                  className="w-full px-3 py-1.5 bg-[#181B24] border border-[rgba(255,255,255,0.08)] rounded-lg text-xs text-[#F3F4F6]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Retail Price (Optional)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 15000"
                  value={newProdRetailPrice}
                  onChange={(e) => setNewProdRetailPrice(e.target.value ? parseFloat(e.target.value) : "")}
                  className="w-full px-3 py-1.5 bg-[#181B24] border border-[rgba(255,255,255,0.08)] rounded-lg text-xs text-[#F3F4F6]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddNewProductModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-[#181B24] text-[#9CA3AF] hover:text-white text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingProduct}
                  className="bs-btn-primary px-3 py-1.5 rounded-lg text-xs font-semibold"
                >
                  {isAddingProduct ? "Adding..." : "Add Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
