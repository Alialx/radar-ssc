# Radar — Project Brief and Working Instructions

This single file replaces `AGENTS.md`, `PROJECT_CONTEXT.md`, `IMPLEMENTATION_PLAN.md` and the old `README.md` notes. Claude Code loads it automatically at the start of every session. (If you switch to Codex, copy it to `AGENTS.md`.)

## 0. How to use this file

- **This file is the source of truth.** Where it differs from `docs/Radar-Project-UI-Brief.pdf`, this file wins. It contains newer decisions than the PDF.
- **Visual reference:** `docs/mockups/region-selection.png`, `docs/mockups/trend-explorer.png`, `docs/mockups/comparison.png` (exported from PDF pages 20–21). Use these for layout and styling.
- **The PDF is background.** Read it once at project start. After that, open it only if a question cannot be answered from this file or the mockups.
- **Keep section 12 (Implementation checklist) updated** as work progresses. Do not tick an item until it works end to end.

---

## 1. Non-negotiables

1. **Never invent, simulate or silently substitute NASA measurements, coverage, statistics, citations or availability.** Fixtures and mockups must be visibly labeled ("Illustrative — not real data") and flagged `isFixture: true` in data.
2. **Numbers come from code only.** Data prep, aggregation, missing-data handling, statistics and comparison compatibility are deterministic and tested. The AI never authors or alters a number.
3. **The product works without AI.** If the AI call fails, times out or returns invalid output, show the deterministic fallback (section 9).
4. **No causal claims from correlation.** A non-significant result is not proof of no change. Always disclose method, seasonality handling, autocorrelation handling, missing data, spatial scale and period.
5. **Map and chart are primary.** No chat-first screens. Keep map and region list synchronized, with an accessible list alternative.
6. **Guest-first.** A judge must complete a full investigation with no sign-in. No database or auth in the MVP.
7. **Secrets stay server-side.** Never expose API keys in client code.
8. **Incremental, tested work.** Run lint, typecheck, unit tests and a production build after meaningful changes. Do not claim a feature is complete until it works end to end.
9. **Stop for review** at each milestone in section 12, and before any large refactor or new dependency.

---

## 2. Product

**Radar** is a map-led, agent-assisted Earth science investigation tool. Users choose a supported place, variable and period; inspect a cited NASA-derived regional time series; see the trend rate and its statistical significance; compare a compatible nearby region; and read a short AI interpretation grounded in the computed evidence.

- **Audience:** students, curious public, educators, hackathon judges.
- **Promise:** "Choose a place. Explore an Earth science signal. See what the evidence shows."
- **Challenge fit:** select variable → get regional data → time series → rate of change + significance test. Radar does all four, in that order, with visible evidence.

---

## 3. Scope

**MVP (must ship)**
- Malaysia as the anchor country. 2–3 named regions. Target: **Pahang, Terengganu, Selangor**, pending validation (section 6).
- One variable: monthly precipitation from **NASA GPM IMERG Final Run monthly** (version verified in the data step).
- One documented trend and significance workflow (section 7).
- One matched two-region comparison (section 8).
- One AI interpretation call per result, with fallback (section 9).
- Readiness states for every country, region, variable and product combination.

**Stretch (only after MVP is complete and deployed)**
- More variables: GLDAS soil moisture, MERRA-2 temperature (each must pass section 6 checks).
- Shareable investigation links (state encoded in the URL, no accounts).
- Accounts and saved investigations.

**Out of scope**
- Arbitrary user-drawn polygons, global hotspot mining, forecasting or projections, multi-agent orchestration, full GIS tools, unrestricted news or research crawling, a free-text AI question box, mandatory accounts.
- The **Global** tab shows other countries as **Coming soon** with a specific reason.

---

## 4. User journey and screens

**Journey:** Landing → region (map or list) → variable + readiness → period → analysis → chart, stats, citations → AI reading → next-action chips → compare a region. Direct analysis never requires a curated story or sign-in.

**Screen 1 — Discover.** Editorial hero: "Discover [variable] trends in [place]" with the bracketed words animating between options. **The animated words come from the catalogue.** Options that are not Ready show a small "Coming soon" tag. Primary CTA: **Explore a region** (black). Secondary: **Start with a variable**. Footer line: "NASA data · visible citations · explore as guest".

**Screen 2 — Region selection.** Left: Global / Malaysia tabs, search, country cards with readiness badges, region list. Right: geographic context map. Map and list stay synchronized. Selecting does not run analysis. **Region names and boundaries are static files; readiness labels always come from the verified catalogue.** Unsupported areas explain why.

