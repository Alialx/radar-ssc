"use client";

import { useId, useState, type ReactNode } from "react";

/** Collapsible on mobile, always open from the lg breakpoint up. */
export function MapDrawer({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 text-left font-medium shadow-[var(--shadow-card)] lg:hidden"
      >
        {label}
        <span aria-hidden="true" className={`text-muted transition-transform ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </button>
      <div id={id} className={`${open ? "mt-3 block" : "hidden"} space-y-6 lg:mt-0 lg:block`}>
        {children}
      </div>
    </div>
  );
}
