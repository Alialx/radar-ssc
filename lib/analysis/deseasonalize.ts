import { calendarMonth } from "@/lib/utils/dates";
import type { TimedValue } from "./types";

export interface DeseasonalizedSeries {
  /** Same points as the input, with `value` replaced by the anomaly. */
  anomalies: TimedValue[];
  /** Mean for calendar months 1–12 (index 0 = January); null if the month has no data. */
  climatology: (number | null)[];
}

/**
 * Removes the seasonal cycle by subtracting each calendar month's mean,
 * computed over the points supplied (i.e. the selected period only).
 */
export function deseasonalize(points: TimedValue[]): DeseasonalizedSeries {
  const sums = new Array<number>(12).fill(0);
  const counts = new Array<number>(12).fill(0);
  for (const point of points) {
    const m = calendarMonth(point.date) - 1;
    sums[m] += point.value;
    counts[m] += 1;
  }
  const climatology = sums.map((sum, m) => (counts[m] > 0 ? sum / counts[m] : null));
  const anomalies = points.map((point) => ({
    ...point,
    value: point.value - (climatology[calendarMonth(point.date) - 1] as number),
  }));
  return { anomalies, climatology };
}