**Screen 3 — Variable and readiness.** Variable cards; only Ready or Limited variables are selectable. Selected card shows exact product and version, units, cadence, spatial resolution, record dates, measurement type (satellite estimate / model / reanalysis) and caveats. Optional neutral suggested question, e.g. "Has monthly rainfall changed over the available record?"

**Screen 4 — Period and settings.** Date range constrained to actual coverage. Aggregation: monthly. Coverage check (valid months, missing months, excluded data) computed from real data. Method shown. If the period is too short, explain and suggest a valid one.

**Screen 5 — Trend explorer.** Main: large time series (observed series, trend line, confidence band, gap markers, axes, units). Below: Trend rate | Significance | Coverage cards, then **Radar reading** (AI summary, generated automatically right after the chart renders), then next-action chips, then Sources & methods. Right sidebar: map with the selected region and compatible neighbors. Changing period or region recomputes everything.

**Screen 6 — Comparison.** Matched variable, product, period, units and aggregation. Overlay chart (blue vs orange) with shared axis. Each region's trend reported, plus the difference test (section 8). Both regions highlighted and labeled on the map. Each region and product cited.

**Screen 7 — Next actions.** Allow-listed chips computed by code: Compare with [neighbor], Try another period, Inspect seasonal pattern, Switch to annual view. Each chip appears only when its data path is verified. No free-text question box.

**Screen 8 — Save / share (stretch).** First version: a shareable URL encoding region, variable, period and comparison. Accounts only if everything else is done.

---

## 5. Design system

- **Feel:** calm, editorial, evidence-first; iOS / Manus-inspired; not a chat product. Follow the mockup PNGs, not generic dashboard templates.
- **Colors:** white canvas and cards; black `#000000` text and primary buttons (white text); grey for metadata, separators, gridlines and inactive states.
  - `#4164FF` selected region, active control, primary series
  - `#FE6237` comparison series
  - `#7CC3FF` neighboring regions, secondary cues
  - `#D7F2FA` pale tint for map water and confidence bands (never a full-screen fill)
  - `#FFB62E` Limited-coverage and warning markers, always with a text label
- **Never use color alone** for status or significance. No green/red trend labels.
- **Responsive:** desktop = chart area + right map sidebar; mobile = stacked, map in a collapsible drawer.
- **Accessibility:** WCAG AA contrast, visible focus, keyboard-operable controls, list alternative to the map, text summary for every chart, reduced-motion support.
- **Components:** `RadarHeader`, `DiscoveryTagline`, `RegionScopeToggle`, `RegionSearch`, `RegionMap`, `RegionList`, `ReadinessBadge`, `VariableCard`, `DataCoveragePanel`, `PeriodControl`, `TrendChart`, `ComparisonChart`, `TrendStatisticsCard`, `InterpretationPanel`, `NextActionChips`, `CitationDrawer`, `AnalysisStatus`.

---

## 6. Data

**Primary product:** NASA GPM IMERG Final Run, monthly, 0.1° grid (collection `GPM_3IMERGM`). Verify during the data step:
- Current version (V07 at time of writing; V08 may replace it). Use one version only and record it.
- Record start (June 2000) and latest available month (Final Run lags about 3–4 months).
- **Units: read the units attribute from the file.** The monthly product stores a mean precipitation rate (check whether mm/hr or mm/day). **Display monthly totals in mm/month**, converting by the number of hours or days in each month. Document the conversion.
- Known caveat to disclose: satellite estimates have lower skill in coastal zones and complex terrain, and changes in the satellite constellation can affect multi-year comparisons.
- Access: GES DISC download requires an Earthdata login. Used only by offline scripts, never at runtime.

**Region boundaries:** Malaysian state (ADM1) polygons. Default source: **geoBoundaries** (openly licensed; confirm the licence and record it). Use GADM only if its licence permits redistribution in this project.

**Regional aggregation (offline, Python):**
- Area-weighted mean of grid cells intersecting the polygon; weight = fractional overlap × cos(latitude).
- A month is valid if at least 80% of the region's weighted area has valid data; otherwise it is recorded as missing.
- Readiness: **Ready** if the region has at least 20 grid cells and at least 90% valid months; **Limited** if fewer cells or more gaps; **Coming soon** if not processed. Small states (Perlis, Melaka, Putrajaya) are expected to be Limited.

