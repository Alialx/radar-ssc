/**
 * Draws the summary image on a canvas (browser only) and exports it as PNG.
 * The share modal previews this exact blob, and the download saves the same
 * blob, so the preview always matches the file. Uses only the 2D canvas API
 * and the page's own loaded fonts; no library or network request.
 */
import { RADAR_LOGO_PATHS, RADAR_LOGO_VIEWBOX } from "@/components/layout/radarLogoPaths";
import type { SummaryCardModel } from "./summaryCard";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 1500;

export const PAD = 80;
export const INK = "#000000";
export const MUTED = "#5b6472";
export const LINE = "#e7e9ee";
export const WASH = "#f4f5f7";
export const WARN = "#ffb62e";

export interface Fonts {
  sans: string;
  mono: string;
}

/** Families from the next/font CSS variables, so the card uses DM Sans / DM Mono like the app. */
export function pageFonts(): Fonts {
  const style = getComputedStyle(document.documentElement);
  const sans = style.getPropertyValue("--font-dm-sans").trim() || "system-ui, sans-serif";
  const mono = style.getPropertyValue("--font-dm-mono").trim() || "ui-monospace, monospace";
  return { sans: `${sans}, system-ui, sans-serif`, mono: `${mono}, ui-monospace, monospace` };
}

export function renderSummaryCard(model: SummaryCardModel, accent: string): Promise<Blob> {
  return renderCard((ctx, fonts) => drawSummaryCard(ctx, model, accent, fonts));
}

/** Draws a 1200 × 1500 card with the page fonts and exports it as PNG. */
export async function renderCard(draw: (ctx: CanvasRenderingContext2D, fonts: Fonts) => void): Promise<Blob> {
  await document.fonts?.ready;
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  draw(ctx, pageFonts());
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not export the image."))), "image/png"));
}

export function cssFont(fonts: Fonts) {
  return (size: number, weight = 400, family = fonts.sans) => `${weight} ${size}px ${family}`;
}

/** White background, Radar mark and wordmark, and the card label on the right. */
export function drawHeader(ctx: CanvasRenderingContext2D, label: string, fonts: Fonts) {
  const font = cssFont(fonts);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  drawLogo(ctx, PAD, 72, 44);
  ctx.fillStyle = INK;
  ctx.font = font(36, 700);
  ctx.fillText("Radar", PAD + 58, 106);
  ctx.textAlign = "right";
  ctx.fillStyle = MUTED;
  ctx.font = font(24, 500);
  ctx.fillText(label, CARD_WIDTH - PAD, 104);
  ctx.textAlign = "left";
}

/** Title with the variable word in the accent colour; shrinks to fit, then wraps. Returns the last baseline. */
export function drawTitle(ctx: CanvasRenderingContext2D, title: { variable: string; rest: string }, accent: string, y: number, fonts: Fonts): number {
  const font = cssFont(fonts);
  const inner = CARD_WIDTH - PAD * 2;
  let size = 76;
  const titleWidth = () => {
    ctx.font = font(size, 700);
    return ctx.measureText(title.variable + title.rest).width;
  };
  while (size > 52 && titleWidth() > inner) size -= 2;
  ctx.font = font(size, 700);
  ctx.fillStyle = accent;
  ctx.fillText(title.variable, PAD, y);
  const vw = ctx.measureText(title.variable).width;
  ctx.fillStyle = INK;
  return fillWrapped(ctx, title.rest.trimStart(), PAD + vw + ctx.measureText(" ").width, y, inner - vw, size * 1.1, PAD);
}

/** A row of grey stat boxes. Returns the y below them. */
export function drawStatBoxes(ctx: CanvasRenderingContext2D, stats: { label: string; value: string; detail?: string }[], y: number, fonts: Fonts, boxH = 168): number {
  const font = cssFont(fonts);
  const inner = CARD_WIDTH - PAD * 2;
  const gap = 24;
  const boxW = (inner - gap * (stats.length - 1)) / stats.length;
  stats.forEach((stat, i) => {
    const x = PAD + i * (boxW + gap);
    roundRect(ctx, x, y, boxW, boxH, 24);
    ctx.fillStyle = WASH;
    ctx.fill();
    ctx.fillStyle = MUTED;
    ctx.font = font(22, 500);
    ctx.fillText(fitText(ctx, stat.label.toUpperCase(), boxW - 56), x + 28, y + 46);
    ctx.fillStyle = INK;
    let vs = 38;
    ctx.font = font(vs, 500, fonts.mono);
    while (vs > 24 && ctx.measureText(stat.value).width > boxW - 56) ctx.font = font((vs -= 2), 500, fonts.mono);
    ctx.fillText(stat.value, x + 28, y + boxH - 68);
    if (stat.detail) {
      ctx.fillStyle = MUTED;
      let ds = 22;
      ctx.font = font(ds);
      while (ds > 16 && ctx.measureText(stat.detail).width > boxW - 56) ctx.font = font((ds -= 1));
      ctx.fillText(fitText(ctx, stat.detail, boxW - 56), x + 28, y + boxH - 28);
    }
  });
  return y + boxH;
}

