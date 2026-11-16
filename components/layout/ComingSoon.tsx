"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Seconds before the page returns to the landing page on its own. */
const REDIRECT_SECONDS = 5;

/**
 * Shown instead of an error: unknown URLs, combinations without verified data,
 * and unexpected failures. Counts down, then goes to the landing page.
 */
export function ComingSoon() {
  const router = useRouter();
  const [left, setLeft] = useState(REDIRECT_SECONDS);

  useEffect(() => {
    if (left <= 0) {
      router.replace("/");
      return;
    }
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left, router]);

  return (
    <section className="mx-auto flex max-w-xl flex-col items-center py-16 text-center">
      <span className="rounded-full bg-wash px-3 py-1 text-xs font-medium uppercase tracking-wider text-muted">Coming soon</span>
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">This part of Radar is on its way</h1>
      <p className="mt-4 text-muted">We are still building this page. You will be taken to the home page shortly.</p>
      <p className="mt-2 text-sm text-muted" aria-hidden="true">
        Redirecting in <span className="font-mono text-ink">{Math.max(left, 0)}</span> s
      </p>
      <Link href="/" className="mt-8 rounded-full bg-ink px-6 py-3 text-sm font-medium text-white transition-transform hover:-translate-y-0.5">
        Go to the home page now
      </Link>
    </section>
  );
}
