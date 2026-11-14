import type { Metadata } from "next";
import { Inter_Tight } from "next/font/google";
import { FactGrid, InfoPage, InfoSection } from "@/components/layout/InfoPage";
import { MIN_VALID_MONTHS } from "@/lib/analysis";
import { catalogue, getCitation, getProduct, readinessFor, SUGGESTED_REGION_ID } from "@/lib/catalogue";
import { formatPeriod } from "@/lib/explore/period";

export const metadata: Metadata = { title: "Methods and provenance" };

const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["800"] });

/** How Radar computes trends and where every number comes from. Product facts are read from the catalogue. */
export default function MethodsPage() {
  const product = getProduct("imerg-monthly")!;
  const record = readinessFor(SUGGESTED_REGION_ID, "precipitation").validPeriod;
  const counts = { ready: 0, limited: 0 };
  for (const r of catalogue.regions) {
    const readiness = readinessFor(r.id, "precipitation").readiness;
    if (readiness === "ready" || readiness === "limited") counts[readiness] += 1;
  }
  const citations = [getCitation(product.citationId), getCitation("geoboundaries-mys-adm1")].filter((c) => c !== undefined);

  return (
    <div className={interTight.variable}>
      <InfoPage eyebrow="Methods" title="How Radar finds a trend" intro="Every number comes from code, never from the AI. Here is the data, the test and what it cannot tell you.">
        <InfoSection title="The data">
          <p>Monthly rainfall from NASA&apos;s satellite record, averaged over each Malaysian state.</p>
          <FactGrid
            facts={[
              { label: "Product", value: `${product.provider}, ${product.collection} V${product.version}` },
              { label: "Record", value: <span className="font-mono">{record ? formatPeriod(record) : "—"}</span> },
              { label: "Grid", value: `${product.spatialResolution} cells (about 11 km), ${product.cadence}` },
              { label: "Units", value: `${product.displayUnits}: ${product.unitConversion}` },
              { label: "State boundaries", value: "geoBoundaries ADM1 (ODbL 1.0)" },
              { label: "States", value: `${counts.ready} Ready, ${counts.limited} Limited` },
            ]}
          />
        </InfoSection>

        <InfoSection title="From grid to state">
          <p>
            Each state&apos;s value is the area-weighted mean of the grid cells it overlaps, weighted by the overlapping fraction and the cosine of
            latitude. A month counts only if at least 80% of the state&apos;s area has data; otherwise it is left out, never filled in.
          </p>
          <p>
            A state is <strong>Ready</strong> when it covers at least 20 cells&apos; worth of area and 90% of months are valid. Smaller states are{" "}
            <strong>Limited</strong>: still explorable, but their average leans on cells that spill over the coast or a neighbour.
          </p>
        </InfoSection>

        <InfoSection title="The trend test">
          <ol className="mx-auto max-w-md space-y-2 text-left">
            <li>1. Remove the seasonal cycle: subtract each calendar month&apos;s average over your period.</li>
            <li>2. Estimate the rate with Sen&apos;s slope and its 95% confidence interval, shown per decade.</li>
            <li>3. Test significance with Mann-Kendall, after trend-free prewhitening to handle month-to-month persistence.</li>
            <li>4. Cross-check with an ordinary least-squares slope (its interval can be too narrow when months are correlated).</li>
          </ol>
          <p>
            At least {MIN_VALID_MONTHS} valid months ({MIN_VALID_MONTHS / 12} years) are needed. Shorter periods show &ldquo;Not enough data to
            test&rdquo;, never a p-value.
          </p>
        </InfoSection>

        <InfoSection title="Reading the verdict">
          <FactGrid
            facts={[
              { label: "p < 0.05", value: "Significant increase or decrease" },
              { label: "0.05 ≤ p < 0.10", value: "Not yet significant: a change may be present" },
              { label: "p ≥ 0.10", value: "No detectable trend (not proof of no change)" },
              { label: "Under 10 years", value: "Not enough data to test" },
            ]}
          />
          <p className="text-sm text-muted">
            Comparing two states uses one test on the difference between them, never two separate p-values.
          </p>
        </InfoSection>

        <InfoSection title="Limitations">
          <ul className="mx-auto max-w-md list-disc space-y-2 pl-5 text-left">
            {product.caveats.map((c) => (
              <li key={c}>{c}</li>
            ))}
            <li>A trend shows that something changed, not why. Radar never claims a cause.</li>
            <li>Local context datasets (data.gov.my) frame a result; they are not evidence of a cause.</li>
          </ul>
        </InfoSection>

        <InfoSection title="Sources">
          <ul className="space-y-2 text-sm">
            {citations.map((c) => (
              <li key={c.id}>
                <a href={c.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-selected">
                  {c.label}
                </a>
              </li>
            ))}
            <li>
              <a href={product.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-selected">
                Dataset page at {product.provider}
              </a>
            </li>
          </ul>
        </InfoSection>
      </InfoPage>
    </div>
  );
}
