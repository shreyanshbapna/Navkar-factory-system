"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession, signOut } from "next-auth/react";
import {
  Order,
  Product,
  User,
  Payment,
  LabourCharge,
  Role,
} from "../src/types";
import {
  ShoppingCartIcon,
  PackageIcon,
  UsersIcon,
  HammerIcon,
  TrendingUpIcon,
  LogOutIcon,
  BookOpenIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  MenuIcon,
  CloseIcon,
} from "../src/components/icons";
import { ToastContainer, ToastMessage } from "../src/components/Toast";
import { OrdersTab } from "../src/components/OrdersTab";
import { ProductsTab } from "../src/components/ProductsTab";
import { KhatabookTab } from "../src/components/KhatabookTab";
import { LabourTab } from "../src/components/LabourTab";
import { ContactsTab } from "../src/components/ContactsTab";
import { OrderAnalysisBoard } from "../src/components/OrderAnalysisBoard";
import { AuthModal } from "../src/components/AuthModal";
import { CreateOrderModal } from "../src/components/CreateOrderModal";
import { RecordPaymentModal } from "../src/components/RecordPaymentModal";
import { AddProductModal } from "../src/components/AddProductModal";
import { AddUserModal } from "../src/components/AddUserModal";
import { AddLabourChargeModal } from "../src/components/AddLabourChargeModal";
import { InvoiceModal } from "../src/components/InvoiceModal";
import { CustomerLedgerModal } from "../src/components/CustomerLedgerModal";

type ActiveTab =
  | "analysis"
  | "orders"
  | "products"
  | "khatabook"
  | "contacts"
  | "labour";

