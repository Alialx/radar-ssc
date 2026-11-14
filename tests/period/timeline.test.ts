import { describe, expect, it } from "vitest";
import {
  fractionOf,
  keyTarget,
  monthAt,
  nearestBound,
  offsetFromFraction,
  offsetOf,
  recordLength,
  setBound,
  yearSpanOffsets,
  yearTicks,
} from "@/lib/period/timeline";

const record = { start: "1998-01", end: "2025-09" };
const n = recordLength(record);

describe("period timeline maths", () => {
  it("maps months to offsets and back inside the record", () => {
    expect(n).toBe(333);
    expect(offsetOf(record, "1998-01")).toBe(0);
    expect(offsetOf(record, "2025-09")).toBe(332);
    expect(offsetOf(record, "1990-01")).toBe(0);
    expect(offsetOf(record, "2030-01")).toBe(332);
    expect(monthAt(record, 12)).toBe("1999-01");
    expect(monthAt(record, 999)).toBe("2025-09");
  });

  it("snaps a track position to the nearest whole month", () => {
    expect(offsetFromFraction(0, n)).toBe(0);
    expect(offsetFromFraction(1, n)).toBe(332);
    expect(offsetFromFraction(0.5, n)).toBe(166);
    expect(offsetFromFraction(-0.2, n)).toBe(0);
    expect(fractionOf(offsetFromFraction(0.25, n), n)).toBeCloseTo(0.25, 2);
  });

  it("never lets one handle pass the other", () => {
    const period = { start: "2005-01", end: "2010-12" };
    expect(setBound(period, "start", offsetOf(record, "2012-01"), record)).toEqual({ start: "2010-12", end: "2010-12" });
    expect(setBound(period, "end", offsetOf(record, "2000-01"), record)).toEqual({ start: "2005-01", end: "2005-01" });
    expect(setBound(period, "start", offsetOf(record, "2001-06"), record)).toEqual({ start: "2001-06", end: "2010-12" });
  });

  it("moves the nearer handle for a click on the track", () => {
    const period = { start: "2005-01", end: "2015-01" };
    expect(nearestBound(period, offsetOf(record, "2000-01"), record)).toBe("start");
    expect(nearestBound(period, offsetOf(record, "2006-01"), record)).toBe("start");
    expect(nearestBound(period, offsetOf(record, "2014-01"), record)).toBe("end");
    expect(nearestBound(period, offsetOf(record, "2020-01"), record)).toBe("end");
  });

  it("handles slider keys: a month, a year, or the record edges", () => {
    expect(keyTarget("ArrowRight", 10, n)).toBe(11);
    expect(keyTarget("ArrowLeft", 0, n)).toBe(0);
    expect(keyTarget("PageUp", 10, n)).toBe(22);
    expect(keyTarget("PageDown", 5, n)).toBe(0);
    expect(keyTarget("Home", 100, n)).toBe(0);
    expect(keyTarget("End", 100, n)).toBe(332);
    expect(keyTarget("a", 100, n)).toBeNull();
  });

  it("thins year ticks to fit", () => {
    const all = yearTicks(record, 40);
    expect(all[0]).toEqual({ year: 1998, offset: 0 });
    expect(all).toHaveLength(28);
    const few = yearTicks(record, 6);
    expect(few.length).toBeLessThanOrEqual(6);
    expect(few.every((t) => t.year % 5 === 0)).toBe(true);
  });

  it("clips a context dataset's years to the record", () => {
    expect(yearSpanOffsets({ start: 2005, end: 2025 }, record)).toEqual({ from: offsetOf(record, "2005-01"), to: 332 });
    expect(yearSpanOffsets({ start: 1980, end: 1990 }, record)).toBeNull();
  });
});
