import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/auth/redirect";
import {
  analysisPath,
  defaultTitle,
  generateShareId,
  SHARE_ID_PATTERN,
  TitleSchema,
  validateInvestigationState,
} from "@/lib/investigations/schema";

describe("safeNextPath", () => {
  it.each(["/explore", "/explore/precipitation/pahang?from=2001-01&to=2024-12", "/investigations"])("keeps %s", (path) => {
    expect(safeNextPath(path)).toBe(path);
  });

  it.each([
    "https://evil.example",
    "//evil.example/path",
    "/\\evil.example",
    "javascript:alert(1)",
    "explore",
    "/a\nb",
    null,
    42,
    `/${"a".repeat(600)}`,
  ])("rejects %s", (value) => {
    expect(safeNextPath(value)).toBe("/explore");
  });
});

describe("share ids", () => {
  it("are 10 base62 characters", () => {
    for (let i = 0; i < 200; i++) expect(generateShareId()).toMatch(SHARE_ID_PATTERN);
  });

  it("do not repeat across many draws", () => {
    const ids = new Set(Array.from({ length: 5000 }, () => generateShareId()));
    expect(ids.size).toBe(5000);
  });

  it("skip biased bytes (rejection sampling)", () => {
    // All bytes ≥ 248 must be discarded; only the 0s produce characters.
    let call = 0;
    const id = generateShareId(() => (call++ === 0 ? new Uint8Array(16).fill(250) : new Uint8Array(16)));
    expect(id).toBe("AAAAAAAAAA");
  });
});

describe("validateInvestigationState", () => {
  const valid = { variableId: "precipitation", regionId: "pahang", from: "2005-01", to: "2020-12" };

  it("accepts an analysable selection and round-trips to its URL", () => {
    const result = validateInvestigationState(valid);
    expect(result.ok).toBe(true);
    if (result.ok) expect(analysisPath(result.state)).toBe("/explore/precipitation/pahang?from=2005-01&to=2020-12");
  });

  it.each([
    [{ ...valid, variableId: "no2" }, "Unknown variable."],
    [{ ...valid, regionId: "atlantis" }, "Unknown region."],
    [{ ...valid, variableId: "air-temperature" }, "This region has no data for the variable yet."],
    [{ ...valid, variableId: "soil-moisture" }, "This region has no data for the variable yet."],
    [{ ...valid, from: "1990-01" }, "The period is outside the valid record."],
    [{ ...valid, from: "2020-12", to: "2005-01" }, "The period is outside the valid record."],
    [{ ...valid, to: "2020-13" }, "The period is outside the valid record."],
  ])("rejects %o", (input, reason) => {
    expect(validateInvestigationState(input)).toEqual({ ok: false, reason });
  });

  it("accepts a compatible second region and reopens the comparison", () => {
    const result = validateInvestigationState({ ...valid, compareRegionId: "terengganu" });
    expect(result).toEqual({ ok: true, state: { variableId: "precipitation", regionId: "pahang", compareRegionId: "terengganu", period: { start: "2005-01", end: "2020-12" } } });
    if (!result.ok) throw new Error("expected valid");
    expect(analysisPath(result.state)).toBe("/compare?variable=precipitation&a=pahang&b=terengganu&from=2005-01&to=2020-12");
    expect(defaultTitle(result.state)).toBe("Rainfall: Pahang vs Terengganu, Jan 2005 – Dec 2020");
  });

  it("treats an empty second region as a single-region analysis", () => {
    for (const compareRegionId of ["", null, undefined]) {
      const result = validateInvestigationState({ ...valid, compareRegionId });
      expect(result.ok && result.state.compareRegionId).toBe(undefined);
    }
  });

  it.each([
    [{ ...valid, compareRegionId: "atlantis" }, "Unknown second region."],
    [{ ...valid, compareRegionId: "pahang" }, "Choose two different regions."],
    [{ ...valid, compareRegionId: 42 }, "Unknown second region."],
  ])("rejects comparison %o", (input, reason) => {
    expect(validateInvestigationState(input)).toEqual({ ok: false, reason });
  });

  it("builds a readable default title", () => {
    const result = validateInvestigationState(valid);
    if (!result.ok) throw new Error("expected valid");
    expect(defaultTitle(result.state)).toBe("Rainfall in Pahang, Jan 2005 – Dec 2020");
  });
});

describe("TitleSchema", () => {
  it("trims and bounds titles", () => {
    expect(TitleSchema.parse("  Monsoon check  ")).toBe("Monsoon check");
    expect(TitleSchema.safeParse("   ").success).toBe(false);
    expect(TitleSchema.safeParse("x".repeat(121)).success).toBe(false);
  });
});
