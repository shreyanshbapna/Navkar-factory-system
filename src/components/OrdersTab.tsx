"use client";

import React, { useState } from "react";
import { Order, OrderStatus, User } from "../types";
import { parseOrderPayment } from "../lib/orderUtils";
import { PlusIcon, SearchIcon, CheckCircle2Icon } from "./icons";

export function OrdersTab({
  orders,
  users,
  initialStatusFilter = "ALL",
  onOpenCreateOrder,
  onOpenInvoice,
  onStatusUpdated,
  onOrderDeleted,
}: {
  orders: Order[];
  users: User[];
  initialStatusFilter?: string;
  onOpenCreateOrder: () => void;
  onOpenInvoice: (order: Order) => void;
  onStatusUpdated: (msg: string) => void;
  onOrderDeleted: (msg: string) => void;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Status Filter Options: Restricted strictly to PENDING and DELIVERED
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
  ];

  // Filtering Logic
  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== "ALL" && o.status !== statusFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = o.id.toString().includes(q) || (`#${o.id}`).includes(q);
      const matchCustomer = o.user?.name.toLowerCase().includes(q);
      const matchPhone = o.user?.phone && o.user.phone.includes(q);
      const matchItem = o.items?.some((i) => i.product?.name.toLowerCase().includes(q));

      if (!matchId && !matchCustomer && !matchPhone && !matchItem) return false;
    }

    return true;
  });

  const handleUpdateStatus = async (
    orderId: number,
    newStatus: "PENDING" | "DELIVERED",
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    try {
      setUpdatingId(orderId);
      const res = await fetch(`/api/order/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to update status");

      onStatusUpdated(`Order #${orderId} marked as ${newStatus}`);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error updating order status");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <div className="bg-[#111319] p-5 sm:p-6 rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold tracking-tight text-[#F3F4F6]">Orders</h2>
            </div>
          </div>
          <button
            onClick={onOpenCreateOrder}
            className="bs-btn-primary flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer shadow-md"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Create New Order</span>
          </button>
        </div>

        {/* Filter Tabs & Search */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 pt-3 border-t border-[rgba(255,255,255,0.06)]">
          {/* Status Tabs */}
          <div className="flex flex-wrap gap-1.5">
            {statusOptions.map((opt) => (
              <button
                key={opt.id}
                onClick={() => setStatusFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  statusFilter === opt.id
                    ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.15)] shadow-xs"
                    : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <SearchIcon className="w-4 h-4 absolute left-3 top-2 text-[#6B7280]" />
            <input
              type="text"
              placeholder="Search Name"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] bg-[#181B24] focus:outline-none focus:border-[#5E6AD2] focus:ring-1 focus:ring-[#5E6AD2]"
            />
          </div>
        </div>
      </div>

      {/* Clean Orders Table */}
      <div className="bg-[#111319] rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#0E0E16] text-[#6B7280] font-semibold border-b border-[rgba(255,255,255,0.08)] uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-5">Order ID</th>
                <th className="py-3.5 px-5">Date &amp; Time</th>
                <th className="py-3.5 px-5">Customer</th>
                <th className="py-3.5 px-5 text-right">Total Amount</th>
                <th className="py-3.5 px-5 text-right">Due Amount</th>
                <th className="py-3.5 px-5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(255,255,255,0.04)] text-[#9CA3AF]">
              {filteredOrders.length > 0 ? (
                filteredOrders.map((o) => {
                  const isUpdating = updatingId === o.id;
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
                      className="hover:bg-[#161922] cursor-pointer transition group"
                      title="Click to view full furniture item breakdown & print tax invoice"
                    >
                      {/* Order ID */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold text-xs text-[#9CA3AF] bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex-shrink-0 group-hover:text-[#F3F4F6] group-hover:border-[rgba(255,255,255,0.16)] transition">
                            {o.id}
                          </div>
                          <span className="text-[10px] text-[#6B7280] group-hover:text-[#7C86E0] font-medium opacity-0 group-hover:opacity-100 transition whitespace-nowrap">
                            View invoice &rarr;
                          </span>
                        </div>
                      </td>

                      {/* Date & Time */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span className="font-medium text-xs text-[#F3F4F6] block">
                          {new Date(o.createdAt).toLocaleDateString("en-IN", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                        <span className="text-[11px] text-[#6B7280] font-mono">
                          {new Date(o.createdAt).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </td>

                      {/* Customer */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs sm:text-sm text-[#F3F4F6] group-hover:text-[#7C86E0] transition">
                            {o.user?.name || "Customer"}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              o.user?.role === "SHOPKEEPER"
                                ? "bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/30"
                                : "bg-[#5E6AD2]/10 text-[#7C86E0] border border-[#5E6AD2]/30"
                            }`}
                          >
                            {o.user?.role === "SHOPKEEPER" ? "🏪 Shopkeeper" : "🛋️ Retail"}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6B7280] font-mono mt-0.5">
                          {o.user?.phone || o.user?.email || "No contact"}
                        </p>
                      </td>

                      {/* Total Amount & Units */}
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <span className="font-mono font-bold text-sm text-[#F3F4F6] block tabular-nums">
                          ₹{o.totalAmount.toLocaleString("en-IN")}
                        </span>
                        <span className="text-[11px] text-[#6B7280]">
                          {totalUnits} piece{totalUnits === 1 ? "" : "s"}
                        </span>
                      </td>

                      {/* Due Amount */}
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <span
                          className={`font-mono font-bold text-sm block tabular-nums ${
                            orderDue > 0 ? "text-[#EF4444]" : "text-[#22C55E]"
                          }`}
                        >
                          ₹{orderDue.toLocaleString("en-IN")}
                        </span>
                        <span className="text-[10px] text-[#6B7280]">
                          {orderDue > 0 ? "Pending" : "Settled"}
                        </span>
                      </td>

                      {/* Status: single status badge */}
                      <td className="py-4 px-5 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
                              o.status === "DELIVERED"
                                ? "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30"
                                : o.status === "READY"
                                ? "bg-[#38BDF8]/10 text-[#38BDF8] border-[#38BDF8]/30"
                                : o.status === "IN_PRODUCTION"
                                ? "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30"
                                : o.status === "CANCELLED"
                                ? "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/30"
                                : "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                o.status === "DELIVERED"
                                  ? "bg-[#22C55E]"
                                  : o.status === "READY"
                                  ? "bg-[#38BDF8]"
                                  : o.status === "IN_PRODUCTION"
                                  ? "bg-[#F59E0B]"
                                  : o.status === "CANCELLED"
                                  ? "bg-[#EF4444]"
                                  : "bg-[#F59E0B]"
                              }`}
                            />
                            <span>{o.status}</span>
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#6B7280]">
                    No orders match your filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
