import type { ReactNode } from "react";

/**
 * Centred, minimal reading page (About, Methods) in the landing style. The
 * page must set the Inter Tight variable (--font-inter-tight) on an ancestor.
 */
export function InfoPage({ eyebrow, title, intro, children }: { eyebrow: string; title: ReactNode; intro: ReactNode; children: ReactNode }) {
  return (
    <article className="mx-auto flex max-w-2xl flex-col items-center py-8 text-center sm:py-12">
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">{eyebrow}</p>
      <h1 className="mt-3 font-headline text-4xl leading-[1.05] tracking-[-0.04em] sm:text-5xl">{title}</h1>
      <p className="mt-4 text-base text-muted sm:text-lg">{intro}</p>
      <div className="mt-12 w-full space-y-12">{children}</div>
    </article>
  );
}

export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-headline text-2xl tracking-[-0.02em]">{title}</h2>
      <div className="space-y-3 leading-relaxed text-ink/90">{children}</div>
    </section>
  );
}

/** Short centred list of facts: label above value. */
export function FactGrid({ facts }: { facts: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:grid-cols-2">
      {facts.map((f) => (
        <div key={f.label}>
          <dt className="text-xs text-muted">{f.label}</dt>
          <dd className="mt-0.5 text-sm">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