export default function Home() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("orders");
  const [ordersInitialFilter, setOrdersInitialFilter] = useState<string>("ALL");
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Auth State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const { data: session } = useSession();

  // Core Data State
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [labourCharges, setLabourCharges] = useState<LabourCharge[]>([]);

  // Modals State
  const [isCreateOrderOpen, setIsCreateOrderOpen] = useState(false);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [preselectedPaymentUser, setPreselectedPaymentUser] = useState<User | null>(null);

  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [addUserDefaultRole, setAddUserDefaultRole] = useState<Role>("SHOPKEEPER");

  const [isAddLabourChargeOpen, setIsAddLabourChargeOpen] = useState(false);
  const [labourModalDefaults, setLabourModalDefaults] = useState<{
    labourId?: number;
    productId?: number;
  } | null>(null);

  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [ledgerUserId, setLedgerUserId] = useState<number | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback(
    (message: string, type: "success" | "error" | "info" = "success") => {
      const id = Date.now().toString() + Math.random().toString().slice(2, 6);
      setToasts((prev) => [...prev, { id, message, type }]);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!isMobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsMobileNavOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isMobileNavOpen]);

  const loadRoleData = useCallback(async (user: User | null) => {
    if (!user) {
      setOrders([]);
      setUsers([]);
      setPayments([]);
      setLabourCharges([]);
      return;
    }

    try {
      const promises: Promise<void>[] = [];

      promises.push(
        fetch("/api/order")
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.data) setOrders(d.data);
          })
          .catch(() => {})
      );

      if (
        user.role === "OWNER" ||
        user.role === "ADMIN" ||
        user.role === "USER" ||
        user.role === "SHOPKEEPER"
      ) {
        promises.push(
          fetch("/api/payment")
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d?.data) setPayments(d.data);
            })
            .catch(() => {})
        );
      }

      if (
        user.role === "OWNER" ||
        user.role === "EMPLOYEE" ||
        user.role === "ADMIN"
      ) {
        promises.push(
          fetch("/api/labour-charge")
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d?.data) setLabourCharges(d.data);
            })
            .catch(() => {})
        );
      }

      if (user.role === "OWNER" || user.role === "ADMIN") {
        promises.push(
          fetch("/api/user")
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d?.data) setUsers(d.data);
            })
            .catch(() => {})
        );
      }

      await Promise.all(promises);
    } catch (err: unknown) {
      console.error("Error loading role data:", err);
    }
  }, []);

  useEffect(() => {
    if (session?.user && !currentUser) {
      const nextAuthUser = session.user as {
        id?: string;
        name?: string;
        email?: string;
        role?: Role;
      };
      const u: User = {
        id: Number(nextAuthUser.id) || 1,
        name: nextAuthUser.name || "Owner",
        email: nextAuthUser.email || null,
        phone: null,
        address: null,
        role: nextAuthUser.role || "USER",
        dueAmount: 0,
      };
      setCurrentUser(u);
      loadRoleData(u);
    }
  }, [session, currentUser, loadRoleData]);

  const fetchData = useCallback(async () => {
    try {
      const [prodRes, authRes] = await Promise.all([
        fetch("/api/product"),
        fetch("/api/auth/me"),
      ]);

      const prodJson = prodRes.ok ? await prodRes.json() : null;
      const authJson = authRes.ok ? await authRes.json() : null;

      if (prodJson?.data) setProducts(prodJson.data);
      if (authJson?.user) {
        setCurrentUser(authJson.user);
        await loadRoleData(authJson.user);
      } else {
        setCurrentUser(null);
      }
    } catch (err: unknown) {
      console.error("Error loading initial data:", err);
    }
  }, [loadRoleData]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await signOut({ redirect: false });
    setCurrentUser(null);
    loadRoleData(null);
    setActiveTab("orders");
    addToast("Signed out.", "info");
  };

  const userRole = currentUser?.role || "OWNER";

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: ({ className }: { className?: string }) => React.JSX.Element;
  }> = [
    { id: "analysis", label: "Analysis Board", icon: TrendingUpIcon },
    { id: "orders", label: "Orders", icon: ShoppingCartIcon },
    { id: "products", label: "Products & Stock", icon: PackageIcon },
    { id: "contacts", label: "Contacts", icon: UsersIcon },
    { id: "khatabook", label: "Khatabook", icon: BookOpenIcon },
    { id: "labour", label: "Labour Operations", icon: HammerIcon },
  ];

  return (
    <div className="min-h-screen bg-[#1E2127] text-[#F3F2EE] flex flex-col md:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[120] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-[#2B6E5C] focus:text-white focus:text-xs focus:font-medium"
      >
        Skip to content
      </a>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Mobile Header (< md) */}
      <header className="md:hidden sticky top-0 z-40 bg-[#16181C]/95 backdrop-blur-sm border-b border-[#2B2F38] px-4 py-3 flex items-center justify-between print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#2B6E5C] text-white flex items-center justify-center font-heading font-bold text-xs shrink-0">
            NF
          </div>
          <div className="min-w-0">
            <span className="font-heading font-semibold text-sm text-[#F3F2EE] block leading-tight truncate">
              Navkar Factory
            </span>
            <span className="text-[11px] text-[#8D8A82] block leading-tight truncate">
              Showroom &amp; Workshop
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsMobileNavOpen((prev) => !prev)}
          aria-expanded={isMobileNavOpen}
          aria-label={isMobileNavOpen ? "Close navigation" : "Open navigation"}
          className="p-2 rounded-lg text-[#B8B5AD] hover:text-[#F3F2EE] hover:bg-[#252931] border border-[#2B2F38] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B]"
        >
          {isMobileNavOpen ? (
            <CloseIcon className="w-5 h-5" />
          ) : (
            <MenuIcon className="w-5 h-5" />
          )}
        </button>
      </header>

      {/* Mobile Drawer Backdrop */}
      {isMobileNavOpen && (
        <div
          onClick={() => setIsMobileNavOpen(false)}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/75 md:hidden"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        aria-label="Primary navigation"
        className={`fixed md:sticky top-0 left-0 z-50 md:z-30 h-screen bg-[#16181C] border-r border-[#2B2F38] flex flex-col justify-between shrink-0 overscroll-contain transition-[width,transform] duration-200 ease-out print:hidden ${
          isMobileNavOpen
            ? "translate-x-0 w-64 shadow-xl"
            : "-translate-x-full md:translate-x-0"
        } ${isSidebarCollapsed ? "md:w-[72px]" : "md:w-64"}`}
      >
        {/* Brand Header */}
        <div
          className={`p-4 border-b border-[#2B2F38] flex ${
            isSidebarCollapsed
              ? "md:flex-col md:items-center md:gap-2.5 justify-between items-center"
              : "items-center justify-between"
          }`}
        >
          <div
            className={`flex items-center gap-3 min-w-0 ${
              isSidebarCollapsed ? "md:justify-center md:w-full" : ""
            }`}
          >
            <button
              type="button"
              onClick={() => isSidebarCollapsed && setIsSidebarCollapsed(false)}
              className="w-9 h-9 rounded-lg bg-[#2B6E5C] text-white flex items-center justify-center font-heading font-bold text-sm shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B]"
              title="Navkar Factory"
            >
              <span aria-hidden="true">NF</span>
              <span className="sr-only">
                {isSidebarCollapsed ? "Expand sidebar" : "Navkar Factory"}
              </span>
            </button>
            {!isSidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <span className="font-heading font-semibold text-sm text-[#F3F2EE] tracking-tight truncate block">
                  Navkar Factory
                </span>
                <span className="text-[11px] text-[#8D8A82] truncate block">
                  Showroom &amp; Workshop
                </span>
              </div>
            )}
          </div>

          {!isSidebarCollapsed ? (
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed(true)}
              className="hidden md:flex p-1.5 text-[#8D8A82] hover:text-[#F3F2EE] rounded-lg hover:bg-[#252931] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B]"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftCloseIcon className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed(false)}
              className="hidden md:flex p-1.5 text-[#8D8A82] hover:text-[#F3F2EE] rounded-lg hover:bg-[#252931] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B]"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpenIcon className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="md:hidden p-1.5 text-[#8D8A82] hover:text-[#F3F2EE] rounded-lg hover:bg-[#252931]"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setOrdersInitialFilter("ALL");
                  setIsMobileNavOpen(false);
                }}
                aria-current={isActive ? "page" : undefined}
                title={item.label}
                className={`w-full flex items-center rounded-lg text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${
                  isSidebarCollapsed
                    ? "md:justify-center p-2.5"
                    : "gap-3 px-3 py-2.5"
                } ${
                  isActive
                    ? "bg-[#172B25] text-[#52B79B] font-semibold"
                    : "text-[#B8B5AD] hover:text-[#F3F2EE] hover:bg-[#252931]"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "text-[#52B79B]" : "text-[#8D8A82]"
                  }`}
                />
                {!isSidebarCollapsed && (
                  <span className="flex-1 text-left truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Identity / Sign In */}
        <div className="p-3 border-t border-[#2B2F38] bg-[#121418]">
          {currentUser ? (
            isSidebarCollapsed ? (
              <div className="flex flex-col items-center gap-2">
                <div
                  className="w-8 h-8 rounded-lg bg-[#172B25] border border-[#2B4F45] text-[#52B79B] font-semibold text-xs flex items-center justify-center shrink-0"
                  title={`${currentUser.name} (Owner)`}
                >
                  {currentUser.name.charAt(0).toUpperCase()}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="p-1.5 rounded-lg text-[#8D8A82] hover:text-[#F87171] hover:bg-[#2C1618] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B]"
                  title="Sign out"
                >
                  <LogOutIcon className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="p-2.5 rounded-lg bg-[#16181C] border border-[#2B2F38] flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#172B25] border border-[#2B4F45] text-[#52B79B] font-semibold text-xs flex items-center justify-center shrink-0">
                    {currentUser.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F3F2EE] truncate leading-tight">
                      {currentUser.name}
                    </p>
                    <span className="text-[11px] font-medium text-[#52B79B] block mt-0.5">
                      Owner
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="p-1.5 rounded-lg text-[#8D8A82] hover:text-[#F87171] hover:bg-[#2C1618] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B]"
                  title="Sign out"
                >
                  <LogOutIcon className="w-4 h-4" />
                </button>
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className={`w-full btn-primary py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                isSidebarCollapsed ? "px-1" : "px-3"
              }`}
              title="Owner Sign In"
            >
              <span>{isSidebarCollapsed ? "Sign In" : "Owner Sign In"}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen print:hidden">
        <main
          id="main-content"
          className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8"
        >
          {activeTab === "analysis" && <OrderAnalysisBoard />}

          {activeTab === "orders" && (
            <OrdersTab
              orders={orders}
              initialStatusFilter={ordersInitialFilter}
              onOpenCreateOrder={() => setIsCreateOrderOpen(true)}
              onOpenInvoice={(order) => setInvoiceOrder(order)}
            />
          )}

          {activeTab === "products" && (
            <ProductsTab
              products={products}
              onOpenAddProduct={() => {
                setEditingProduct(null);
                setIsAddProductOpen(true);
              }}
              onStockAdjusted={(msg) => {
                addToast(msg, "success");
                fetchData();
              }}
            />
          )}

          {activeTab === "khatabook" && (
            <KhatabookTab
              users={users}
              payments={payments}
              labourCharges={labourCharges}
              onOpenLedger={(uId) => setLedgerUserId(uId)}
              onOpenRecordPayment={(preselectUser) => {
                setPreselectedPaymentUser(preselectUser || null);
                setIsRecordPaymentOpen(true);
              }}
            />
          )}

          {activeTab === "contacts" && (
            <ContactsTab
              users={users}
              onOpenAddUser={() => {
                setEditingUser(null);
                setAddUserDefaultRole("SHOPKEEPER");
                setIsAddUserOpen(true);
              }}
              onOpenEditUser={(u) => {
                setEditingUser(u);
                setIsAddUserOpen(true);
              }}
              onOpenLedger={(uId) => setLedgerUserId(uId)}
              onUserDeleted={(msg) => {
                addToast(msg, "info");
                fetchData();
              }}
            />
          )}

          {activeTab === "labour" && (
            <LabourTab
              labourCharges={labourCharges}
              users={users}
              products={products}
              onOpenAddLabourCharge={(defaults) => {
                setLabourModalDefaults(defaults || null);
                setIsAddLabourChargeOpen(true);
              }}
              onLabourCreated={(msg) => {
                if (msg) addToast(msg, "success");
                fetchData();
              }}
            />
          )}
        </main>

        <footer className="border-t border-[#2B2F38] bg-[#16181C] py-4 mt-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#8D8A82] gap-2">
            <p>&copy; 2026 Navkar Furniture Factory</p>
            <div className="flex items-center gap-4 shrink-0">
              <span className="whitespace-nowrap">
                Account: <strong className="text-[#F3F2EE] font-semibold">{userRole}</strong>
              </span>
              <span className="text-[#4B505E]" aria-hidden="true">&bull;</span>
              <span className="text-[#52B79B] font-medium flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-[#2B6E5C] shrink-0" aria-hidden="true" />
                <span>Database Connected</span>
              </span>
            </div>
          </div>
        </footer>
      </div>

      {/* Modals */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthenticated={(user) => {
          setCurrentUser(user);
          loadRoleData(user);
          addToast(`Signed in as ${user.name}.`, "success");
          if (user.role === "USER" || user.role === "EMPLOYEE") setActiveTab("orders");
          else setActiveTab("analysis");
        }}
      />

      <CreateOrderModal
        isOpen={isCreateOrderOpen}
        onClose={() => setIsCreateOrderOpen(false)}
        users={users}
        products={products}
        onOrderCreated={(msg) => {
          addToast(msg, "success");
          fetchData();
        }}
      />

      <RecordPaymentModal
        key={
          preselectedPaymentUser
            ? `pay-user-${preselectedPaymentUser.id}`
            : `pay-modal-${isRecordPaymentOpen}`
        }
        isOpen={isRecordPaymentOpen}
        onClose={() => {
          setIsRecordPaymentOpen(false);
          setPreselectedPaymentUser(null);
        }}
        users={users}
        preselectedUser={preselectedPaymentUser}
        onPaymentRecorded={(msg) => {
          addToast(msg, "success");
          fetchData();
        }}
      />

      <AddProductModal
        key={editingProduct ? `prod-${editingProduct.id}` : `prod-modal-${isAddProductOpen}`}
        isOpen={isAddProductOpen}
        onClose={() => {
          setIsAddProductOpen(false);
          setEditingProduct(null);
        }}
        editingProduct={editingProduct}
        onProductSaved={(msg) => {
          addToast(msg, "success");
          fetchData();
        }}
      />

      <AddUserModal
        key={editingUser ? `user-${editingUser.id}` : `user-modal-${isAddUserOpen}`}
        isOpen={isAddUserOpen}
        onClose={() => {
          setIsAddUserOpen(false);
          setEditingUser(null);
          setAddUserDefaultRole("SHOPKEEPER");
        }}
        editingUser={editingUser}
        defaultRole={addUserDefaultRole}
        onUserSaved={(msg) => {
          addToast(msg, "success");
          fetchData();
        }}
      />

      <AddLabourChargeModal
        isOpen={isAddLabourChargeOpen}
        onClose={() => {
          setIsAddLabourChargeOpen(false);
          setLabourModalDefaults(null);
        }}
        users={users}
        products={products}
        initialLabourId={labourModalDefaults?.labourId}
        initialProductId={labourModalDefaults?.productId}
        onChargeLogged={(msg) => {
          addToast(msg, "success");
          fetchData();
        }}
      />

      <InvoiceModal
        order={invoiceOrder}
        onClose={() => setInvoiceOrder(null)}
        onStatusUpdated={(msg) => {
          addToast(msg, "success");
          fetchData();
        }}
        onOrderDeleted={(msg) => {
          addToast(msg, "info");
          setInvoiceOrder(null);
          fetchData();
        }}
      />

      <CustomerLedgerModal
        userId={ledgerUserId}
        onClose={() => setLedgerUserId(null)}
        onOpenPayment={(user) => {
          setPreselectedPaymentUser(user);
          setIsRecordPaymentOpen(true);
        }}
        refreshTrigger={users}
      />
    </div>
  );
}
