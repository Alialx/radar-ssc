"use client";

/**
 * Share modal for an analysis or comparison: a preview of the summary image (the
 * exact PNG that downloads) and two choices, "Share to Community" (an
 * explicit, confirmed publishing step that needs an account) and "Download
 * summary image" (works for guests). Native <dialog>: focus is trapped while
 * open, Escape and the backdrop close it, and focus returns to the trigger.
 */
import { Check, Download, Link2, Loader2, Users, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import { publishToCommunity, removeCommunityPost } from "@/lib/community/actions";
import { PUBLISH_NOTICE } from "@/lib/community/schema";
import type { Period } from "@/lib/evidence/schema";
import type { ShareImage } from "@/lib/share/images";

export interface ShareDialogProps {
  open: boolean;
  onClose: () => void;
  /** The summary image to preview and download (built when the dialog opens). */
  image: ShareImage;
  variableId: string;
  regionId: string;
  /** Second region: this is a comparison. */
  compareRegionId?: string;
  period: Period;
  defaultTitle: string;
  /** False when accounts (Supabase) are not configured on this deployment. */
  communityEnabled: boolean;
}

type ImageState = { status: "loading" } | { status: "ready"; url: string; blob: Blob } | { status: "error"; message: string };
type Step = "choose" | "confirm" | "published";

export function ShareDialog(props: ShareDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const { open, onClose } = props;
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(56rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-1.5rem)] overflow-y-auto overflow-x-hidden rounded-[1.75rem] border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/40 backdrop:backdrop-blur-[2px]"
    >
      {open && <ShareBody {...props} titleId={titleId} />}
    </dialog>
  );
}

