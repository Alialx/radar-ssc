import type { ReactNode } from "react";

type Tone = "neutral" | "selected" | "warn";

const dot: Record<Tone, string> = {
  neutral: "bg-subtle",
  selected: "bg-selected",
  warn: "bg-warn",
};

/** Small status pill. The text always carries the meaning; the dot is decoration. */
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-wash px-2.5 py-1 text-xs text-muted">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${dot[tone]}`} />
      {children}
    </span>
  );
}
