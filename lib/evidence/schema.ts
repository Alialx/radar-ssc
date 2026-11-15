/**
 * Runtime contracts (zod) and their TypeScript types for the catalogue,
 * readiness, citations, comparison compatibility and the evidence packet
 * (CLAUDE.md section 10). Data files and AI inputs are validated against these.
 */
import { z } from "zod";

// ---------- primitives ----------

export const YearMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM");

export const PeriodSchema = z
  .object({ start: YearMonthSchema, end: YearMonthSchema })
  .refine((p) => p.start <= p.end, { message: "Period start must not be after end" });
export type Period = z.infer<typeof PeriodSchema>;

export const ReadinessSchema = z.enum(["ready", "limited", "coming_soon"]);
export type Readiness = z.infer<typeof ReadinessSchema>;

export const VerdictSchema = z.enum([
  "significant_increase",
  "significant_decrease",
  "not_yet_significant",
  "no_detectable_trend",
  "not_testable",
]);
export type Verdict = z.infer<typeof VerdictSchema>;

const Id = z.string().regex(/^[a-z0-9][a-z0-9_-]*$/, "Ids are lowercase slugs");
const Interval = z.tuple([z.number(), z.number()]).refine(([lo, hi]) => lo <= hi, { message: "Interval low > high" });

// ---------- citations ----------

export const CitationSchema = z.object({
  id: Id,
  label: z.string().min(1),
  url: z.url(),
});
export type Citation = z.infer<typeof CitationSchema>;

// ---------- catalogue ----------

export const MeasurementTypeSchema = z.enum(["satellite_estimate", "model", "reanalysis"]);

export const ProductSchema = z.object({
  provider: z.string().min(1),
  name: z.string().min(1),
  collection: z.string().min(1),
  version: z.string().min(1),
  sourceUrl: z.url(),
  doi: z.string().optional(),
  accessedAt: z.iso.date(),
});
export type Product = z.infer<typeof ProductSchema>;

export const CatalogueProductSchema = ProductSchema.extend({
  id: Id,
  measurementType: MeasurementTypeSchema,
  spatialResolution: z.string().min(1),
  cadence: z.literal("monthly"),
  sourceUnits: z.string().min(1),
  displayUnits: z.string().min(1),
  /** How source units become display units, e.g. "mm/hr × hours in month". */
  unitConversion: z.string().min(1),
  recordStart: YearMonthSchema,
  recordEnd: YearMonthSchema,
  caveats: z.array(z.string()),
  /** How a regional monthly value is made. Absent: area-weighted grid-cell mean (IMERG). */
  aggregationMethod: z.string().min(1).optional(),
  /** When a month counts as valid. Absent: at least 80% of the area has data (IMERG). */
  validMonthRule: z.string().min(1).optional(),
  citationId: Id,
});
export type CatalogueProduct = z.infer<typeof CatalogueProductSchema>;

export const VariableSchema = z
  .object({
    id: Id,
    label: z.string().min(1),
    /** Word used in "Discover [variable] trends in [place]". */
    taglineWord: z.string().min(1),
    /** Short chip label on the landing page, e.g. "Moisture". Defaults to `label`. */
    shortLabel: z.string().optional(),
    /** Short description shown on the variable card. */
    description: z.string().optional(),
    /** Absent while no product has been processed and verified for this variable. */
    productId: Id.optional(),
    /** Why the variable is not available yet (required when there is no product). */
    reason: z.string().optional(),
    suggestedQuestion: z.string().optional(),
  })
  .refine((v) => v.productId !== undefined || Boolean(v.reason), {
    message: "A variable without a product must explain why",
  });
export type Variable = z.infer<typeof VariableSchema>;

export const CountrySchema = z.object({
  id: Id,
  name: z.string().min(1),
  readiness: ReadinessSchema,
  reason: z.string().optional(),
});
export type Country = z.infer<typeof CountrySchema>;

export const RegionSchema = z.object({
  id: Id,
  name: z.string().min(1),
  countryId: Id,
  subtitle: z.string().optional(),
  geometryRef: z.string().min(1),
  neighbors: z.array(Id),
});
export type Region = z.infer<typeof RegionSchema>;

