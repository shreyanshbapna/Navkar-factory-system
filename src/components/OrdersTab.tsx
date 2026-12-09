"use client";

import React, { useState, useId, useMemo } from "react";
import { Order, Product } from "../types";
import { parseOrderPayment } from "../lib/orderUtils";
import { PlusIcon, SearchIcon, HammerIcon } from "./icons";

const formatInr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

export function OrdersTab({
  orders,
  products = [],
  onOpenCreateOrder,
  onOpenInvoice,
  onOpenBuildProduct,
}: {
  orders: Order[];
  products?: Product[];
  onOpenCreateOrder: () => void;
  onOpenInvoice: (order: Order) => void;
  onOpenBuildProduct?: (productId: number) => void;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const searchInputId = useId();

  const buildQueue = useMemo(() => {
    const pendingOrders = orders
      .filter((o) => o.status === "PENDING")
      .slice()
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );

    return products
      .filter((p) => p.quantity < 0)
      .map((product) => {
        const waitingOrders: Array<{ order: Order; qtyOrdered: number }> = [];
        for (const ord of pendingOrders) {
          const matchingQty = (ord.items || [])
            .filter((i) => i.productId === product.id)
            .reduce((sum, i) => sum + i.quantity, 0);
          if (matchingQty > 0) {
            waitingOrders.push({ order: ord, qtyOrdered: matchingQty });
          }
        }
        return {
          product,
          qtyToBuild: Math.abs(product.quantity),
          waitingOrders,
          earliestTime: waitingOrders[0]
            ? new Date(waitingOrders[0].order.createdAt).getTime()
            : Number.MAX_SAFE_INTEGER,
        };
      })
      .sort((a, b) =>
        a.earliestTime !== b.earliestTime
          ? a.earliestTime - b.earliestTime
          : b.qtyToBuild - a.qtyToBuild
      );
  }, [orders, products]);

  const filteredBuildQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return buildQueue;
    return buildQueue.filter((entry) => {
      if (entry.product.name.toLowerCase().includes(q)) return true;
      return entry.waitingOrders.some(
        ({ order }) =>
          order.id.toString().includes(q) ||
          `#${order.id}`.includes(q) ||
          Boolean(order.user?.name.toLowerCase().includes(q))
      );
    });
  }, [buildQueue, searchQuery]);

  const statusOptions = [
    { id: "ALL", label: `All (${orders.length})` },
    {
      id: "PENDING",
      label: `Pending (${orders.filter((o) => o.status === "PENDING").length})`,
    },
    {
      id: "DELIVERED",
      label: `Delivered (${orders.filter((o) => o.status === "DELIVERED").length})`,
    },
    {
      id: "TO_BUILD",
      label: `Build First (${buildQueue.length})`,
    },
  ];

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== "ALL" && o.status !== statusFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = o.id.toString().includes(q) || `#${o.id}`.includes(q);
      const matchCustomer = o.user?.name.toLowerCase().includes(q);
      const matchPhone = o.user?.phone && o.user.phone.includes(q);
      const matchItem = o.items?.some((i) => i.product?.name.toLowerCase().includes(q));

      if (!matchId && !matchCustomer && !matchPhone && !matchItem) return false;
    }

    return true;
  });

  const getStatusBadgeClass = (status: string) => {
    if (status === "DELIVERED") {
      return "bg-[#172B25] text-[#52B79B] border-[#2B4F45]";
    }
    return "bg-[#2B2113] text-[#FBBF24] border-[#5C411A]";
  };

  return (
    <div className="space-y-5 md:flex-1 md:min-h-0 flex flex-col">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F2EE]">
          Orders
        </h1>

        <button
          type="button"
          onClick={onOpenCreateOrder}
          className="btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Create New Order</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter orders by status">
          {statusOptions.map((opt) => {
            const isActive = statusFilter === opt.id;
            const isBuildTab = opt.id === "TO_BUILD";
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                aria-pressed={isActive}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${
                  isActive
                    ? isBuildTab
                      ? "bg-[#D97706] text-white"
                      : "bg-[#2B6E5C] text-white"
                    : isBuildTab && buildQueue.length > 0
                    ? "bg-[#2B2113] text-[#FBBF24] border border-[#5C411A] hover:bg-[#3A2B16]"
                    : "bg-[#181D28] text-[#B8B5AD] hover:text-[#F3F2EE] hover:bg-[#202736] border border-white/[0.08]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor={searchInputId} className="sr-only">
            Search orders by customer, ID, or item
          </label>
          <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8D8A82]" />
          <input
            id={searchInputId}
            name="orderSearch"
            type="search"
            placeholder="Search customer, order #, or item…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="field-input w-full pl-9 pr-3 py-2 text-xs"
          />
        </div>
      </div>

      {statusFilter === "TO_BUILD" ? (
        <div className="surface-card overflow-hidden flex flex-col min-h-0">
          <div className="table-scroll">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#181D28] text-[#8D8A82] font-medium border-b border-white/[0.08]">
                  <th className="py-3 px-5">Priority</th>
                  <th className="py-3 px-4">Product to Build First</th>
                  <th className="py-3 px-4">Customer Orders</th>
                  <th className="py-3 px-4 text-right">To Build</th>
                  {onOpenBuildProduct && (
                    <th className="py-3 px-5 text-right">Action</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07] text-[#B8B5AD]">
                {filteredBuildQueue.length > 0 ? (
                  filteredBuildQueue.map((entry, idx) => (
                    <tr
                      key={entry.product.id}
                      className="hover:bg-[#181D28] transition-colors"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-md font-semibold text-xs text-[#FBBF24] bg-[#2B2113] border border-[#5C411A] tabular-nums">
                          #{idx + 1}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-sm text-[#F3F2EE]">
                        {entry.product.name}
                      </td>

                      <td className="py-3.5 px-4">
                        {entry.waitingOrders.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {entry.waitingOrders.map(({ order, qtyOrdered }) => (
                              <button
                                key={order.id}
                                type="button"
                                onClick={() => onOpenInvoice(order)}
                                className="px-2 py-0.5 rounded-md bg-[#202736] hover:bg-[#2B3345] text-[#F3F2EE] text-[11px] font-medium border border-white/[0.08] cursor-pointer transition-colors"
                              >
                                #{order.id} &middot; {order.user?.name || "Customer"} ({qtyOrdered} pcs)
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#8D8A82]">
                            Pending order fulfillment
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#2B2113] text-[#FBBF24] border border-[#5C411A] tabular-nums">
                          Build {entry.qtyToBuild} {entry.qtyToBuild === 1 ? "pc" : "pcs"}
                        </span>
                      </td>

                      {onOpenBuildProduct && (
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenBuildProduct(entry.product.id)}
                            className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer"
                          >
                            <HammerIcon className="w-3.5 h-3.5" />
                            <span>Build Now</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={onOpenBuildProduct ? 5 : 4}
                      className="py-12 text-center text-[#8D8A82]"
                    >
                      <div className="flex flex-col items-center gap-2">
                        <HammerIcon className="w-7 h-7 text-[#8D8A82]" />
                        <p className="font-medium text-sm text-[#F3F2EE]">
                          {buildQueue.length === 0
                            ? "All ordered products are in stock"
                            : "No build items match your search"}
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile/Tablet Card List (< lg) */}
      <div className="lg:hidden space-y-3">
        {filteredOrders.length > 0 ? (
          filteredOrders.map((o) => {
            const totalUnits =
              o.items?.reduce((s, i) => s + i.quantity, 0) || o.items?.length || 0;
            const orderDue =
              typeof o.dueAmount === "number"
                ? o.dueAmount
                : parseOrderPayment(o.paymentMethod, o.totalAmount).dueAmount;

            return (
              <button
                key={o.id}
                type="button"
                onClick={() => onOpenInvoice(o)}
                className="w-full text-left surface-card p-4 space-y-3 hover:border-[#3E4452] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[#8D8A82] tabular-nums">
                        Order #{o.id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${
                          o.user?.role === "SHOPKEEPER"
                            ? "bg-[#2B2113] text-[#FBBF24] border-[#5C411A]"
                            : "bg-[#172B25] text-[#52B79B] border-[#2B4F45]"
                        }`}
                      >
                        {o.user?.role === "SHOPKEEPER" ? "Shopkeeper" : "Retail"}
                      </span>
                    </div>
                    <p className="font-semibold text-sm text-[#F3F2EE] truncate mt-1">
                      {o.user?.name || "Customer"}
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap shrink-0 ${getStatusBadgeClass(
                      o.status
                    )}`}
                  >
                    {o.status}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.08] text-xs">
                  <div>
                    <span className="text-[#8D8A82] block">Total ({totalUnits} pcs)</span>
                    <span className="font-semibold text-[#F3F2EE] tabular-nums">
                      {formatInr(o.totalAmount)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[#8D8A82] block">Due</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        orderDue > 0 ? "text-[#F87171]" : "text-[#52B79B]"
                      }`}
                    >
                      {orderDue > 0 ? formatInr(orderDue) : "Settled"}
                    </span>
                  </div>
                </div>
              </button>
            );
          })
        ) : (
          <div className="surface-card p-8 text-center text-sm text-[#8D8A82]">
            No orders match your filter.
          </div>
        )}
      </div>

      {/* Desktop Table (lg+) */}
      <div className="hidden lg:flex flex-col min-h-0 surface-card overflow-hidden">
        <div className="table-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#181D28] text-[#8D8A82] font-medium border-b border-white/[0.08]">
                <th className="py-3 px-5">Order</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Due</th>
                <th className="py-3 px-5 text-right">Status &amp; Bill</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07] text-[#B8B5AD]">
              {filteredOrders.length > 0 ? (
                filteredOrders.map((o) => {
                  const totalUnits =
                    o.items?.reduce((s, i) => s + i.quantity, 0) || o.items?.length || 0;
                  const orderDue =
                    typeof o.dueAmount === "number"
                      ? o.dueAmount
                      : parseOrderPayment(o.paymentMethod, o.totalAmount).dueAmount;

                  return (
                    <tr
                      key={o.id}
                      onClick={() => onOpenInvoice(o)}
                      className="hover:bg-[#181D28] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-md font-semibold text-xs text-[#F3F2EE] bg-[#202736] tabular-nums">
                          #{o.id}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                        <span className="font-medium text-[#F3F2EE] block">
                          {new Intl.DateTimeFormat("en-IN", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          }).format(new Date(o.createdAt))}
                        </span>
                        <span className="text-[11px] text-[#8D8A82]">
                          {new Intl.DateTimeFormat("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          }).format(new Date(o.createdAt))}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-[#F3F2EE]">
                            {o.user?.name || "Customer"}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${
                              o.user?.role === "SHOPKEEPER"
                                ? "bg-[#2B2113] text-[#FBBF24] border-[#5C411A]"
                                : "bg-[#172B25] text-[#52B79B] border-[#2B4F45]"
                            }`}
                          >
                            {o.user?.role === "SHOPKEEPER" ? "Shopkeeper" : "Retail"}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8D8A82] mt-0.5 tabular-nums">
                          {o.user?.phone || o.user?.email || "No contact"}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span className="font-semibold text-sm text-[#F3F2EE] block tabular-nums">
                          {formatInr(o.totalAmount)}
                        </span>
                        <span className="text-[11px] text-[#8D8A82] tabular-nums">
                          {totalUnits} {totalUnits === 1 ? "piece" : "pieces"}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span
                          className={`font-semibold text-sm block tabular-nums ${
                            orderDue > 0 ? "text-[#F87171]" : "text-[#52B79B]"
                          }`}
                        >
                          {formatInr(orderDue)}
                        </span>
                        <span className="text-[11px] text-[#8D8A82]">
                          {orderDue > 0 ? "Balance due" : "Settled"}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${getStatusBadgeClass(
                              o.status
                            )}`}
                          >
                            {o.status}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenInvoice(o);
                            }}
                            className="btn-secondary px-2.5 py-1 text-xs font-medium cursor-pointer"
                          >
                            View Bill
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#8D8A82]">
                    No orders match your filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
