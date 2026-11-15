/**
 * The image a share dialog previews and downloads: the file name, a text
 * alternative, and how to draw it. Built when the dialog opens, so it carries
 * the page's current URL and the current result (browser only).
 */
import { buildComparisonCard, type ComparisonCardInput } from "./comparisonCard";
import { renderComparisonCard } from "./drawComparisonCard";
import { renderSummaryCard } from "./drawSummaryCard";
import { buildSummaryCard, type SummaryCardInput } from "./summaryCard";

export interface ShareImage {
  fileName: string;
  alt: string;
  render: () => Promise<Blob>;
}

export function investigationImage(input: Omit<SummaryCardInput, "url">, accent: string, url: string): ShareImage {
  const model = buildSummaryCard({ ...input, url });
  return {
    fileName: model.fileName,
    alt: `Summary image preview: ${model.title.variable}${model.title.rest}, ${model.periodLabel}, ${model.verdict.label}.`,
    render: () => renderSummaryCard(model, accent),
  };
}

export function comparisonImage(input: Omit<ComparisonCardInput, "url">, accent: string, url: string): ShareImage {
  const model = buildComparisonCard({ ...input, url });
  const [a, b] = model.sides;
  return {
    fileName: model.fileName,
    alt: `Comparison image preview: ${model.title.variable}${model.title.rest}, ${model.periodLabel}. Difference test: ${model.verdict.label}. ${a.name}: ${a.rate ? `${a.rate} per decade` : "no rate"}, ${a.verdict}. ${b.name}: ${b.rate ? `${b.rate} per decade` : "no rate"}, ${b.verdict}.`,
    render: () => renderComparisonCard(model, accent),
  };
}
