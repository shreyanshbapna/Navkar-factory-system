"use client";

import React, { useState, useId } from "react";
import { User } from "../types";
import { AlertCircleIcon, UsersIcon } from "./icons";
import { ModalShell } from "./ModalShell";

export function AuthForm({
  onAuthenticated,
  onCancel,
  showCancel = false,
}: {
  onAuthenticated: (user: User) => void;
  onCancel?: () => void;
  showCancel?: boolean;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameId = useId();
  const emailId = useId();
  const phoneId = useId();
  const passwordId = useId();

  const handleModeSwitch = (nextMode: "login" | "register") => {
    setMode(nextMode);
    setError(null);
    setPassword("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError("Please enter your email ID and password.");
      return;
    }

    if (mode === "register") {
      if (!name.trim()) {
        setError("Please enter your full name.");
        return;
      }
      if (password.length < 4) {
        setError("Password must be at least 4 characters.");
        return;
      }
    }

    try {
      setLoading(true);
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { identifier: cleanEmail, password }
          : {
              name: name.trim(),
              email: cleanEmail,
              phone: phone.trim() || undefined,
              password,
              role: "OWNER",
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json.message ||
            (mode === "login"
              ? "Invalid email ID or password."
              : "Unable to create account.")
        );
      }

      onAuthenticated(json.user);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Authentication failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} autoComplete="off" className="p-5 space-y-4">
      <div
        className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#1E2127] border border-[#2B2F38]"
        role="tablist"
        aria-label="Authentication mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          onClick={() => handleModeSwitch("login")}
          className={`py-1.5 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            mode === "login"
              ? "bg-[#16181C] text-[#F3F2EE] border border-[#2B2F38]"
              : "text-[#8D8A82] hover:text-[#F3F2EE]"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          onClick={() => handleModeSwitch("register")}
          className={`py-1.5 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            mode === "register"
              ? "bg-[#16181C] text-[#F3F2EE] border border-[#2B2F38]"
              : "text-[#8D8A82] hover:text-[#F3F2EE]"
          }`}
        >
          Create Account
        </button>
      </div>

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

      {mode === "register" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={nameId}
              className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
            >
              Full Name *
            </label>
            <input
              id={nameId}
              name="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name…"
              autoComplete="off"
              className="field-input w-full px-3 py-2 text-sm"
              required
            />
          </div>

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
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Optional…"
              autoComplete="off"
              className="field-input w-full px-3 py-2 text-sm tabular-nums"
            />
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor={emailId}
          className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
        >
          Email ID *
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          spellCheck={false}
          autoComplete="off"
          className="field-input w-full px-3 py-2 text-sm"
          required
        />
      </div>

      <div>
        <label
          htmlFor={passwordId}
          className="block text-xs font-medium text-[#B8B5AD] mb-1.5"
        >
          Password *
        </label>
        <input
          id={passwordId}
          name="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={
            mode === "login" ? "Enter your password…" : "Create a password (min 4 chars)…"
          }
          autoComplete="new-password"
          className="field-input w-full px-3 py-2 text-sm"
          required
        />
      </div>

      <div className="pt-2 flex items-center justify-end gap-2">
        {showCancel && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="btn-secondary px-4 py-2 text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={loading}
          className={`btn-primary px-5 py-2.5 text-xs font-medium cursor-pointer disabled:opacity-60 ${
            showCancel ? "" : "w-full"
          }`}
        >
          {loading
            ? mode === "login"
              ? "Signing in…"
              : "Creating account…"
            : mode === "login"
            ? "Sign In"
            : "Create Account"}
        </button>
      </div>
    </form>
  );
}

export function AuthModal({
  isOpen,
  onClose,
  onAuthenticated,
}: {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (user: User) => void;
}) {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Account Sign In"
      subtitle="Navkar Factory Showroom & Workshop"
      icon={<UsersIcon className="w-4 h-4" />}
      closeLabel="Close sign in dialog"
    >
      <AuthForm
        showCancel
        onCancel={onClose}
        onAuthenticated={(user) => {
          onAuthenticated(user);
          onClose();
        }}
      />
    </ModalShell>
  );
}
