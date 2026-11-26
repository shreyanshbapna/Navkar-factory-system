"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import { User, Product } from "../types";
import {
  CloseIcon,
  TrashIcon,
  ShoppingCartIcon,
  AlertCircleIcon,
  SearchIcon,
  UsersIcon,
  CreditCardIcon,
} from "./icons";

interface OrderLineItem {
  productId: number;
  quantity: number;
  unitPrice: number;
}

/** Safe Product Thumbnail that falls back to 🛋️ on image error without showing broken browser placeholders */
function ProductThumbnail({
  src,
  alt,
  size = "w-12 h-12",
  textFallback = "🛋️",
}: {
  src?: string | null;
  alt?: string;
  size?: string;
  textFallback?: string;
}) {
  const [error, setError] = useState(false);

  return (
    <div
      className={`${size} rounded-xl bg-[#181B24] border border-[rgba(255,255,255,0.08)] shrink-0 relative flex items-center justify-center text-xl overflow-hidden select-none`}
    >
      <span className="text-[#6B7280] select-none text-base">{textFallback}</span>
      {src && !error && (
        <img
          src={src}
          alt={alt || "Furniture"}
          className="w-full h-full object-cover absolute inset-0 transition duration-300"
          onError={() => setError(true)}
          loading="lazy"
        />
      )}
    </div>
  );
}

