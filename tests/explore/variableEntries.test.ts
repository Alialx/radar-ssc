import { describe, expect, it } from "vitest";
import { variableEntries } from "@/lib/explore/variableEntries";

describe("variable entries (step 1)", () => {
  const entries = variableEntries();

  it("joins rainfall with its verified product, region counts and citation", () => {
    const rain = entries.find((e) => e.id === "precipitation")!;
    expect(rain.selectable).toBe(true);
    expect(rain.product?.collection).toBe("GPM_3IMERGM");
    expect(rain.regions).toEqual({ ready: 10, limited: 6 });
    expect(rain.citations.map((c) => c.id)).toEqual(["imerg-monthly"]);
    expect(rain.href).toBe("/explore/precipitation");
  });

  it("gives Coming soon variables no product or citations, only the catalogue reason", () => {
    for (const e of entries.filter((x) => !x.selectable)) {
      expect(e.readiness).toBe("coming_soon");
      expect(e.product).toBeUndefined();
      expect(e.citations).toEqual([]);
      expect(e.reason).toBeTruthy();
    }
  });
});
