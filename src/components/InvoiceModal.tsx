"use client";

import React, { useState } from "react";
import { Order, OrderStatus } from "../types";
import { parseOrderPayment } from "../lib/orderUtils";
import { CloseIcon, PrinterIcon, TrashIcon } from "./icons";

export function InvoiceModal({
  order,
  onClose,
  onStatusUpdated,
  onOrderDeleted,
}: {
  order: Order | null;
  onClose: () => void;
  onStatusUpdated?: (msg: string) => void;
  onOrderDeleted?: (msg: string) => void;
}) {
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!order) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleStatusChange = async (newStatus: OrderStatus) => {
    try {
      setUpdatingStatus(true);
      const res = await fetch(`/api/order/${order.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to update status");
      if (onStatusUpdated) {
        onStatusUpdated(`Order #${order.id} marked as ${newStatus}`);
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error updating order status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (
      !confirm(
        `Are you sure you want to delete Order #${order.id}? Warehouse inventory will be returned and customer due balance will be reconciled.`
      )
    ) {
      return;
    }

    try {
      setDeleting(true);
      const res = await fetch(`/api/order/${order.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to delete order");
      if (onOrderDeleted) {
        onOrderDeleted(`Order #${order.id} deleted successfully.`);
      }
      onClose();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error deleting order");
    } finally {
      setDeleting(false);
    }
  };

  const statusColors: Record<string, string> = {
    PENDING: "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/20",
    DELIVERED: "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/20",
  };

  const formattedDate = order.createdAt
    ? new Date(order.createdAt).toLocaleDateString("en-IN", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "N/A";

  const totalPieces =
    order.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;

  // Differentiate between This Specific Order Due vs Customer All-Time Ledger Due
  const fin = parseOrderPayment(order.paymentMethod, order.totalAmount);
  const orderTotal = order.totalAmount;
  const orderDue = typeof order.dueAmount === "number" ? order.dueAmount : fin.dueAmount;
  const paidAmount = typeof order.paidAmount === "number" ? order.paidAmount : fin.paidAmount;
  const customerOverallDue = order.user?.dueAmount ?? 0;
  const paymentMethodLabel = fin.method;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150 print:bg-white print:p-0 print:static print:inset-auto">
      <div className="bg-[#111319] rounded-2xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-[rgba(255,255,255,0.08)] text-[#F3F4F6] print:bg-white print:text-black print:border-none print:shadow-none print:max-w-none print:max-h-none print:rounded-none">
        {/* Modal Top Header Bar (Hidden during print) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(255,255,255,0.08)] bg-[#0E0E16] no-print">
          <div className="flex items-center gap-3">
            <h3 className="text-base font-bold text-[#F3F4F6] tracking-tight">
              Order Bill
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded text-[11px] font-bold border ${
                statusColors[order.status] || "bg-[#181B24] text-[#9CA3AF] border-[rgba(255,255,255,0.08)]"
              }`}
            >
              {order.status}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="bs-btn-primary flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            >
              <PrinterIcon className="w-3.5 h-3.5" />
              <span>Print Bill</span>
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-[#6B7280] hover:text-white hover:bg-[#181B24] transition cursor-pointer"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice & Item Breakdown Body */}
        <div
          className="p-6 sm:p-8 overflow-y-auto space-y-6 print:space-y-4 print:p-6 print:overflow-visible print:bg-white print:text-black"
          id="printable-invoice"
        >
          {/* Company Brand & Invoice Meta */}
          <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-[rgba(255,255,255,0.08)] print:border-slate-300 pb-5">
            <div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#5E6AD2] to-[#7C86E0] flex items-center justify-center font-black text-white text-base shadow-md shrink-0 print:border print:border-slate-800 print:text-black print:bg-none">
                  NF
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#F3F4F6] print:text-black tracking-tight">
                    Navkar Furniture Factory
                  </h2>
                  <p className="text-xs text-[#9CA3AF] print:text-slate-600 mt-0.5">
                    Workshop &amp; Showroom
                  </p>
                </div>
              </div>
            </div>

            <div className="sm:text-right">
              <p className="text-xs text-[#9CA3AF] print:text-slate-600 mt-0.5">Date: {formattedDate}</p>
              {order.paymentMethod && (
                <p className="text-xs font-semibold text-[#F3F4F6] print:text-slate-800 mt-1">
                  Payment: <span className="text-[#7C86E0] print:text-indigo-600">{order.paymentMethod}</span>
                </p>
              )}
            </div>
          </div>

          {/* Customer & Shipping Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#181B24] print:bg-slate-50 p-4 sm:p-5 rounded-xl border border-[rgba(255,255,255,0.08)] print:border-slate-300">
            <div>
              <span className="text-[10px] font-bold text-[#6B7280] print:text-slate-500 uppercase tracking-wider block mb-1">
                Billed To
              </span>
              <h4 className="font-semibold text-sm text-[#F3F4F6] print:text-black">
                {order.user?.name || "Customer"}
              </h4>
              {order.user?.phone && (
                <p className="text-xs text-[#9CA3AF] print:text-slate-600 mt-1">
                  Phone: <strong className="text-[#F3F4F6] print:text-black">{order.user.phone}</strong>
                </p>
              )}
              {order.user?.address && (
                <p className="text-xs text-[#9CA3AF] print:text-slate-600 mt-0.5">
                  Address: {order.user.address}
                </p>
              )}
            </div>

            <div className="sm:text-right">
              <span className="text-[10px] font-bold text-[#6B7280] print:text-slate-500 uppercase tracking-wider block mb-1">
                Delivery Destination
              </span>
              {order.shippingAddress ? (
                <p className="text-xs text-[#9CA3AF] print:text-slate-700">
                  📍 {order.shippingAddress}
                </p>
              ) : (
                <p className="text-xs text-[#6B7280] print:text-slate-400">
                  Self-pickup from Showroom
                </p>
              )}
              <div className="mt-2.5 pt-2 border-t border-[rgba(255,255,255,0.06)] print:hidden no-print">
                <span className="text-[11px] text-[#6B7280] block">
                  Customer All-Time Due:
                </span>
                <span
                  className={`text-sm font-mono font-bold tabular-nums ${
                    customerOverallDue > 0
                      ? "text-[#F59E0B]"
                      : "text-[#22C55E]"
                  }`}
                >
                  ₹{customerOverallDue.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>

          {/* Complete Item Breakdown Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#9CA3AF] print:text-slate-700">
                Furniture Items Breakdown
              </h4>
              <span className="text-xs text-[#6B7280] print:text-slate-500 font-mono">
                {totalPieces} total units
              </span>
            </div>

            <div className="border border-[rgba(255,255,255,0.08)] print:border-slate-300 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0E0E16] print:bg-slate-100 text-[#6B7280] print:text-slate-700 font-semibold border-b border-[rgba(255,255,255,0.08)] print:border-slate-300 text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-4 w-10 text-[#6B7280] font-mono">#</th>
                    <th className="py-3 px-4">Furniture Piece &amp; Model</th>
                    <th className="py-3 px-4 text-center whitespace-nowrap">Category</th>
                    <th className="py-3 px-4 text-center whitespace-nowrap">Qty</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Unit Price</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap min-w-[120px]">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(255,255,255,0.04)] print:divide-slate-200 text-[#9CA3AF] print:text-slate-800">
                  {order.items && order.items.length > 0 ? (
                    order.items.map((item, idx) => {
                      const lineTotal = item.quantity * item.unitPrice;
                      return (
                        <tr key={item.id || idx} className="hover:bg-[#161922] print:hover:bg-transparent transition">
                          <td className="py-3 px-4 text-[#6B7280] font-mono">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-[#F3F4F6] print:text-slate-900 block">
                              {item.product?.name || `Product #${item.productId}`}
                            </span>
                            {item.product?.description && (
                              <span className="text-[10px] text-[#6B7280] print:text-slate-500 line-clamp-1 mt-0.5">
                                {item.product.description}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            {item.product?.category ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#181B24] border border-[rgba(255,255,255,0.08)] print:bg-slate-100 print:text-slate-700 print:border-slate-200 inline-block">
                                {item.product.category}
                              </span>
                            ) : (
                              <span className="text-[#6B7280]">&mdash;</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center font-bold text-[#F3F4F6] print:text-slate-900 whitespace-nowrap tabular-nums">
                            {item.quantity}
                          </td>
                          <td className="py-3 px-4 text-right text-[#9CA3AF] print:text-slate-700 font-mono whitespace-nowrap tabular-nums">
                            ₹{item.unitPrice.toLocaleString("en-IN")}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-[#F3F4F6] print:text-slate-900 whitespace-nowrap tabular-nums">
                            ₹{lineTotal.toLocaleString("en-IN")}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-[#6B7280] print:text-slate-400">
                        No item breakdown found for this order.
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  {/* Subtotal */}
                  <tr className="border-t border-[rgba(255,255,255,0.08)] print:border-slate-300 bg-[#0E0E16] print:bg-slate-50">
                    <td colSpan={4} className="py-2.5 px-4 text-[11px] text-[#6B7280] print:text-slate-500">
                      Payment Mode: <strong className="text-[#F3F4F6] print:text-slate-800">{paymentMethodLabel}</strong>
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold text-xs uppercase tracking-wider text-[#9CA3AF] print:text-slate-600 whitespace-nowrap">
                      Subtotal
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-sm text-[#F3F4F6] print:text-slate-900 whitespace-nowrap tabular-nums">
                      ₹{orderTotal.toLocaleString("en-IN")}
                    </td>
                  </tr>

                  {/* Paid on this order */}
                  <tr className="border-t border-[rgba(255,255,255,0.06)] print:border-slate-200 bg-[#0E0E16] print:bg-slate-50">
                    <td colSpan={4} className="py-2.5 px-4 text-[11px] text-[#6B7280] print:text-slate-500">
                      {orderDue === 0 ? "✓ Full payment received" : "Partial advance payment received"}
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold text-xs uppercase tracking-wider text-[#22C55E] print:text-emerald-800 whitespace-nowrap">
                      Paid on this Order
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-sm text-[#22C55E] print:text-emerald-700 whitespace-nowrap tabular-nums">
                      {paidAmount > 0 ? `- ₹${paidAmount.toLocaleString("en-IN")}` : "₹0"}
                    </td>
                  </tr>

                  {/* Total Due */}
                  <tr className="border-t border-[rgba(255,255,255,0.12)] print:border-slate-900 bg-[#181B24] print:bg-slate-100">
                    <td colSpan={4} className="py-3 px-4"></td>
                    <td className="py-3 px-4 text-right font-bold text-xs sm:text-sm uppercase tracking-wider text-[#F3F4F6] print:text-slate-900 whitespace-nowrap">
                      Total Due
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-bold text-sm sm:text-base whitespace-nowrap tabular-nums ${
                        orderDue > 0
                          ? "text-[#EF4444] print:text-rose-600"
                          : "text-[#22C55E] print:text-emerald-700"
                      }`}
                    >
                      ₹{orderDue.toLocaleString("en-IN")}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Dedicated Print Section & Management Actions */}
          <div className="pt-4 border-t border-[rgba(255,255,255,0.08)] flex flex-col sm:flex-row items-center justify-between gap-4 no-print">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-xs font-semibold text-[#9CA3AF]">
                Change Order Status:
              </span>
              <select
                disabled={updatingStatus}
                value={order.status}
                onChange={(e) => handleStatusChange(e.target.value as OrderStatus)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  statusColors[order.status] || "bg-[#181B24] text-[#F3F4F6] border-[rgba(255,255,255,0.08)]"
                }`}
              >
                <option value="PENDING">PENDING</option>
                <option value="DELIVERED">DELIVERED</option>
              </select>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#EF4444] hover:bg-[#EF4444]/10 border border-[#EF4444]/20 transition disabled:opacity-50"
                title="Cancel & delete order from database"
              >
                <TrashIcon className="w-3.5 h-3.5" />
                <span>Delete Order</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="bs-btn-primary flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
                <PrinterIcon className="w-3.5 h-3.5" />
                <span>Print Bill</span>
              </button>
            </div>
          </div>

          {/* Printable Terms & Signatures (Appears only in printed document, compact single page) */}
          <div className="hidden print:block pt-3 text-xs text-slate-500 border-t border-slate-300">
            <div className="flex justify-between pt-6">
              <div className="text-center">
                <div className="border-t border-slate-400 w-40 pt-1 font-bold text-xs text-slate-700">
                  Customer Signature
                </div>
              </div>
              <div className="text-center">
                <div className="border-t border-slate-400 w-48 pt-1 font-bold text-xs text-slate-700">
                  Authorized Signatory (Navkar Furniture Factory)
                </div>
              </div>
            </div>
            <p className="text-[10px] text-slate-400 text-center mt-2">
              Thank you for choosing Navkar Furniture Factory.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
