"use client";

import React, { useState, useMemo, useEffect, useRef, useId } from "react";
import Image from "next/image";
import { User, Product } from "../types";
import {
  CloseIcon,
  TrashIcon,
  ShoppingCartIcon,
  AlertCircleIcon,
  SearchIcon,
  UsersIcon,
  CreditCardIcon,
  PackageIcon,
} from "./icons";
import { ModalShell } from "./ModalShell";

interface OrderLineItem {
  productId: number;
  quantity: number;
  unitPrice: number;
}

const KNOWN_BROKEN_URLS = [
  "photo-1580481077195-c3c1266e74b3",
  "photo-1558997519-83ea9252def8",
];

const formatInr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

function ProductThumbnail({
  src,
  alt,
  size = "w-11 h-11",
}: {
  src?: string | null;
  alt?: string;
  size?: string;
}) {
  const [error, setError] = useState(false);
  const isKnownBroken = Boolean(src && KNOWN_BROKEN_URLS.some((id) => src.includes(id)));

  return (
    <div
      className={`${size} rounded-lg bg-[#202736] border border-white/[0.08] shrink-0 relative flex items-center justify-center overflow-hidden select-none`}
    >
      <PackageIcon className="w-4 h-4 text-[#8D8A82]" />
      {src && !error && !isKnownBroken && (
        <Image
          src={src}
          alt={alt || "Furniture"}
          fill
          unoptimized
          className="object-cover"
          onError={() => setError(true)}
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
  const [activeTab, setActiveTab] = useState<"products" | "customer">("products");

  const [customerMode, setCustomerMode] = useState<"existing" | "new">("existing");
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);

  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newRole, setNewRole] = useState<"RETAILER" | "SHOPKEEPER">("RETAILER");
  const [newAddress, setNewAddress] = useState("");

  const [items, setItems] = useState<OrderLineItem[]>([]);

  const [productAddSearch, setProductAddSearch] = useState("");
  const [isProductAddOpen, setIsProductAddOpen] = useState(false);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("ALL");
  const productSearchInputRef = useRef<HTMLInputElement>(null);

  const [activePickerRowIndex, setActivePickerRowIndex] = useState<number | null>(null);
  const [inPlaceSearch, setInPlaceSearch] = useState("");

  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "CASH" | "CARD" | "CHEQUE">("UPI");
  const [paymentMode, setPaymentMode] = useState<"FULL" | "PARTIAL" | "CREDIT">("FULL");
  const [customPaidAmount, setCustomPaidAmount] = useState<number | "">("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const productSearchId = useId();
  const customerSearchId = useId();
  const newNameId = useId();
  const newPhoneId = useId();
  const newAddressId = useId();
  const shippingId = useId();
  const partialAmountId = useId();
  const swapSearchId = useId();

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

  const eligibleCustomers = useMemo(
    () =>
      users.filter(
        (u) =>
          u.role === "RETAILER" ||
          u.role === "SHOPKEEPER" ||
          u.role === "OWNER" ||
          u.role === "EMPLOYEE"
      ),
    [users]
  );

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

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) || null,
    [users, selectedUserId]
  );

  const productCategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ["ALL", ...Array.from(set)];
  }, [products]);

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

  const matchedProductsForSwap = useMemo(() => {
    const q = inPlaceSearch.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.category && p.category.toLowerCase().includes(q))
    );
  }, [products, inPlaceSearch]);

  const grandTotal = useMemo(
    () =>
      items.reduce(
        (sum, item) =>
          sum +
          (item.quantity > 0 ? item.quantity : 0) *
            (item.unitPrice >= 0 ? item.unitPrice : 0),
        0
      ),
    [items]
  );

  const totalUnits = useMemo(
    () => items.reduce((sum, item) => sum + (item.quantity > 0 ? item.quantity : 0), 0),
    [items]
  );

  const actualPaidAmount = useMemo(() => {
    if (paymentMode === "FULL") return grandTotal;
    if (paymentMode === "CREDIT") return 0;
    if (customPaidAmount === "") return 0;
    return Math.max(0, Math.min(Number(customPaidAmount), grandTotal));
  }, [paymentMode, customPaidAmount, grandTotal]);

  const remainingDue = useMemo(
    () => Math.max(0, grandTotal - actualPaidAmount),
    [grandTotal, actualPaidAmount]
  );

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

  const handleAddProductDirectly = (product: Product) => {
    if (product.quantity <= 0) return;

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

  const handleProceedToCustomerStep = () => {
    setError(null);
    if (items.length === 0) {
      setError("Add at least one furniture product before continuing.");
      return;
    }
    for (const item of items) {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod) {
        setError("One of the selected products is invalid.");
        return;
      }
      if (item.quantity > prod.quantity) {
        setError(
          `Insufficient stock for '${prod.name}'. Available: ${prod.quantity}, requested: ${item.quantity}.`
        );
        return;
      }
    }
    if (customPaidAmount === "") {
      setCustomPaidAmount(Math.round(grandTotal / 2));
    }
    setActiveTab("customer");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (customerMode === "existing") {
      if (!selectedUserId) {
        setError("Select an existing customer, or switch to New Customer.");
        return;
      }
    } else if (!newName.trim()) {
      setError("Enter the new customer's full name.");
      return;
    }

    if (items.length === 0) {
      setError("Add at least one furniture item to the order.");
      setActiveTab("products");
      return;
    }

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
          `Insufficient stock for '${prod.name}'. Available: ${prod.quantity}, requested: ${item.quantity}.`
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
        shippingAddress:
          shippingAddress.trim() ||
          (customerMode === "new" ? newAddress.trim() : undefined),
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

      onOrderCreated(json.message || `Order #${json.data.id} placed.`);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to place order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        title="Create Order"
        icon={<ShoppingCartIcon className="w-4 h-4" />}
        maxWidth="max-w-xl"
        closeLabel="Close create order modal"
      >
        {/* Step Bar */}
        <div
          className="flex flex-wrap items-center border-b border-white/[0.08] bg-[#181D28] px-4 sm:px-5 py-2.5 gap-2 text-xs font-medium shrink-0"
          role="tablist"
          aria-label="Order creation steps"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "products"}
            onClick={() => setActiveTab("products")}
            className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeTab === "products"
                ? "bg-[#131720] text-[#F3F2EE] border border-white/[0.08] shadow-2xs"
                : "text-[#8D8A82] hover:text-[#F3F2EE]"
            }`}
          >
            <span
              className={`w-4 h-4 shrink-0 rounded-full flex items-center justify-center text-[10px] font-semibold ${
                activeTab === "products"
                  ? "bg-[#2B6E5C] text-white"
                  : "bg-[#2B2F38] text-[#B8B5AD]"
              }`}
            >
              1
            </span>
            <span>Products</span>
            {items.length > 0 && (
              <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#172B25] text-[#52B79B] tabular-nums">
                {items.length} ({totalUnits} pcs)
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "customer"}
            onClick={handleProceedToCustomerStep}
            className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeTab === "customer"
                ? "bg-[#131720] text-[#F3F2EE] border border-white/[0.08] shadow-2xs"
                : "text-[#8D8A82] hover:text-[#F3F2EE]"
            }`}
          >
            <span
              className={`w-4 h-4 shrink-0 rounded-full flex items-center justify-center text-[10px] font-semibold ${
                activeTab === "customer"
                  ? "bg-[#2B6E5C] text-white"
                  : "bg-[#2B2F38] text-[#B8B5AD]"
              }`}
            >
              2
            </span>
            <span>Customer &amp; Payment</span>
            {grandTotal > 0 && (
              <span className="shrink-0 hidden sm:inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#172B25] text-[#52B79B] tabular-nums">
                {formatInr(grandTotal)}
              </span>
            )}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2.5 p-3 rounded-lg bg-[#2C1618] border border-[#5F262A] text-[#F87171] text-xs font-medium"
            >
              <AlertCircleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Step 1: Products */}
          {activeTab === "products" && (
            <div className="space-y-4">
              <div className="relative product-add-search-container w-full">
                <label htmlFor={productSearchId} className="sr-only">
                  Search furniture pieces to add
                </label>
                <div className="relative flex items-center">
                  <SearchIcon className="w-4 h-4 text-[#8D8A82] absolute left-3.5 pointer-events-none" />
                  <input
                    id={productSearchId}
                    name="orderProductSearch"
                    ref={productSearchInputRef}
                    type="text"
                    autoComplete="off"
                    placeholder="Search furniture piece by name or category…"
                    value={productAddSearch}
                    onChange={(e) => {
                      setProductAddSearch(e.target.value);
                      setIsProductAddOpen(true);
                    }}
                    onFocus={() => setIsProductAddOpen(true)}
                    className="field-input w-full pl-10 pr-9 py-2.5 text-xs"
                  />
                  {productAddSearch && (
                    <button
                      type="button"
                      aria-label="Clear product search"
                      onClick={() => {
                        setProductAddSearch("");
                        setIsProductAddOpen(false);
                      }}
                      className="absolute right-3 text-[#8D8A82] hover:text-[#F3F2EE] p-1 cursor-pointer"
                    >
                      <CloseIcon className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {isProductAddOpen && (
                  <div className="mt-1.5 bg-[#181D28] rounded-xl border border-white/[0.08] max-h-60 overflow-hidden flex flex-col divide-y divide-white/[0.07]">
                    <div className="px-3 py-2 bg-[#181D28] flex flex-wrap gap-1.5 items-center">
                      <span className="text-[11px] font-medium text-[#8D8A82] mr-1">
                        Category:
                      </span>
                      {productCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategoryFilter(cat)}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                            selectedCategoryFilter === cat
                              ? "bg-[#2B6E5C] text-white"
                              : "bg-[#131720] text-[#B8B5AD] border border-white/[0.08] hover:bg-[#202736]"
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <div className="overflow-y-auto divide-y divide-white/[0.07] p-1.5 max-h-44">
                      {matchedProductsToAdd.length > 0 ? (
                        matchedProductsToAdd.map((p) => {
                          const isOutOfStock = p.quantity <= 0;
                          const lineItem = items.find((i) => i.productId === p.id);
                          const alreadyCount = lineItem?.quantity || 0;

                          return (
                            <button
                              key={p.id}
                              type="button"
                              disabled={isOutOfStock}
                              onClick={() => !isOutOfStock && handleAddProductDirectly(p)}
                              className={`w-full text-left p-2.5 rounded-lg flex items-center justify-between gap-3 transition-colors ${
                                isOutOfStock
                                  ? "opacity-45 cursor-not-allowed bg-[#181D28]"
                                  : "hover:bg-[#181D28] cursor-pointer group"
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
                                    <span className="font-semibold text-xs text-[#F3F2EE] group-hover:text-[#52B79B] truncate max-w-[220px]">
                                      {p.name}
                                    </span>
                                    {alreadyCount > 0 && (
                                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#172B25] text-[#52B79B]">
                                        In order ({alreadyCount})
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    {p.category && (
                                      <span className="text-[11px] text-[#8D8A82]">
                                        {p.category}
                                      </span>
                                    )}
                                    <span
                                      className={`text-[11px] font-medium tabular-nums ${
                                        isOutOfStock
                                          ? "text-[#F87171]"
                                          : p.quantity <= 5
                                          ? "text-[#FBBF24]"
                                          : "text-[#52B79B]"
                                      }`}
                                    >
                                      {isOutOfStock
                                        ? "Out of stock"
                                        : `${p.quantity} in stock`}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <span className="font-semibold text-xs text-[#F3F2EE] block tabular-nums">
                                  {formatInr(p.price || 0)}
                                </span>
                                <span
                                  className={`text-[11px] font-medium ${
                                    isOutOfStock ? "text-[#F87171]" : "text-[#52B79B]"
                                  }`}
                                >
                                  {isOutOfStock ? "Unavailable" : "+ Add Piece"}
                                </span>
                              </div>
                            </button>
                          );
                        })
                      ) : (
                        <div className="py-6 text-center text-xs text-[#8D8A82]">
                          No furniture pieces match &ldquo;{productAddSearch}&rdquo;.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {items.length === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsProductAddOpen(true);
                    productSearchInputRef.current?.focus();
                  }}
                  className="w-full p-6 sm:p-7 text-center bg-[#181D28] hover:bg-[#202736] border border-dashed border-[#3E4452] rounded-xl cursor-pointer transition-colors space-y-2"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#131720] text-[#52B79B] border border-white/[0.08] flex items-center justify-center mx-auto">
                    <ShoppingCartIcon className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-medium text-[#F3F2EE]">
                    No products added yet
                  </p>
                  <p className="text-xs text-[#8D8A82]">
                    Search above to pick furniture items for this order.
                  </p>
                </button>
              ) : (
                <div className="space-y-2.5">
                  {items.map((item, idx) => {
                    const prod = products.find((p) => p.id === item.productId);
                    const stock = prod ? prod.quantity : 0;

                    return (
                      <div
                        key={idx}
                        className="p-3.5 bg-[#181D28] border border-white/[0.08] rounded-xl flex flex-col gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => setActivePickerRowIndex(idx)}
                          className="flex items-center gap-3 min-w-0 w-full text-left cursor-pointer group"
                        >
                          <ProductThumbnail
                            src={prod?.imageUrl}
                            alt={prod?.name}
                            size="w-11 h-11"
                          />
                          <div className="min-w-0 flex-1">
                            <span className="font-semibold text-xs sm:text-sm text-[#F3F2EE] group-hover:text-[#52B79B] truncate block">
                              {prod ? prod.name : "Select a piece…"}
                            </span>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px]">
                              {prod?.category && (
                                <span className="text-[#8D8A82]">{prod.category}</span>
                              )}
                              <span
                                className={`font-medium tabular-nums ${
                                  stock <= 0
                                    ? "text-[#F87171]"
                                    : stock <= 5
                                    ? "text-[#FBBF24]"
                                    : "text-[#52B79B]"
                                }`}
                              >
                                {stock <= 0 ? "Out of stock" : `${stock} in warehouse`}
                              </span>
                              <span className="text-[#52B79B] font-medium group-hover:underline">
                                Change piece
                              </span>
                            </div>
                          </div>
                        </button>

                        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-white/[0.08]">
                          <div>
                            <span className="text-[11px] font-medium text-[#8D8A82] block mb-1">
                              Qty
                            </span>
                            <div className="flex items-center border border-white/[0.08] rounded-lg overflow-hidden bg-[#131720] focus-within:border-[#52B79B] focus-within:ring-2 focus-within:ring-[#52B79B]/15">
                              <button
                                type="button"
                                aria-label="Decrease quantity"
                                onClick={() =>
                                  handleQuantityChange(idx, item.quantity - 1, stock)
                                }
                                className="px-2.5 py-1 text-xs font-semibold text-[#B8B5AD] hover:bg-[#202736] cursor-pointer"
                              >
                                &minus;
                              </button>
                              <input
                                type="number"
                                aria-label={`Quantity for ${prod?.name || "item"}`}
                                min="1"
                                max={stock > 0 ? stock : 1}
                                value={item.quantity}
                                onChange={(e) =>
                                  handleQuantityChange(idx, Number(e.target.value), stock)
                                }
                                className="w-10 text-center text-xs font-semibold bg-[#131720] text-[#F3F2EE] py-1 tabular-nums focus-visible:outline-2 focus-visible:outline-[#52B79B] focus-visible:outline-offset-[-2px]"
                              />
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() =>
                                  handleQuantityChange(idx, item.quantity + 1, stock)
                                }
                                className="px-2.5 py-1 text-xs font-semibold text-[#B8B5AD] hover:bg-[#202736] cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor={`unit-price-${idx}`}
                              className="text-[11px] font-medium text-[#8D8A82] block mb-1"
                            >
                              Unit Price (₹)
                            </label>
                            <input
                              id={`unit-price-${idx}`}
                              type="number"
                              min="0"
                              value={item.unitPrice}
                              onChange={(e) =>
                                handleUnitPriceChange(idx, Number(e.target.value))
                              }
                              className="field-input w-24 px-2.5 py-1 text-xs font-semibold tabular-nums"
                            />
                          </div>

                          <div className="text-right min-w-[85px]">
                            <span className="text-[11px] font-medium text-[#8D8A82] block mb-1">
                              Subtotal
                            </span>
                            <span className="font-semibold text-xs sm:text-sm text-[#F3F2EE] block tabular-nums">
                              {formatInr(item.quantity * item.unitPrice)}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            aria-label={`Remove ${prod?.name || "item"}`}
                            className="p-2 text-[#8D8A82] hover:text-[#F87171] hover:bg-[#2C1618] rounded-lg transition-colors cursor-pointer"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="p-4 rounded-xl bg-[#181D28] border border-white/[0.08] flex items-center justify-between">
                <span className="text-xs font-medium text-[#B8B5AD]">
                  Total Order Amount
                </span>
                <span className="text-xl font-heading font-bold text-[#F3F2EE] tabular-nums">
                  {formatInr(grandTotal)}
                </span>
              </div>
            </div>
          )}

          {/* Step 2: Customer & Payment */}
          {activeTab === "customer" && (
            <div className="space-y-5">
              <div className="p-3 bg-[#181D28] rounded-xl border border-white/[0.08] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-[#F3F2EE]">
                    {items.length} {items.length === 1 ? "item" : "items"} ({totalUnits} pcs)
                  </span>
                  <span className="text-[#4B505E]" aria-hidden="true">&bull;</span>
                  <span className="font-semibold text-[#52B79B] tabular-nums">
                    {formatInr(grandTotal)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("products")}
                  className="text-[#52B79B] hover:underline font-medium cursor-pointer"
                >
                  &larr; Edit Products
                </button>
              </div>

              {/* Customer Section */}
              <div className="p-4 sm:p-5 rounded-xl border border-white/[0.08] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F3F2EE] inline-flex items-center gap-1.5">
                    <UsersIcon className="w-4 h-4 text-[#52B79B]" />
                    Customer Details *
                  </span>

                  <div className="inline-flex items-center bg-[#181D28] p-1 rounded-lg text-xs font-medium border border-white/[0.08] self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setCustomerMode("existing")}
                      aria-pressed={customerMode === "existing"}
                      className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                        customerMode === "existing"
                          ? "bg-[#131720] text-[#F3F2EE] shadow-2xs border border-white/[0.08]"
                          : "text-[#8D8A82] hover:text-[#F3F2EE]"
                      }`}
                    >
                      Existing Customer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerMode("new");
                        setSelectedUserId(null);
                      }}
                      aria-pressed={customerMode === "new"}
                      className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                        customerMode === "new"
                          ? "bg-[#131720] text-[#F3F2EE] shadow-2xs border border-white/[0.08]"
                          : "text-[#8D8A82] hover:text-[#F3F2EE]"
                      }`}
                    >
                      New Customer
                    </button>
                  </div>
                </div>

                {customerMode === "existing" ? (
                  <div>
                    {selectedUser ? (
                      <div className="p-4 bg-[#181D28] rounded-xl border border-[#2B4F45] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-[#172B25] text-[#52B79B] font-semibold flex items-center justify-center text-xs shrink-0">
                            {selectedUser.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-semibold text-sm text-[#F3F2EE]">
                                {selectedUser.name}
                              </h4>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                                  selectedUser.role === "SHOPKEEPER"
                                    ? "bg-[#2B2113] text-[#FBBF24] border-[#5C411A]"
                                    : "bg-[#172B25] text-[#52B79B] border-[#2B4F45]"
                                }`}
                              >
                                {selectedUser.role === "SHOPKEEPER"
                                  ? "Shopkeeper"
                                  : "Retailer"}
                              </span>
                            </div>
                            <p className="text-xs text-[#B8B5AD] mt-0.5 tabular-nums">
                              {selectedUser.phone || "No phone"} &bull; Current due:{" "}
                              <strong>{formatInr(selectedUser.dueAmount)}</strong>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleClearSelectedCustomer}
                          className="btn-secondary px-3 py-1.5 text-xs font-medium cursor-pointer self-start sm:self-auto"
                        >
                          Change Customer
                        </button>
                      </div>
                    ) : (
                      <div className="relative customer-search-container">
                        <label htmlFor={customerSearchId} className="sr-only">
                          Search existing customer
                        </label>
                        <div className="relative flex items-center">
                          <SearchIcon className="w-4 h-4 text-[#8D8A82] absolute left-3 pointer-events-none" />
                          <input
                            id={customerSearchId}
                            name="existingCustomerSearch"
                            type="text"
                            autoComplete="off"
                            placeholder="Search existing customer by name or phone…"
                            value={customerSearch}
                            onChange={(e) => {
                              setCustomerSearch(e.target.value);
                              setIsCustomerDropdownOpen(true);
                            }}
                            onFocus={() => setIsCustomerDropdownOpen(true)}
                            className="field-input w-full pl-9 pr-4 py-2 text-xs"
                          />
                        </div>

                        {isCustomerDropdownOpen && (
                          <div className="mt-1.5 bg-[#181D28] rounded-xl border border-white/[0.08] max-h-44 overflow-y-auto divide-y divide-white/[0.07]">
                            {filteredCustomers.length > 0 ? (
                              filteredCustomers.map((u) => (
                                <button
                                  key={u.id}
                                  type="button"
                                  onClick={() => handleSelectCustomer(u)}
                                  className="w-full p-3 text-left hover:bg-[#181D28] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="font-semibold text-xs text-[#F3F2EE]">
                                        {u.name}
                                      </span>
                                      <span
                                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${
                                          u.role === "SHOPKEEPER"
                                            ? "bg-[#2B2113] text-[#FBBF24]"
                                            : "bg-[#172B25] text-[#52B79B]"
                                        }`}
                                      >
                                        {u.role === "SHOPKEEPER"
                                          ? "Shopkeeper"
                                          : "Retailer"}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[#8D8A82] mt-0.5 tabular-nums">
                                      {u.phone || "No phone"}
                                      {u.address ? ` · ${u.address}` : ""}
                                    </p>
                                  </div>

                                  <span className="text-xs font-medium text-[#B8B5AD] tabular-nums shrink-0">
                                    Due: {formatInr(u.dueAmount)}
                                  </span>
                                </button>
                              ))
                            ) : (
                              <div className="p-4 text-center text-xs text-[#8D8A82]">
                                No customer matches &ldquo;{customerSearch}&rdquo;.{" "}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewName(customerSearch);
                                    setCustomerMode("new");
                                    setIsCustomerDropdownOpen(false);
                                  }}
                                  className="text-[#52B79B] font-semibold underline ml-1 cursor-pointer"
                                >
                                  Add as New Customer
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor={newNameId}
                        className="block text-xs font-medium text-[#B8B5AD] mb-1"
                      >
                        Full Name *
                      </label>
                      <input
                        id={newNameId}
                        name="newCustomerName"
                        type="text"
                        placeholder="e.g. Vikram Malhotra…"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="field-input w-full px-3 py-2 text-xs"
                        required
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={newPhoneId}
                        className="block text-xs font-medium text-[#B8B5AD] mb-1"
                      >
                        Phone Number
                      </label>
                      <input
                        id={newPhoneId}
                        name="newCustomerPhone"
                        type="tel"
                        inputMode="tel"
                        placeholder="e.g. 9876543210…"
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        className="field-input w-full px-3 py-2 text-xs tabular-nums"
                      />
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-[#B8B5AD] mb-1">
                        Customer Type
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setNewRole("RETAILER")}
                          aria-pressed={newRole === "RETAILER"}
                          className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            newRole === "RETAILER"
                              ? "bg-[#172B25] text-[#52B79B] border-[#52B79B]"
                              : "bg-[#131720] text-[#B8B5AD] border-white/[0.08]"
                          }`}
                        >
                          Retailer
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewRole("SHOPKEEPER")}
                          aria-pressed={newRole === "SHOPKEEPER"}
                          className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            newRole === "SHOPKEEPER"
                              ? "bg-[#2B2113] text-[#FBBF24] border-[#D97706]"
                              : "bg-[#131720] text-[#B8B5AD] border-white/[0.08]"
                          }`}
                        >
                          Shopkeeper
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={newAddressId}
                        className="block text-xs font-medium text-[#B8B5AD] mb-1"
                      >
                        Address
                      </label>
                      <input
                        id={newAddressId}
                        name="newCustomerAddress"
                        type="text"
                        placeholder="Street, Landmark, City…"
                        value={newAddress}
                        onChange={(e) => {
                          setNewAddress(e.target.value);
                          if (!shippingAddress) setShippingAddress(e.target.value);
                        }}
                        className="field-input w-full px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Shipping Address */}
              <div className="p-4 rounded-xl border border-white/[0.08]">
                <label
                  htmlFor={shippingId}
                  className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
                >
                  Delivery / Shipping Address (Optional)
                </label>
                <input
                  id={shippingId}
                  name="shippingAddress"
                  type="text"
                  placeholder="e.g. Showroom Floor 2 or site address…"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="field-input w-full px-3 py-2 text-xs"
                />
              </div>

              {/* Payment & Settlement */}
              <div className="p-4 sm:p-5 rounded-xl border border-white/[0.08] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F3F2EE] inline-flex items-center gap-1.5">
                    <CreditCardIcon className="w-4 h-4 text-[#52B79B]" />
                    Payment &amp; Due Allocation
                  </span>
                  <span className="text-xs font-semibold text-[#F3F2EE] tabular-nums">
                    Total: {formatInr(grandTotal)}
                  </span>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#B8B5AD] mb-1.5">
                    Payment Method
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(["UPI", "CASH", "CARD", "CHEQUE"] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        aria-pressed={paymentMethod === method}
                        className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          paymentMethod === method
                            ? "bg-[#172B25] text-[#52B79B] border-[#52B79B]"
                            : "bg-[#131720] text-[#B8B5AD] border-white/[0.08] hover:bg-[#181D28]"
                        }`}
                      >
                        {method === "UPI" && "UPI / QR"}
                        {method === "CASH" && "Cash"}
                        {method === "CARD" && "Card / POS"}
                        {method === "CHEQUE" && "Cheque / Bank"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#B8B5AD] mb-1.5">
                    Settlement Mode
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMode("FULL")}
                      aria-pressed={paymentMode === "FULL"}
                      className={`p-3 rounded-xl text-left border transition-colors cursor-pointer ${
                        paymentMode === "FULL"
                          ? "bg-[#172B25] border-[#52B79B]"
                          : "bg-[#131720] border-white/[0.08] hover:bg-[#181D28]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-xs text-[#F3F2EE]">
                          Full Payment
                        </span>
                        <span className="text-[11px] font-semibold text-[#52B79B] tabular-nums">
                          100%
                        </span>
                      </div>
                      <p className="text-[11px] text-[#8D8A82]">
                        Collect {formatInr(grandTotal)} now.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMode("PARTIAL")}
                      aria-pressed={paymentMode === "PARTIAL"}
                      className={`p-3 rounded-xl text-left border transition-colors cursor-pointer ${
                        paymentMode === "PARTIAL"
                          ? "bg-[#172B25] border-[#52B79B]"
                          : "bg-[#131720] border-white/[0.08] hover:bg-[#181D28]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-xs text-[#F3F2EE]">
                          Partial Advance
                        </span>
                        <span className="text-[11px] font-semibold text-[#B8B5AD]">
                          Split
                        </span>
                      </div>
                      <p className="text-[11px] text-[#8D8A82]">
                        Collect advance; add balance to due.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMode("CREDIT")}
                      aria-pressed={paymentMode === "CREDIT"}
                      className={`p-3 rounded-xl text-left border transition-colors cursor-pointer ${
                        paymentMode === "CREDIT"
                          ? "bg-[#2B2113] border-[#D97706]"
                          : "bg-[#131720] border-white/[0.08] hover:bg-[#181D28]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-xs text-[#F3F2EE]">
                          Full Credit
                        </span>
                        <span className="text-[11px] font-semibold text-[#FBBF24] tabular-nums">
                          0%
                        </span>
                      </div>
                      <p className="text-[11px] text-[#8D8A82]">
                        Add {formatInr(grandTotal)} to customer due.
                      </p>
                    </button>
                  </div>
                </div>

                {paymentMode === "PARTIAL" && (
                  <div className="p-3.5 bg-[#181D28] rounded-xl border border-white/[0.08] space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label
                        htmlFor={partialAmountId}
                        className="text-xs font-medium text-[#F3F2EE]"
                      >
                        Advance Paid Today (₹) *
                      </label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[25, 50, 75].map((pct) => {
                          const val = Math.round((grandTotal * pct) / 100);
                          return (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setCustomPaidAmount(val)}
                              className="btn-secondary px-2 py-0.5 text-[11px] font-medium tabular-nums cursor-pointer"
                            >
                              {pct}% ({formatInr(val)})
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <input
                      id={partialAmountId}
                      name="advancePaidAmount"
                      type="number"
                      min="0"
                      max={grandTotal}
                      placeholder="Enter advance amount…"
                      value={customPaidAmount}
                      onChange={(e) =>
                        setCustomPaidAmount(
                          e.target.value === "" ? "" : Number(e.target.value)
                        )
                      }
                      className="field-input w-full px-3 py-2 text-xs font-semibold tabular-nums"
                    />
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-[#181D28] border border-white/[0.08] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#B8B5AD]">Total Order Amount</span>
                    <span className="font-semibold text-[#F3F2EE] tabular-nums">
                      {formatInr(grandTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#52B79B] font-medium">
                      Collected Today ({paymentMethod})
                    </span>
                    <span className="font-semibold text-[#52B79B] tabular-nums">
                      &minus; {formatInr(actualPaidAmount)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between">
                    <span className="font-semibold text-[#F3F2EE]">Added to Due</span>
                    <span
                      className={`font-semibold text-sm tabular-nums ${
                        remainingDue > 0 ? "text-[#F87171]" : "text-[#52B79B]"
                      }`}
                    >
                      + {formatInr(remainingDue)}
                    </span>
                  </div>
                  {selectedUser && (
                    <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-[#8D8A82]">
                      <span>{selectedUser.name}&apos;s new total due</span>
                      <span className="font-semibold text-[#F3F2EE] tabular-nums">
                        {formatInr(selectedUser.dueAmount + remainingDue)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          </div>

          {/* Actions Bar */}
          <div className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-white/[0.07] bg-[#0F131A]/90 flex flex-wrap items-center justify-between gap-2">
            {activeTab === "customer" ? (
              <button
                type="button"
                onClick={() => setActiveTab("products")}
                className="btn-secondary px-4 py-2 text-xs font-medium cursor-pointer"
              >
                &larr; Back to Products
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
            )}

            <div className="flex items-center gap-2">
              {activeTab === "customer" && (
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-secondary px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
              )}

              {activeTab === "products" ? (
                <button
                  key="step1-next-btn"
                  type="button"
                  onClick={handleProceedToCustomerStep}
                  disabled={items.length === 0}
                  className="btn-primary px-5 py-2 text-xs font-medium cursor-pointer disabled:opacity-45"
                >
                  Next: Customer &amp; Payment &rarr;
                </button>
              ) : (
                <button
                  key="step2-submit-btn"
                  type="submit"
                  disabled={submitting}
                  className="btn-primary px-5 py-2 text-xs font-medium cursor-pointer disabled:opacity-55 inline-flex items-center gap-2"
                >
                  {submitting && (
                    <span
                      className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>{submitting ? "Placing Order…" : "Confirm & Place Order"}</span>
                </button>
              )}
            </div>
          </div>
        </form>
      </ModalShell>

      {/* Swap Furniture Piece Modal */}
      <ModalShell
        isOpen={activePickerRowIndex !== null}
        onClose={() => {
          setActivePickerRowIndex(null);
          setInPlaceSearch("");
        }}
        title="Swap Furniture Piece"
        subtitle={
          activePickerRowIndex !== null
            ? `Choose a replacement for item #${activePickerRowIndex + 1}`
            : undefined
        }
        maxWidth="max-w-lg"
        zIndex="z-[60]"
        closeLabel="Close swap piece dialog"
      >
        <div className="p-3 border-b border-white/[0.08] bg-[#131720]">
          <label htmlFor={swapSearchId} className="sr-only">
            Search replacement furniture piece
          </label>
          <div className="relative flex items-center">
            <SearchIcon className="w-4 h-4 text-[#8D8A82] absolute left-3 pointer-events-none" />
            <input
              id={swapSearchId}
              name="swapProductSearch"
              type="text"
              placeholder="Search replacement piece by name or category…"
              value={inPlaceSearch}
              onChange={(e) => setInPlaceSearch(e.target.value)}
              className="field-input w-full pl-9 pr-4 py-2 text-xs"
            />
          </div>
        </div>

        <div className="p-2 overflow-y-auto divide-y divide-white/[0.07] max-h-96">
          {matchedProductsForSwap.map((p) => {
            const isOutOfStock = p.quantity <= 0;
            return (
              <button
                key={p.id}
                type="button"
                disabled={isOutOfStock}
                onClick={() => !isOutOfStock && handleSwapProductInPlace(p)}
                className={`w-full text-left p-2.5 rounded-lg flex items-center justify-between gap-3 transition-colors ${
                  isOutOfStock
                    ? "opacity-45 cursor-not-allowed bg-[#181D28]"
                    : "hover:bg-[#181D28] cursor-pointer group"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ProductThumbnail src={p.imageUrl} alt={p.name} size="w-10 h-10" />
                  <div className="min-w-0">
                    <span className="font-semibold text-xs sm:text-sm text-[#F3F2EE] group-hover:text-[#52B79B] truncate block">
                      {p.name}
                    </span>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px]">
                      {p.category && (
                        <span className="text-[#8D8A82]">{p.category}</span>
                      )}
                      <span
                        className={`font-medium tabular-nums ${
                          isOutOfStock
                            ? "text-[#F87171]"
                            : p.quantity <= 5
                            ? "text-[#FBBF24]"
                            : "text-[#52B79B]"
                        }`}
                      >
                        {isOutOfStock ? "Out of stock" : `${p.quantity} in stock`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-semibold text-xs sm:text-sm text-[#F3F2EE] block tabular-nums">
                    {formatInr(p.price || 0)}
                  </span>
                  <span
                    className={`text-[11px] font-medium ${
                      isOutOfStock ? "text-[#F87171]" : "text-[#52B79B]"
                    }`}
                  >
                    {isOutOfStock ? "Unavailable" : "Swap"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </ModalShell>
    </>
  );
}
