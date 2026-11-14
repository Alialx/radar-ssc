import type { ReactNode } from "react";

export function PageTitle({ title, subtitle, aside }: { title: string; subtitle?: string; aside?: ReactNode }) {
  return (
    <div className="mb-6 lg:mb-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        {aside}
      </div>
      {subtitle && <p className="mt-2 text-base text-muted sm:text-lg">{subtitle}</p>}
    </div>
  );
}