export function CreateOrderModal({
  isOpen,
  onClose,
  users,
  products,
  onOrderCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  products: Product[];
  onOrderCreated: (msg: string) => void;
}) {
  // Step 1 ("products") vs Step 2 ("customer") Tabbed Flow
  const [activeTab, setActiveTab] = useState<"products" | "customer">("products");

  // Customer selection state
  const [customerMode, setCustomerMode] = useState<"existing" | "new">("existing");
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);

  // New Customer fields
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newRole, setNewRole] = useState<"USER" | "SHOPKEEPER">("USER");
  const [newAddress, setNewAddress] = useState("");

  // Order line items (starts empty by default per user request)
  const [items, setItems] = useState<OrderLineItem[]>([]);

  // Product Search Bar to Find & Add Products directly
  const [productAddSearch, setProductAddSearch] = useState("");
  const [isProductAddOpen, setIsProductAddOpen] = useState(false);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("ALL");
  const productSearchInputRef = useRef<HTMLInputElement>(null);

  // In-place picker state (if user clicks "Change piece" on an existing line item)
  const [activePickerRowIndex, setActivePickerRowIndex] = useState<number | null>(null);
  const [inPlaceSearch, setInPlaceSearch] = useState("");

  // Delivery & payment
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "CASH" | "CARD" | "CHEQUE">("UPI");

  // Partial Payment Support: "FULL" | "PARTIAL" | "CREDIT"
  const [paymentMode, setPaymentMode] = useState<"FULL" | "PARTIAL" | "CREDIT">("FULL");
  const [customPaidAmount, setCustomPaidAmount] = useState<number | "">("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset tab, items, and state whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveTab("products");
      setItems([]);
      setProductAddSearch("");
      setIsProductAddOpen(false);
      setSelectedCategoryFilter("ALL");
      setPaymentMode("FULL");
      setCustomPaidAmount("");
      setError(null);
    }
  }, [isOpen]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".customer-search-container")) {
        setIsCustomerDropdownOpen(false);
      }
      if (!target.closest(".product-add-search-container")) {
        setIsProductAddOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter eligible existing customers
  const eligibleCustomers = useMemo(() => {
    return users.filter(
      (u) => u.role === "USER" || u.role === "SHOPKEEPER" || u.role === "OWNER" || u.role === "EMPLOYEE"
    );
  }, [users]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return eligibleCustomers;
    return eligibleCustomers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.phone && u.phone.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        u.role.toLowerCase().includes(q)
    );
  }, [eligibleCustomers, customerSearch]);

  const selectedUser = useMemo(() => {
    return users.find((u) => u.id === selectedUserId) || null;
  }, [users, selectedUserId]);

  // Product categories
  const productCategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ["ALL", ...Array.from(set)];
  }, [products]);

  // Products matched in the Search & Add Bar
  const matchedProductsToAdd = useMemo(() => {
    const q = productAddSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat =
        selectedCategoryFilter === "ALL" || p.category === selectedCategoryFilter;
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.category && p.category.toLowerCase().includes(q));
      return matchCat && matchQ;
    });
  }, [products, productAddSearch, selectedCategoryFilter]);

  // Products matched in the In-Place Swap Picker
  const matchedProductsForSwap = useMemo(() => {
    const q = inPlaceSearch.trim().toLowerCase();
    return products.filter((p) => {
      return (
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.category && p.category.toLowerCase().includes(q))
      );
    });
  }, [products, inPlaceSearch]);

  // Grand total & unit counts
  const grandTotal = useMemo(() => {
    return items.reduce(
      (sum, item) => sum + (item.quantity > 0 ? item.quantity : 0) * (item.unitPrice >= 0 ? item.unitPrice : 0),
      0
    );
  }, [items]);

  const totalUnits = useMemo(() => {
    return items.reduce((sum, item) => sum + (item.quantity > 0 ? item.quantity : 0), 0);
  }, [items]);

  // Financial calculations for partial payment
  const actualPaidAmount = useMemo(() => {
    if (paymentMode === "FULL") return grandTotal;
    if (paymentMode === "CREDIT") return 0;
    if (customPaidAmount === "") return 0;
    return Math.max(0, Math.min(Number(customPaidAmount), grandTotal));
  }, [paymentMode, customPaidAmount, grandTotal]);

  const remainingDue = useMemo(() => {
    return Math.max(0, grandTotal - actualPaidAmount);
  }, [grandTotal, actualPaidAmount]);

  if (!isOpen) return null;

  const handleSelectCustomer = (u: User) => {
    setSelectedUserId(u.id);
    setCustomerSearch(u.name);
    setIsCustomerDropdownOpen(false);
    if (u.address && !shippingAddress) {
      setShippingAddress(u.address);
    }
  };

  const handleClearSelectedCustomer = () => {
    setSelectedUserId(null);
    setCustomerSearch("");
    setIsCustomerDropdownOpen(true);
  };

  // Directly Add a Product from the Search Bar
  const handleAddProductDirectly = (product: Product) => {
    if (product.quantity <= 0) return; // Out of stock guard

    const existingIdx = items.findIndex((i) => i.productId === product.id);
    if (existingIdx >= 0) {
      const currentQty = items[existingIdx].quantity;
      if (currentQty < product.quantity) {
        setItems((prev) =>
          prev.map((item, idx) =>
            idx === existingIdx ? { ...item, quantity: item.quantity + 1 } : item
          )
        );
      }
    } else {
      setItems((prev) => [
        ...prev,
        {
          productId: product.id,
          quantity: 1,
          unitPrice: product.price || 500,
        },
      ]);
    }

    setProductAddSearch("");
    setIsProductAddOpen(false);
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSwapProductInPlace = (product: Product) => {
    if (activePickerRowIndex === null) return;
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === activePickerRowIndex
          ? {
              ...item,
              productId: product.id,
              unitPrice: product.price || item.unitPrice,
              quantity: 1,
            }
          : item
      )
    );
    setActivePickerRowIndex(null);
    setInPlaceSearch("");
  };

  const handleQuantityChange = (index: number, newQty: number, maxStock: number) => {
    const bounded = Math.max(1, Math.min(newQty, maxStock > 0 ? maxStock : 1));
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, quantity: bounded } : item))
    );
  };

  const handleUnitPriceChange = (index: number, newPrice: number) => {
    setItems((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, unitPrice: Math.max(0, newPrice) } : item
      )
    );
  };

  // Navigate to Step 2 with validation
  const handleProceedToCustomerStep = () => {
    setError(null);
    if (items.length === 0) {
      setError("Please search and add at least one furniture product to the order.");
      return;
    }
    // Verify stock
    for (const item of items) {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod) {
        setError("Invalid product selected.");
        return;
      }
      if (item.quantity > prod.quantity) {
        setError(`Insufficient stock for '${prod.name}'. In stock: ${prod.quantity}, requested: ${item.quantity}.`);
        return;
      }
    }
    // Set default customPaidAmount if empty
    if (customPaidAmount === "") {
      setCustomPaidAmount(Math.round(grandTotal / 2));
    }
    setActiveTab("customer");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Customer validation
    if (customerMode === "existing") {
      if (!selectedUserId) {
        setError("Please search and select an existing customer, or switch to 'New Customer'.");
        return;
      }
    } else {
      if (!newName.trim()) {
        setError("Please enter the new customer's full name.");
        return;
      }
    }

    if (items.length === 0) {
      setError("Please search and add at least one furniture item to the order.");
      setActiveTab("products");
      return;
    }

    // Validate quantities and stock
    for (const item of items) {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod) {
        setError("Invalid product selected.");
        return;
      }
      if (item.quantity <= 0) {
        setError(`Quantity for '${prod.name}' must be at least 1.`);
        return;
      }
      if (prod.quantity < item.quantity) {
        setError(
          `Insufficient stock for '${prod.name}'. In stock: ${prod.quantity}, requested: ${item.quantity}.`
        );
        return;
      }
    }

    try {
      setSubmitting(true);

      const payload = {
        userId: customerMode === "existing" ? selectedUserId : undefined,
        newCustomer:
          customerMode === "new"
            ? {
                name: newName.trim(),
                phone: newPhone.trim() || undefined,
                address: newAddress.trim() || shippingAddress.trim() || undefined,
                role: newRole,
              }
            : undefined,
        shippingAddress: shippingAddress.trim() || (customerMode === "new" ? newAddress.trim() : undefined),
        paymentMethod,
        paidAmount: actualPaidAmount,
        items: items.map((i) => ({
          productId: Number(i.productId),
          quantity: Number(i.quantity),
          unitPrice: Number(i.unitPrice),
        })),
      };

      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Failed to create order");
      }

      onOrderCreated(json.message || `Order #${json.data.id} placed successfully!`);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to place order");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-[#111319] rounded-2xl shadow-2xl max-w-4xl w-full max-h-[94vh] flex flex-col overflow-hidden border border-[rgba(255,255,255,0.08)] text-[#F3F4F6]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(255,255,255,0.08)] bg-[#0E0E16]">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#5E6AD2]/10 text-[#7C86E0] rounded-xl border border-[#5E6AD2]/20">
              <ShoppingCartIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#F3F4F6] tracking-tight">
                Create Order
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Select products, customer details &amp; payment
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#6B7280] hover:text-white hover:bg-[#181B24] transition cursor-pointer"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        {/* STEP / TAB BAR NAVIGATION */}
        <div className="flex border-b border-[rgba(255,255,255,0.08)] bg-[#0E0E16] px-4 sm:px-6 py-2 gap-2 text-xs font-semibold overflow-x-auto">
          {/* Tab 1: Products */}
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
              activeTab === "products"
                ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.15)] shadow-xs"
                : "text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-transparent"
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                activeTab === "products"
                  ? "bg-[#5E6AD2] text-white"
                  : "bg-[#181B24] text-[#6B7280]"
              }`}
            >
              1
            </span>
            <span>Products</span>
            {items.length > 0 && (
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-[#5E6AD2]/10 text-[#7C86E0] border border-[#5E6AD2]/20">
                {items.length} item{items.length > 1 ? "s" : ""} ({totalUnits} units)
              </span>
            )}
          </button>

          {/* Tab 2: Customer & Payment */}
          <button
            type="button"
            onClick={handleProceedToCustomerStep}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
              activeTab === "customer"
                ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.15)] shadow-xs"
                : "text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-transparent"
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                activeTab === "customer"
                  ? "bg-[#5E6AD2] text-white"
                  : "bg-[#181B24] text-[#6B7280]"
              }`}
            >
              2
            </span>
            <span>Customer &amp; Payment</span>
            {grandTotal > 0 && (
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-[#22C55E]/10 text-[#22C55E] border border-[#22C55E]/20">
                ₹{grandTotal.toLocaleString("en-IN")}
              </span>
            )}
          </button>
        </div>

        {/* Modal Form Content */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex-1 space-y-5">
          {error && (
            <div className="flex items-center gap-2.5 p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#EF4444] text-xs font-semibold">
              <AlertCircleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: SELECT FURNITURE PRODUCTS */}
          {activeTab === "products" && (
            <div className="space-y-4">
              {/* FULL-WIDTH SEARCH BAR TO FIND & ADD PRODUCT DIRECTLY */}
              <div className="relative product-add-search-container w-full">
                <div className="relative flex items-center">
                  <SearchIcon className="w-4 h-4 text-[#6B7280] absolute left-3.5 pointer-events-none" />
                  <input
                    ref={productSearchInputRef}
                    type="text"
                    placeholder="Search furniture piece by name or category (e.g. Sofa, Dining Table, Bed, Desk)..."
                    value={productAddSearch}
                    onChange={(e) => {
                      setProductAddSearch(e.target.value);
                      setIsProductAddOpen(true);
                    }}
                    onFocus={() => setIsProductAddOpen(true)}
                    className="w-full pl-10 pr-9 py-2.5 bg-[#181B24] rounded-xl border border-[rgba(255,255,255,0.08)] focus:border-[#5E6AD2] text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none transition"
                  />
                  {productAddSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setProductAddSearch("");
                        setIsProductAddOpen(false);
                      }}
                      className="absolute right-3 text-[#6B7280] hover:text-white p-1"
                    >
                      <CloseIcon className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Autocomplete Dropdown List */}
                {isProductAddOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-[#181B24] rounded-xl border border-[rgba(255,255,255,0.12)] shadow-2xl z-40 max-h-96 overflow-hidden flex flex-col divide-y divide-[rgba(255,255,255,0.06)]">
                    {/* Category Pills Header */}
                    <div className="px-3 py-2 bg-[#0E0E16] flex flex-wrap gap-1 items-center">
                      <span className="text-[10px] font-bold uppercase text-[#6B7280] mr-1">
                        Filter:
                      </span>
                      {productCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategoryFilter(cat)}
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                            selectedCategoryFilter === cat
                              ? "bg-[#5E6AD2] text-white"
                              : "bg-[#181B24] text-[#9CA3AF] hover:text-white border border-[rgba(255,255,255,0.08)]"
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    {/* Matching Products List */}
                    <div className="overflow-y-auto divide-y divide-[rgba(255,255,255,0.04)] p-1.5 max-h-72">
                      {matchedProductsToAdd.length > 0 ? (
                        matchedProductsToAdd.map((p) => {
                          const isOutOfStock = p.quantity <= 0;
                          const lineItem = items.find((i) => i.productId === p.id);
                          const alreadyCount = lineItem?.quantity || 0;

                          return (
                            <div
                              key={p.id}
                              onClick={() => !isOutOfStock && handleAddProductDirectly(p)}
                              className={`p-2.5 rounded-lg flex items-center justify-between gap-3 transition ${
                                isOutOfStock
                                  ? "opacity-40 cursor-not-allowed bg-[#181B24]/40"
                                  : "hover:bg-[#202430] cursor-pointer group"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <ProductThumbnail
                                  src={p.imageUrl}
                                  alt={p.name}
                                  size="w-10 h-10"
                                />

                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <h5 className="font-semibold text-xs text-[#F3F4F6] group-hover:text-[#7C86E0] transition truncate max-w-[200px]" title={p.name}>
                                      {p.name}
                                    </h5>
                                    {alreadyCount > 0 && (
                                      <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-[#5E6AD2]/10 text-[#7C86E0]">
                                        In Order ({alreadyCount})
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    {p.category && (
                                      <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-[#111319] border border-[rgba(255,255,255,0.06)] text-[#9CA3AF]">
                                        {p.category}
                                      </span>
                                    )}
                                    <span
                                      className={`text-[10px] font-mono font-bold ${
                                        isOutOfStock
                                          ? "text-[#EF4444]"
                                          : p.quantity <= 5
                                          ? "text-[#F59E0B]"
                                          : "text-[#22C55E]"
                                      }`}
                                    >
                                      {isOutOfStock ? "Out of Stock" : `${p.quantity} in stock`}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <span className="font-mono font-bold text-xs text-[#F3F4F6] block tabular-nums">
                                  ₹{(p.price || 0).toLocaleString("en-IN")}
                                </span>
                                {!isOutOfStock ? (
                                  <span className="text-[10px] font-semibold text-[#7C86E0] group-hover:underline">
                                    + Add Piece
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-medium text-[#EF4444]">
                                    Unavailable
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="py-6 text-center text-xs text-[#6B7280]">
                          No furniture pieces match &quot;{productAddSearch}&quot;.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Added Furniture Line Items List */}
              {items.length === 0 ? (
                <div
                  onClick={() => {
                    setIsProductAddOpen(true);
                    productSearchInputRef.current?.focus();
                  }}
                  className="p-10 text-center bg-[#181B24]/40 hover:bg-[#181B24]/70 border border-dashed border-[rgba(255,255,255,0.08)] hover:border-[#5E6AD2]/50 rounded-2xl cursor-pointer transition space-y-2 group"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#111319] text-[#7C86E0] flex items-center justify-center mx-auto transition border border-[rgba(255,255,255,0.08)] group-hover:scale-105">
                    <ShoppingCartIcon className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-semibold text-[#F3F4F6]">
                    No products added to this order yet
                  </p>
                  <p className="text-[11px] text-[#6B7280]">
                    Type in the search bar above to find and add pieces to this order.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {items.map((item, idx) => {
                    const prod = products.find((p) => p.id === item.productId);
                    const stock = prod ? prod.quantity : 0;

                    return (
                      <div
                        key={idx}
                        className="p-3.5 bg-[#181B24] border border-[rgba(255,255,255,0.08)] rounded-xl hover:border-[rgba(255,255,255,0.15)] transition flex flex-col lg:flex-row lg:items-center justify-between gap-3 overflow-hidden"
                      >
                        {/* Product Thumbnail & Details */}
                        <div
                          onClick={() => setActivePickerRowIndex(idx)}
                          className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer group"
                        >
                          <ProductThumbnail
                            src={prod?.imageUrl}
                            alt={prod?.name}
                            size="w-12 h-12"
                          />

                          <div className="min-w-0 flex-1">
                            <h4
                              className="font-semibold text-xs sm:text-sm text-[#F3F4F6] group-hover:text-[#7C86E0] transition truncate block"
                              title={prod?.name || "Select a piece..."}
                            >
                              {prod ? prod.name : "Select a piece..."}
                            </h4>

                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              {prod?.category && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-[#111319] text-[#9CA3AF] border border-[rgba(255,255,255,0.06)] shrink-0">
                                  {prod.category}
                                </span>
                              )}
                              <span
                                className={`text-[10px] font-mono font-bold shrink-0 ${
                                  stock <= 0
                                    ? "text-[#EF4444]"
                                    : stock <= 5
                                    ? "text-[#F59E0B]"
                                    : "text-[#22C55E]"
                                }`}
                              >
                                {stock <= 0 ? "Out of stock" : `${stock} in warehouse`}
                              </span>
                              <span className="text-[10px] text-[#7C86E0] font-semibold group-hover:underline shrink-0">
                                Change piece &rarr;
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Controls */}
                        <div className="shrink-0 flex items-center justify-between lg:justify-end gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-[rgba(255,255,255,0.06)]">
                          {/* Quantity Stepper */}
                          <div className="shrink-0">
                            <span className="text-[10px] font-bold uppercase text-[#6B7280] block mb-1">
                              Qty
                            </span>
                            <div className="flex items-center border border-[rgba(255,255,255,0.12)] rounded-lg overflow-hidden bg-[#111319]">
                              <button
                                type="button"
                                onClick={() => handleQuantityChange(idx, item.quantity - 1, stock)}
                                className="px-2 py-1 text-xs font-bold text-[#9CA3AF] hover:text-white hover:bg-[#181B24] transition cursor-pointer"
                              >
                                &minus;
                              </button>
                              <input
                                type="number"
                                min="1"
                                max={stock > 0 ? stock : 1}
                                value={item.quantity}
                                onChange={(e) =>
                                  handleQuantityChange(idx, Number(e.target.value), stock)
                                }
                                className="w-10 text-center text-xs font-mono font-bold bg-[#111319] text-[#F3F4F6] py-1 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleQuantityChange(idx, item.quantity + 1, stock)}
                                className="px-2 py-1 text-xs font-bold text-[#9CA3AF] hover:text-white hover:bg-[#181B24] transition cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          {/* Unit Price */}
                          <div className="shrink-0">
                            <span className="text-[10px] font-bold uppercase text-[#6B7280] block mb-1">
                              Unit Price (₹)
                            </span>
                            <input
                              type="number"
                              min="0"
                              value={item.unitPrice}
                              onChange={(e) => handleUnitPriceChange(idx, Number(e.target.value))}
                              className="w-24 px-2 py-1 rounded-lg border border-[rgba(255,255,255,0.12)] text-xs font-mono font-bold text-[#F3F4F6] bg-[#111319] focus:outline-none focus:border-[#5E6AD2]"
                            />
                          </div>

                          {/* Line Subtotal */}
                          <div className="text-right min-w-[85px] shrink-0">
                            <span className="text-[10px] font-bold uppercase text-[#6B7280] block mb-1">
                              Subtotal
                            </span>
                            <span className="font-mono font-bold text-xs sm:text-sm text-[#F3F4F6] block truncate tabular-nums">
                              ₹{(item.quantity * item.unitPrice).toLocaleString("en-IN")}
                            </span>
                          </div>

                          {/* Remove Button */}
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="p-1.5 text-[#6B7280] hover:text-[#EF4444] hover:bg-[#EF4444]/10 rounded-lg transition shrink-0"
                            title="Remove item from order"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Step 1 Total Amount Banner */}
              <div className="p-4 rounded-xl bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#9CA3AF]">
                  Total Order Amount:
                </span>
                <span className="text-xl font-mono font-bold text-[#F3F4F6] tabular-nums">
                  ₹{grandTotal.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          )}

          {/* TAB 2: CUSTOMER INFORMATION & PAYMENT */}
          {activeTab === "customer" && (
            <div className="space-y-5 animate-in fade-in duration-150">
              {/* Order Summary Strip with Quick Return Link */}
              <div className="p-3 bg-[#181B24] rounded-xl border border-[rgba(255,255,255,0.08)] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#F3F4F6]">
                    Selected Items:
                  </span>
                  <span className="text-[#9CA3AF]">
                    {items.length} pieces ({totalUnits} units)
                  </span>
                  <span className="text-[#6B7280]">&bull;</span>
                  <span className="font-mono font-bold text-[#7C86E0] tabular-nums">
                    ₹{grandTotal.toLocaleString("en-IN")}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("products")}
                  className="text-[#7C86E0] hover:text-white font-semibold transition cursor-pointer"
                >
                  &larr; Edit Products
                </button>
              </div>

              {/* 1. CUSTOMER SELECTION & DETAILS */}
              <div className="bg-[#181B24] p-5 rounded-xl border border-[rgba(255,255,255,0.08)] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#9CA3AF] flex items-center gap-1.5">
                    <UsersIcon className="w-4 h-4 text-[#7C86E0]" />
                    Customer / Buyer Details *
                  </span>

                  {/* Mode Toggle Buttons */}
                  <div className="flex items-center bg-[#0E0E16] p-1 rounded-lg text-xs font-semibold border border-[rgba(255,255,255,0.06)]">
                    <button
                      type="button"
                      onClick={() => setCustomerMode("existing")}
                      className={`px-3 py-1 rounded transition cursor-pointer ${
                        customerMode === "existing"
                          ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.12)] shadow-xs"
                          : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                      }`}
                    >
                      🔍 Existing Customer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerMode("new");
                        setSelectedUserId(null);
                      }}
                      className={`px-3 py-1 rounded transition cursor-pointer ${
                        customerMode === "new"
                          ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.12)] shadow-xs"
                          : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                      }`}
                    >
                      ➕ New Customer
                    </button>
                  </div>
                </div>

                {/* Mode A: Existing Customer Search & Auto-Fill */}
                {customerMode === "existing" ? (
                  <div className="space-y-3">
                    {selectedUser ? (
                      /* Auto-filled Selected Customer Card */
                      <div className="p-4 bg-[#111319] rounded-xl border border-[#5E6AD2]/30 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-[#F3F4F6] font-bold flex items-center justify-center text-xs">
                            {selectedUser.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-semibold text-xs sm:text-sm text-[#F3F4F6]">
                                {selectedUser.name}
                              </h4>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  selectedUser.role === "SHOPKEEPER"
                                    ? "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/20"
                                    : "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/20"
                                }`}
                              >
                                {selectedUser.role === "SHOPKEEPER"
                                  ? "SHOPKEEPER"
                                  : "RETAILER"}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-[#9CA3AF] mt-0.5">
                              <span>Phone: <strong className="text-[#F3F4F6]">{selectedUser.phone || "N/A"}</strong></span>
                              <span className="text-[#6B7280]">&bull;</span>
                              <span
                                className={
                                  selectedUser.dueAmount > 0
                                    ? "text-[#F59E0B] font-mono font-bold"
                                    : "text-[#22C55E] font-mono font-bold"
                                }
                              >
                                Current Outstanding Due: ₹{selectedUser.dueAmount.toLocaleString("en-IN")}
                              </span>
                            </div>
                            {selectedUser.address && (
                              <p className="text-[11px] text-[#6B7280] mt-1 line-clamp-1">
                                📍 {selectedUser.address}
                              </p>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleClearSelectedCustomer}
                          className="px-3 py-1.5 text-xs font-semibold text-[#9CA3AF] hover:text-white hover:bg-[#181B24] rounded-lg transition border border-[rgba(255,255,255,0.08)]"
                        >
                          Change Customer
                        </button>
                      </div>
                    ) : (
                      /* Search Input with Auto-complete Dropdown */
                      <div className="relative customer-search-container">
                        <div className="relative">
                          <SearchIcon className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-3" />
                          <input
                            type="text"
                            placeholder="Search existing customer by name, phone number, or role..."
                            value={customerSearch}
                            onChange={(e) => {
                              setCustomerSearch(e.target.value);
                              setIsCustomerDropdownOpen(true);
                            }}
                            onFocus={() => setIsCustomerDropdownOpen(true)}
                            className="w-full pl-10 pr-4 py-2 bg-[#111319] rounded-lg border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#5E6AD2]"
                          />
                        </div>

                        {isCustomerDropdownOpen && (
                          <div className="absolute left-0 right-0 top-full mt-1.5 bg-[#181B24] rounded-xl border border-[rgba(255,255,255,0.12)] shadow-2xl z-30 max-h-56 overflow-y-auto divide-y divide-[rgba(255,255,255,0.04)]">
                            {filteredCustomers.length > 0 ? (
                              filteredCustomers.map((u) => (
                                <button
                                  key={u.id}
                                  type="button"
                                  onClick={() => handleSelectCustomer(u)}
                                  className="w-full p-3 text-left hover:bg-[#202430] transition flex items-center justify-between group cursor-pointer"
                                >
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-semibold text-xs text-[#F3F4F6] group-hover:text-[#7C86E0]">
                                        {u.name}
                                      </span>
                                      <span
                                        className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                                          u.role === "SHOPKEEPER"
                                            ? "bg-[#F59E0B]/10 text-[#F59E0B]"
                                            : "bg-[#22C55E]/10 text-[#22C55E]"
                                        }`}
                                      >
                                        {u.role === "SHOPKEEPER" ? "SHOPKEEPER" : "RETAILER"}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[#6B7280] mt-0.5">
                                      Phone: {u.phone || "No phone"} &bull; {u.address || "No address on file"}
                                    </p>
                                  </div>

                                  <div className="text-right">
                                    <span className="text-[11px] font-mono text-[#9CA3AF] block tabular-nums">
                                      Due: ₹{u.dueAmount.toLocaleString("en-IN")}
                                    </span>
                                    <span className="text-[10px] font-semibold text-[#7C86E0] group-hover:underline">
                                      Auto-Fill &rarr;
                                    </span>
                                  </div>
                                </button>
                              ))
                            ) : (
                              <div className="p-4 text-center text-xs text-[#6B7280]">
                                No customers match &quot;{customerSearch}&quot;.{" "}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewName(customerSearch);
                                    setCustomerMode("new");
                                    setIsCustomerDropdownOpen(false);
                                  }}
                                  className="text-[#7C86E0] font-semibold underline ml-1"
                                >
                                  Add as New Customer &rarr;
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  /* Mode B: Add New Customer Form */
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#9CA3AF] uppercase mb-1">
                        Customer Full Name *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Vikram Malhotra"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="w-full px-3 py-2 bg-[#111319] rounded-lg border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#9CA3AF] uppercase mb-1">
                        Contact Phone Number
                      </label>
                      <input
                        type="tel"
                        placeholder="e.g. 9876543210"
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        className="w-full px-3 py-2 bg-[#111319] rounded-lg border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#9CA3AF] uppercase mb-1">
                        Customer Type / Channel
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setNewRole("USER")}
                          className={`py-2 px-3 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                            newRole === "USER"
                              ? "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30"
                              : "bg-[#111319] text-[#9CA3AF] border-[rgba(255,255,255,0.08)] hover:text-white"
                          }`}
                        >
                          🛋️ RETAILER
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewRole("SHOPKEEPER")}
                          className={`py-2 px-3 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                            newRole === "SHOPKEEPER"
                              ? "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30"
                              : "bg-[#111319] text-[#9CA3AF] border-[rgba(255,255,255,0.08)] hover:text-white"
                          }`}
                        >
                          🏪 SHOPKEEPER
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#9CA3AF] uppercase mb-1">
                        Customer Address
                      </label>
                      <input
                        type="text"
                        placeholder="Street, Landmark, City"
                        value={newAddress}
                        onChange={(e) => {
                          setNewAddress(e.target.value);
                          if (!shippingAddress) setShippingAddress(e.target.value);
                        }}
                        className="w-full px-3 py-2 bg-[#111319] rounded-lg border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 2. SHIPPING ADDRESS */}
              <div className="bg-[#181B24] p-4 rounded-xl border border-[rgba(255,255,255,0.08)]">
                <label className="block text-[11px] font-semibold text-[#9CA3AF] uppercase mb-1.5">
                  Delivery Destination / Shipping Address (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Showroom Floor 2, Warehouse Bay 4, or Site Address..."
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full px-3 py-2 bg-[#111319] rounded-lg border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
                />
              </div>

              {/* 3. PAYMENT & PARTIAL PAYMENT SETTLEMENT */}
              <div className="bg-[#181B24] p-5 rounded-xl border border-[rgba(255,255,255,0.08)] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#9CA3AF] flex items-center gap-1.5">
                    <CreditCardIcon className="w-4 h-4 text-[#7C86E0]" />
                    Payment Settlement &amp; Due Allocation
                  </span>

                  <span className="text-xs font-mono font-bold text-[#9CA3AF]">
                    Order Total: <strong className="text-[#F3F4F6] tabular-nums">₹{grandTotal.toLocaleString("en-IN")}</strong>
                  </span>
                </div>

                {/* Payment Method Selector */}
                <div>
                  <label className="block text-[11px] font-semibold text-[#9CA3AF] uppercase mb-1.5">
                    Payment Method
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(["UPI", "CASH", "CARD", "CHEQUE"] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                          paymentMethod === method
                            ? "bg-[#5E6AD2]/20 text-white border-[#5E6AD2]/50"
                            : "bg-[#111319] text-[#9CA3AF] border-[rgba(255,255,255,0.08)] hover:text-white"
                        }`}
                      >
                        {method === "UPI" && "⚡ UPI / QR"}
                        {method === "CASH" && "💵 Cash"}
                        {method === "CARD" && "💳 Card / POS"}
                        {method === "CHEQUE" && "📑 Cheque / Bank"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Payment Mode (Full vs Partial vs Full Credit) */}
                <div>
                  <label className="block text-[11px] font-semibold text-[#9CA3AF] uppercase mb-1.5">
                    Payment Settlement Mode
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMode("FULL")}
                      className={`p-3 rounded-xl text-left border transition cursor-pointer ${
                        paymentMode === "FULL"
                          ? "bg-[#22C55E]/10 border-[#22C55E]/40 text-[#22C55E]"
                          : "bg-[#111319] border-[rgba(255,255,255,0.08)] text-[#9CA3AF] hover:text-white"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-xs text-[#F3F4F6]">🟢 Full Payment</span>
                        <span className="text-[10px] font-mono font-bold text-[#22C55E] bg-[#22C55E]/10 px-1.5 py-0.2 rounded border border-[#22C55E]/20">
                          100%
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B7280]">
                        Pay ₹{grandTotal.toLocaleString("en-IN")} now. No balance added to due.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMode("PARTIAL")}
                      className={`p-3 rounded-xl text-left border transition cursor-pointer ${
                        paymentMode === "PARTIAL"
                          ? "bg-[#5E6AD2]/10 border-[#5E6AD2]/40 text-[#7C86E0]"
                          : "bg-[#111319] border-[rgba(255,255,255,0.08)] text-[#9CA3AF] hover:text-white"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-xs text-[#F3F4F6]">🟡 Partial Advance</span>
                        <span className="text-[10px] font-mono font-bold text-[#7C86E0] bg-[#5E6AD2]/10 px-1.5 py-0.2 rounded border border-[#5E6AD2]/20">
                          Split
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B7280]">
                        Pay advance now; remaining balance added to customer due.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMode("CREDIT")}
                      className={`p-3 rounded-xl text-left border transition cursor-pointer ${
                        paymentMode === "CREDIT"
                          ? "bg-[#F59E0B]/10 border-[#F59E0B]/40 text-[#F59E0B]"
                          : "bg-[#111319] border-[rgba(255,255,255,0.08)] text-[#9CA3AF] hover:text-white"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-xs text-[#F3F4F6]">🔴 Full Credit (Due)</span>
                        <span className="text-[10px] font-mono font-bold text-[#F59E0B] bg-[#F59E0B]/10 px-1.5 py-0.2 rounded border border-[#F59E0B]/20">
                          0% Down
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B7280]">
                        ₹0 paid now. Entire ₹{grandTotal.toLocaleString("en-IN")} added to customer due.
                      </p>
                    </button>
                  </div>
                </div>

                {/* If Partial Advance is selected */}
                {paymentMode === "PARTIAL" && (
                  <div className="p-3.5 bg-[#111319] rounded-xl border border-[#5E6AD2]/30 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-[#F3F4F6]">
                        Advance Amount Paid Now (₹) *
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase font-bold text-[#6B7280]">
                          Quick:
                        </span>
                        {[25, 50, 75].map((pct) => {
                          const val = Math.round((grandTotal * pct) / 100);
                          return (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setCustomPaidAmount(val)}
                              className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#181B24] hover:bg-[#202430] text-[#9CA3AF] hover:text-white transition border border-[rgba(255,255,255,0.08)] cursor-pointer"
                            >
                              {pct}% (₹{val.toLocaleString("en-IN")})
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="relative">
                      <span className="absolute left-3.5 top-2 text-xs font-mono font-bold text-[#6B7280]">
                        ₹
                      </span>
                      <input
                        type="number"
                        min="0"
                        max={grandTotal}
                        placeholder="Enter amount paid today (e.g. 20000)..."
                        value={customPaidAmount}
                        onChange={(e) => {
                          const val = e.target.value === "" ? "" : Number(e.target.value);
                          setCustomPaidAmount(val);
                        }}
                        className="w-full pl-8 pr-4 py-2 bg-[#181B24] rounded-lg border border-[rgba(255,255,255,0.12)] focus:border-[#5E6AD2] text-xs font-mono font-bold text-[#F3F4F6] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Live Financial Breakdown Card */}
                <div className="p-3.5 rounded-xl bg-[#111319] border border-[rgba(255,255,255,0.06)] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#9CA3AF]">Total Order Amount:</span>
                    <span className="font-mono font-bold text-[#F3F4F6] tabular-nums">
                      ₹{grandTotal.toLocaleString("en-IN")}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#22C55E] font-semibold flex items-center gap-1">
                      <span>✓</span> Amount Collected Today ({paymentMethod}):
                    </span>
                    <span className="font-mono font-bold text-[#22C55E] tabular-nums">
                      &minus;₹{actualPaidAmount.toLocaleString("en-IN")}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-[rgba(255,255,255,0.06)] flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-[#F3F4F6] block">
                        Remaining Balance to be Added to Due:
                      </span>
                      <span className="text-[10px] text-[#6B7280]">
                        {remainingDue > 0
                          ? "Will be recorded on customer's account ledger"
                          : "Fully paid · Zero balance added"}
                      </span>
                    </div>
                    <span
                      className={`font-mono font-bold text-sm tabular-nums ${
                        remainingDue > 0 ? "text-[#EF4444]" : "text-[#22C55E]"
                      }`}
                    >
                      +₹{remainingDue.toLocaleString("en-IN")}
                    </span>
                  </div>

                  {selectedUser && (
                    <div className="pt-2 border-t border-[rgba(255,255,255,0.06)] flex items-center justify-between text-[11px] text-[#6B7280]">
                      <span>
                        Customer {selectedUser.name}&apos;s New Total Due:
                      </span>
                      <span className="font-mono font-bold text-[#9CA3AF] tabular-nums">
                        ₹{(selectedUser.dueAmount + remainingDue).toLocaleString("en-IN")}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Actions Bar */}
          <div className="flex items-center justify-between pt-3 border-t border-[rgba(255,255,255,0.08)]">
            {activeTab === "customer" ? (
              <button
                type="button"
                onClick={() => setActiveTab("products")}
                className="px-4 py-2 rounded-lg border border-[rgba(255,255,255,0.08)] text-[#9CA3AF] hover:text-white hover:bg-[#181B24] text-xs font-semibold transition cursor-pointer flex items-center gap-1.5"
              >
                <span>&larr;</span>
                <span>Back to Products</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[rgba(255,255,255,0.08)] text-[#9CA3AF] hover:text-white hover:bg-[#181B24] text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
            )}

            <div className="flex items-center gap-2.5">
              {activeTab === "customer" && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-[rgba(255,255,255,0.08)] text-[#9CA3AF] hover:text-white hover:bg-[#181B24] text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
              )}

              {activeTab === "products" ? (
                <button
                  type="button"
                  onClick={handleProceedToCustomerStep}
                  disabled={items.length === 0}
                  className="bs-btn-primary px-5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-40 flex items-center gap-2"
                >
                  <span>Next: Customer &amp; Payment</span>
                  <span>&rarr;</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting}
                  className="bs-btn-primary px-5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-50 flex items-center gap-2"
                >
                  {submitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Placing Order...</span>
                    </>
                  ) : (
                    <span>Confirm &amp; Place Order</span>
                  )}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>

      {/* IN-PLACE SWAP PICKER MODAL */}
      {activePickerRowIndex !== null && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-[#111319] rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-[rgba(255,255,255,0.08)] text-[#F3F4F6]">
            <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.08)] bg-[#0E0E16] flex items-center justify-between">
              <div>
                <h4 className="font-bold text-base text-[#F3F4F6]">
                  Swap Furniture Piece
                </h4>
                <p className="text-xs text-[#9CA3AF]">
                  Select a replacement piece for item #{activePickerRowIndex + 1}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActivePickerRowIndex(null);
                  setInPlaceSearch("");
                }}
                className="p-1 rounded-lg text-[#6B7280] hover:text-white hover:bg-[#181B24] transition"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-[rgba(255,255,255,0.06)] bg-[#111319]">
              <div className="relative">
                <SearchIcon className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Search replacement piece by name or category..."
                  value={inPlaceSearch}
                  onChange={(e) => setInPlaceSearch(e.target.value)}
                  autoFocus
                  className="w-full pl-10 pr-4 py-2 bg-[#181B24] rounded-lg border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#5E6AD2]"
                />
              </div>
            </div>

            <div className="p-3 overflow-y-auto divide-y divide-[rgba(255,255,255,0.04)] max-h-96">
              {matchedProductsForSwap.map((p) => {
                const isOutOfStock = p.quantity <= 0;
                return (
                  <div
                    key={p.id}
                    onClick={() => !isOutOfStock && handleSwapProductInPlace(p)}
                    className={`p-2.5 rounded-lg flex items-center justify-between gap-3 transition ${
                      isOutOfStock
                        ? "opacity-50 cursor-not-allowed bg-[#181B24]/40"
                        : "hover:bg-[#202430] cursor-pointer group"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductThumbnail
                        src={p.imageUrl}
                        alt={p.name}
                        size="w-11 h-11"
                      />

                      <div className="min-w-0">
                        <h5 className="font-semibold text-xs sm:text-sm text-[#F3F4F6] group-hover:text-[#7C86E0] transition truncate" title={p.name}>
                          {p.name}
                        </h5>
                        <div className="flex items-center gap-2 mt-0.5">
                          {p.category && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-[#181B24] text-[#9CA3AF] border border-[rgba(255,255,255,0.06)]">
                              {p.category}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-mono font-bold ${
                              isOutOfStock
                                ? "text-[#EF4444]"
                                : p.quantity <= 5
                                ? "text-[#F59E0B]"
                                : "text-[#22C55E]"
                            }`}
                          >
                            {isOutOfStock ? "Out of Stock" : `${p.quantity} in stock`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-mono font-bold text-xs sm:text-sm text-[#F3F4F6] block tabular-nums">
                        ₹{(p.price || 0).toLocaleString("en-IN")}
                      </span>
                      {!isOutOfStock ? (
                        <span className="text-[10px] font-semibold text-[#7C86E0] group-hover:underline">
                          Swap &rarr;
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium text-[#EF4444]">
                          Unavailable
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
