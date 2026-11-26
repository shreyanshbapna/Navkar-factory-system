"use client";

import React, { useState, useId } from "react";
import { Order, OrderStatus, PaymentMethod } from "../types";
import { parseOrderPayment } from "../lib/orderUtils";
import { PrinterIcon, TrashIcon } from "./icons";
import { ModalShell } from "./ModalShell";

const formatInr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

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
  const [isEditingDue, setIsEditingDue] = useState(false);
  const [dueInput, setDueInput] = useState<string>("");
  const [dueMethod, setDueMethod] = useState<PaymentMethod>("UPI");
  const [savingDue, setSavingDue] = useState(false);
  const [dueError, setDueError] = useState<string | null>(null);
  const statusSelectId = useId();
  const dueInputId = useId();
  const dueMethodId = useId();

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
        onStatusUpdated(`Order #${order.id} marked as ${newStatus}.`);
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
        `Delete Order #${order.id}? Warehouse inventory will be restored and customer balance updated.`
      )
    ) {
      return;
    }

    try {
      setDeleting(true);
      const res = await fetch(`/api/order/${order.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to delete order");
      if (onOrderDeleted) {
        onOrderDeleted(`Order #${order.id} deleted.`);
      }
      onClose();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error deleting order");
    } finally {
      setDeleting(false);
    }
  };

  const formattedDate = order.createdAt
    ? new Intl.DateTimeFormat("en-IN", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(order.createdAt))
    : "N/A";

  const totalPieces =
    order.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;

  const fin = parseOrderPayment(order.paymentMethod, order.totalAmount);
  const orderTotal = order.totalAmount;
  const orderDue = typeof order.dueAmount === "number" ? order.dueAmount : fin.dueAmount;
  const paidAmount =
    typeof order.paidAmount === "number" ? order.paidAmount : fin.paidAmount;
  const customerOverallDue = order.user?.dueAmount ?? 0;
  const paymentMethodLabel = fin.method;

  const parsedDueInput =
    dueInput === "" ? NaN : Math.max(0, Math.min(Math.round(Number(dueInput)), orderTotal));
  const previewDueDelta = Number.isFinite(parsedDueInput) ? parsedDueInput - orderDue : 0;
  const previewUserDue = Math.max(0, customerOverallDue + previewDueDelta);

  const handleOpenDueEditor = () => {
    setDueError(null);
    setDueInput(String(orderDue));
    const upper = (paymentMethodLabel || "UPI").toUpperCase();
    const validMethods: PaymentMethod[] = ["UPI", "CASH", "CARD", "CHEQUE"];
    setDueMethod(validMethods.includes(upper as PaymentMethod) ? (upper as PaymentMethod) : "UPI");
    setIsEditingDue(true);
  };

  const handleSaveDue = async (e: React.FormEvent) => {
    e.preventDefault();
    setDueError(null);

    const raw = Number(dueInput);
    if (dueInput === "" || !Number.isFinite(raw) || raw < 0 || raw > orderTotal) {
      setDueError(`Enter a due amount between ₹0 and ${formatInr(orderTotal)}.`);
      return;
    }

    const nextDue = Math.round(raw);
    try {
      setSavingDue(true);
      const res = await fetch(`/api/order/${order.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dueAmount: nextDue,
          paymentMethod: dueMethod,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to update due amount");
      setIsEditingDue(false);
      if (onStatusUpdated) {
        onStatusUpdated(
          `Order #${order.id} due updated to ${formatInr(nextDue)} and synced to ${
            order.user?.name || "customer"
          }'s balance.`
        );
      }
    } catch (err: unknown) {
      setDueError(err instanceof Error ? err.message : "Failed to update due amount");
    } finally {
      setSavingDue(false);
    }
  };

  return (
    <ModalShell
      isOpen={Boolean(order)}
      onClose={onClose}
      title={`Order #${order.id} Bill`}
      subtitle={`Status: ${order.status}`}
      maxWidth="max-w-3xl"
      closeLabel="Close invoice dialog"
      headerActions={
        <button
          type="button"
          onClick={handlePrint}
          className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer"
        >
          <PrinterIcon className="w-3.5 h-3.5" />
          <span>Print Bill</span>
        </button>
      }
    >
      <div
        id="printable-invoice"
        className="p-5 sm:p-8 overflow-y-auto space-y-6 print:space-y-4 print:p-6 print:overflow-visible print:bg-white print:text-black"
      >
        {/* Brand & Invoice Meta */}
        <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-[#2B2F38] pb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#2B6E5C] text-white flex items-center justify-center font-heading font-bold text-base shrink-0 print:border print:border-black print:bg-white print:text-black">
              NF
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#F3F2EE] print:text-black">
                Navkar Furniture Factory
              </h2>
              <p className="text-xs text-[#8D8A82] print:text-slate-600">
                Workshop &amp; Showroom
              </p>
            </div>
          </div>

          <div className="sm:text-right text-xs text-[#B8B5AD]">
            <p className="tabular-nums">Date: {formattedDate}</p>
            {order.paymentMethod && (
              <p className="font-medium text-[#F3F2EE] mt-1">
                Payment Mode: {paymentMethodLabel}
              </p>
            )}
          </div>
        </div>

        {/* Customer & Shipping */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#1E2127] print:bg-slate-50 p-4 rounded-xl border border-[#2B2F38]">
          <div>
            <span className="text-[11px] font-medium text-[#8D8A82] block mb-1">
              Billed To
            </span>
            <h4 className="font-semibold text-sm text-[#F3F2EE]">
              {order.user?.name || "Customer"}
            </h4>
            {order.user?.phone && (
              <p className="text-xs text-[#B8B5AD] mt-1 tabular-nums">
                Phone: {order.user.phone}
              </p>
            )}
            {order.user?.address && (
              <p className="text-xs text-[#8D8A82] mt-0.5">{order.user.address}</p>
            )}
          </div>

          <div className="sm:text-right">
            <span className="text-[11px] font-medium text-[#8D8A82] block mb-1">
              Delivery Destination
            </span>
            <p className="text-xs text-[#B8B5AD]">
              {order.shippingAddress || "Self-pickup from Showroom"}
            </p>
            <div className="mt-2.5 pt-2 border-t border-[#2B2F38] print:hidden no-print">
              <span className="text-[11px] text-[#8D8A82] block">
                Customer Total Khata Due
              </span>
              <span
                className={`text-sm font-semibold tabular-nums ${
                  customerOverallDue > 0 ? "text-[#FBBF24]" : "text-[#52B79B]"
                }`}
              >
                {formatInr(customerOverallDue)}
              </span>
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <h4 className="font-semibold text-[#F3F2EE]">Furniture Items Breakdown</h4>
            <span className="text-[#8D8A82] tabular-nums">{totalPieces} total units</span>
          </div>

          <div className="border border-[#2B2F38] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#1E2127] text-[#8D8A82] font-medium border-b border-[#2B2F38]">
                  <th className="py-2.5 px-4 w-10">#</th>
                  <th className="py-2.5 px-4">Furniture Piece</th>
                  <th className="py-2.5 px-4 text-center hidden sm:table-cell">Category</th>
                  <th className="py-2.5 px-4 text-center">Qty</th>
                  <th className="py-2.5 px-4 text-right">Unit Price</th>
                  <th className="py-2.5 px-4 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B2F38] text-[#B8B5AD]">
                {order.items && order.items.length > 0 ? (
                  order.items.map((item, idx) => {
                    const lineTotal = item.quantity * item.unitPrice;
                    return (
                      <tr key={item.id || idx}>
                        <td className="py-3 px-4 text-[#8D8A82] tabular-nums">{idx + 1}</td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-[#F3F2EE] block">
                            {item.product?.name || `Product #${item.productId}`}
                          </span>
                          {item.product?.description && (
                            <span className="text-[11px] text-[#8D8A82] line-clamp-1">
                              {item.product.description}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center hidden sm:table-cell">
                          {item.product?.category || "—"}
                        </td>
                        <td className="py-3 px-4 text-center font-semibold text-[#F3F2EE] tabular-nums">
                          {item.quantity}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          {formatInr(item.unitPrice)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-[#F3F2EE] tabular-nums">
                          {formatInr(lineTotal)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-[#8D8A82]">
                      No items found for this order.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-[#1E2127]">
                <tr className="border-t border-[#2B2F38]">
                  <td colSpan={4} className="py-2.5 px-4 text-[#8D8A82] hidden sm:table-cell">
                    Payment Mode: <strong className="text-[#F3F2EE]">{paymentMethodLabel}</strong>
                  </td>
                  <td colSpan={3} className="py-2.5 px-4 text-[#8D8A82] sm:hidden">
                    {paymentMethodLabel}
                  </td>
                  <td className="py-2.5 px-4 text-right font-medium text-[#B8B5AD]">
                    Subtotal
                  </td>
                  <td className="py-2.5 px-4 text-right font-semibold text-[#F3F2EE] tabular-nums">
                    {formatInr(orderTotal)}
                  </td>
                </tr>

                <tr className="border-t border-[#2B2F38]">
                  <td colSpan={4} className="py-2.5 px-4 text-[#8D8A82] hidden sm:table-cell">
                    {orderDue === 0 ? "Full payment received" : "Advance payment received"}
                  </td>
                  <td colSpan={3} className="py-2.5 px-4 text-[#8D8A82] sm:hidden">
                    Paid
                  </td>
                  <td className="py-2.5 px-4 text-right font-medium text-[#52B79B]">
                    Paid on Order
                  </td>
                  <td className="py-2.5 px-4 text-right font-semibold text-[#52B79B] tabular-nums">
                    {paidAmount > 0 ? `- ${formatInr(paidAmount)}` : formatInr(0)}
                  </td>
                </tr>

                <tr className="border-t-2 border-[#2B2F38] bg-[#16181C]">
                  <td colSpan={4} className="py-3 px-4 hidden sm:table-cell" />
                  <td colSpan={3} className="py-3 px-4 sm:hidden" />
                  <td className="py-3 px-4 text-right font-semibold text-sm text-[#F3F2EE]">
                    Total Due
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-bold text-base tabular-nums ${
                      orderDue > 0 ? "text-[#F87171]" : "text-[#52B79B]"
                    }`}
                  >
                    {formatInr(orderDue)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Update Order Due & Sync Customer Amount */}
        {order.status !== "CANCELLED" && isEditingDue && (
          <form
            onSubmit={handleSaveDue}
            className="p-4 rounded-xl bg-[#1E2127] border border-[#2B2F38] space-y-3 no-print"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F3F2EE]">
                Update Order Due Amount
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setDueInput("0")}
                  className="btn-secondary px-2 py-1 text-[11px] font-medium cursor-pointer"
                >
                  Mark Settled (₹0)
                </button>
                <button
                  type="button"
                  onClick={() => setDueInput(String(orderTotal))}
                  className="btn-secondary px-2 py-1 text-[11px] font-medium cursor-pointer"
                >
                  Full Credit ({formatInr(orderTotal)})
                </button>
              </div>
            </div>

            {dueError && (
              <p role="alert" className="text-xs text-[#F87171]">
                {dueError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor={dueInputId}
                  className="block text-[11px] font-medium text-[#B8B5AD] mb-1"
                >
                  New Remaining Due (₹)
                </label>
                <input
                  id={dueInputId}
                  type="number"
                  min="0"
                  max={orderTotal}
                  value={dueInput}
                  onChange={(e) => setDueInput(e.target.value)}
                  className="field-input w-full px-3 py-2 text-xs font-semibold tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor={dueMethodId}
                  className="block text-[11px] font-medium text-[#B8B5AD] mb-1"
                >
                  Payment Mode
                </label>
                <select
                  id={dueMethodId}
                  value={dueMethod}
                  onChange={(e) => setDueMethod(e.target.value as PaymentMethod)}
                  className="field-input w-full px-3 py-2 text-xs font-medium bg-[#16181C] text-[#F3F2EE]"
                >
                  <option value="UPI">UPI / QR</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card / POS</option>
                  <option value="CHEQUE">Cheque / Bank</option>
                </select>
              </div>
            </div>

            {Number.isFinite(parsedDueInput) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1 text-[#8D8A82]">
                <span>
                  Paid on Order:{" "}
                  <strong className="text-[#52B79B] tabular-nums">
                    {formatInr(orderTotal - parsedDueInput)}
                  </strong>
                </span>
                <span>
                  {order.user?.name || "Customer"} Total Khata Due:{" "}
                  <strong className="text-[#F3F2EE] tabular-nums">
                    {formatInr(previewUserDue)}
                  </strong>
                </span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsEditingDue(false);
                  setDueError(null);
                }}
                className="btn-secondary px-3 py-1.5 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingDue}
                className="btn-primary px-3.5 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                {savingDue ? "Saving…" : "Save Due"}
              </button>
            </div>
          </form>
        )}

        {/* Management Actions */}
        <div className="pt-4 border-t border-[#2B2F38] flex flex-col sm:flex-row items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 w-full sm:w-auto flex-wrap">
            <label
              htmlFor={statusSelectId}
              className="text-xs font-medium text-[#B8B5AD] whitespace-nowrap"
            >
              Order Status:
            </label>
            <select
              id={statusSelectId}
              name="orderStatus"
              disabled={updatingStatus}
              value={order.status}
              onChange={(e) => handleStatusChange(e.target.value as OrderStatus)}
              className="field-input px-3 py-1.5 text-xs font-medium bg-[#16181C] text-[#F3F2EE] cursor-pointer"
            >
              <option value="PENDING">PENDING</option>
              <option value="DELIVERED">DELIVERED</option>
            </select>

            {order.status !== "CANCELLED" && !isEditingDue && (
              <button
                type="button"
                onClick={handleOpenDueEditor}
                className="btn-secondary px-3 py-1.5 text-xs font-medium cursor-pointer"
              >
                Update Due
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="btn-danger inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              <TrashIcon className="w-3.5 h-3.5" />
              <span>Delete Order</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium cursor-pointer"
            >
              <PrinterIcon className="w-3.5 h-3.5" />
              <span>Print Bill</span>
            </button>
          </div>
        </div>

        {/* Print Signature Footer */}
        <div className="hidden print:block pt-3 text-xs text-slate-500 border-t border-slate-300">
          <div className="flex justify-between pt-6">
            <div className="text-center">
              <div className="border-t border-slate-400 w-40 pt-1 font-semibold text-xs text-slate-700">
                Customer Signature
              </div>
            </div>
            <div className="text-center">
              <div className="border-t border-slate-400 w-48 pt-1 font-semibold text-xs text-slate-700">
                Authorized Signatory (Navkar Furniture Factory)
              </div>
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
