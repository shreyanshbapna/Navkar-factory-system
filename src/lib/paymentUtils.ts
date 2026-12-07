/**
 * Determines whether a payment entry represents an expense recorded via the Expenditure modal.
 */
export function isExpensePayment(note?: string | null): boolean {
  return Boolean(note && note.trim().toLowerCase().startsWith("[expense"));
}

/**
 * Parses category, detail, and optional note from an encoded expenditure Payment.note string.
 */
export function parseExpensePayment(note?: string | null): {
  category: string;
  detail: string;
  extraNote: string;
} {
  if (!note) {
    return { category: "Other", detail: "Workshop Expense", extraNote: "" };
  }
  const match = note.match(/^\[EXPENSE\|([^\]]+)\]\s*(.*)$/i);
  const category = match?.[1]?.trim() || "Other";
  const body = (match?.[2] ?? note).trim();
  const dashIdx = body.indexOf(" — ");
  if (dashIdx >= 0) {
    return {
      category,
      detail: body.slice(0, dashIdx).trim() || "Workshop Expense",
      extraNote: body.slice(dashIdx + 3).trim(),
    };
  }
  return {
    category,
    detail: body || "Workshop Expense",
    extraNote: "",
  };
}

/**
 * Determines whether a payment entry represents an outgoing payout ("GIVEN") vs incoming collection.
 */
export function isPaymentGiven(
  note?: string | null,
  userRole?: string,
  type?: string
): boolean {
  if (type === "GIVEN" || type === "EXPENSE") return true;
  if (isExpensePayment(note)) return true;
  if (userRole === "LABOUR") return true;
  if (!note) return false;
  const lower = note.toLowerCase();
  return (
    lower.includes("paid / given") ||
    lower.includes("paid/given") ||
    lower.includes("payout") ||
    lower.includes("money out") ||
    lower.includes("given to party")
  );
}

/**
 * Determines whether a payment entry logs raw material usage (non-monetary inventory tracking).
 */
export function isRawMaterialUsagePayment(note?: string | null): boolean {
  return Boolean(note && note.trim().toLowerCase().startsWith("[raw_used|"));
}

/**
 * Parses raw material product ID, quantity used, name, and optional note from a usage Payment.note.
 */
export function parseRawMaterialUsagePayment(note?: string | null): {
  productId: number | null;
  quantity: number;
  productName: string;
  extraNote: string;
} {
  if (!note) {
    return { productId: null, quantity: 0, productName: "Raw Material", extraNote: "" };
  }
  const match = note.match(/^\[RAW_USED\|(\d+)\|(\d+)\|([^\]]+)\](?:\s*—\s*(.*))?$/i);
  if (match) {
    return {
      productId: Number(match[1]) || null,
      quantity: Number(match[2]) || 0,
      productName: match[3].trim() || "Raw Material",
      extraNote: (match[4] || "").trim(),
    };
  }
  return { productId: null, quantity: 0, productName: note.trim(), extraNote: "" };
}

/**
 * Strips internal payout/expense prefix markers from a payment note for display.
 */
export function cleanPaymentNote(note?: string | null, isGiven?: boolean): string {
  if (!note) return isGiven ? "Cash/UPI payout" : "Khata settlement";
  if (isExpensePayment(note)) {
    const { category, detail, extraNote } = parseExpensePayment(note);
    return extraNote ? `${category}: ${detail} — ${extraNote}` : `${category}: ${detail}`;
  }
  const cleaned = note
    .replace(/\[Paid \/ Given(?: to Party)?\]/gi, "")
    .replace(/\[Paid\/Given\]/gi, "")
    .replace(/\[Payout\]/gi, "")
    .trim();
  return cleaned || (isGiven ? "Cash/UPI payout" : "Khata settlement");
}
