"use client";

import React, { useEffect, useId } from "react";
import { CloseIcon } from "./icons";

export function ModalShell({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  headerActions,
  maxWidth = "max-w-md",
  zIndex = "z-50",
  closeLabel = "Close dialog",
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: string;
  icon?: React.ReactNode;
  headerActions?: React.ReactNode;
  maxWidth?: string;
  zIndex?: string;
  closeLabel?: string;
  children: React.ReactNode;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndex} flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-[2px] overscroll-contain print:bg-white print:p-0 print:static print:inset-auto`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className={`bg-[#16181C] rounded-xl border border-[#2B2F38] shadow-2xl ${maxWidth} w-full max-h-[90vh] max-h-[90dvh] flex flex-col overflow-hidden text-[#F3F2EE] print:bg-white print:text-black print:border-none print:shadow-none print:max-w-none print:max-h-none print:rounded-none`}
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#2B2F38] bg-[#1E2127] no-print shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="w-9 h-9 rounded-lg bg-[#172B25] text-[#6EE7C3] border border-[#2B4F45] flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h3
                id={titleId}
                className="text-base font-semibold text-[#F3F2EE] tracking-tight truncate"
              >
                {title}
              </h3>
              {subtitle && (
                <p className="text-xs text-[#8D8A82] mt-0.5 leading-snug">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="p-2 rounded-lg text-[#8D8A82] hover:text-[#F3F2EE] hover:bg-[#252931] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#52B79B]"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {children}
      </div>
    </div>
  );
}
