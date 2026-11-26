export interface ParsedPaymentDetails {
  method: string;
  paidAmount: number;
  dueAmount: number;
}

/**
 * Parses paymentMethod field which may either be:
 * 1. JSON string: '{"method":"UPI","paidAmount":20000,"dueAmount":30000}'
 * 2. Plain string legacy: 'UPI', 'CASH', 'CARD', 'CREDIT', 'COD'
 */
export function parseOrderPayment(
  paymentMethodRaw: string | null | undefined,
  totalAmount: number
): ParsedPaymentDetails {
  let method = "Direct / Showroom";
  let paidAmount = totalAmount;
  let dueAmount = 0;

  if (paymentMethodRaw) {
    const trimmed = paymentMethodRaw.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === "object") {
          method = parsed.method || "Direct / Showroom";
          paidAmount =
            typeof parsed.paidAmount === "number"
              ? parsed.paidAmount
              : typeof parsed.dueAmount === "number"
              ? Math.max(0, totalAmount - parsed.dueAmount)
              : totalAmount;
          dueAmount =
            typeof parsed.dueAmount === "number"
              ? parsed.dueAmount
              : Math.max(0, totalAmount - paidAmount);
          return { method, paidAmount, dueAmount };
        }
      } catch {
        // Fall back to plain string parsing below
      }
    }

    const upper = trimmed.toUpperCase();
    if (upper === "CREDIT" || upper === "DUE" || upper.includes("DUE") || upper === "KHATA") {
      method = trimmed;
      paidAmount = 0;
      dueAmount = totalAmount;
    } else {
      method = trimmed;
      paidAmount = totalAmount;
      dueAmount = 0;
    }
  }

  return { method, paidAmount, dueAmount };
}
