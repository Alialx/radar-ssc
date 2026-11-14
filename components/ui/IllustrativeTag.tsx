/** Small grey tag shown while a page uses synthetic data (CLAUDE.md section 1, rule 1). Never hide it while isFixture is true. */
export function IllustrativeTag({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex rounded-full bg-wash px-2.5 py-0.5 text-xs font-medium text-muted ${className}`}>
      Illustrative preview
      <span className="sr-only">: synthetic data, not real measurements</span>
    </span>
  );
}
