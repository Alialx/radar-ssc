import Link from "next/link";
import type { ContextMatch } from "@/lib/context";
import { Card } from "@/components/ui/Card";

export interface NextAction {
  id: string;
  label: string;
  href?: string;
  onClick?: () => void;
  icon: "compare" | "calendar";
}

/**
 * Local context & suggested next steps. NASA data stays the primary evidence;
 * Malaysian open data appears only when geography matches, labelled as context.
 * Actions are computed by code (CLAUDE.md screen 7), never by the AI.
 */
export function ContextPanel({ matches, actions, regionName }: { matches: ContextMatch[]; actions: NextAction[]; regionName: string }) {
  return (
    <Card>
      <h2 className="text-lg font-bold">Local context &amp; next steps</h2>
      <p className="mt-1 text-sm text-muted">
        NASA data remains the primary evidence. Malaysian open data is optional context, shown only when it covers {regionName} at state level.
      </p>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:divide-x lg:divide-line">
        <div className="space-y-3">
          <h3 className="text-sm font-medium">Context datasets</h3>
          {matches.length === 0 ? (
            <p className="rounded-[var(--radius-control)] border border-dashed border-line-strong p-4 text-sm text-muted">
              No approved Malaysian context dataset covers this variable and region.
            </p>
          ) : (
            <ul className="space-y-3">
              {matches.map(({ dataset, overlap }) => (
                <li key={dataset.id} className="flex gap-4 rounded-[var(--radius-control)] border border-line p-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-wash text-muted" aria-hidden="true">
                    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <ellipse cx="12" cy="6" rx="7" ry="3" />
                      <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
                    </svg>
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium">{dataset.title}</p>
                    <p className="text-xs text-muted">
                      data.gov.my · {dataset.geography} · {dataset.cadence} ·{" "}
                      <span className="font-mono">
                        {dataset.coverage.start}–{dataset.coverage.end}
                      </span>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-wash px-2.5 py-1 text-muted">Context only · not NASA data</span>
                      <span className="rounded-full bg-wash px-2.5 py-1 text-muted">
                        {overlap ? (
                          <>
                            Overlap <span className="font-mono">{overlap.start}–{overlap.end}</span>
                          </>
                        ) : (
                          "No overlap with this period"
                        )}
                      </span>
                      <span className="rounded-full bg-wash px-2.5 py-1 text-muted">Metadata only · values not loaded yet</span>
                    </div>
                    <p className="mt-2 text-sm text-muted">{dataset.caveats[0]}</p>
                    <a href={dataset.pageUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs underline underline-offset-2 hover:text-selected">
                      Dataset details on data.gov.my ({dataset.licence})
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-3 lg:pl-6">
          <h3 className="text-sm font-medium">Suggested next steps</h3>
          {actions.length === 0 ? (
            <p className="text-sm text-muted">No verified follow-up is available for this selection.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {actions.map((action) => (
                <li key={action.id}>
                  {action.href ? (
                    <Link href={action.href} className={chip}>
                      <ActionIcon icon={action.icon} />
                      {action.label}
                    </Link>
                  ) : (
                    <button type="button" onClick={action.onClick} className={chip}>
                      <ActionIcon icon={action.icon} />
                      {action.label}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="flex gap-2 text-xs text-muted">
            <span aria-hidden="true">ⓘ</span>
            Suggestions appear only when matching data is verified. A shared trend between two series does not show that one causes the other.
          </p>
        </div>
      </div>
    </Card>
  );
}

const chip =
  "inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-sm transition-colors hover:border-selected hover:text-selected";

function ActionIcon({ icon }: { icon: NextAction["icon"] }) {
  const props = { className: "size-4", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", "aria-hidden": true } as const;
  if (icon === "calendar") return <svg {...props}><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>;
  return <svg {...props}><path d="M3 12c2.5-4 5.5-4 9 0s6.5 4 9 0" /></svg>;
}
