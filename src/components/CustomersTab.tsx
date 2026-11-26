"use client";

import React, { useState } from "react";
import { User, Role } from "../types";
import {
  PlusIcon,
  SearchIcon,
  UsersIcon,
  CreditCardIcon,
  FileTextIcon,
  EditIcon,
  TrashIcon,
} from "./icons";

export function CustomersTab({
  users,
  onOpenAddUser,
  onOpenEditUser,
  onOpenLedger,
  onOpenPayment,
  onUserDeleted,
}: {
  users: User[];
  onOpenAddUser: () => void;
  onOpenEditUser: (u: User) => void;
  onOpenLedger: (userId: number) => void;
  onOpenPayment: (u: User) => void;
  onUserDeleted: (msg: string) => void;
}) {
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const filtered = users.filter((u) => {
    if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = u.name.toLowerCase().includes(q);
      const matchPhone = u.phone && u.phone.toLowerCase().includes(q);
      const matchEmail = u.email && u.email.toLowerCase().includes(q);
      if (!matchName && !matchPhone && !matchEmail) return false;
    }
    return true;
  });

  const handleDelete = async (u: User) => {
    if (
      !confirm(
        `Are you sure you want to delete ${u.role.toLowerCase()} '${u.name}'?`
      )
    ) {
      return;
    }

    try {
      const res = await fetch(`/api/user/${u.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to delete user");
      onUserDeleted(`User '${u.name}' deleted successfully.`);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error deleting user");
    }
  };

  const roleColors: Record<Role, string> = {
    USER: "bg-emerald-100 text-emerald-800 border-emerald-200",
    EMPLOYEE: "bg-amber-100 text-amber-800 border-amber-200",
    OWNER: "bg-indigo-100 text-indigo-800 border-indigo-200",
    SHOPKEEPER: "bg-blue-100 text-blue-800 border-blue-200",
    LABOUR: "bg-orange-100 text-orange-800 border-orange-200",
    ADMIN: "bg-purple-100 text-purple-800 border-purple-200",
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Customers & Labour Directory
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Khata balances, contact ledger history, and workshop personnel
            </p>
          </div>
          <button
            onClick={onOpenAddUser}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-100 transition"
          >
            <PlusIcon className="w-4 h-4" />
            Add New Contact
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "ALL", label: `All (${users.length})` },
              {
                id: "USER",
                label: `Customers (${users.filter((u) => u.role === "USER").length})`,
              },
              {
                id: "EMPLOYEE",
                label: `Employees (${users.filter((u) => u.role === "EMPLOYEE").length})`,
              },
              {
                id: "OWNER",
                label: `Owners (${users.filter((u) => u.role === "OWNER").length})`,
              },
              {
                id: "SHOPKEEPER",
                label: `Shopkeepers (${users.filter((u) => u.role === "SHOPKEEPER").length})`,
              },
              {
                id: "LABOUR",
                label: `Labour (${users.filter((u) => u.role === "LABOUR").length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setRoleFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  roleFilter === tab.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <SearchIcon className="w-4 h-4 absolute left-3 top-2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4 text-center">Role</th>
                <th className="py-3 px-4">Phone / Contact</th>
                <th className="py-3 px-4">Address</th>
                <th className="py-3 px-4 text-right">Khata Due Amount</th>
                <th className="py-3 px-4 text-center">Activity</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filtered.length > 0 ? (
                filtered.map((u) => {
                  const hasDue = u.dueAmount > 0;

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/60 transition">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900 text-sm">{u.name}</p>
                        {u.email && <p className="text-[11px] text-slate-400">{u.email}</p>}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            roleColors[u.role]
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-medium whitespace-nowrap">
                        {u.phone || "—"}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs text-slate-500 truncate">
                        {u.address || "—"}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {u.role === "SHOPKEEPER" ? (
                          <span
                            className={`font-black text-sm ${
                              hasDue ? "text-amber-700" : "text-emerald-700"
                            }`}
                          >
                            ₹{u.dueAmount.toLocaleString("en-IN")}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center text-slate-500 text-[11px]">
                        {u.ordersCount || 0} orders &bull; {u.paymentsCount || 0} payments
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {u.role === "SHOPKEEPER" && hasDue && (
                            <button
                              onClick={() => onOpenPayment(u)}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-2xs"
                              title="Collect Payment"
                            >
                              <CreditCardIcon className="w-3.5 h-3.5" />
                              Pay
                            </button>
                          )}
                          <button
                            onClick={() => onOpenLedger(u.id)}
                            className="p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                            title="View Statement & History"
                          >
                            <FileTextIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onOpenEditUser(u)}
                            className="p-1.5 text-slate-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition"
                            title="Edit Contact"
                          >
                            <EditIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(u)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Delete Contact"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <UsersIcon className="w-8 h-8 text-slate-300" />
                      <p className="font-semibold text-sm">No contacts found</p>
                      <p className="text-xs">Add new contacts or adjust filters</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
