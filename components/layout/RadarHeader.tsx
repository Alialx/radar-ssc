import Link from "next/link";
import { Suspense } from "react";
import { AccountNav } from "@/components/account/AccountNav";
import { HeaderNav, NavLinks } from "./HeaderNav";

/** Radar mark from app/radar-svg.svg (petals only; the white tile is dropped so it inherits text colour). */
export function RadarLogo({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="160 160 760 760" className={className} aria-hidden="true" fill="currentColor">
      <path d="M448.1,168.9c74.69-7.01,61.25,65.46,40.84,111.95-36.73,83.67-182.98,234.31-281.86,218.54-27.27-4.35-34.55-38.13-31.45-61.54,13.11-99.05,172.15-259.53,272.47-268.95Z" />
      <path d="M204.21,581.5c69.81-15.75,175.82,71.53,219.28,121.06,33.74,38.45,94.94,125.56,79.62,177.87-10.78,36.81-46.55,34.2-77.23,26.15-93.59-24.55-222.17-154.32-246.03-247.99-6.4-25.13-9.06-69.54,24.36-77.08Z" />
      <path d="M837.13,581.67c59.54-8.14,77.39,21.93,63.38,76.91-23.84,93.53-152.61,223.49-246.03,247.99-103.04,27.03-86.87-62.99-53.97-125.03,37.83-71.35,154.5-188.66,236.62-199.88Z" />
      <path d="M808.9,278.24c36.19,37.62,77.21,89.87,90.83,140.95,18.71,70.14-14.65,93.51-81.34,74.57-82.08-23.31-195.21-137.26-228.06-215.21-27.24-64.62-23.68-127.8,64.16-104.76,56.09,14.71,114.8,63.26,154.42,104.44Z" />
    </svg>
  );
}

export function RadarHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-4 px-4 sm:gap-6 sm:px-6 lg:px-10">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold tracking-tight">
          <RadarLogo />
          Radar
        </Link>
        <span className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
        <Suspense fallback={<NavLinks pathname={null} />}>
          <HeaderNav />
        </Suspense>
        <div className="ml-auto">
          <Suspense fallback={null}>
            <AccountNav />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
