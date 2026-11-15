"use client";

import { useState, useTransition } from "react";
import { InvestigationCard } from "@/components/investigations/InvestigationCard";
import { removeCommunityPost } from "@/lib/community/actions";
import { deleteInvestigation, renameInvestigation } from "@/lib/investigations/actions";
import type { InvestigationSummary } from "@/lib/investigations/summary";

export interface InvestigationItem {
  shareId: string;
  title: string;
  savedLabel: string;
  summary: InvestigationSummary;
}

/** The user's private saved investigations as cards, with rename, private link and delete. */
export function InvestigationList({ items }: { items: InvestigationItem[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.shareId}>
          <SavedCard item={item} />
        </li>
      ))}
    </ul>
  );
}

function SavedCard({ item }: { item: InvestigationItem }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const copy = async () => {
    const url = `${window.location.origin}/i/${item.shareId}`;
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Private link copied. Anyone with it can open this investigation.");
    } catch {
      setMessage(`Private link: ${url}`);
    }
  };

  const heading = editing ? (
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
  ) : (
    item.title
  );

  return (
    <div>
      <InvestigationCard
        summary={item.summary}
        title={heading}
        meta={item.savedLabel}
        badge={<span className="rounded-full bg-wash px-2 py-0.5 text-[11px] text-muted">Private</span>}
        actions={
          <>
            <button type="button" onClick={copy} className={action}>
              Copy link
            </button>
            <button type="button" onClick={() => setEditing((v) => !v)} className={action}>
              {editing ? "Cancel" : "Rename"}
            </button>
            <button
              type="button"
              disabled={pending}
              className={action}
              onClick={() => {
                if (!window.confirm(`Delete “${item.title}”? Its private link will stop working. Community posts are not affected.`)) return;
                startTransition(async () => {
                  const result = await deleteInvestigation(item.shareId);
                  if (!result.ok) setMessage(result.message ?? "Could not delete.");
                });
              }}
            >
              Delete
            </button>
          </>
        }
      />
      <p aria-live="polite" className="mt-1.5 px-1 text-xs text-muted empty:hidden">
        {message}
      </p>
    </div>
  );
}

/** Removes one of the user's own Community posts (server-side owner check). */
export function RemovePostButton({ postId, title }: { postId: string; title: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        disabled={pending}
        className={action}
        onClick={() => {
          if (!window.confirm(`Remove “${title}” from the Community page? Your saved investigations are not affected.`)) return;
          startTransition(async () => {
            const result = await removeCommunityPost(postId);
            if (!result.ok) setMessage(result.message ?? "Could not remove it.");
          });
        }}
      >
        {pending ? "Removing…" : "Remove"}
      </button>
      <span aria-live="polite" className="text-xs text-muted empty:hidden">
        {message}
      </span>
    </>
  );
}

const action = "rounded-full border border-line-strong px-3 py-1.5 text-sm hover:border-ink disabled:opacity-50";
