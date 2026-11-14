import { describe, expect, it } from "vitest";
import { analysisUrl, carryQuery, periodStepUrl, regionStepUrl, variableStepUrl } from "@/lib/explore/urls";

const period = { start: "2005-01", end: "2024-12" };

describe("journey URLs", () => {
  it("keep every selection in the URL", () => {
    expect(variableStepUrl()).toBe("/explore");
    expect(variableStepUrl({ variableId: "precipitation", regionId: "sarawak", period })).toBe(
      "/explore?variable=precipitation&region=sarawak&from=2005-01&to=2024-12",
    );
    expect(regionStepUrl("precipitation", { regionId: "sarawak" })).toBe("/explore/precipitation?region=sarawak");
    expect(periodStepUrl("precipitation", "sarawak")).toBe("/explore/precipitation/sarawak/setup");
    expect(periodStepUrl("precipitation", "sarawak", period)).toBe("/explore/precipitation/sarawak/setup?from=2005-01&to=2024-12");
    expect(analysisUrl("precipitation", "sarawak", period)).toBe("/explore/precipitation/sarawak?from=2005-01&to=2024-12");
    expect(carryQuery({ regionId: "a&b" })).toBe("?region=a%26b");
    expect(carryQuery({})).toBe("");
  });
});
