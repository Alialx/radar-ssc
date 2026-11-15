/**
 * Draws the comparison summary image (1200 × 1500 PNG, browser only). Same
 * frame as the single-region card: header, title, verdict, stat boxes, chart,
 * caveats, footer. The verdict is the difference test; each region gets a
 * panel in its series colour (always with its name, never colour alone).
 */
import type { ComparisonCardModel } from "./comparisonCard";
import {
  CARD_WIDTH,
  caveatsHeight,
  cssFont,
  drawCaveats,
  drawFooter,
  drawHeader,
  drawStatBoxes,
  drawTitle,
  fillWrapped,
  fitText,
  INK,
  LINE,
  MUTED,
  PAD,
  renderCard,
  roundRect,
  WASH,
  type Fonts,
} from "./drawSummaryCard";

export interface SeriesColors {
  a: string;
  b: string;
}

/** The app's series tokens (selected / compare), read from the page so the PNG matches the chart. */
export function pageSeriesColors(): SeriesColors {
  const style = getComputedStyle(document.documentElement);
  return {
    a: style.getPropertyValue("--color-selected").trim() || "#4164ff",
    b: style.getPropertyValue("--color-compare").trim() || "#fe6237",
  };
}

export function renderComparisonCard(model: ComparisonCardModel, accent: string): Promise<Blob> {
  const colors = pageSeriesColors();
  return renderCard((ctx, fonts) => drawComparisonCard(ctx, model, accent, colors, fonts));
}

export function drawComparisonCard(ctx: CanvasRenderingContext2D, m: ComparisonCardModel, accent: string, colors: SeriesColors, fonts: Fonts) {
  const font = cssFont(fonts);
  const inner = CARD_WIDTH - PAD * 2;
  drawHeader(ctx, m.isFixture ? "Illustrative preview · not real data" : "Comparison summary", fonts);

  let y = drawTitle(ctx, m.title, accent, 228, fonts);
  y += 52;
  ctx.font = font(26, 400, fonts.mono);
  ctx.fillStyle = MUTED;
  ctx.fillText(fitText(ctx, m.periodLabel, inner), PAD, y);

  // Verdict of the difference test, in words (the glyph only repeats it).
  y += 84;
  ctx.fillStyle = INK;
  ctx.font = font(30, 500, fonts.mono);
  ctx.fillText(m.verdict.direction === "up" ? "▲" : m.verdict.direction === "down" ? "▼" : "◆", PAD, y - 10);
  ctx.font = font(54, 700);
  ctx.fillText(fitText(ctx, m.verdict.label, inner - 48), PAD + 48, y);
  y += 44;
  ctx.font = font(26);
  ctx.fillStyle = MUTED;
  y = fillWrapped(ctx, m.verdict.sentence, PAD, y, inner, 34, PAD);

  // One panel per region, in its series colour.
  y += 34;
  const gap = 24;
  const panelW = (inner - gap) / 2;
  const panelH = 184;
  m.sides.forEach((side, i) => {
    const x = PAD + i * (panelW + gap);
    const color = i === 0 ? colors.a : colors.b;
    roundRect(ctx, x, y, panelW, panelH, 24);
    ctx.fillStyle = WASH;
    ctx.fill();
    ctx.fillStyle = color;
    roundRect(ctx, x + 28, y + 30, 44, 10, 5);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = font(28, 700);
    ctx.fillText(fitText(ctx, side.name, panelW - 120), x + 84, y + 44);

    if (side.rate) {
      ctx.font = font(40, 500, fonts.mono);
      let size = 40;
      while (size > 26 && ctx.measureText(side.rate).width > panelW - 190) ctx.font = font((size -= 2), 500, fonts.mono);
      ctx.fillText(side.rate, x + 28, y + 98);
      const w = ctx.measureText(side.rate).width;
      ctx.font = font(22);
      ctx.fillStyle = MUTED;
      ctx.fillText("per decade", x + 40 + w, y + 98);
    } else {
      ctx.font = font(28, 500);
      ctx.fillStyle = MUTED;
      ctx.fillText("No rate (record too short)", x + 28, y + 98);
    }
    ctx.fillStyle = INK;
    ctx.font = font(24, 500);
    ctx.fillText(fitText(ctx, `On its own: ${side.verdict.toLowerCase()}`, panelW - 56), x + 28, y + 136);
    ctx.fillStyle = MUTED;
    ctx.font = font(22, 400, fonts.mono);
    ctx.fillText(side.coverage, x + 28, y + 166);
  });
  y += panelH + 24;

  // The difference test's numbers.
  y = drawStatBoxes(ctx, m.stats, y, fonts, 150) + 56;

  // Legend, then the shared-axis chart with each region's trend line.
  ctx.font = font(22);
  let lx = PAD + 72;
  m.sides.forEach((side, i) => {
    ctx.fillStyle = i === 0 ? colors.a : colors.b;
    ctx.fillRect(lx, y - 9, 32, 5);
    ctx.fillStyle = MUTED;
    ctx.fillText(side.name, lx + 42, y);
    lx += 42 + ctx.measureText(side.name).width + 36;
  });
  ctx.fillStyle = MUTED;
  ctx.fillText("thick lines: trend", lx, y);

  // The chart takes whatever height is left above the caveats and the footer (top at 1316).
  const chartTop = y + 36;
  const caveatSpace = m.caveats.length ? caveatsHeight(ctx, m.caveats, fonts) + 16 : 0;
  const chartH = Math.max(140, 1316 - 28 - caveatSpace - 64 - chartTop);
  drawPairChart(ctx, m.chart, { x: PAD + 72, y: chartTop, w: inner - 72, h: chartH }, colors, fonts);
  y = chartTop + chartH + 64;

  drawCaveats(ctx, m.caveats, y, fonts);
  drawFooter(ctx, m, "Numbers computed by Radar from NASA data. A difference in trends is not evidence of a cause.", fonts);
}

function drawPairChart(
  ctx: CanvasRenderingContext2D,
  chart: ComparisonCardModel["chart"],
  box: { x: number; y: number; w: number; h: number },
  colors: SeriesColors,
  fonts: Fonts,
) {
  const { x, y, w, h } = box;
  const n = chart.a.length;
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
  ctx.fillText(chart.units, x - 72, y - 16);

  const line = (points: (number | null)[], color: string) => {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    let drawing = false;
    points.forEach((v, i) => {
      if (v === null) {
        drawing = false;
        return;
      }
      if (drawing) ctx.lineTo(px(i), py(v));
      else ctx.moveTo(px(i), py(v));
      drawing = true;
    });
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  line(chart.a, colors.a);
  line(chart.b, colors.b);

  const trend = (t: [number, number] | undefined, color: string) => {
    if (!t) return;
    for (const [style, width] of [["#ffffff", 11], [color, 6]] as const) {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(px(0), py(t[0]));
      ctx.lineTo(px(n - 1), py(t[1]));
      ctx.stroke();
    }
    ctx.lineCap = "butt";
  };
  trend(chart.trendA, colors.a);
  trend(chart.trendB, colors.b);
}