const CAVEAT_SIZE = 22;
const CAVEAT_LINE = 30;
const CAVEAT_GAP = 38;

/** Amber-dot caveat lines (wrapped). Returns the y after the last one. */
export function drawCaveats(ctx: CanvasRenderingContext2D, caveats: string[], y: number, fonts: Fonts): number {
  const font = cssFont(fonts);
  for (const caveat of caveats) {
    ctx.fillStyle = WARN;
    ctx.beginPath();
    ctx.arc(PAD + 8, y - 8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = font(CAVEAT_SIZE);
    y = fillWrapped(ctx, caveat, PAD + 28, y, CARD_WIDTH - PAD * 2 - 28, CAVEAT_LINE, PAD + 28) + CAVEAT_GAP;
  }
  return y;
}

/** Height drawCaveats will take, measured with the same font and wrapping. */
export function caveatsHeight(ctx: CanvasRenderingContext2D, caveats: string[], fonts: Fonts): number {
  ctx.font = cssFont(fonts)(CAVEAT_SIZE);
  const width = CARD_WIDTH - PAD * 2 - 28;
  return caveats.reduce((sum, caveat) => {
    let lines = 1;
    let line = "";
    for (const word of caveat.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) {
        lines += 1;
        line = word;
      } else line = next;
    }
    return sum + (lines - 1) * CAVEAT_LINE + CAVEAT_GAP;
  }, 0);
}

/** Source, method, link and the not-a-cause line, pinned to the bottom of the card. */
export function drawFooter(ctx: CanvasRenderingContext2D, m: { source: string; method: string; url?: string }, disclaimer: string, fonts: Fonts) {
  const font = cssFont(fonts);
  const inner = CARD_WIDTH - PAD * 2;
  const footerTop = 1316;
  ctx.fillStyle = LINE;
  ctx.fillRect(PAD, footerTop, inner, 2);
  ctx.font = font(22);
  ctx.fillStyle = MUTED;
  ctx.fillText(fitText(ctx, `Source: ${m.source}`, inner), PAD, footerTop + 46);
  ctx.fillText(fitText(ctx, `Method: ${m.method}`, inner), PAD, footerTop + 82);
  ctx.font = font(22, 400, fonts.mono);
  ctx.fillStyle = INK;
  if (m.url) ctx.fillText(fitText(ctx, m.url, inner), PAD, footerTop + 124);
  ctx.font = font(20);
  ctx.fillStyle = MUTED;
  ctx.fillText(fitText(ctx, disclaimer, inner), PAD, footerTop + 162);
}

