"use client";

import React, { useState, useId } from "react";
import { User } from "../types";
import { PlusIcon, SearchIcon, UsersIcon, EditIcon, TrashIcon } from "./icons";

export function ContactsTab({
  users,
  onOpenAddUser,
  onOpenEditUser,
  onOpenLedger,
  onUserDeleted,
}: {
  users: User[];
  onOpenAddUser: () => void;
  onOpenEditUser: (u: User) => void;
  onOpenLedger?: (userId: number) => void;
  onUserDeleted: (msg: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const searchId = useId();

  const contactUsers = users.filter(
    (u) =>
      u.role === "RETAILER" ||
      u.role === "SHOPKEEPER" ||
      u.role === "LABOUR" ||
      u.role === "EMPLOYEE"
  );

  const filtered = contactUsers.filter((u) => {
    if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = u.name.toLowerCase().includes(q);
      const matchPhone = u.phone && u.phone.toLowerCase().includes(q);
      const matchEmail = u.email && u.email.toLowerCase().includes(q);
      const matchAddress = u.address && u.address.toLowerCase().includes(q);
      if (!matchName && !matchPhone && !matchEmail && !matchAddress) return false;
    }
    return true;
  });

  const handleDelete = async (u: User) => {
    const displayRole = u.role.toLowerCase();
    if (!confirm(`Delete ${displayRole} "${u.name}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/user/${u.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to delete user");
      onUserDeleted(`Contact '${u.name}' deleted.`);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error deleting user");
    }
  };

  const roleBadge: Record<string, { label: string; style: string }> = {
    RETAILER: {
      label: "Retailer",
      style: "bg-[#172B25] text-[#52B79B] border-[#2B4F45]",
    },
    SHOPKEEPER: {
      label: "Shopkeeper",
      style: "bg-[#2B2113] text-[#FBBF24] border-[#5C411A]",
    },
    LABOUR: {
      label: "Craftsman",
      style: "bg-[#252931] text-[#B8B5AD] border-[#2B2F38]",
    },
    EMPLOYEE: {
      label: "Employee",
      style: "bg-[#252931] text-[#B8B5AD] border-[#2B2F38]",
    },
  };

  const filterTabs = [
    { id: "ALL", label: `All (${contactUsers.length})` },
    {
      id: "RETAILER",
      label: `Retailers (${contactUsers.filter((u) => u.role === "RETAILER").length})`,
    },
    {
      id: "SHOPKEEPER",
      label: `Shopkeepers (${contactUsers.filter((u) => u.role === "SHOPKEEPER").length})`,
    },
    {
      id: "LABOUR",
      label: `Craftsmen (${contactUsers.filter((u) => u.role === "LABOUR").length})`,
    },
    {
      id: "EMPLOYEE",
      label: `Employees (${contactUsers.filter((u) => u.role === "EMPLOYEE").length})`,
    },
  ];

  return (
    <div className="space-y-5 md:flex-1 md:min-h-0 flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F2EE]">
            Contacts
          </h1>
          <p className="text-sm text-[#8D8A82] mt-1">
            Retail buyers, wholesale shopkeepers, and workshop craftsmen.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddUser}
          className="btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer self-start sm:self-auto"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Add New User</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="surface-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter contacts by role">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id)}
              aria-pressed={roleFilter === tab.id}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] ${
                roleFilter === tab.id
                  ? "bg-[#2B6E5C] text-white"
                  : "bg-[#1E2127] text-[#B8B5AD] hover:text-[#F3F2EE] hover:bg-[#252931] border border-[#2B2F38]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <label htmlFor={searchId} className="sr-only">
            Search contacts by name, phone, or address
          </label>
          <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8D8A82]" />
          <input
            id={searchId}
            name="contactSearch"
            type="search"
            placeholder="Search name, phone, or address…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="field-input w-full pl-9 pr-3 py-2 text-xs"
          />
        </div>
      </div>

      {/* Mobile/Tablet Cards (< lg) */}
      <div className="lg:hidden space-y-3">
        {filtered.length > 0 ? (
          filtered.map((u) => {
            const badge = roleBadge[u.role] || {
              label: u.role,
              style: "bg-[#252931] text-[#B8B5AD] border-[#2B2F38]",
            };
            return (
              <div
                key={u.id}
                onClick={() => onOpenLedger && onOpenLedger(u.id)}
                className={`surface-card p-4 space-y-3 ${
                  onOpenLedger ? "cursor-pointer hover:border-[#3E4452] transition-colors" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onOpenLedger) onOpenLedger(u.id);
                    }}
                    className="text-left min-w-0 flex items-center gap-3 cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-lg bg-[#172B25] text-[#52B79B] font-semibold text-xs flex items-center justify-center shrink-0">
                      {u.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-sm text-[#F3F2EE] block truncate">
                        {u.name}
                      </span>
                      <span className="text-xs text-[#8D8A82] block tabular-nums">
                        {u.phone || u.email || "No contact"}
                      </span>
                    </div>
                  </button>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${badge.style}`}
                  >
                    {badge.label}
                  </span>
                </div>

                {u.address && (
                  <p className="text-xs text-[#8D8A82] truncate">{u.address}</p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-[#2B2F38]">
                  {onOpenLedger && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenLedger(u.id);
                      }}
                      className="text-xs font-medium text-[#52B79B] hover:underline cursor-pointer"
                    >
                      Open ledger
                    </button>
                  )}
                  <div className="flex items-center gap-1 ml-auto">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEditUser(u);
                      }}
                      aria-label={`Edit ${u.name}`}
                      className="p-2 text-[#B8B5AD] hover:text-[#52B79B] hover:bg-[#252931] rounded-lg transition-colors cursor-pointer"
                    >
                      <EditIcon className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(u);
                      }}
                      aria-label={`Delete ${u.name}`}
                      className="p-2 text-[#8D8A82] hover:text-[#F87171] hover:bg-[#2C1618] rounded-lg transition-colors cursor-pointer"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="surface-card p-8 text-center text-sm text-[#8D8A82]">
            No contacts found.
          </div>
        )}
      </div>

      {/* Desktop Table (lg+) */}
      <div className="hidden lg:flex flex-col min-h-0 surface-card overflow-hidden">
        <div className="table-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#1E2127] text-[#8D8A82] font-medium border-b border-[#2B2F38]">
                <th className="py-3 px-5">Name</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Address</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2B2F38] text-[#B8B5AD]">
              {filtered.length > 0 ? (
                filtered.map((u) => {
                  const badge = roleBadge[u.role] || {
                    label: u.role,
                    style: "bg-[#252931] text-[#B8B5AD] border-[#2B2F38]",
                  };
                  return (
                    <tr
                      key={u.id}
                      onClick={() => onOpenLedger && onOpenLedger(u.id)}
                      className={`hover:bg-[#1E2127] transition-colors ${
                        onOpenLedger ? "cursor-pointer" : ""
                      }`}
                    >
                      <td className="py-3.5 px-5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onOpenLedger) onOpenLedger(u.id);
                          }}
                          className="flex items-center gap-3 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B] rounded-md"
                        >
                          <span className="w-8 h-8 rounded-lg bg-[#172B25] text-[#52B79B] font-semibold text-xs flex items-center justify-center shrink-0">
                            {u.name.charAt(0).toUpperCase()}
                          </span>
                          <span className="min-w-0">
                            <span className="font-semibold text-[#F3F2EE] text-sm group-hover:text-[#52B79B] group-hover:underline block">
                              {u.name}
                            </span>
                            {u.email && (
                              <span className="text-[11px] text-[#8D8A82] truncate block">
                                {u.email}
                              </span>
                            )}
                          </span>
                        </button>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${badge.style}`}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-[#F3F2EE] whitespace-nowrap tabular-nums">
                        {u.phone || "—"}
                      </td>

                      <td className="py-3.5 px-4 max-w-xs text-[#8D8A82] truncate">
                        {u.address || "—"}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenEditUser(u);
                            }}
                            aria-label={`Edit ${u.name}`}
                            className="p-2 text-[#B8B5AD] hover:text-[#52B79B] hover:bg-[#252931] rounded-lg transition-colors cursor-pointer"
                            title="Edit User"
                          >
                            <EditIcon className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(u);
                            }}
                            aria-label={`Delete ${u.name}`}
                            className="p-2 text-[#8D8A82] hover:text-[#F87171] hover:bg-[#2C1618] rounded-lg transition-colors cursor-pointer"
                            title="Delete User"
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
                  <td colSpan={5} className="py-12 text-center text-[#8D8A82]">
                    <div className="flex flex-col items-center gap-2">
                      <UsersIcon className="w-7 h-7 text-[#8D8A82]" />
                      <p className="font-medium text-sm text-[#F3F2EE]">No contacts found</p>
                      <p className="text-xs text-[#8D8A82]">
                        Add a new contact or clear your search filter.
                      </p>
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
