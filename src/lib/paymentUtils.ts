/**
 * Determines whether a payment entry represents an outgoing payout ("GIVEN") vs incoming collection.
 */
export function isPaymentGiven(
  note?: string | null,
  userRole?: string,
  type?: string
): boolean {
  if (type === "GIVEN") return true;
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
 * Strips internal payout prefix markers from a payment note for display.
 */
export function cleanPaymentNote(note?: string | null, isGiven?: boolean): string {
  if (!note) return isGiven ? "Cash/UPI payout" : "Khata settlement";
  const cleaned = note
    .replace(/\[Paid \/ Given(?: to Party)?\]/gi, "")
    .replace(/\[Paid\/Given\]/gi, "")
    .replace(/\[Payout\]/gi, "")
    .trim();
  return cleaned || (isGiven ? "Cash/UPI payout" : "Khata settlement");
}
