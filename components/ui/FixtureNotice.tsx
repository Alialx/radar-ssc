/** Visible label for illustrative data (CLAUDE.md section 1, rule 1). Never hide it while isFixture is true. */
export function FixtureNotice({ detail = "no live data loaded" }: { detail?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-warn bg-surface px-3 py-1 text-xs text-ink">
      <span aria-hidden="true" className="flex size-4 items-center justify-center rounded-full bg-warn text-[10px] font-bold">
        i
      </span>
      Illustrative — not real data · {detail}
    </span>
  );
}
