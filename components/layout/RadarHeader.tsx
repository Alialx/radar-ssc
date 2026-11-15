import Link from "next/link";
import { Suspense } from "react";
import { AccountNav } from "@/components/account/AccountNav";
import { HeaderNav, NavLinks } from "./HeaderNav";
import { RADAR_LOGO_PATHS } from "./radarLogoPaths";

/** Radar mark from app/radar-svg.svg (petals only; the white tile is dropped so it inherits text colour). */
export function RadarLogo({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="160 160 760 760" className={className} aria-hidden="true" fill="currentColor">
      {RADAR_LOGO_PATHS.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

export function RadarHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-4 px-4 sm:gap-6 sm:px-6 lg:px-10">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-display text-xl font-bold tracking-tight">
          <RadarLogo />
          Radar
        </Link>
        <span className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
        <Suspense fallback={<NavLinks pathname={null} />}>
          <HeaderNav />
        </Suspense>
        <div className="ml-auto shrink-0">
          <Suspense fallback={null}>
            <AccountNav />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