export function drawSummaryCard(ctx: CanvasRenderingContext2D, m: SummaryCardModel, accent: string, fonts: Fonts) {
  const inner = CARD_WIDTH - PAD * 2;
  const font = cssFont(fonts);
  drawHeader(ctx, m.isFixture ? "Illustrative preview · not real data" : "Investigation summary", fonts);

  // Title: the variable word in the accent colour, then the place.
  let y = drawTitle(ctx, m.title, accent, 236, fonts);
  ctx.font = font(30, 400, fonts.mono);
  ctx.fillStyle = MUTED;
  y += 56;
  ctx.fillText(m.periodLabel, PAD, y);

  // Verdict, always in words (the glyph only repeats it).
  y += 104;
  ctx.fillStyle = INK;
  ctx.font = font(30, 500, fonts.mono);
  ctx.fillText(m.verdict.direction === "up" ? "▲" : m.verdict.direction === "down" ? "▼" : "◆", PAD, y - 10);
  ctx.font = font(58, 700);
  ctx.fillText(m.verdict.label, PAD + 48, y);
  if (m.verdict.note) {
    y += 46;
    ctx.font = font(28);
    ctx.fillStyle = MUTED;
    ctx.fillText(m.verdict.note, PAD, y);
  }
  if (m.notTestableReason) {
    y += 42;
    ctx.font = font(26);
    ctx.fillStyle = MUTED;
    y = fillWrapped(ctx, m.notTestableReason, PAD, y, inner, 36, PAD);
  }

  // Stat boxes.
  y = drawStatBoxes(ctx, m.stats, y + 44, fonts) + 56;

  // Chart: observed series in the accent colour, trend line in black.
  const chartTop = y;
  const chartH = 1240 - chartTop - (m.caveats.length ? 40 * m.caveats.length : 0);
  drawChart(ctx, m.chart, { x: PAD + 72, y: chartTop, w: inner - 72, h: Math.max(220, chartH) }, accent, fonts);
  y = chartTop + Math.max(220, chartH) + 60;

  drawCaveats(ctx, m.caveats, y, fonts);
  drawFooter(ctx, m, "Numbers computed by Radar from NASA data. A trend is not evidence of a cause.", fonts);
}

function drawChart(
  ctx: CanvasRenderingContext2D,
  chart: SummaryCardModel["chart"],
  box: { x: number; y: number; w: number; h: number },
  accent: string,
  fonts: Fonts,
) {
  const { x, y, w, h } = box;
  const n = chart.points.length;
  const px = (i: number) => x + (n <= 1 ? w / 2 : (i / (n - 1)) * w);
  const py = (v: number) => y + h - v * h;

  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  for (const v of [0, 0.5, 1]) {
    ctx.beginPath();
    ctx.moveTo(x, py(v));
    ctx.lineTo(x + w, py(v));
    ctx.stroke();
  }
  ctx.fillStyle = MUTED;
  ctx.font = `400 20px ${fonts.mono}`;
  ctx.textAlign = "right";
  ctx.fillText(chart.yMaxLabel, x - 14, py(1) + 7);
  ctx.fillText(chart.yMinLabel, x - 14, py(0) + 7);
  ctx.textAlign = "left";
  ctx.fillText(chart.startLabel, x, y + h + 34);
  ctx.textAlign = "right";
  ctx.fillText(chart.endLabel, x + w, y + h + 34);
  ctx.textAlign = "left";
  ctx.font = `400 20px ${fonts.sans}`;
  ctx.fillText(chart.units, x - 72, y - 18);

  // Observed values, broken at missing months.
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  let drawing = false;
  chart.points.forEach((v, i) => {
    if (v === null) {
      drawing = false;
      return;
    }
    if (drawing) ctx.lineTo(px(i), py(v));
    else ctx.moveTo(px(i), py(v));
    drawing = true;
  });
  ctx.stroke();

  // Missing months as amber ticks on the axis.
  ctx.fillStyle = WARN;
  chart.points.forEach((v, i) => {
    if (v === null) ctx.fillRect(px(i) - 2, y + h - 10, 4, 10);
  });

  if (chart.trend) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(px(0), py(chart.trend[0]));
    ctx.lineTo(px(n - 1), py(chart.trend[1]));
    ctx.stroke();
  }
}

export function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / RADAR_LOGO_VIEWBOX.size, size / RADAR_LOGO_VIEWBOX.size);
  ctx.translate(-RADAR_LOGO_VIEWBOX.x, -RADAR_LOGO_VIEWBOX.y);
  ctx.fillStyle = INK;
  for (const d of RADAR_LOGO_PATHS) ctx.fill(new Path2D(d));
  ctx.restore();
}

/** Writes text on the current line, wrapping onto lines that start at `lineX`. Returns the last baseline. */
export function fillWrapped(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, lineHeight: number, lineX: number): number {
  const words = text.split(/\s+/).filter(Boolean);
  let line = "";
  let cx = x;
  let maxW = width;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxW) {
      ctx.fillText(line, cx, y);
      y += lineHeight;
      cx = lineX;
      maxW = CARD_WIDTH - PAD * 2;
      line = word;
    } else {
      line = next;
    }
  }
  if (line) ctx.fillText(line, cx, y);
  return y;
}

/** Trims with an ellipsis so a long line never runs off the card. */
export function fitText(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t}…`;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
