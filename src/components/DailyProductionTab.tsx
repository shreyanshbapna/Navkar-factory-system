"use client";

import React, { useState, useId } from "react";
import { LabourCharge, User, Product, Payment } from "../types";
import { SearchIcon, HammerIcon, PackageIcon } from "./icons";
import { isRateSheetCharge } from "../lib/labourRates";
import { isRawMaterialProduct } from "../lib/productUtils";
import {
  isRawMaterialUsagePayment,
  parseRawMaterialUsagePayment,
} from "../lib/paymentUtils";
import { LogRawMaterialModal } from "./LogRawMaterialModal";

export function DailyProductionTab({
  labourCharges,
  users,
  products,
  payments = [],
  onOpenAddLabourCharge,
  onUpdated,
}: {
  labourCharges: LabourCharge[];
  users: User[];
  products: Product[];
  payments?: Payment[];
  onOpenAddLabourCharge: (defaults?: { labourId?: number; productId?: number }) => void;
  onUpdated?: (msg: string) => void;
}) {
  const [activeSubView, setActiveSubView] = useState<"BUILD" | "RAW_MATERIAL">("BUILD");
  const [selectedWorker, setSelectedWorker] = useState<string>("ALL");
  const [selectedProduct, setSelectedProduct] = useState<string>("ALL");
  const [buildSearch, setBuildSearch] = useState("");
  const [rawUsageSearch, setRawUsageSearch] = useState("");
  const [isLogRawMaterialOpen, setIsLogRawMaterialOpen] = useState(false);

  const workerSelectId = useId();
  const productSelectId = useId();
  const buildSearchId = useId();
  const rawUsageSearchId = useId();

  const workingLabourWorkers = users.filter(
    (u) => u.role === "LABOUR" && labourCharges.some((c) => c.labourId === u.id)
  );
  const furnitureProducts = products.filter((p) => !isRawMaterialProduct(p));
  const rawMaterials = products.filter((p) => isRawMaterialProduct(p));

  const productionLogs = labourCharges.filter((c) => !isRateSheetCharge(c));

  const filteredBuilds = productionLogs.filter((c) => {
    if (selectedWorker !== "ALL" && c.labourId.toString() !== selectedWorker) return false;
    if (selectedProduct !== "ALL" && c.productId.toString() !== selectedProduct) return false;
    if (buildSearch.trim()) {
      const q = buildSearch.toLowerCase();
      const matchWorker = c.labour?.name?.toLowerCase().includes(q);
      const matchProduct = c.product?.name?.toLowerCase().includes(q);
      if (!matchWorker && !matchProduct) return false;
    }
    return true;
  });

  const rawMaterialLogs = payments
    .filter((p) => isRawMaterialUsagePayment(p.note))
    .map((p) => {
      const parsed = parseRawMaterialUsagePayment(p.note);
      const currentProduct = rawMaterials.find((m) => m.id === parsed.productId);
      return {
        ...p,
        quantityUsed: parsed.quantity,
        productName: currentProduct?.name || parsed.productName,
        usedByLabel:
          p.user && p.user.role === "LABOUR" ? p.user.name : "Workshop",
      };
    });

  const filteredRawLogs = rawMaterialLogs.filter((entry) => {
    if (!rawUsageSearch.trim()) return true;
    const q = rawUsageSearch.toLowerCase();
    return (
      entry.productName.toLowerCase().includes(q) ||
      entry.usedByLabel.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5 md:flex-1 md:min-h-0 flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F2EE]">
          Daily Production
        </h1>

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
            onClick={() => setIsLogRawMaterialOpen(true)}
            className="btn-secondary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer"
          >
            <PackageIcon className="w-4 h-4" />
            <span>Raw Material Used</span>
          </button>
        </div>
      </div>

      {/* Sub-view Tabs */}
      <div className="flex flex-wrap items-center gap-2 shrink-0" role="tablist" aria-label="Daily production sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeSubView === "BUILD"}
          onClick={() => setActiveSubView("BUILD")}
          className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${
            activeSubView === "BUILD"
              ? "bg-[#2B6E5C] text-white"
              : "bg-[#131720] text-[#B8B5AD] border border-white/[0.08] hover:bg-[#202736]"
          }`}
        >
          Daily Build ({productionLogs.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubView === "RAW_MATERIAL"}
          onClick={() => setActiveSubView("RAW_MATERIAL")}
          className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${
            activeSubView === "RAW_MATERIAL"
              ? "bg-[#2B6E5C] text-white"
              : "bg-[#131720] text-[#B8B5AD] border border-white/[0.08] hover:bg-[#202736]"
          }`}
        >
          Raw Material Used ({rawMaterialLogs.length})
        </button>
      </div>

      {/* Sub-view 1: Daily Build */}
      {activeSubView === "BUILD" && (
        <div className="surface-card overflow-hidden flex flex-col min-h-0">
          <div className="p-4 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor={workerSelectId} className="sr-only">
                Filter by craftsman
              </label>
              <select
                id={workerSelectId}
                name="workerFilter"
                value={selectedWorker}
                onChange={(e) => setSelectedWorker(e.target.value)}
                className="field-input px-3 py-2 text-xs font-medium bg-[#131720] text-[#F3F2EE]"
              >
                <option value="ALL">All Craftsmen ({workingLabourWorkers.length})</option>
                {workingLabourWorkers.map((l) => (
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
                className="field-input px-3 py-2 text-xs font-medium bg-[#131720] text-[#F3F2EE]"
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
              <label htmlFor={buildSearchId} className="sr-only">
                Search craftsman or product
              </label>
              <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8D8A82]" />
              <input
                id={buildSearchId}
                name="buildSearch"
                type="search"
                placeholder="Search craftsman or product…"
                value={buildSearch}
                onChange={(e) => setBuildSearch(e.target.value)}
                className="field-input w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="table-scroll">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#181D28] text-[#8D8A82] font-medium border-b border-white/[0.08]">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Craftsman</th>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-5 text-right">Built</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07] text-[#B8B5AD]">
                {filteredBuilds.length > 0 ? (
                  filteredBuilds.map((c) => {
                    const units = c.unitsBuilt || 1;
                    return (
                      <tr key={c.id} className="hover:bg-[#181D28] transition-colors">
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
                      No build logs found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-view 2: Raw Material Used */}
      {activeSubView === "RAW_MATERIAL" && (
        <div className="surface-card overflow-hidden flex flex-col min-h-0">
          <div className="p-4 border-b border-white/[0.08] flex items-center justify-end gap-3 shrink-0">
            <div className="relative w-full lg:w-72">
              <label htmlFor={rawUsageSearchId} className="sr-only">
                Search raw material logs
              </label>
              <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8D8A82]" />
              <input
                id={rawUsageSearchId}
                name="rawUsageSearch"
                type="search"
                placeholder="Search used by or material…"
                value={rawUsageSearch}
                onChange={(e) => setRawUsageSearch(e.target.value)}
                className="field-input w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="table-scroll">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#181D28] text-[#8D8A82] font-medium border-b border-white/[0.08]">
                  <th className="py-3 px-5">Used By</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-5 text-right">Qty Used</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07] text-[#B8B5AD]">
                {filteredRawLogs.length > 0 ? (
                  filteredRawLogs.map((entry) => (
                    <tr key={entry.id} className="hover:bg-[#181D28] transition-colors">
                      <td className="py-3.5 px-5 font-semibold text-[#F3F2EE]">
                        {entry.usedByLabel}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-[#F3F2EE] tabular-nums">
                        {new Intl.DateTimeFormat("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        }).format(new Date(entry.paidAt))}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#F3F2EE]">
                        {entry.productName}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#2C1618] text-[#F87171] tabular-nums">
                          -{entry.quantityUsed} units
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-[#8D8A82]">
                      <div className="flex flex-col items-center gap-2">
                        <PackageIcon className="w-7 h-7 text-[#8D8A82]" />
                        <p className="font-medium text-sm text-[#F3F2EE]">
                          No raw material usage logged yet
                        </p>
                        <p className="text-xs text-[#8D8A82]">
                          Click &ldquo;Raw Material Used&rdquo; above to deduct consumed raw materials from stock.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <LogRawMaterialModal
        isOpen={isLogRawMaterialOpen}
        onClose={() => setIsLogRawMaterialOpen(false)}
        products={products}
        users={users}
        labourCharges={labourCharges}
        onLogged={(msg) => {
          onUpdated?.(msg);
        }}
      />
    </div>
  );
}
