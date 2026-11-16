import type { ReactNode } from "react";
import type { AnalysisResult } from "@/lib/analysis";
import type { Readiness } from "@/lib/evidence/schema";
import { MIN_VALID_MONTHS } from "@/lib/analysis";
import { coverageSentence, formatP, formatSigned, perDecade, rateSentence, significanceSentence, VERDICT_PLAIN, unitDigits } from "@/lib/explore/format";
import { Card } from "@/components/ui/Card";
import type { VariableColor } from "@/components/variable/variableColors";

/**
 * How fast | Is it real | How complete. Each card: the number, one plain
 * sentence built from the computed values, then the method in small grey text.
 * Meaning is always in the text, never colour alone.
 */
export function StatCards({
  result,
  units,
  gridCellCount,
  cellWord = "grid cells",
  readiness,
  limitedReason,
  validMonthRule,
  lowCoverage = 0,
  color,
  headingClassName = "font-bold",
}: {
  result: AnalysisResult;
  units: string;
  gridCellCount?: number;
  /** "grid cells" or "pixels", from the product's resolution. */
  cellWord?: string;
  readiness: Readiness;
  /** Why the region is Limited (from the catalogue). Absent: a generic small-state wording. */
  limitedReason?: string;
  /** When a month counts (from the product). Absent: the rainfall 80%-of-area rule. */
  validMonthRule?: string;
  /** Months in the period with a value but under 80% spatial coverage. */
  lowCoverage?: number;
  color: Pick<VariableColor, "fill" | "tint">;
  headingClassName?: string;
}) {
  const tested = result.status === "ok" && result.slopePerYear !== undefined && result.pValue !== undefined;
  const verdict = VERDICT_PLAIN[result.verdict];
  const card = { color, headingClassName };

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <StatCard {...card} icon={<TrendIcon direction={tested && result.slopePerYear! < 0 ? "down" : "up"} />} title="How fast is it changing?" value={
        tested ? (
          <p className="font-mono text-2xl font-medium tracking-tight">
            {formatSigned(perDecade(result.slopePerYear!), unitDigits(units))}
            <span className="ml-1.5 font-sans text-sm font-normal text-muted">{units} per decade</span>
          </p>
        ) : (
          <p className="text-sm text-muted">Not estimated: a rate needs at least {MIN_VALID_MONTHS / 12} years of valid months.</p>
        )
      }>
        {tested && (
          <>
            <p className="mt-2 text-sm">{rateSentence(result, units)}</p>
            <Method>
              Sen&apos;s slope on deseasonalized anomalies
              {result.slopeCI95 && (
                <>
                  {" "}· 95% CI <span className="font-mono">{formatSigned(perDecade(result.slopeCI95[0]), unitDigits(units))}</span> to{" "}
                  <span className="font-mono">{formatSigned(perDecade(result.slopeCI95[1]), unitDigits(units))}</span>
                </>
              )}
            </Method>
          </>
        )}
      </StatCard>

      <StatCard {...card} icon={<ShieldIcon />} title="Is the change real?" value={
        <p className="text-xl font-bold">{verdict.label}</p>
      }>
        {verdict.note && <p className="mt-1 text-sm text-muted">{verdict.note}</p>}
        <p className="mt-2 text-sm">{tested ? significanceSentence(result) : result.reason}</p>
        {tested && (
          <Method>
            Mann–Kendall test with trend-free prewhitening (TFPW) · <span className="font-mono">{formatP(result.pValue!)}</span>
          </Method>
        )}
      </StatCard>

      <StatCard {...card} icon={<DatabaseIcon />} title="How complete is the data?" value={
        <p className="font-mono text-2xl font-medium tracking-tight">
          {result.coverage.valid}
          <span className="text-muted"> / {result.coverage.expected}</span>
          <span className="ml-1.5 font-sans text-sm font-normal text-muted">{validMonthRule ? "months with data" : ""}</span>
        </p>
      }>
        <p className="mt-2 text-sm">
          {validMonthRule ? coverageSentence(result.coverage).replace("valid data", "a value") : coverageSentence(result.coverage)}
        </p>
        {lowCoverage > 0 && (
          <p className="mt-2 flex items-start gap-1.5 text-sm">
            <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-warn" />
            <span>
              Low coverage: in <span className="font-mono">{lowCoverage}</span> of these months, retrievals covered less than 80% of the state.
              Read those months with caution.
            </span>
          </p>
        )}
        {readiness === "limited" && (
          <p className="mt-2 flex items-start gap-1.5 text-sm">
            <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-warn" />
            <span>Limited: {limitedReason ?? "a small state, so few satellite grid cells"}</span>
          </p>
        )}
        <Method>
          {validMonthRule ?? <>A month counts if at least 80% of the state&apos;s area has data</>}
          {gridCellCount !== undefined && (
            <>
              {" "}· <span className="font-mono">{gridCellCount.toLocaleString("en")}</span> {cellWord}
            </>
          )}
        </Method>
      </StatCard>
    </div>
  );
}

function Method({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-xs text-muted">{children}</p>;
}

function StatCard({
  icon,
  title,
  color,
  headingClassName,
  value,
  children,
}: {
  icon: ReactNode;
  title: string;
  color: Pick<VariableColor, "fill" | "tint">;
  headingClassName: string;
  value: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="min-w-0 !p-5">
      <h3 className={`${headingClassName} text-xl leading-snug`}>{title}</h3>
      <div className="mt-4 flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg" style={{ background: color.tint, color: color.fill }}>
          {icon}
        </span>
        <div className="min-w-0 flex-1 break-words">{value}</div>
      </div>
      {children}
    </Card>
  );
}

const iconProps = { className: "size-5", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

function TrendIcon({ direction }: { direction: "up" | "down" }) {
  return <svg {...iconProps}>{direction === "up" ? <path d="M3 17l6-6 4 4 8-8M15 7h6v6" /> : <path d="M3 7l6 6 4-4 8 8M15 17h6v-6" />}</svg>;
}
function ShieldIcon() {
  return <svg {...iconProps}><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3Z" /></svg>;
}
function DatabaseIcon() {
  return <svg {...iconProps}><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" /></svg>;
}
