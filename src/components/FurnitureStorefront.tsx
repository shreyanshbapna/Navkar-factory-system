"use client";

import React, { useState } from "react";
import { Product, User, Order, CartItem, OrderStatus } from "../types";
import {
  ShoppingCartIcon,
  SearchIcon,
  CloseIcon,
  TrashIcon,
  PrinterIcon,
} from "./icons";

export function FurnitureStorefront({
  products,
  currentUser,
  userOrders,
  loading = false,
  onOpenAuth,
  onOpenInvoice,
  onOrderPlaced,
}: {
  products: Product[];
  currentUser: User | null;
  userOrders: Order[];
  loading?: boolean;
  onOpenAuth: () => void;
  onOpenInvoice: (order: Order) => void;
  onOrderPlaced: (msg: string) => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [activeView, setActiveView] = useState<"catalog" | "my-orders">("catalog");

  // Checkout Form State
  const [shippingAddress, setShippingAddress] = useState(currentUser?.address || "");
  const [paymentMethod, setPaymentMethod] = useState<string>("UPI");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const categories = [
    "ALL",
    "Living Room",
    "Bedroom",
    "Dining",
    "Office",
    "Storage",
  ];

  const filteredProducts = products.filter((p) => {
    if (selectedCategory !== "ALL" && p.category?.toLowerCase() !== selectedCategory.toLowerCase()) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = p.name.toLowerCase().includes(q);
      const matchDesc = p.description && p.description.toLowerCase().includes(q);
      const matchCat = p.category && p.category.toLowerCase().includes(q);
      if (!matchName && !matchDesc && !matchCat) return false;
    }
    return true;
  });

  const cartTotalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartGrandTotal = cart.reduce(
    (sum, item) => sum + item.quantity * (item.product.price || 0),
    0
  );

  const handleAddToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.quantity) return prev; // stock limit
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const handleQuickBuy = (product: Product) => {
    handleAddToCart(product);
    setIsCartOpen(true);
  };

  const handleUpdateCartQty = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            const maxStock = item.product.quantity;
            if (newQty <= 0) return null;
            if (newQty > maxStock) return item;
            return { ...item, quantity: newQty };
          }
          return item;
        })
        .filter((item): item is CartItem => item !== null)
    );
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    if (cart.length === 0) return;

    if (!shippingAddress.trim()) {
      setCheckoutError("Please provide a delivery shipping address");
      return;
    }

    try {
      setSubmittingOrder(true);
      setCheckoutError(null);

      const items = cart.map((i) => ({
        productId: i.product.id,
        quantity: i.quantity,
        unitPrice: i.product.price || 500,
      }));

      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          items,
          shippingAddress: shippingAddress.trim(),
          paymentMethod,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to place order");

      setCart([]);
      setIsCartOpen(false);
      onOrderPlaced(`Furniture Order #${json.data.id} placed successfully!`);
      setActiveView("my-orders");
    } catch (err: unknown) {
      setCheckoutError(err instanceof Error ? err.message : "Error placing order");
    } finally {
      setSubmittingOrder(false);
    }
  };

  const statusColors: Record<OrderStatus, string> = {
    PENDING: "bg-amber-100 text-amber-800 border-amber-300",
    IN_PRODUCTION: "bg-blue-100 text-blue-800 border-blue-300",
    READY: "bg-purple-100 text-purple-800 border-purple-300",
    DELIVERED: "bg-emerald-100 text-emerald-800 border-emerald-300",
    CANCELLED: "bg-rose-100 text-rose-800 border-rose-300",
  };

  return (
    <div className="space-y-6">
      {/* Furniture Hero Banner */}
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-amber-950 via-slate-900 to-indigo-950 text-white p-6 sm:p-10 shadow-xl border border-amber-900/40">
        <div className="relative z-10 max-w-2xl space-y-3">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-black tracking-widest uppercase bg-amber-400 text-slate-950 shadow-sm">
            Handcrafted Luxury Collection
          </span>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
            Artisan Teak, Oak &amp; Contemporary Furniture
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Direct from workshop to your home. Precision-crafted solid hardwood dining, royal Chesterfield sofas, ergonomic work suites, and minimalist bedroom architecture.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => setActiveView("catalog")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                activeView === "catalog"
                  ? "bg-amber-400 text-slate-950 shadow-md"
                  : "bg-white/10 hover:bg-white/20 text-white"
              }`}
            >
              Browse Catalog
            </button>
            <button
              onClick={() => {
                if (!currentUser) onOpenAuth();
                else setActiveView("my-orders");
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                activeView === "my-orders"
                  ? "bg-amber-400 text-slate-950 shadow-md"
                  : "bg-white/10 hover:bg-white/20 text-white"
              }`}
            >
              My Orders ({userOrders.length})
            </button>
            <button
              onClick={() => setIsCartOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md transition ml-auto"
            >
              <ShoppingCartIcon className="w-4 h-4" />
              <span>Cart ({cartTotalItems})</span>
              {cartGrandTotal > 0 && (
                <span className="font-mono text-amber-300">
                  &bull; ₹{cartGrandTotal.toLocaleString("en-IN")}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {activeView === "catalog" ? (
        <>
          {/* Category Filter & Search Bar */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Category Pills */}
            <div className="flex flex-wrap gap-1.5 w-full sm:w-auto">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    selectedCategory === cat
                      ? "bg-slate-900 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-72">
              <SearchIcon className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search sofas, beds, desks..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Furniture Product Grid / Loading / Empty States */}
          {loading && products.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden animate-pulse"
                >
                  <div className="h-52 bg-slate-200/80"></div>
                  <div className="p-5 space-y-3">
                    <div className="h-5 bg-slate-200 rounded-lg w-3/4"></div>
                    <div className="h-3 bg-slate-200 rounded w-full"></div>
                    <div className="h-3 bg-slate-200 rounded w-2/3"></div>
                    <div className="pt-3 border-t border-slate-100 flex justify-between items-center">
                      <div className="h-5 bg-slate-200 rounded w-1/3"></div>
                      <div className="h-9 bg-slate-200 rounded-xl w-1/2"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3 shadow-sm">
              <div className="text-4xl">🛋️</div>
              <h4 className="text-base font-bold text-slate-800">No furniture in catalog</h4>
              <p className="text-xs text-slate-500">
                Products will appear once loaded from the database.
              </p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3 shadow-sm">
              <div className="text-4xl">🔍</div>
              <h4 className="text-base font-bold text-slate-800">No furniture pieces match your search</h4>
              <p className="text-xs text-slate-500">
                Try searching for something else or reset your category filter.
              </p>
              <button
                onClick={() => {
                  setSelectedCategory("ALL");
                  setSearch("");
                }}
                className="mt-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredProducts.map((p) => {
                const price = p.price || 500;
                const isOutOfStock = p.quantity <= 0;
                const isLowStock = p.quantity <= 10 && p.quantity > 0;

                return (
                  <div
                    key={p.id}
                    className="bg-white rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col overflow-hidden group"
                  >
                    {/* Product Image */}
                    <div className="relative h-52 bg-slate-100 overflow-hidden">
                      {p.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-amber-100 to-indigo-100 text-slate-400 text-4xl">
                          🛋️
                        </div>
                      )}
                      <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-black/70 backdrop-blur-md text-white shadow-sm">
                        {p.category || "Furniture"}
                      </span>
                      <span
                        className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold border shadow-sm ${
                          isOutOfStock
                            ? "bg-rose-500 text-white border-rose-600"
                            : isLowStock
                            ? "bg-amber-500 text-white border-amber-600"
                            : "bg-emerald-500 text-white border-emerald-600"
                        }`}
                      >
                        {isOutOfStock ? "Out of Stock" : `${p.quantity} In Stock`}
                      </span>
                    </div>

                    {/* Product Content */}
                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        <h3 className="font-bold text-slate-900 text-base leading-snug group-hover:text-indigo-600 transition">
                          {p.name}
                        </h3>
                        {p.description && (
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                            {p.description}
                          </p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-100">
                        <div className="flex items-baseline justify-between mb-3">
                          <span className="text-xs text-slate-400 font-medium">Selling Price</span>
                          <span className="text-xl font-black text-slate-900">
                            ₹{price.toLocaleString("en-IN")}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            disabled={isOutOfStock}
                            onClick={() => handleAddToCart(p)}
                            className="py-2.5 px-3 rounded-xl border border-indigo-600 text-indigo-700 hover:bg-indigo-50 text-xs font-bold transition disabled:opacity-40"
                          >
                            Add to Cart
                          </button>
                          <button
                            disabled={isOutOfStock}
                            onClick={() => handleQuickBuy(p)}
                            className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition disabled:opacity-40"
                          >
                            Buy Now
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Customer "My Orders" View */
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900">My Furniture Orders</h3>
              <p className="text-xs text-slate-500">
                Track production stages and download delivery invoices
              </p>
            </div>
            <button
              onClick={() => setActiveView("catalog")}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              &larr; Back to Showroom
            </button>
          </div>

          <div className="space-y-4">
            {userOrders.length > 0 ? (
              userOrders.map((o) => (
                <div
                  key={o.id}
                  className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <span className="font-black text-sm text-slate-900">Order #{o.id}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                          statusColors[o.status] || "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {o.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500">
                      Placed on{" "}
                      {new Date(o.createdAt).toLocaleDateString("en-IN", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                      {o.paymentMethod && ` &bull; Payment: ${o.paymentMethod}`}
                    </p>

                    {o.items && (
                      <div className="text-xs text-slate-700 font-medium">
                        {o.items.map((i, idx) => (
                          <span key={idx}>
                            {i.quantity}x {i.product?.name || `Item #${i.productId}`} (₹{i.unitPrice})
                            {idx < o.items!.length - 1 ? ", " : ""}
                          </span>
                        ))}
                      </div>
                    )}

                    {o.shippingAddress && (
                      <p className="text-[11px] text-slate-400">
                        Delivery To: {o.shippingAddress}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 sm:text-right w-full sm:w-auto justify-between sm:justify-end">
                    <div>
                      <span className="text-[11px] text-slate-400 block">Order Total</span>
                      <span className="text-lg font-black text-slate-900">
                        ₹{o.totalAmount.toLocaleString("en-IN")}
                      </span>
                    </div>

                    <button
                      onClick={() => onOpenInvoice(o)}
                      className="flex items-center gap-1 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-xl border border-indigo-200 transition"
                    >
                      <PrinterIcon className="w-3.5 h-3.5" />
                      Invoice
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-16 text-center text-slate-400 space-y-2">
                <p className="text-3xl">🛋️</p>
                <p className="font-semibold text-sm">No furniture orders placed yet</p>
                <p className="text-xs">Browse our catalog and buy your first piece today!</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cart & Checkout Slide-Over Modal */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
            {/* Cart Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl">
                  <ShoppingCartIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Your Furniture Cart</h3>
                  <p className="text-xs text-slate-500">{cartTotalItems} items selected</p>
                </div>
              </div>
              <button
                onClick={() => setIsCartOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
              >
                <CloseIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Cart Items List */}
            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              {checkoutError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
                  {checkoutError}
                </div>
              )}

              {cart.length > 0 ? (
                <div className="space-y-3">
                  {cart.map((item) => (
                    <div
                      key={item.product.id}
                      className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center justify-between gap-3"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-xs text-slate-900 truncate">
                          {item.product.name}
                        </p>
                        <p className="text-xs font-black text-indigo-700 mt-0.5">
                          ₹{(item.product.price || 0).toLocaleString("en-IN")} each
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleUpdateCartQty(item.product.id, -1)}
                          className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold flex items-center justify-center hover:bg-slate-100 text-xs"
                        >
                          -
                        </button>
                        <span className="w-6 text-center font-bold text-xs text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          disabled={item.quantity >= item.product.quantity}
                          onClick={() => handleUpdateCartQty(item.product.id, 1)}
                          className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold flex items-center justify-center hover:bg-slate-100 text-xs disabled:opacity-30"
                        >
                          +
                        </button>
                        <button
                          onClick={() => handleUpdateCartQty(item.product.id, -item.quantity)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 transition"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center text-slate-400 space-y-2">
                  <p className="text-3xl">🛒</p>
                  <p className="font-semibold text-xs">Your shopping cart is empty</p>
                </div>
              )}

              {/* Delivery Details Form */}
              {cart.length > 0 && (
                <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="pt-4 border-t border-slate-200 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Delivery Shipping Address *
                    </label>
                    <textarea
                      rows={2}
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="e.g. 402 Green Meadows, 5th Main, Sector 45"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Payment Option *
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: "UPI", label: "📱 UPI / QR" },
                        { id: "COD", label: "💵 Cash on Delivery" },
                        { id: "CARD", label: "💳 Card / NetBanking" },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPaymentMethod(m.id)}
                          className={`py-2 px-1 text-center rounded-xl border text-[11px] font-bold transition ${
                            paymentMethod === m.id
                              ? "border-indigo-600 bg-indigo-50 text-indigo-900 shadow-2xs"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </form>
              )}
            </div>

            {/* Cart Footer */}
            {cart.length > 0 && (
              <div className="p-5 bg-slate-50 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-600">Total Order Amount</span>
                  <span className="text-xl font-black text-slate-900">
                    ₹{cartGrandTotal.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCartOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition"
                  >
                    Continue Shopping
                  </button>
                  <button
                    type="submit"
                    form="checkout-form"
                    disabled={submittingOrder}
                    className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white text-xs font-bold shadow-md transition disabled:opacity-50"
                  >
                    {submittingOrder ? "Confirming Order..." : "Confirm & Buy Now"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
