"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useId, useState } from "react";
import { useFormStatus } from "react-dom";
import { authenticate, signInWithGoogle, type AuthFormState } from "@/lib/auth/actions";
import { safeNextPath } from "@/lib/auth/redirect";
import { Button } from "@/components/ui/Button";

type Mode = "sign-in" | "sign-up";

const OAUTH_ERRORS: Record<string, string> = {
  oauth: "Google sign-in didn't complete. Please try again.",
  cancelled: "Google sign-in was cancelled.",
  not_configured: "Accounts are not set up on this deployment.",
};

export function SignInForm() {
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const oauthError = OAUTH_ERRORS[params.get("error") ?? ""];
  const [mode, setMode] = useState<Mode>("sign-in");
  const [state, action, pending] = useActionState<AuthFormState, FormData>(authenticate, {});
  const ids = { email: useId(), password: useId(), error: useId() };

  return (
    <div>
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <GoogleButton />
      </form>
      {oauthError && (
        <p role="alert" className="mt-3 flex gap-2 rounded-[var(--radius-control)] border border-warn bg-surface p-3 text-sm">
          <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-warn" />
          {oauthError}
        </p>
      )}

      <div className="my-6 flex items-center gap-3 text-xs text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        or with email
        <span className="h-px flex-1 bg-line" />
      </div>

      <div role="tablist" aria-label="Account" className="flex gap-1 rounded-full bg-wash p-1">
        {(["sign-in", "sign-up"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`flex-1 rounded-full px-3 py-1.5 text-sm transition-colors ${mode === m ? "bg-surface font-medium shadow-sm" : "text-muted hover:text-ink"}`}
          >
            {m === "sign-in" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>

      <form action={action} className="mt-6 space-y-4" aria-describedby={state.error ? ids.error : undefined}>
        <input type="hidden" name="mode" value={mode} />
        <input type="hidden" name="next" value={next} />
        <div>
          <label htmlFor={ids.email} className="text-sm font-medium">
            Email
          </label>
          <input
            id={ids.email}
            name="email"
            type="email"
            required
            autoComplete="email"
            defaultValue={state.email}
            className="mt-1 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label htmlFor={ids.password} className="text-sm font-medium">
            Password
          </label>
          <input
            id={ids.password}
            name="password"
            type="password"
            required
            minLength={8}
            maxLength={72}
            autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
            className="mt-1 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-sm"
          />
          {mode === "sign-up" && <p className="mt-1 text-xs text-muted">At least 8 characters. No confirmation email is sent.</p>}
        </div>

        {state.error && (
          <p id={ids.error} role="alert" className="flex gap-2 rounded-[var(--radius-control)] border border-warn bg-surface p-3 text-sm">
            <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-warn" />
            {state.error}
          </p>
        )}

        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
        </Button>
      </form>
    </div>
  );
}

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center justify-center gap-3 rounded-[var(--radius-control)] border border-line-strong bg-surface px-5 py-3 text-sm font-medium transition-colors hover:bg-wash disabled:opacity-60"
    >
      {/* Google "G" mark, official brand colours. */}
      <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      {pending ? "Redirecting to Google…" : "Continue with Google"}
    </button>
  );
}