function ShareBody({ image: source, variableId, regionId, compareRegionId, period, defaultTitle, communityEnabled, onClose, titleId }: ShareDialogProps & { titleId: string }) {
  const noun = compareRegionId ? "comparison" : "investigation";
  const [image, setImage] = useState<ImageState>({ status: "loading" });
  const [step, setStep] = useState<Step>("choose");
  const [title, setTitle] = useState(defaultTitle);
  const [message, setMessage] = useState<{ tone: "info" | "error"; text: string; signIn?: boolean } | null>(null);
  const [postId, setPostId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ids = { notice: useId(), title: useId() };

  // Render the card once per open; revoke the object URL on close.
  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    source
      .render()
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setImage({ status: "ready", url, blob });
      })
      .catch((error: unknown) => !cancelled && setImage({ status: "error", message: error instanceof Error ? error.message : "Could not create the image." }));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [source]);

  const download = useCallback(() => {
    if (image.status !== "ready") return;
    const a = document.createElement("a");
    a.href = image.url;
    a.download = source.fileName;
    document.body.append(a);
    a.click();
    a.remove();
    setMessage({ tone: "info", text: `Saved ${source.fileName} to your downloads.` });
  }, [image, source.fileName]);

  const publish = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await publishToCommunity({ variableId, regionId, compareRegionId, from: period.start, to: period.end, title, confirmed: true });
      if (result.ok) {
        setPostId(result.postId);
        setStep("published");
        setMessage({ tone: "info", text: result.alreadyShared ? `You had already shared this ${noun}.` : "Shared to the Community page." });
        return;
      }
      setMessage({ tone: "error", text: result.message, signIn: result.error === "signin_required" });
    });

  const unpublish = () =>
    startTransition(async () => {
      if (!postId) return;
      const result = await removeCommunityPost(postId);
      if (result.ok) {
        setPostId(null);
        setStep("choose");
        setMessage({ tone: "info", text: "Removed from the Community page." });
      } else {
        setMessage({ tone: "error", text: result.message ?? "Could not remove it." });
      }
    });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage({ tone: "info", text: `Link to this ${compareRegionId ? "comparison" : "analysis"} copied.` });
    } catch {
      setMessage({ tone: "error", text: "Could not copy. Copy the address from your browser instead." });
    }
  };

  const signInHref = typeof window === "undefined" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-4 top-4 z-10 rounded-full p-2 text-muted transition-colors hover:bg-wash hover:text-ink"
      >
        <X className="size-5" aria-hidden="true" />
      </button>

      <div className="grid gap-6 px-5 pb-5 pt-16 sm:p-8 md:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] md:items-start">
        {/* Preview: the generated PNG itself. */}
        <figure className="m-0 mx-auto w-full max-w-[17rem] md:max-w-none">
          <div className="overflow-hidden rounded-2xl border border-line bg-wash shadow-sm" style={{ aspectRatio: "1200 / 1500" }}>
            {image.status === "ready" ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local blob: URL, not an optimisable asset
              <img src={image.url} alt={source.alt} className="block size-full" />
            ) : image.status === "loading" ? (
              <div className="flex size-full items-center justify-center gap-2 text-sm text-muted">
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Creating preview…
              </div>
            ) : (
              <p className="flex size-full items-center justify-center p-4 text-center text-sm text-muted">{image.message}</p>
            )}
          </div>
          <figcaption className="mt-2 text-center text-xs text-muted">Preview of the downloadable image · 1200 × 1500 PNG</figcaption>
        </figure>

        <div className="min-w-0 text-center md:pt-2 md:text-left">
          <h2 id={titleId} className="font-display text-2xl font-bold tracking-tight">
            Share this {noun}
          </h2>
          <p className="mt-2 text-sm text-muted">
            Post it to Radar&apos;s Community page, or download a summary image. Numbers come from the analysis on this page.
          </p>

          {step === "choose" && (
            <div className="mt-6 space-y-3">
              <Option
                icon={<Users className="size-5" aria-hidden="true" />}
                title="Share to Community"
                body={
                  communityEnabled
                    ? `Publish this ${noun} for other Radar users to explore. You will confirm first.`
                    : "Community sharing is not set up on this deployment."
                }
                onClick={() => {
                  setMessage(null);
                  setStep("confirm");
                }}
                disabled={!communityEnabled}
                autoFocus
              />
              <Option
                icon={image.status === "loading" ? <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Download className="size-5" aria-hidden="true" />}
                title="Download summary image"
                body={image.status === "error" ? "The image could not be created in this browser." : `Save the card shown here as ${source.fileName}.`}
                onClick={download}
                disabled={image.status !== "ready"}
              />
            </div>
          )}

          {step === "confirm" && (
            <form
              className="mt-6 space-y-4 rounded-2xl border border-line p-4 text-left sm:p-5"
              onSubmit={(e) => {
                e.preventDefault();
                publish();
              }}
            >
              <p className="font-medium">Share to Community?</p>
              <p id={ids.notice} className="text-sm text-muted">
                {PUBLISH_NOTICE}
              </p>
              <div>
                <label htmlFor={ids.title} className="text-xs text-muted">
                  Title shown on the Community page
                </label>
                <input
                  id={ids.title}
                  value={title}
                  maxLength={120}
                  required
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-[var(--radius-control)] border border-line-strong px-3 py-2 text-sm"
                  autoFocus
                />
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setStep("choose")} className="rounded-full border border-line-strong px-5 py-2.5 text-sm font-medium hover:bg-wash">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pending}
                  aria-describedby={ids.notice}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60"
                >
                  {pending && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                  {pending ? "Publishing…" : "Publish to Community"}
                </button>
              </div>
            </form>
          )}

          {step === "published" && (
            <div className="mt-6 space-y-3 rounded-2xl border border-line p-4 text-left sm:p-5">
              <p className="flex items-center gap-2 font-medium">
                <Check className="size-5" aria-hidden="true" /> Visible on the Community page
              </p>
              <p className="text-sm text-muted">Your saved investigations are unchanged. You can remove this post at any time.</p>
              <div className="flex flex-wrap gap-2">
                <Link href="/community" className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white">
                  View Community
                </Link>
                <button type="button" onClick={unpublish} disabled={pending} className="rounded-full border border-line-strong px-5 py-2.5 text-sm font-medium hover:bg-wash disabled:opacity-60">
                  {pending ? "Removing…" : "Remove from Community"}
                </button>
              </div>
            </div>
          )}

          <p role="status" aria-live="polite" className={`mt-4 min-h-5 text-sm ${message?.tone === "error" ? "text-ink" : "text-muted"}`}>
            {message?.tone === "error" && <span aria-hidden="true" className="mr-1.5 inline-block size-2 rounded-full bg-warn align-middle" />}
            {message?.text}{" "}
            {message?.signIn && (
              <Link href={signInHref} className="font-medium text-ink underline underline-offset-2">
                Sign in
              </Link>
            )}
          </p>

          <button type="button" onClick={copyLink} className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted underline-offset-2 hover:text-ink hover:underline">
            <Link2 className="size-4" aria-hidden="true" /> Copy link to this {compareRegionId ? "comparison" : "analysis"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Option({
  icon,
  title,
  body,
  onClick,
  disabled,
  autoFocus,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  onClick: () => void;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      autoFocus={autoFocus}
      className="flex w-full items-center gap-4 rounded-2xl border border-line bg-surface p-4 text-left transition-colors hover:border-ink disabled:cursor-not-allowed disabled:bg-wash disabled:hover:border-line"
    >
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${disabled ? "bg-line text-muted" : "bg-ink text-white"}`}>{icon}</span>
      <span className="min-w-0">
        <span className={`block font-medium ${disabled ? "text-muted" : ""}`}>{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{body}</span>
      </span>
    </button>
  );
}
