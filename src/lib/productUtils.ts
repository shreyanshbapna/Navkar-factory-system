/**
 * Determines whether a product record represents a raw material rather than a finished furniture item.
 */
export function isRawMaterialProduct(product: {
  productType?: string | null;
  category?: string | null;
}): boolean {
  const category = product.category || "";
  const lower = category.toLowerCase();
  return (
    product.productType === "RAW_MATERIAL" ||
    category.toUpperCase() === "RAW_MATERIAL" ||
    lower === "raw material" ||
    lower.includes("raw")
  );
}
