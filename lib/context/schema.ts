/**
 * Contract for the approved Malaysian context-dataset registry
 * (data/context/registry.json). Context datasets frame a NASA result; they are
 * never a primary series and never evidence of a cause.
 */
import { z } from "zod";

const Id = z.string().regex(/^[a-z0-9][a-z0-9_-]*$/, "Ids are lowercase slugs");
const Year = z.number().int().min(1900).max(2100);

export const ContextDatasetSchema = z.object({
  id: Id,
  /** Dataset id on data.gov.my (snake_case there). */
  catalogueId: z.string().min(1),
  title: z.string().min(1),
  /** Lower-case name for running text, e.g. "fish landings". */
  shortTitle: z.string().min(1),
  agency: z.string().min(1),
  pageUrl: z.url(),
  licence: z.string().min(1),
  cadence: z.enum(["monthly", "annual"]),
  geography: z.enum(["state", "national"]),
  coverage: z.object({ start: Year, end: Year }).refine((c) => c.start <= c.end, { message: "start after end" }),
  /** Radar region ids the dataset covers at the same geography. */
  regions: z.array(Id),
  relatedVariables: z.array(Id).min(1),
  /** No "causal" value exists on purpose. */
  relation: z.enum(["same_signal", "context", "association_candidate"]),
  why: z.string().min(1),
  caveats: z.array(z.string()).min(1),
  metadataCheckedAt: z.iso.date(),
});
export type ContextDataset = z.infer<typeof ContextDatasetSchema>;

export const ContextRegistrySchema = z.object({
  datasets: z.array(ContextDatasetSchema).refine((d) => new Set(d.map((x) => x.id)).size === d.length, {
    message: "Context dataset ids must be unique",
  }),
});
