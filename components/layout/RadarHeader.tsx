import Link from "next/link";
import { Suspense } from "react";
import { HeaderNav, NavLinks } from "./HeaderNav";

export function RadarLogo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M8.2 23.8a11 11 0 1 1 15.6 0" />
      <path d="M11.5 20.5a6.4 6.4 0 1 1 9 0" />
      <circle cx="16" cy="16" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function RadarHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-6 px-4 sm:px-6 lg:px-10">
        <Link href="/" className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight">
          <RadarLogo />
          Radar
        </Link>
        <span className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
        <Suspense fallback={<NavLinks pathname={null} />}>
          <HeaderNav />
        </Suspense>
      </div>
    </header>
  );
}
