/** Contract for data/series/<product>/<region>.json, written by scripts/imerg/aggregate.py. */
import { z } from "zod";
import { PeriodSchema, SeriesPointSchema } from "@/lib/evidence/schema";

export const SeriesFileSchema = z
  .object({
    regionId: z.string().min(1),
    variableId: z.string().min(1),
    productId: z.string().min(1),
    version: z.string().min(1),
    units: z.string().min(1),
    sourceUnits: z.string().min(1),
    gridCellCount: z.number().int().positive(),
    period: PeriodSchema,
    series: z.array(SeriesPointSchema).min(1),
  })
  .refine((f) => f.series[0].date === f.period.start && f.series.at(-1)!.date === f.period.end, {
    message: "Series must span exactly the stated period",
  });
