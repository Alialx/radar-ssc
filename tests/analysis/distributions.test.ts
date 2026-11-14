import { describe, expect, it } from "vitest";
import { normalCdf, normalQuantile, studentTCdf, studentTQuantile } from "@/lib/analysis/distributions";

// Reference values from scipy.stats.
describe("normal distribution", () => {
  it("matches known CDF values", () => {
    expect(normalCdf(0)).toBe(0.5);
    expect(normalCdf(1.96)).toBeCloseTo(0.9750021048517795, 12);
    expect(normalCdf(-1)).toBeCloseTo(0.15865525393145707, 12);
    expect(normalCdf(-5)).toBeCloseTo(2.866515718791939e-7, 15);
  });

  it("inverts the CDF", () => {
    expect(normalQuantile(0.975)).toBeCloseTo(1.959963984540054, 10);
    expect(normalQuantile(0.025)).toBeCloseTo(-1.959963984540054, 10);
    expect(normalQuantile(0.001)).toBeCloseTo(-3.090232306167813, 9);
    expect(normalQuantile(0.5)).toBeCloseTo(0, 12);
  });
});

describe("Student t distribution", () => {
  it("matches known CDF values", () => {
    expect(studentTCdf(2.228138851986274, 10)).toBeCloseTo(0.975, 10);
    expect(studentTCdf(-1, 5)).toBeCloseTo(0.18160873382456127, 10);
    expect(studentTCdf(0, 3)).toBeCloseTo(0.5, 12);
  });

  it("matches known quantiles", () => {
    expect(studentTQuantile(0.975, 10)).toBeCloseTo(2.228138851986274, 9);
    expect(studentTQuantile(0.975, 1)).toBeCloseTo(12.706204736174705, 8);
    expect(studentTQuantile(0.975, 300)).toBeCloseTo(1.967903011261309, 9);
  });
});