**Output:** one compact JSON per region and variable in `data/series/`, plus `data/catalogue.json` (readiness, product metadata, citations) and `data/regions.geojson` (simplified). Include source URL, DOI, version and access date. **Total `data/` budget: under 5 MB.**

**Candidate future products (stretch, each must pass the same checks):** GLDAS-2.1 Noah monthly (0.25°, 2000–present, model output); MERRA-2 monthly single-level (0.5° × 0.625°, 1980–present, reanalysis, coarse for small regions). Do not splice product versions.

---

## 7. Statistics method

Statistics run **at runtime in TypeScript** (`lib/analysis/`) so period changes recompute instantly. A **Python reference implementation** in `scripts/` is used in tests: TypeScript results must match Python on shared test series within a small tolerance.

**Pipeline for a selected region and period:**
1. Take the monthly series; drop missing months (report how many).
2. **Deseasonalize:** subtract each calendar month's mean over the selected period → anomalies.
3. **Trend significance:** Mann-Kendall test with **trend-free prewhitening** (estimate Sen's slope, detrend, remove lag-1 autocorrelation if significant, add the trend back, then run MK). Handle ties in the variance.
4. **Trend rate:** Sen's slope with 95% confidence interval. Display per decade (store per year).
5. **Cross-check:** ordinary least squares slope with 95% CI, shown in Sources & methods with a note that autocorrelation can make its CI too narrow.
6. **Minimum record:** at least 10 years of valid months. Otherwise show "Not enough data to test" with the reason, never a p-value.

**Verdicts (always with text, not color alone):**
- **Significant increase / decrease:** p < 0.05.
- **Not yet significant:** 0.05 ≤ p < 0.10, or a short record. Wording: "A change may be present, but the evidence is not strong enough yet."
- **No detectable trend:** p ≥ 0.10. Wording must not say "no change".
- Also report practical size: total change over the period as a percentage of the mean.

**Implementation decisions (Milestone 1; the Python reference must match these):**
- Time axis is decimal years from the period start (one month = 1/12), so gaps keep their true spacing.
- Values within 1e-9 × max(1, max|y|) count as ties (MK signs and variance), so floating-point noise after deseasonalizing is not a "change".
- Sen's 95% CI uses Sen (1968) eq. 2.6 ranks exactly as `scipy.stats.theilslopes` does (half-to-even rounding). Verified identical to scipy on a test series.
- TFPW: lag-1 autocorrelation uses only pairs exactly one month apart; "significant" means outside (−1 ± 1.96√(n−2))/(n−1). When applied, months without a valid preceding month are dropped from the MK input and the count is reported.
- Verdict direction comes from the sign of MK S (what the p-value tests), not from Sen's slope.
- Change as % of mean = Sen's slope × (months in period − 1)/12 ÷ mean of valid values; omitted if the mean is ≤ 0.
- "Short record": below 120 valid months the result is `not_testable` (no p-value). No separate short-record band maps to "Not yet significant" yet (see section 16).

**Write `docs/methods.md`** describing the method, thresholds, assumptions and limitations. The UI links to it.

**Required tests:** planted linear trend + noise (correct sign, slope close), pure noise (false-positive rate near 5% over many seeds), strong seasonal cycle with no trend (no trend after deseasonalizing), seasonal cycle + small trend (recovered), constant series, missing values, insufficient samples, date filtering, TypeScript-vs-Python parity.

---

## 8. Comparison rules

- Allowed only if both regions share product, version, variable, units, cadence, aggregation and an overlapping valid period. Otherwise the comparison is disabled with the reason.
- Use the **same matched period** for both regions.
- Report each region's trend separately.
- **Difference test:** build the difference series (region A anomalies − region B anomalies) for months valid in both, then run the same pipeline from section 7. Only state that the trends differ significantly if this test is significant. Two separate p-values are never used as evidence of a difference.
- Note differences in region size and number of grid cells.

---

## 9. AI interpretation

**Role:** explain computed evidence in plain language. The AI never computes, edits or invents numbers, and never chooses which actions exist.

**When:** one call, automatically, right after the time series renders (and once for a comparison result).

**Server route:** `POST /api/interpret`. Input is a compact summary of the evidence packet (statistics, verdict, coverage, region, product metadata, caveats, citation IDs, allowed action IDs). **Never send the raw series.**

**Output (validated JSON):**
```json
{
  "headline": "under 12 words",
  "reading": "2-3 plain sentences, grade 9 level",
  "caveats": ["short caveat strings"],
  "possibleFactors": [{"text": "hypothesis, never a cause", "support": "weak|moderate"}],
  "citationIds": ["ids from the packet only"],
  "suggestedActionIds": ["ids from the allowed list only"]
}
```

**Guardrails:**
- Every number in the AI text must appear in the packet (checked in code). Otherwise discard and use the fallback.
- Citation and action IDs must come from the packet's allow-lists.
- Possible factors are labeled as hypotheses. No causal language.
- Timeout about 8 seconds. One retry at most.
- **Cache** by `packetHash`. Demo results may be cached to a static file so judges' clicks cost nothing.
- **Per-visitor cap** (for example 10 calls per session) and a spending limit set in the Anthropic Console.

**Deterministic fallback:** a generic template filled from the computed numbers (direction, rate, verdict, coverage, period). It is not pre-written per region; it works for any result.

**Model:** Claude API. Model name from env var `ANTHROPIC_MODEL` (use a small, cheap model). Key from `ANTHROPIC_API_KEY`, server-only.

---

## 10. Evidence packet (TypeScript contract)

```ts
type Readiness = "ready" | "limited" | "coming_soon";

interface EvidencePacket {
  packetHash: string;
  isFixture: boolean;
  readiness: Readiness;
  regionId: string;
  regionName: string;
  geometryRef: string;
  gridCellCount: number;
  variableId: string;
  product: {
    provider: string; name: string; collection: string; version: string;
    sourceUrl: string; doi?: string; accessedAt: string;
  };
  units: string;                 // display units, e.g. "mm/month"
  sourceUnits: string;           // units in the source file
  cadence: "monthly";
  spatialResolution: string;     // e.g. "0.1°"
  aggregationMethod: string;     // area-weighted, fractional overlap x cos(lat)
  period: { start: string; end: string };   // YYYY-MM
  series: { date: string; value: number | null; validFraction?: number }[];
  coverage: { expected: number; valid: number; missing: number };
  statistics: {
    method: string;              // e.g. "Mann-Kendall (TFPW) + Sen's slope"
    seasonalAdjustment: string;  // e.g. "monthly climatology removed"
    autocorrelationMethod: string;
    slopePerYear?: number;
    slopeCI95?: [number, number];
    pValue?: number;
    verdict: "significant_increase" | "significant_decrease" | "not_yet_significant" | "no_detectable_trend" | "not_testable";
    changePercentOfMean?: number;
    olsCrossCheck?: { slopePerYear: number; ci95: [number, number] };
    sampleSize: number;
    assumptions: string[];
    limitations: string[];
  };
  compatibleComparisons: string[];   // regionIds
  allowedActions: string[];          // action ids for chips
  citations: { id: string; label: string; url: string }[];
  dataVersion: string;
  status: "ok" | "insufficient_data" | "error";
}
```

---

## 11. Architecture and stack

- **Next.js App Router + TypeScript**, Tailwind CSS, lean custom components (shadcn/ui optional).
  - Installed: Next.js 16.4 (`cacheComponents` on — anything reading `params`, `searchParams` or `usePathname` must sit inside `<Suspense>`), React 19.3, Tailwind 4.3 via the `@tailwindcss/turbopack` loader in `next.config.ts` (so there is no `postcss.config.mjs`). `AGENTS.md` is managed by `next dev`; leave it alone. This file stays the source of truth.
  - Design tokens live in `app/globals.css` (`@theme`): use `ink`, `muted`, `line`, `wash`, `selected`, `compare`, `neighbor`, `tint`, `warn` classes, never raw hex in components.
- **zod** (v4) for runtime validation of every data file, the evidence packet and AI output (`lib/evidence/schema.ts`). Types are inferred from the schemas with `z.infer`; do not hand-write duplicate interfaces.
- **Recharts** for charts. **Static GeoJSON rendered as SVG** for maps (MapLibre only if needed).
- **Vitest** for TypeScript tests; **pytest** for Python scripts.
- **Offline Python** (`earthaccess` or direct GES DISC download, `xarray`, `pandas`, `numpy`, `geopandas`/`shapely` for polygon overlap, `pymannkendall` for the reference implementation).
- **Vercel** hosting. No database for the MVP.

```
app/                 pages and server routes (api/interpret)
components/          design system and explorer widgets
lib/catalogue/       supported options and readiness
lib/analysis/        deseasonalize, Mann-Kendall + TFPW, Sen's slope, OLS, verdicts
lib/evidence/        schemas, packet builder, citation validation
lib/ai/              interpret call, validation, cache, fallback
data/                verified series, catalogue.json, regions.geojson
scripts/             reproducible NASA extraction and Python reference stats
tests/               analysis, parity, compatibility, routes
docs/                methods.md, mockups/, Radar-Project-UI-Brief.pdf
```

**`.env.example`:** `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` (app runtime); `EARTHDATA_USERNAME`, `EARTHDATA_PASSWORD` (offline scripts only, never deployed).

---

## 12. Implementation checklist (48 hours)

Legend: [ ] pending, [x] verified complete. Stop for review after each milestone.

**Milestone 1 — Scaffold and contracts**
- [x] Next.js, TypeScript, Tailwind, lint, Vitest, build scripts. (`npm run check` = lint + typecheck + test + build)
- [x] Design tokens (section 5) and responsive shell matching the mockups. (Placeholder panels only; checked at 1440px and 390px.)
- [x] Typed catalogue, readiness, evidence packet, citation and comparison schemas. (`lib/evidence/schema.ts`, fixture in `data/fixtures/`)
- [x] `lib/analysis` with tests from section 7, using synthetic series only. (Parity test is `it.todo` until Milestone 2.)
- [ ] `docs/methods.md` first draft. (Deferred from Milestone 1 by request.)

**Milestone 2 — Real data (critical path)**
- [ ] Verify IMERG collection, version, units, coverage and access; record findings in section 13.
- [ ] Get Malaysian ADM1 boundaries; confirm licence.
- [ ] Python script: download, aggregate, validate, export series with provenance.
- [ ] Check grid-cell counts and readiness for Pahang, Terengganu, Selangor.
- [ ] Python reference stats + TypeScript parity test passing.

**Milestone 3 — Single-region explorer**
- [ ] Landing with animated tagline from the catalogue and guest entry.
- [ ] Region map + list, synchronized; unsupported options disabled with reasons.
- [ ] Variable card with readiness and product details.
- [ ] Period control limited to valid coverage; coverage panel.
- [ ] Trend chart with real data, trend line, CI band, gaps, units, source.
- [ ] Statistics cards and verdict; recompute on changes; empty and invalid states.

**Milestone 4 — AI reading and next actions**
- [ ] `/api/interpret` with validation, number check, cache, cap, timeout.
- [ ] Deterministic fallback; tested by forcing failures.
- [ ] Next-action chips from code; shown after the reading.

**Milestone 5 — Comparison**
- [ ] Compatibility check; disabled state with reason.
- [ ] Overlay chart and dual map highlight.
- [ ] Per-region trends and difference-series test.

**Milestone 6 — Quality and launch**
- [ ] Accessibility and mobile checks.
- [ ] Full guest path test from a clean browser; outage states; verify every citation link.
- [ ] Production deploy; keys server-only.
- [ ] README (setup, provenance, method, limitations, demo steps).
- [ ] Capture demo walkthrough for the 60–90 s video.

**Stretch:** shareable URL state → more variables → accounts.
**Never cut:** real data provenance, valid calculations, the chart, citations, a working guest demo.

---

## 13. Verification log

Fill in during Milestone 2. Do not mark readiness until these are confirmed.

| Item | Finding | Source / date checked |
|---|---|---|
| IMERG collection and version | | |
| Record start and latest month | | |
| Source units and conversion | | |
| Access method | | |
| Boundary source and licence | | |
| Grid cells per region | | |
| Valid-month coverage per region | | |

---

## 14. Session protocol

1. Read this file and the mockup images. Read the PDF once at project start only.
2. Inspect the repository; plan the smallest working slice.
3. Propose the file tree and the next milestone; wait for approval before large changes.
4. Build in milestone order. Run lint, typecheck, tests and build after meaningful changes.
5. Update section 12 and section 13 as work completes. Record blockers in section 15.

**First instruction:** "Read CLAUDE.md and the mockups in docs/mockups/. Propose the file tree and Milestone 1 plan. Do not write code until I approve."

---

## 15. Acceptance criteria

A judge can: open the deployed site with no account; select a truly supported region from the map or list; select the variable and a valid period; see a genuine NASA-derived, cited time series with units; see a trend rate and valid significance result (or a clear reason it cannot be tested); change region or period and see recalculation; compare a compatible neighbor; and tell apart measurements, statistics and AI interpretation.

## 16. Open items and blockers

- Confirm: Malaysia-only MVP with global as "Coming soon" (global hotspot analysis deferred).
- Decide: should a testable but short record (e.g. 10–15 years) with p < 0.05 be capped at "Not yet significant"? Section 7 mentions "or a short record" without a threshold; currently not applied.
- Blockers: (add here during the build)
