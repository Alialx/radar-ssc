"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/explore", label: "Explore", match: (p: string) => p.startsWith("/explore") || p.startsWith("/compare") },
  { href: "/methods", label: "Methods", match: (p: string) => p.startsWith("/methods") },
  { href: "/about", label: "About", match: (p: string) => p.startsWith("/about") },
];

/** Static links; `pathname` is null in the prerendered fallback (no active state yet). */
export function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Main" className="flex h-full items-stretch gap-5">
      {LINKS.map(({ href, label, match }) => {
        const active = pathname !== null && match(pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center border-b-2 text-sm transition-colors ${
              active ? "border-selected font-medium text-selected" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function HeaderNav() {
  return <NavLinks pathname={usePathname()} />;
}
