/**
 * Variable colours, shared by the landing headline and the variable folder so
 * they never drift apart (CLAUDE.md section 5).
 *
 * - `textClass`: the `var-*` token as text (≥ 3:1 on white, large text/icons).
 * - `fill`: solid card fill behind white text (≥ 4.5:1, small text). Moisture
 *   and Temperature are darkened because #0F8B8D (4.12:1) and #FE6237 (2.99:1) fail.
 * - `tint`: light fill behind black text (Coming soon hover).
 * - `wash`: very light fill for resting mobile cards.
 * Both contrast rules are enforced in tests/discover/discover.test.ts.
 */
export interface VariableColor {
  textClass: string;
  fill: string;
  tint: string;
  wash: string;
}

/** Literal class names so Tailwind generates them. */
export const VARIABLE_COLORS: Record<string, VariableColor> = {
  precipitation: { textClass: "text-var-rain", fill: "#4164FF", tint: "#E3E9FF", wash: "#F4F6FF" },
  haze: { textClass: "text-var-haze", fill: "#6B7280", tint: "#ECEDF0", wash: "#F6F7F8" },
  "soil-moisture": { textClass: "text-var-moisture", fill: "#0D7F81", tint: "#DCEFEF", wash: "#F1F8F8" },
  "air-temperature": { textClass: "text-var-heat", fill: "#CC4317", tint: "#FFE4DA", wash: "#FFF5F1" },
};

const FALLBACK: VariableColor = { textClass: "text-ink", fill: "#000000", tint: "#F4F5F7", wash: "#FBFCFD" };

export function variableColor(id: string): VariableColor {
  return VARIABLE_COLORS[id] ?? FALLBACK;
}
