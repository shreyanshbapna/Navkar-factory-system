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
  CreditCardIcon,
  HammerIcon,
  RefreshCwIcon,
  StoreIcon,
  TrendingUpIcon,
  LogOutIcon,
  BookOpenIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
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
  | "customers"
  | "payments"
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
  const [loading, setLoading] = useState<boolean>(true);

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
  const [labourModalDefaults, setLabourModalDefaults] = useState<{ labourId?: number; productId?: number } | null>(null);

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

  // Fetch role-specific data based on user permissions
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

      // Orders (accessible to all authenticated users, filtered by role on server)
      promises.push(
        fetch("/api/order")
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.data) setOrders(d.data);
          })
          .catch(() => {})
      );

      // Payments (accessible to OWNER, ADMIN, and USER)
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

      // Labour Charges (accessible to OWNER, EMPLOYEE, ADMIN)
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

      // User Directory (accessible to OWNER, ADMIN)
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

  // Sync NextAuth session with app state
  useEffect(() => {
    if (session?.user && !currentUser) {
      const nextAuthUser = session.user as {
        id?: string;
        name?: string;
        email?: string;
        role?: "USER" | "EMPLOYEE" | "OWNER" | "SHOPKEEPER" | "LABOUR" | "ADMIN";
      };
      const u: User = {
        id: Number(nextAuthUser.id) || 1,
        name: nextAuthUser.name || "Google User",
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

  // Fetch initial public products & current session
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
    } finally {
      setLoading(false);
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
    addToast("Logged out successfully", "info");
  };

  // User-filtered orders
  const currentUserOrders = currentUser
    ? orders.filter((o) => o.userId === currentUser.id)
    : [];

  const userRole = currentUser?.role || "OWNER";
  const isOwner = true;
  const isEmployee = true;

  // Role-Specific Navigation Items (no number badges)
  const allNavItems: Array<{
    id: ActiveTab;
    label: string;
    icon: ({ className }: { className?: string }) => React.JSX.Element;
    show: boolean;
  }> = [
    {
      id: "analysis",
      label: "Analysis Board",
      icon: TrendingUpIcon,
      show: true,
    },
    {
      id: "orders",
      label: "Orders",
      icon: ShoppingCartIcon,
      show: true,
    },
    {
      id: "products",
      label: "Products & Stock",
      icon: PackageIcon,
      show: true,
    },
    {
      id: "contacts",
      label: "Contacts",
      icon: UsersIcon,
      show: true,
    },
    {
      id: "khatabook",
      label: "Khatabook",
      icon: BookOpenIcon,
      show: true,
    },
    {
      id: "labour",
      label: "Labour Operations",
      icon: HammerIcon,
      show: true,
    },
  ];

  const visibleNavItems = allNavItems.filter((i) => i.show);

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-[#F3F4F6] flex flex-col md:flex-row font-sans selection:bg-[#5E6AD2] selection:text-white">
      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Mobile Top Header Bar (screens < md) */}
      <div className="md:hidden sticky top-0 z-40 bg-[#111319]/90 backdrop-blur-md border-b border-[rgba(255,255,255,0.08)] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#5E6AD2] to-[#7C86E0] flex items-center justify-center text-white font-black text-xs shadow-md shadow-[#5E6AD2]/30">
            NF
          </div>
          <div>
            <span className="font-bold text-sm text-[#F3F4F6] block leading-tight">Navkar Factory</span>
            <span className="text-[10px] text-[#6B7280]">Showroom &amp; Factory</span>
          </div>
        </div>

        <button
          onClick={() => setIsMobileNavOpen(!isMobileNavOpen)}
          className="p-2 rounded-xl text-[#9CA3AF] hover:text-white bg-[#181B24] border border-[rgba(255,255,255,0.08)] cursor-pointer"
          aria-label="Toggle navigation"
        >
          {isMobileNavOpen ? (
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile Drawer Backdrop */}
      {isMobileNavOpen && (
        <div
          onClick={() => setIsMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm md:hidden animate-in fade-in duration-150"
        />
      )}

      {/* LEFT SIDEBAR NAVBAR (Togglable / Collapsible) */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 md:z-30 h-screen bg-[#111319] border-r border-[rgba(255,255,255,0.08)] flex flex-col justify-between shrink-0 transition-all duration-300 ease-in-out print:hidden ${
          isMobileNavOpen
            ? "translate-x-0 w-64 shadow-2xl"
            : "-translate-x-full md:translate-x-0"
        } ${isSidebarCollapsed ? "md:w-20" : "md:w-64"}`}
      >
        {/* Top: Brand Monogram, Title, and Toggle Button */}
        <div className="p-4 border-b border-[rgba(255,255,255,0.06)] flex items-center justify-between">
          <div
            className={`flex items-center gap-3 min-w-0 ${
              isSidebarCollapsed ? "md:justify-center md:w-full" : ""
            }`}
          >
            <div
              onClick={() => isSidebarCollapsed && setIsSidebarCollapsed(false)}
              className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#5E6AD2] to-[#7C86E0] flex items-center justify-center text-white font-black text-sm shadow-md shadow-[#5E6AD2]/30 shrink-0 cursor-pointer"
              title="Navkar Factory"
            >
              NF
            </div>
            {!isSidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <h1 className="font-bold text-sm text-[#F3F4F6] tracking-tight truncate">
                  Navkar Factory
                </h1>
                <p className="text-[10px] text-[#6B7280] truncate">Showroom &amp; Factory</p>
              </div>
            )}
          </div>

          {/* Desktop Toggle Button */}
          {!isSidebarCollapsed ? (
            <button
              onClick={() => setIsSidebarCollapsed(true)}
              className="hidden md:flex p-1.5 text-[#6B7280] hover:text-[#F3F4F6] rounded-lg hover:bg-[#181B24] transition cursor-pointer"
              title="Collapse Sidebar"
              aria-label="Collapse Sidebar"
            >
              <PanelLeftCloseIcon className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => setIsSidebarCollapsed(false)}
              className="hidden md:flex p-1 text-[#6B7280] hover:text-[#F3F4F6] rounded-lg hover:bg-[#181B24] transition cursor-pointer mt-1"
              title="Expand Sidebar"
              aria-label="Expand Sidebar"
            >
              <PanelLeftOpenIcon className="w-4 h-4" />
            </button>
          )}

          {/* Mobile Close Button */}
          <button
            onClick={() => setIsMobileNavOpen(false)}
            className="md:hidden p-1.5 text-[#6B7280] hover:text-white rounded-lg hover:bg-[#181B24]"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Collapsed expand button banner for quick toggle */}
        {isSidebarCollapsed && (
          <div className="hidden md:flex justify-center py-1.5 border-b border-[rgba(255,255,255,0.04)]">
            <button
              onClick={() => setIsSidebarCollapsed(false)}
              className="p-1 rounded-md text-[#6B7280] hover:text-[#7C86E0] hover:bg-[#181B24] transition cursor-pointer text-[10px] flex items-center gap-1 font-mono"
              title="Expand Sidebar"
            >
              <PanelLeftOpenIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Middle: Navigation Links (without number badges) */}
        <nav className="p-2 space-y-1.5 flex-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setOrdersInitialFilter("ALL");
                  setIsMobileNavOpen(false);
                }}
                className={`w-full flex items-center rounded-xl text-xs font-semibold transition cursor-pointer ${
                  isSidebarCollapsed
                    ? "md:justify-center p-3"
                    : "gap-3 px-3 py-2.5"
                } ${
                  isActive
                    ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.12)] shadow-xs"
                    : "text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24]/50 border border-transparent"
                }`}
                title={item.label}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "text-[#7C86E0]" : "text-[#6B7280]"
                  }`}
                />
                {!isSidebarCollapsed && (
                  <span className="flex-1 text-left truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom: Dedicated Logout / User Identity Section */}
        <div className="p-3 border-t border-[rgba(255,255,255,0.06)] bg-[#0E0E16]/80">
          {currentUser ? (
            isSidebarCollapsed ? (
              <div className="flex flex-col items-center gap-2">
                <div
                  className="w-8 h-8 rounded-lg bg-[#5E6AD2]/20 border border-[#5E6AD2]/30 text-[#7C86E0] font-bold text-xs flex items-center justify-center shrink-0"
                  title={`${currentUser.name} (Owner)`}
                >
                  {currentUser.name.charAt(0).toUpperCase()}
                </div>
                <button
                  onClick={handleLogout}
                  className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition shrink-0 cursor-pointer"
                  title="Log Out"
                >
                  <LogOutIcon className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-[#181B24] border border-[rgba(255,255,255,0.08)] flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#5E6AD2]/20 border border-[#5E6AD2]/30 text-[#7C86E0] font-bold text-xs flex items-center justify-center shrink-0">
                    {currentUser.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F3F4F6] truncate leading-tight">
                      {currentUser.name}
                    </p>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C86E0] block mt-0.5">
                      👑 Owner
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleLogout}
                  className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition shrink-0 cursor-pointer"
                  title="Log Out / Sign Out"
                >
                  <LogOutIcon className="w-4 h-4" />
                </button>
              </div>
            )
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className={`w-full bs-btn-primary py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm ${
                isSidebarCollapsed ? "px-1 text-[10px]" : ""
              }`}
              title="Owner Sign In"
            >
              <span>{isSidebarCollapsed ? "👑" : "👑 Owner Sign In"}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen print:hidden">
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {/* 1. Order & Business Analysis Board */}
          {activeTab === "analysis" && <OrderAnalysisBoard />}

          {/* 3. Orders & Invoicing */}
          {activeTab === "orders" && (
            <OrdersTab
              orders={orders}
              users={users}
              initialStatusFilter={ordersInitialFilter}
              onOpenCreateOrder={() => setIsCreateOrderOpen(true)}
              onOpenInvoice={(order) => setInvoiceOrder(order)}
              onStatusUpdated={(msg) => {
                addToast(msg, "success");
                fetchData();
              }}
              onOrderDeleted={(msg) => {
                addToast(msg, "info");
                fetchData();
              }}
            />
          )}

          {/* 5. Products & Inventory */}
          {activeTab === "products" && (
            <ProductsTab
              products={products}
              onOpenAddProduct={() => {
                setEditingProduct(null);
                setIsAddProductOpen(true);
              }}
              onOpenEditProduct={(p) => {
                setEditingProduct(p);
                setIsAddProductOpen(true);
              }}
              onProductDeleted={(msg) => {
                addToast(msg, "info");
                fetchData();
              }}
              onStockAdjusted={(msg) => {
                addToast(msg, "success");
                fetchData();
              }}
            />
          )}

          {/* 6. Khatabook (Merged Directory, Khatabook & Payments) */}
          {activeTab === "khatabook" && (
            <KhatabookTab
              users={users}
              payments={payments}
              labourCharges={labourCharges}
              orders={orders}
              onOpenAddUser={() => {
                setEditingUser(null);
                setIsAddUserOpen(true);
              }}
              onOpenEditUser={(u) => {
                setEditingUser(u);
                setIsAddUserOpen(true);
              }}
              onOpenLedger={(uId) => setLedgerUserId(uId)}
              onOpenRecordPayment={(preselectUser) => {
                setPreselectedPaymentUser(preselectUser || null);
                setIsRecordPaymentOpen(true);
              }}
              onUserDeleted={(msg) => {
                addToast(msg, "info");
                fetchData();
              }}
            />
          )}

          {/* 7. Contacts Directory (All Users & Add User) */}
          {(activeTab === "contacts" || activeTab === "customers") && (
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
              onOpenPayment={(u) => {
                setPreselectedPaymentUser(u);
                setIsRecordPaymentOpen(true);
              }}
              onUserDeleted={(msg) => {
                addToast(msg, "info");
                fetchData();
              }}
            />
          )}

          {/* 8. Labour & Wages */}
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
              onOpenRecordPayment={(user) => {
                setPreselectedPaymentUser(user);
                setIsRecordPaymentOpen(true);
              }}
              onOpenLedger={(uid) => {
                setLedgerUserId(uid);
              }}
            />
          )}
        </main>

        {/* Footer - Better Stack Dark Aesthetic */}
        <footer className="border-t border-[rgba(255,255,255,0.08)] bg-[#0A0B0E] py-4 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#9CA3AF] gap-2">
            <p>&copy; 2026 Navkar Factory. Crafted with Next.js 16 &amp; Prisma 8.</p>
            <div className="flex items-center gap-4">
              <span>Role: <strong className="text-[#F3F4F6] font-mono">{userRole}</strong></span>
              <span className="text-[rgba(255,255,255,0.15)]">&bull;</span>
              <span className="text-[#22C55E] font-medium flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
                <span>PostgreSQL Connected</span>
              </span>
            </div>
          </div>
        </footer>
      </div>

      {/* Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthenticated={(user) => {
          setCurrentUser(user);
          loadRoleData(user);
          addToast(`Signed in as ${user.name} (${user.role})!`, "success");
          if (user.role === "USER") setActiveTab("orders");
          else if (user.role === "EMPLOYEE") setActiveTab("orders");
          else setActiveTab("analysis");
        }}
      />

      {/* Other Modals */}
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
        key={preselectedPaymentUser ? `pay-user-${preselectedPaymentUser.id}` : `pay-modal-${isRecordPaymentOpen}`}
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
