"use client";

import React, { useState, useId } from "react";
import { User, Role } from "../types";
import { UsersIcon, AlertCircleIcon } from "./icons";
import { ModalShell } from "./ModalShell";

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
  const [role, setRole] = useState<Role>(
    editingUser?.role || defaultRole || "SHOPKEEPER"
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameId = useId();
  const phoneId = useId();
  const emailId = useId();
  const addressId = useId();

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Full name is required.");
      return;
    }

    try {
      setSubmitting(true);
      const isEdit = Boolean(editingUser);
      const url = isEdit ? `/api/user/${editingUser!.id}` : "/api/user";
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
          ? `Contact '${name.trim()}' updated.`
          : `New contact '${name.trim()}' added.`
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error saving user.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={editingUser ? "Edit Contact" : "Add New User"}
      subtitle="Set account role and contact information"
      icon={<UsersIcon className="w-4 h-4" />}
      closeLabel="Close contact modal"
    >
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 p-3 rounded-lg bg-[#2C1618] border border-[#5F262A] text-[#F87171] text-xs font-medium"
          >
            <AlertCircleIcon className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label
            htmlFor={nameId}
            className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
          >
            Full Name *
          </label>
          <input
            id={nameId}
            name="fullName"
            type="text"
            required
            placeholder="e.g. Aakash Sharma…"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="field-input w-full px-3 py-2 text-xs"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-[#B8B5AD] mb-1.5">
            Account Type *
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: "RETAILER", label: "Retailer" },
              { id: "SHOPKEEPER", label: "Shopkeeper" },
              { id: "LABOUR", label: "Craftsman" },
              { id: "EMPLOYEE", label: "Employee" },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRole(r.id as Role)}
                aria-pressed={role === r.id}
                className={`py-2 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  role === r.id
                    ? "bg-[#172B25] border-[#52B79B] text-[#52B79B]"
                    : "bg-[#16181C] border-[#2B2F38] text-[#B8B5AD] hover:bg-[#1E2127]"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={phoneId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
            >
              Phone Number
            </label>
            <input
              id={phoneId}
              name="phone"
              type="tel"
              inputMode="tel"
              placeholder="e.g. 9876543210…"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="field-input w-full px-3 py-2 text-xs tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor={emailId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
            >
              Email Address
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              spellCheck={false}
              placeholder="e.g. name@example.com…"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field-input w-full px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={addressId}
            className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
          >
            Address / Workshop Location
          </label>
          <input
            id={addressId}
            name="address"
            type="text"
            placeholder="e.g. Sector 62, Industrial Area…"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="field-input w-full px-3 py-2 text-xs"
          />
        </div>

        </div>

        <div className="shrink-0 px-4 sm:px-5 py-3.5 border-t border-[#2B2F38] bg-[#16181C] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="btn-secondary px-4 py-2 text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-60"
          >
            {submitting ? "Saving…" : editingUser ? "Update User" : "Add User"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
