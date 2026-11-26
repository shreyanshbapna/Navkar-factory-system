"use client";

import React, { useState } from "react";
import { User, Role } from "../types";
import { CloseIcon, UsersIcon, AlertCircleIcon } from "./icons";

export function AddUserModal({
  isOpen,
  onClose,
  editingUser,
  defaultRole,
  onUserSaved,
}: {
  isOpen: boolean;
  onClose: () => void;
  editingUser?: User | null;
  defaultRole?: Role;
  onUserSaved: (msg: string) => void;
}) {
  const [name, setName] = useState(editingUser?.name || "");
  const [phone, setPhone] = useState(editingUser?.phone || "");
  const [email, setEmail] = useState(editingUser?.email || "");
  const [address, setAddress] = useState(editingUser?.address || "");
  const [role, setRole] = useState<Role>(editingUser?.role || defaultRole || "SHOPKEEPER");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setError(null);
      if (editingUser) {
        setName(editingUser.name || "");
        setPhone(editingUser.phone || "");
        setEmail(editingUser.email || "");
        setAddress(editingUser.address || "");
        setRole(editingUser.role);
      } else {
        setName("");
        setPhone("");
        setEmail("");
        setAddress("");
        setRole(defaultRole || "SHOPKEEPER");
      }
    }
  }, [isOpen, editingUser, defaultRole]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Name is required");
      return;
    }

    try {
      setSubmitting(true);
      const isEdit = !!editingUser;
      const url = isEdit ? `/api/user/${editingUser.id}` : "/api/user";
      const method = isEdit ? "PUT" : "POST";

      const payload = {
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        role,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Failed to save user");
      }

      onUserSaved(
        isEdit
          ? `Contact '${name.trim()}' updated successfully!`
          : `New ${role.toLowerCase()} '${name.trim()}' added successfully!`
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error saving user");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-[#111319] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-[rgba(255,255,255,0.08)] text-[#F3F4F6]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(255,255,255,0.08)] bg-[#0E0E16]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#5E6AD2]/10 text-[#7C86E0] rounded-lg border border-[#5E6AD2]/20">
              <UsersIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#F3F4F6]">
                {editingUser ? "Edit User Profile" : "Add New User"}
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Configure account role and contact details
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#6B7280] hover:text-white transition"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#EF4444] text-xs">
              <AlertCircleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
              Full Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Aakash Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
              Role / Account Type *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "USER", label: "RETAILER", icon: "🛋️" },
                { id: "SHOPKEEPER", label: "SHOPKEEPER", icon: "🏪" },
                { id: "LABOUR", label: "LABOUR", icon: "🔨" },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRole(r.id as Role)}
                  className={`py-2 px-2 rounded-lg border text-xs font-semibold flex flex-col items-center gap-1 transition ${
                    role === r.id
                      ? "bg-[#5E6AD2]/20 border-[#5E6AD2] text-white"
                      : "bg-[#181B24] border-[rgba(255,255,255,0.08)] text-[#9CA3AF] hover:text-[#F3F4F6]"
                  }`}
                >
                  <span className="text-sm">{r.icon}</span>
                  <span className="text-[10px] tracking-tight">{r.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                placeholder="e.g. 9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
                Email Address
              </label>
              <input
                type="email"
                placeholder="e.g. user@furnish.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
              Address / Workshop Location
            </label>
            <input
              type="text"
              placeholder="e.g. Sector 62, Industrial Area"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[rgba(255,255,255,0.06)]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#181B24] text-[#9CA3AF] hover:text-white text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bs-btn-primary px-4 py-2 rounded-lg text-xs font-semibold"
            >
              {submitting ? "Saving..." : editingUser ? "Update User" : "Add User"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
