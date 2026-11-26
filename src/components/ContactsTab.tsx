"use client";

import React, { useState } from "react";
import { User, Role } from "../types";
import { PlusIcon, SearchIcon, UsersIcon, EditIcon, TrashIcon } from "./icons";

export function ContactsTab({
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
  onOpenLedger?: (userId: number) => void;
  onOpenPayment?: (user: User) => void;
  onUserDeleted: (msg: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");

  const contactUsers = users.filter(
    (u) => u.role === "USER" || u.role === "SHOPKEEPER" || u.role === "LABOUR"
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
    const displayRole = u.role === "USER" ? "retailer" : u.role.toLowerCase();
    if (!confirm(`Are you sure you want to delete ${displayRole} '${u.name}'?`)) {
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

  const roleColors: Record<string, string> = {
    USER: "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30",
    SHOPKEEPER: "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30",
    LABOUR: "bg-[#5E6AD2]/10 text-[#7C86E0] border-[#5E6AD2]/30",
  };

  const filterTabs = [
    { id: "ALL", label: `All (${contactUsers.length})` },
    {
      id: "USER",
      label: `RETAILER (${contactUsers.filter((u) => u.role === "USER").length})`,
    },
    {
      id: "SHOPKEEPER",
      label: `SHOPKEEPER (${contactUsers.filter((u) => u.role === "SHOPKEEPER").length})`,
    },
    {
      id: "LABOUR",
      label: `LABOUR (${contactUsers.filter((u) => u.role === "LABOUR").length})`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-[#111319] p-5 sm:p-6 rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold tracking-tight text-[#F3F4F6]">Contacts</h2>
            </div>
          </div>

          <button
            onClick={onOpenAddUser}
            className="bs-btn-primary flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer shadow-md"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Add New User</span>
          </button>
        </div>

        {/* Filter Tabs & Search Bar */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 pt-3 border-t border-[rgba(255,255,255,0.06)]">
          <div className="flex flex-wrap gap-1.5">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setRoleFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  roleFilter === tab.id
                    ? "bg-[#181B24] text-[#F3F4F6] border border-[rgba(255,255,255,0.15)] shadow-xs"
                    : "bg-[#0E0E16] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181B24] border border-[rgba(255,255,255,0.06)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <SearchIcon className="w-4 h-4 absolute left-3 top-2.5 text-[#6B7280]" />
            <input
              type="text"
              placeholder="Search by name, phone, address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] bg-[#181B24] focus:outline-none focus:border-[#5E6AD2] focus:ring-1 focus:ring-[#5E6AD2]"
            />
          </div>
        </div>
      </div>

      {/* Users Directory Table */}
      <div className="bg-[#111319] rounded-2xl border border-[rgba(255,255,255,0.08)] shadow-lg shadow-black/40 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#0E0E16] text-[#6B7280] font-semibold border-b border-[rgba(255,255,255,0.08)] text-[11px] uppercase tracking-wider">
                <th className="py-3.5 px-5">Name &amp; Email</th>
                <th className="py-3.5 px-4 text-center">Role / Account Type</th>
                <th className="py-3.5 px-4">Phone</th>
                <th className="py-3.5 px-4">Address</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(255,255,255,0.04)] text-[#9CA3AF]">
              {filtered.length > 0 ? (
                filtered.map((u) => {
                  const displayRole = u.role === "USER" ? "RETAILER" : u.role;
                  return (
                    <tr key={u.id} className="hover:bg-[#161922] transition">
                      {/* Name & Initial Avatar */}
                      <td
                        className={`py-4 px-5 ${onOpenLedger ? "cursor-pointer group" : ""}`}
                        onClick={() => onOpenLedger && onOpenLedger(u.id)}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-[#F3F4F6] font-bold text-xs flex items-center justify-center flex-shrink-0 group-hover:border-[#5E6AD2]/50 transition">
                            {u.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#F3F4F6] text-sm group-hover:text-[#7C86E0] transition">
                              {u.name}
                            </p>
                            {u.email && <p className="text-[11px] text-[#6B7280] font-mono truncate">{u.email}</p>}
                          </div>
                        </div>
                      </td>

                      {/* Role Badge */}
                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded text-[10px] font-bold border ${
                            roleColors[u.role] || "bg-[#181B24] text-[#9CA3AF] border-[rgba(255,255,255,0.08)]"
                          }`}
                        >
                          {displayRole}
                        </span>
                      </td>

                      {/* Phone */}
                      <td className="py-4 px-4 font-mono text-[#F3F4F6] whitespace-nowrap">
                        {u.phone || "—"}
                      </td>

                      {/* Address */}
                      <td className="py-4 px-4 max-w-xs text-[#9CA3AF] truncate">
                        {u.address || "—"}
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => onOpenEditUser(u)}
                            className="p-1.5 text-[#9CA3AF] hover:text-[#7C86E0] hover:bg-[#181B24] rounded-lg transition cursor-pointer"
                            title="Edit User"
                          >
                            <EditIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(u)}
                            className="p-1.5 text-[#6B7280] hover:text-[#EF4444] hover:bg-[#181B24] rounded-lg transition cursor-pointer"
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
                  <td colSpan={5} className="py-12 text-center text-[#6B7280]">
                    <div className="flex flex-col items-center gap-2">
                      <UsersIcon className="w-8 h-8 text-[#6B7280]" />
                      <p className="font-semibold text-sm text-[#F3F4F6]">No contacts found</p>
                      <p className="text-xs text-[#6B7280]">Add a new user or adjust your filter</p>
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
