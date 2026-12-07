"use client";

import React, { useEffect } from "react";
import { CheckIcon, CloseIcon, AlertCircleIcon } from "./icons";

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none print:hidden"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, 4500);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const accentBar =
    toast.type === "success"
      ? "border-l-4 border-l-[#1E3A34]"
      : toast.type === "error"
      ? "border-l-4 border-l-[#B91C1C]"
      : "border-l-4 border-l-[#B45309]";

  const icon =
    toast.type === "success" ? (
      <div className="w-6 h-6 rounded-full bg-[#172B25] text-[#52B79B] flex items-center justify-center shrink-0">
        <CheckIcon className="w-3.5 h-3.5" />
      </div>
    ) : toast.type === "error" ? (
      <div className="w-6 h-6 rounded-full bg-[#2C1618] text-[#F87171] flex items-center justify-center shrink-0">
        <AlertCircleIcon className="w-3.5 h-3.5" />
      </div>
    ) : (
      <div className="w-6 h-6 rounded-full bg-[#2B2113] text-[#FBBF24] flex items-center justify-center shrink-0">
        <AlertCircleIcon className="w-3.5 h-3.5" />
      </div>
    );

  return (
    <div
      role="status"
      className={`pointer-events-auto flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#131720] border border-white/[0.08] shadow-lg transition-[opacity,transform] duration-150 ${accentBar}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {icon}
        <p className="text-xs font-medium leading-relaxed text-[#F3F2EE] break-words">
          {toast.message}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="p-1.5 rounded-md text-[#8D8A82] hover:text-[#F3F2EE] hover:bg-[#202736] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B]"
      >
        <CloseIcon className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