/** Readiness at the region + variable (+ product) level, from verified processing. */
export const RegionVariableReadinessSchema = z.object({
  regionId: Id,
  variableId: Id,
  productId: Id,
  readiness: ReadinessSchema,
  reason: z.string().optional(),
  gridCellCount: z.number().int().nonnegative().optional(),
  /** Share of months with a value (data availability). */
  validMonthFraction: z.number().min(0).max(1).optional(),
  /** Share of months whose retrievals covered at least 80% of the region (spatial coverage quality), when it differs from availability. */
  highCoverageMonthFraction: z.number().min(0).max(1).optional(),
  validPeriod: PeriodSchema.optional(),
  seriesPath: z.string().optional(),
});
export type RegionVariableReadiness = z.infer<typeof RegionVariableReadinessSchema>;

const needsReason = (r: { readiness: Readiness; reason?: string }) => r.readiness === "ready" || Boolean(r.reason);
const reasonMessage = { message: "Limited and Coming soon entries must explain why" };

export const CatalogueSchema = z
  .object({
    dataVersion: z.string().min(1),
    isFixture: z.boolean(),
    products: z.array(CatalogueProductSchema),
    variables: z.array(VariableSchema),
    countries: z.array(CountrySchema.refine(needsReason, reasonMessage)),
    regions: z.array(RegionSchema),
    readiness: z.array(
      RegionVariableReadinessSchema.refine(needsReason, reasonMessage).refine(
        (r) => r.readiness === "coming_soon" || (r.seriesPath && r.gridCellCount !== undefined && r.validPeriod),
        { message: "Ready and Limited entries need a series path, grid-cell count and valid period" },
      ),
    ),
    citations: z.array(CitationSchema),
  })
  .superRefine((catalogue, ctx) => {
    const ids = (items: { id: string }[]) => new Set(items.map((i) => i.id));
    const products = ids(catalogue.products);
    const variables = ids(catalogue.variables);
    const countries = ids(catalogue.countries);
    const regions = ids(catalogue.regions);
    const citations = ids(catalogue.citations);
    const missing = (path: (string | number)[], what: string, id: string) =>
      ctx.addIssue({ code: "custom", path, message: `Unknown ${what} "${id}"` });

    catalogue.products.forEach((p, i) => {
      if (!citations.has(p.citationId)) missing(["products", i, "citationId"], "citation", p.citationId);
    });
    catalogue.variables.forEach((v, i) => {
      if (v.productId !== undefined && !products.has(v.productId)) missing(["variables", i, "productId"], "product", v.productId);
    });
    catalogue.regions.forEach((r, i) => {
      if (!countries.has(r.countryId)) missing(["regions", i, "countryId"], "country", r.countryId);
      r.neighbors.forEach((n, j) => {
        if (!regions.has(n)) missing(["regions", i, "neighbors", j], "region", n);
      });
    });
    catalogue.readiness.forEach((r, i) => {
      if (!regions.has(r.regionId)) missing(["readiness", i, "regionId"], "region", r.regionId);
      if (!variables.has(r.variableId)) missing(["readiness", i, "variableId"], "variable", r.variableId);
      if (!products.has(r.productId)) missing(["readiness", i, "productId"], "product", r.productId);
    });
  });
export type Catalogue = z.infer<typeof CatalogueSchema>;

// ---------- comparison ----------

export const ComparisonCompatibilitySchema = z.discriminatedUnion("compatible", [
  z.object({
    compatible: z.literal(true),
    regionA: Id,
    regionB: Id,
    variableId: Id,
    productId: Id,
    matchedPeriod: PeriodSchema,
    /** Size differences etc. that must be disclosed alongside the comparison. */
    notes: z.array(z.string()),
  }),
  z.object({
    compatible: z.literal(false),
    regionA: Id,
    regionB: Id,
    variableId: Id,
    reasons: z.array(z.string()).min(1),
  }),
]);
export type ComparisonCompatibility = z.infer<typeof ComparisonCompatibilitySchema>;

