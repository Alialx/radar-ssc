"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { saveInvestigation } from "@/lib/investigations/actions";
import type { Period } from "@/lib/evidence/schema";
import { Button } from "@/components/ui/Button";

/**
 * Save (needs an account) and Copy link (works for guests: the URL already
 * holds variable, region and period). Saving stores only that URL state.
 */
export function InvestigationActions({
  variableId,
  regionId,
  period,
  defaultTitle,
}: {
  variableId: string;
  regionId: string;
  period: Period;
  defaultTitle: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <CopyLinkButton />
      <SaveButton key={`${period.start}:${period.end}`} variableId={variableId} regionId={regionId} period={period} defaultTitle={defaultTitle} />
    </div>
  );
}

function SaveButton({ variableId, regionId, period, defaultTitle }: { variableId: string; regionId: string; period: Period; defaultTitle: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(defaultTitle);
  const [message, setMessage] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const panelRef = useRef<HTMLDivElement>(null);
  const ids = { panel: useId(), title: useId() };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => panelRef.current && !panelRef.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const save = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await saveInvestigation({ variableId, regionId, from: period.start, to: period.end, title });
      if (result.ok) {
        setShareUrl(`${window.location.origin}/i/${result.shareId}`);
        return;
      }
      if (result.error === "signin_required") {
        router.push(`/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return;
      }
      setMessage(result.message);
    });

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={ids.panel}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-wash px-4 py-2.5 text-sm font-medium hover:bg-line"
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6" />
        </svg>
        {shareUrl ? "Saved" : "Save"}
      </button>

      {open && (
        <div
          id={ids.panel}
          role="dialog"
          aria-label="Save investigation"
          className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-xl"
        >
          {shareUrl ? (
            <div className="space-y-3">
              <p className="font-medium">Saved to your investigations</p>
              <label className="block text-xs text-muted" htmlFor={ids.title}>
                Share link (anyone with it can open this analysis)
              </label>
              <input id={ids.title} readOnly value={shareUrl} onFocus={(e) => e.currentTarget.select()} className="w-full rounded-[var(--radius-control)] border border-line-strong bg-wash px-3 py-2 font-mono text-xs" />
              <div className="flex gap-2">
                <Button
                  type="button"
                  className="flex-1 !py-2"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(shareUrl);
                      setMessage("Link copied.");
                    } catch {
                      setMessage("Copy the link above.");
                    }
                  }}
                >
                  Copy share link
                </Button>
                <Link href="/investigations" className="rounded-[var(--radius-control)] border border-line-strong px-3 py-2 text-sm hover:bg-wash">
                  My investigations
                </Link>
              </div>
            </div>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <label className="block text-sm font-medium" htmlFor={ids.title}>
                Title
              </label>
              <input
                id={ids.title}
                value={title}
                maxLength={120}
                required
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-[var(--radius-control)] border border-line-strong px-3 py-2 text-sm"
              />
              <p className="text-xs text-muted">Saves the variable, region and period. Results are recomputed whenever it is opened.</p>
              <Button type="submit" disabled={pending} className="w-full !py-2">
                {pending ? "Saving…" : "Save investigation"}
              </Button>
            </form>
          )}
          <p aria-live="polite" className="mt-2 text-xs text-muted empty:hidden">
            {message}
          </p>
        </div>
      )}
    </div>
  );
}

function CopyLinkButton() {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            setCopied(false);
          }
        }}
        className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-line-strong bg-surface px-4 py-2.5 text-sm font-medium hover:bg-wash"
      >
        {copied ? "Link copied" : "Copy link"}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Link copied to clipboard" : ""}
      </span>
    </>
  );
}
