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
    <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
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

  const borderClass =
    toast.type === "success"
      ? "border-[#22C55E]/40"
      : toast.type === "error"
      ? "border-[#EF4444]/40"
      : "border-[#5E6AD2]/40";

  const icon =
    toast.type === "success" ? (
      <div className="w-5 h-5 rounded-full bg-[#22C55E]/10 flex items-center justify-center shrink-0">
        <CheckIcon className="w-3.5 h-3.5 text-[#22C55E]" />
      </div>
    ) : toast.type === "error" ? (
      <div className="w-5 h-5 rounded-full bg-[#EF4444]/10 flex items-center justify-center shrink-0">
        <AlertCircleIcon className="w-3.5 h-3.5 text-[#EF4444]" />
      </div>
    ) : (
      <div className="w-5 h-5 rounded-full bg-[#5E6AD2]/10 flex items-center justify-center shrink-0">
        <AlertCircleIcon className="w-3.5 h-3.5 text-[#7C86E0]" />
      </div>
    );

  return (
    <div
      className={`pointer-events-auto flex items-start justify-between gap-3 p-4 rounded-xl bg-[#111319] border shadow-2xl backdrop-blur-md transition-all animate-in slide-in-from-bottom-2 ${borderClass}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        {icon}
        <p className="text-xs font-medium leading-relaxed text-[#F3F4F6] break-words">
          {toast.message}
        </p>
      </div>
      <button
        onClick={() => onDismiss(toast.id)}
        className="p-1 rounded-md text-[#6B7280] hover:text-white hover:bg-[#181B24] transition shrink-0"
      >
        <CloseIcon className="w-4 h-4" />
      </button>
    </div>
  );
}
