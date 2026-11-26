"use client";

import React, { useState } from "react";
import { User } from "../types";
import { CloseIcon, AlertCircleIcon } from "./icons";
import { OWNER_CONFIG } from "../config/owner";

export function AuthModal({
  isOpen,
  onClose,
  onAuthenticated,
}: {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (user: User) => void;
  onOpenStorefront?: () => void;
}) {
  const [email] = useState(OWNER_CONFIG.email);
  const [password, setPassword] = useState("owner123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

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
      if (!res.ok) throw new Error(json.message || "Login failed");
      onAuthenticated(json.user);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error logging in");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-[#111319] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-[rgba(255,255,255,0.08)] text-[#F3F4F6]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(255,255,255,0.08)] bg-[#0E0E16]">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">👑</span>
            <div>
              <h3 className="text-base font-bold text-[#F3F4F6]">Owner Sign In</h3>
              <p className="text-xs text-[#9CA3AF]">
                Single User Role Access &bull; Navkar Factory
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

        {/* Form Body */}
        <form onSubmit={handleOwnerLogin} className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#EF4444] text-xs">
              <AlertCircleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Configured Owner Email */}
          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
              Fixed Owner Email ID
            </label>
            <div className="relative">
              <input
                type="email"
                value={email}
                readOnly
                className="w-full px-3 py-2 rounded-lg border border-[rgba(255,255,255,0.08)] bg-[#181B24] text-[#F3F4F6] text-xs font-mono select-none"
              />
              <span className="absolute right-2.5 top-2 text-[10px] font-bold bg-[#5E6AD2]/20 text-[#7C86E0] border border-[#5E6AD2]/30 px-2 py-0.5 rounded">
                Pre-configured
              </span>
            </div>
            <p className="text-[11px] text-[#6B7280] font-mono mt-1">
              src/config/owner.ts
            </p>
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-semibold text-[#9CA3AF] mb-1">
              Owner Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password..."
              className="w-full px-3 py-2 rounded-lg bg-[#181B24] border border-[rgba(255,255,255,0.08)] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#5E6AD2]"
              required
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="bs-btn-primary w-full py-2.5 rounded-lg text-xs font-semibold"
            >
              {loading ? "Authenticating..." : "👑 Sign In as Owner"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