// ---------- evidence packet ----------

export const SeriesPointSchema = z.object({
  date: YearMonthSchema,
  value: z.number().nullable(),
  validFraction: z.number().min(0).max(1).optional(),
  /** Mean number of qualifying retrievals per sampled pixel (MAIAC); metadata only. */
  obs: z.number().nonnegative().optional(),
});

export const CoverageSchema = z
  .object({
    expected: z.number().int().nonnegative(),
    valid: z.number().int().nonnegative(),
    missing: z.number().int().nonnegative(),
  })
  .refine((c) => c.valid + c.missing === c.expected, { message: "valid + missing must equal expected" });

export const StatisticsSchema = z
  .object({
    method: z.string().min(1),
    seasonalAdjustment: z.string().min(1),
    autocorrelationMethod: z.string().min(1),
    slopePerYear: z.number().optional(),
    slopeCI95: Interval.optional(),
    pValue: z.number().min(0).max(1).optional(),
    verdict: VerdictSchema,
    changePercentOfMean: z.number().optional(),
    olsCrossCheck: z.object({ slopePerYear: z.number(), ci95: Interval }).optional(),
    sampleSize: z.number().int().nonnegative(),
    assumptions: z.array(z.string()),
    limitations: z.array(z.string()),
  })
  .superRefine((s, ctx) => {
    if (s.verdict === "not_testable") {
      // Never show a p-value or rate for an untestable record.
      for (const key of ["pValue", "slopePerYear", "slopeCI95"] as const) {
        if (s[key] !== undefined) ctx.addIssue({ code: "custom", path: [key], message: `${key} must be absent when not testable` });
      }
    } else {
      for (const key of ["pValue", "slopePerYear", "slopeCI95"] as const) {
        if (s[key] === undefined) ctx.addIssue({ code: "custom", path: [key], message: `${key} is required for a tested result` });
      }
    }
  });
export type Statistics = z.infer<typeof StatisticsSchema>;

export const EvidencePacketSchema = z
  .object({
    packetHash: z.string().min(1),
    isFixture: z.boolean(),
    readiness: ReadinessSchema,
    regionId: Id,
    regionName: z.string().min(1),
    geometryRef: z.string().min(1),
    gridCellCount: z.number().int().nonnegative(),
    variableId: Id,
    product: ProductSchema,
    units: z.string().min(1),
    sourceUnits: z.string().min(1),
    cadence: z.literal("monthly"),
    spatialResolution: z.string().min(1),
    aggregationMethod: z.string().min(1),
    period: PeriodSchema,
    series: z.array(SeriesPointSchema),
    coverage: CoverageSchema,
    statistics: StatisticsSchema,
    compatibleComparisons: z.array(Id),
    allowedActions: z.array(Id),
    citations: z.array(CitationSchema).min(1),
    dataVersion: z.string().min(1),
    status: z.enum(["ok", "insufficient_data", "error"]),
  })
  .superRefine((packet, ctx) => {
    const citationIds = packet.citations.map((c) => c.id);
    if (new Set(citationIds).size !== citationIds.length) {
      ctx.addIssue({ code: "custom", path: ["citations"], message: "Citation ids must be unique" });
    }
    if (packet.readiness === "coming_soon") {
      ctx.addIssue({ code: "custom", path: ["readiness"], message: "No evidence packet may be built for a Coming soon combination" });
    }
    if ((packet.statistics.verdict === "not_testable") !== (packet.status !== "ok")) {
      ctx.addIssue({ code: "custom", path: ["status"], message: "status must be 'ok' exactly when the result was tested" });
    }
    if (packet.statistics.sampleSize !== packet.coverage.valid) {
      ctx.addIssue({ code: "custom", path: ["statistics", "sampleSize"], message: "sampleSize must equal coverage.valid" });
    }
    if (packet.compatibleComparisons.includes(packet.regionId)) {
      ctx.addIssue({ code: "custom", path: ["compatibleComparisons"], message: "A region cannot be compared with itself" });
    }
  });
export type EvidencePacket = z.infer<typeof EvidencePacketSchema>;
