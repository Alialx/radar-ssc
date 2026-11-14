"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteInvestigation, renameInvestigation } from "@/lib/investigations/actions";
import { formatPeriod } from "@/lib/explore/period";
import type { Period } from "@/lib/evidence/schema";

export interface InvestigationItem {
  shareId: string;
  title: string;
  href: string;
  variableLabel: string;
  regionName: string;
  period: Period;
  createdAt: string;
  /** Why it can no longer be opened (data changed), if so. */
  unavailable?: string;
}

export function InvestigationList({ items }: { items: InvestigationItem[] }) {
  if (items.length === 0) {
    return (
      <p className="rounded-[var(--radius-card)] border border-dashed border-line-strong p-8 text-center text-muted">
        No saved investigations yet. Open an analysis and choose <strong className="font-medium text-ink">Save</strong>.
      </p>
    );
  }
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <InvestigationRow key={item.shareId} item={item} />
      ))}
    </ul>
  );
}

function InvestigationRow({ item }: { item: InvestigationItem }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/i/${item.shareId}`);
      setMessage("Share link copied.");
    } catch {
      setMessage(`Share link: ${window.location.origin}/i/${item.shareId}`);
    }
  };

  return (
    <li className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          {editing ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const result = await renameInvestigation(item.shareId, title);
                  setMessage(result.ok ? "Renamed." : (result.message ?? "Could not rename."));
                  if (result.ok) setEditing(false);
                });
              }}
            >
              <label className="sr-only" htmlFor={`title-${item.shareId}`}>
                Title
              </label>
              <input
                id={`title-${item.shareId}`}
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-[var(--radius-control)] border border-line-strong px-3 py-1.5 text-sm"
                autoFocus
              />
              <button type="submit" disabled={pending} className="rounded-[var(--radius-control)] bg-ink px-3 text-sm text-white">
                Save
              </button>
            </form>
          ) : item.unavailable ? (
            <p className="font-medium">{item.title}</p>
          ) : (
            <Link href={item.href} className="font-medium hover:text-selected">
              {item.title}
            </Link>
          )}
          <p className="mt-1 text-sm text-muted">
            {item.variableLabel} · {item.regionName} · <span className="font-mono">{formatPeriod(item.period)}</span>
          </p>
          <p className="mt-0.5 text-xs text-muted">Saved {new Date(item.createdAt).toLocaleDateString()}</p>
          {item.unavailable && <p className="mt-2 text-sm">Can no longer be opened: {item.unavailable}</p>}
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <button type="button" onClick={copy} className={action}>
            Copy share link
          </button>
          <button type="button" onClick={() => setEditing((v) => !v)} className={action}>
            {editing ? "Cancel" : "Rename"}
          </button>
          <button
            type="button"
            disabled={pending}
            className={action}
            onClick={() => {
              if (!window.confirm(`Delete “${item.title}”? Its share link will stop working.`)) return;
              startTransition(async () => {
                const result = await deleteInvestigation(item.shareId);
                if (!result.ok) setMessage(result.message ?? "Could not delete.");
              });
            }}
          >
            Delete
          </button>
        </div>
      </div>
      <p aria-live="polite" className="mt-2 text-xs text-muted">
        {message}
      </p>
    </li>
  );
}

const action = "rounded-[var(--radius-control)] border border-line-strong px-3 py-1.5 hover:border-selected hover:text-selected disabled:opacity-50";
