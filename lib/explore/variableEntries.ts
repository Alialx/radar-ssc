/**
 * Step 1 data: each variable joined with its product, readiness, region counts
 * and citations. Server-side; the result is plain data for the client folder.
 * Nothing here is invented: a variable without a verified product has
 * `product: undefined` and only its catalogue `reason`.
 */
import { catalogue, getCitation, getProduct, isSelectable, variableStatus } from "@/lib/catalogue";
import type { CatalogueProduct, Citation, Readiness } from "@/lib/evidence/schema";

export interface VariableEntry {
  id: string;
  label: string;
  description?: string;
  suggestedQuestion?: string;
  readiness: Readiness;
  selectable: boolean;
  /** Why the variable cannot be explored yet (Coming soon only). */
  reason?: string;
  product?: CatalogueProduct;
  regions: { ready: number; limited: number };
  citations: Citation[];
  href: string;
}

export function variableEntries(): VariableEntry[] {
  return catalogue.variables.map((variable) => {
    const status = variableStatus(variable);
    const product = getProduct(variable.productId);
    const entries = catalogue.readiness.filter((r) => r.variableId === variable.id);
    const citation = product ? getCitation(product.citationId) : undefined;
    return {
      id: variable.id,
      label: variable.label,
      description: variable.description,
      suggestedQuestion: variable.suggestedQuestion,
      readiness: status.readiness,
      selectable: isSelectable(status.readiness),
      reason: status.reason,
      product,
      regions: {
        ready: entries.filter((r) => r.readiness === "ready").length,
        limited: entries.filter((r) => r.readiness === "limited").length,
      },
      citations: citation ? [citation] : [],
      href: `/explore/${variable.id}`,
    };
  });
}
