import type { ReactNode } from "react";
import { VERDICT_WORDING, type AnalysisResult } from "@/lib/analysis";
import type { Readiness } from "@/lib/evidence/schema";
import { formatP, formatSigned, perDecade } from "@/lib/explore/format";
import { Card } from "@/components/ui/Card";

/** Trend rate | Significance | Coverage. Meaning is always in the text, never colour alone. */
export function StatCards({
  result,
  units,
  gridCellCount,
  readiness,
}: {
  result: AnalysisResult;
  units: string;
  gridCellCount?: number;
  readiness: Readiness;
}) {
  const tested = result.status === "ok" && result.slopePerYear !== undefined && result.pValue !== undefined;
  const wording = VERDICT_WORDING[result.verdict];
  const direction = result.verdict === "significant_increase" ? "up" : result.verdict === "significant_decrease" ? "down" : "flat";

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <StatCard icon={<TrendIcon direction={tested && result.slopePerYear! < 0 ? "down" : "up"} />} title="Trend rate">
        {tested ? (
          <>
            <p className="font-mono text-2xl font-medium tracking-tight">
              {formatSigned(perDecade(result.slopePerYear!))}
              <span className="ml-1.5 font-sans text-sm font-normal text-muted">{units} / decade</span>
            </p>
            {result.slopeCI95 && (
              <p className="mt-1 text-sm text-muted">
                95% CI <span className="font-mono">{formatSigned(perDecade(result.slopeCI95[0]))}</span> to{" "}
                <span className="font-mono">{formatSigned(perDecade(result.slopeCI95[1]))}</span>
              </p>
            )}
            {result.changePercentOfMean !== undefined && (
              <p className="mt-1 text-sm text-muted">
                ≈ <span className="font-mono">{formatSigned(result.changePercentOfMean, 0)}%</span> of the mean over the period
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted">No rate: {result.reason}</p>
        )}
      </StatCard>

      <StatCard icon={<ShieldIcon />} title="Significance">
        <p className="flex items-center gap-2 text-xl font-bold">
          <span aria-hidden="true" className="font-mono text-base text-muted">
            {direction === "up" ? "▲" : direction === "down" ? "▼" : "◆"}
          </span>
          {wording.label}
        </p>
        {tested && <p className="mt-1 font-mono text-sm text-muted">{formatP(result.pValue!)} · Mann–Kendall (TFPW)</p>}
        <p className="mt-1 text-sm text-muted">{wording.summary}</p>
      </StatCard>

      <StatCard icon={<DatabaseIcon />} title="Data coverage">
        <p className="font-mono text-2xl font-medium tracking-tight">
          {result.coverage.valid}
          <span className="text-muted"> / {result.coverage.expected}</span>
          <span className="ml-1.5 font-sans text-sm font-normal text-muted">months valid</span>
        </p>
        <p className="mt-1 text-sm text-muted">
          <span className="font-mono">{result.coverage.missing}</span> missing (excluded, never filled)
          {gridCellCount !== undefined && (
            <>
              {" "}· <span className="font-mono">{gridCellCount}</span> grid cells
            </>
          )}
        </p>
        {readiness === "limited" && (
          <p className="mt-2 flex items-center gap-1.5 text-sm">
            <span aria-hidden="true" className="size-2 rounded-full bg-warn" /> Limited coverage
          </p>
        )}
      </StatCard>
    </div>
  );
}

function StatCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card className="!p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-tint text-selected">{icon}</span>
        <h3 className="font-bold">{title}</h3>
      </div>
      <div className="mt-4">{children}</div>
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
