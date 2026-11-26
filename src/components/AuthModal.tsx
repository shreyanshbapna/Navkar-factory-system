"use client";

import React, { useState, useId } from "react";
import { User } from "../types";
import { AlertCircleIcon, UsersIcon } from "./icons";
import { OWNER_CONFIG } from "../config/owner";
import { ModalShell } from "./ModalShell";

export function AuthModal({
  isOpen,
  onClose,
  onAuthenticated,
}: {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (user: User) => void;
}) {
  const [email] = useState(OWNER_CONFIG.email);
  const [password, setPassword] = useState("owner123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailId = useId();
  const passwordId = useId();

  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: email,
          password,
          demoRole: "OWNER",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Unable to sign in. Check your password and try again.");
      onAuthenticated(json.user);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Owner Sign In"
      subtitle="Navkar Factory Showroom & Workshop"
      icon={<UsersIcon className="w-4 h-4" />}
      closeLabel="Close sign in dialog"
    >
      <form onSubmit={handleOwnerLogin} className="p-5 space-y-4">
        {error && (
          <div
            role="alert"
            aria-live="polite"
            className="flex items-center gap-2 p-3 rounded-lg bg-[#2C1618] border border-[#5F262A] text-[#F87171] text-xs font-medium"
          >
            <AlertCircleIcon className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label
            htmlFor={emailId}
            className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
          >
            Owner Email
          </label>
          <div className="relative">
            <input
              id={emailId}
              name="email"
              type="email"
              value={email}
              readOnly
              spellCheck={false}
              autoComplete="username"
              className="field-input w-full px-3 py-2 text-sm bg-[#1E2127] text-[#B8B5AD] pr-28"
            />
            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium bg-[#172B25] text-[#52B79B] px-2 py-0.5 rounded">
              Configured
            </span>
          </div>
        </div>

        <div>
          <label
            htmlFor={passwordId}
            className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
          >
            Password
          </label>
          <input
            id={passwordId}
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter owner password…"
            autoComplete="current-password"
            className="field-input w-full px-3 py-2 text-sm"
            required
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="btn-secondary px-4 py-2 text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="btn-primary px-5 py-2 text-xs font-medium cursor-pointer disabled:opacity-60"
          >
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
