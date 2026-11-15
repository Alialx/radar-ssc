# Radar — Project Brief and Working Instructions

This single file replaces `AGENTS.md`, `PROJECT_CONTEXT.md`, `IMPLEMENTATION_PLAN.md` and the old `README.md` notes. Claude Code loads it automatically at the start of every session. (If you switch to Codex, copy it to `AGENTS.md`.)

## 0. How to use this file

- **This file is the source of truth.** Where it differs from `docs/Radar-Project-UI-Brief.pdf`, this file wins. It contains newer decisions than the PDF.
- **Visual reference:** `docs/mockups/region-selection.png`, `docs/mockups/trend-explorer.png`, `docs/mockups/comparison.png` (exported from PDF pages 20–21). Use these for layout and styling.
- **The PDF is background.** Read it once at project start. After that, open it only if a question cannot be answered from this file or the mockups.
- **Keep section 12 (Implementation checklist) updated** as work progresses. Do not tick an item until it works end to end.

---

## 1. Non-negotiables

1. **Never invent, simulate or silently substitute NASA measurements, coverage, statistics, citations or availability.** Fixtures and mockups must be visibly labeled (grey "Illustrative preview" tag, `components/ui/IllustrativeTag.tsx`) and flagged `isFixture: true` in data.
2. **Numbers come from code only.** Data prep, aggregation, missing-data handling, statistics and comparison compatibility are deterministic and tested. The AI never authors or alters a number.
3. **The product works without AI.** If the AI call fails, times out or returns invalid output, show the deterministic fallback (section 9).
4. **No causal claims from correlation.** A non-significant result is not proof of no change. Always disclose method, seasonality handling, autocorrelation handling, missing data, spatial scale and period.
5. **Map and chart are primary.** No chat-first screens. Keep map and region list synchronized, with an accessible list alternative.
6. **Guest-first.** A judge must complete a full investigation with no sign-in. Accounts are optional (added 2026-11-14 by request): Supabase, Google or email + password, used only to save and share investigations. Nothing may require signing in, and the app must work with the Supabase env vars unset.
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
- Malaysia as the anchor country. **All 16 states and federal territories are processed** (10 Ready, 6 Limited; section 6 and 9). **Sarawak is the suggested starting region** (decided 2026-11-14).
- One variable: monthly precipitation from **NASA GPM IMERG Final Run monthly** (version verified in the data step).
- One documented trend and significance workflow (section 7).
- One matched two-region comparison (section 8).
- One AI interpretation call per result, with fallback (section 9).
- Readiness states for every country, region, variable and product combination.

**Stretch (only after MVP is complete and deployed)**
- More variables: GLDAS soil moisture, MERRA-2 temperature (each must pass section 6 checks).
- Shareable investigation links (state encoded in the URL, no accounts).
- Accounts and saved investigations. (Built early by request; see Screen 8 and `docs/accounts.md`.)

**Out of scope**
- Arbitrary user-drawn polygons, global hotspot mining, forecasting or projections, multi-agent orchestration, full GIS tools, unrestricted news or research crawling, a free-text AI question box, mandatory accounts.
- The **Global** tab shows other countries as **Coming soon** with a specific reason.

---

## 4. User journey and screens

**Journey (revised 2026-11-14, supersedes the PDF order):** Landing → **variable** (`/explore`) → **region** on a Malaysia map or list (`/explore/[variableId]`) → **period page** (`/explore/[variableId]/[regionId]/setup?from=&to=`, decided 2026-11-14, replaces the pop-up) with timeline, coverage check and local context → **analysis** (`/explore/[variableId]/[regionId]?from=YYYY-MM&to=YYYY-MM`) → chart, stats, citations → AI reading → next-action chips → compare a region. Opening an analysis URL without a valid period redirects to the period page. Every step keeps its selections in the URL (`lib/explore/urls.ts`) and shows `StepNav` (step indicator with links back to completed steps + a quiet "← Back"). The URL is the shareable link (no accounts). Direct analysis never requires a curated story or sign-in.

**Screen 1 — Discover (built 2026-11-14, `components/discover/`).** Two-line headline "Discover [variable] / trends in [emoji state]". The variable word and the state alternate on ~1.4 s beats (~2.8 s per full cycle). Below it:
- variable chips (Rainfall, Haze, Moisture, Temperature) and a dot-separated state row (8 featured states with Fluent Emoji) plus a "next state" button;
- a black **Explore a region** CTA, which goes to `/explore/<variable>` when the active variable is Ready, else `/explore`;
- an "Explore as guest · no sign-in needed" link.

A decorative "Radar agent" cursor glides to whatever is about to change.

**Below the hero: "Get to know Radar Agent"** (`components/discover/RadarAgentSection.tsx`, added 2026-11-15). Neutral greys only. A floating "Radar Agent" pill holding the hero's agent cursor (`PointerSvg` from `AgentCursor.tsx`, gently swaying) with eight example questions drifting around it on two depth layers (illustrative, not buttons; an sr-only list carries them for screen readers), then the tagline "From questions to insights, Radar guides every step of your investigation." Continuous motion is CSS keyframes in `app/globals.css` (transform/opacity only; hover effects via `:has()`, no re-renders); `motion` runs only the one-time scroll-in entrance. The hero is `100dvh − 12rem` tall so this section's heading peeks above the fold as a cue to scroll. The scattered layout applies from 1024 px; below that a compact layout shows six phrases with smaller drift.

Rules:
- **The words come from the catalogue** (`taglineWord`, `shortLabel`), and options that are not Ready show "Soon".
- Clicking a chip or state pins it and pauses cycling for 8 s; cycling also stops while the tab is hidden.
- Reduced motion: a static "Discover rainfall trends in 🦜 Sarawak" with the cursor at rest. Sarawak is the first featured state.
- Screen readers hear one static sentence.
- The cursor is hidden below 640 px.

**Screen 2 — Region selection (step 2, after the variable).** Left: All Malaysia / Peninsular / Borneo tabs, search, region list with readiness badges for the chosen variable. Right: SVG map (`components/region/MalaysiaMap.tsx`, d3-geo) of the 16 states and federal territories (cities are labels for orientation only; they are too small for a trend). Continue goes to the period page; `?region=` preselects a state. **Sarawak is listed first with a "Suggested" tag** (`SUGGESTED_REGION_ID` in `lib/catalogue/index.ts`), also first in the analysis page's region menu and the landing state row. Map and list stay synchronized. Selecting does not run analysis. **Region names and boundaries are static files; readiness labels always come from the verified catalogue.** Unsupported areas explain why.

**Screen 3 — Variable and readiness (now step 1, `/explore`).** Redesigned 2026-11-14 (`components/variable/VariableFolder.tsx`): centred heading in the landing face, variable cards peeking out of an SVG file folder; hover/focus lifts a card and fills it with its variable colour; selecting pulls it out into a detail panel (shared layout animation); below 768 px a tinted accordion. Only Ready or Limited variables can continue to step 2; Coming soon cards open to show the planned product only. Selected card shows exact product and version, units, cadence, spatial resolution, record dates, measurement type (satellite estimate / model / reanalysis) and caveats. Optional neutral suggested question, e.g. "Has monthly rainfall changed over the available record?"

**Screen 4 — Period page (step 3, `components/period/`).** A page, not a dialog (revised 2026-11-14). Heading "When should we look at [variable] in [emoji] [state]?" and the valid record. A dual-handle timeline over the whole record (snaps to months; arrows = month, Page keys = year, Home/End) with a coverage strip (one tick per month, valid or missing, never values), quick pills (full record, 20/15/10-year windows, then Last 5 years / 24 / 12 / 6 months) and an "Exact dates" fallback. Live check line (valid, missing, grid cells, testable). Ranges under 10 years open as **chart only** ("View months"; the trend card says "Not enough data to test", decided 2026-11-14); Run is disabled only when the range has no valid month. Context datasets are "clues": bars on the same year scale, overlap highlighted, expandable source card, "Context only". The AgentCursor tours the bars, strip and check line with question chips; answers come from `lib/period/questions.ts` (metadata + computed values, no AI, context answers end with the not-a-cause reminder) and the same Q&A is a "Questions about this data" list for keyboard, screen readers and mobile.

**Screen 5 — Trend explorer (step 4).** Restyled 2026-11-14: series in the variable colour, black trend line, CI band in the variable tint, cards "How fast is it changing?" / "Is the change real?" / "How complete is the data?" with one plain sentence each (`lib/explore/format.ts`) and the method in grey, sidebar map is `MalaysiaMap mode="context"`. Layout follows the NO₂ reference: control bar (variable, region, period, aggregation, Update analysis) above the chart; map card on the right; full-width "Local context & next steps" panel below. Main: large time series (observed series, trend line, confidence band, gap markers, axes, units). Below: Trend rate | Significance | Coverage cards, then **Radar reading** (AI summary, generated automatically right after the chart renders), then next-action chips, then Sources & methods. Right sidebar: map with the selected region and compatible neighbors. Changing period or region recomputes everything.

**Screen 6 — Comparison (built 2026-11-15, `/compare?variable=&a=&b=&from=&to=`, `components/compare/`, `lib/compare/`).** At most two regions: region 1 plus an optional region 2 (chips for region 1's neighbours, the Region 2 menu, or a click on the map). Matched variable, product, period, units and aggregation; the period is clipped to the record both share. Overlay chart (blue `selected` vs orange `compare`) with a shared axis, each region's trend line, and a "Difference" view of the A − B anomaly series the test runs on. The three cards are **toggles** (How fast / Is it real / How complete): one question at a time, both regions side by side, then what the pair shows together (rate gap with CIs, the difference test, months in both + size note). The **agent cursor walks through each card** (A → B → together) with sentences from `lib/compare/walkthrough.ts` (computed values only, no AI); hovering the bubble pauses it, "Hide guide" turns it off, and the numbered step chips plus a live text line give the same walkthrough to keyboard, screen-reader and mobile users. Both regions highlighted and labeled on the map. Product, boundaries and caveats cited. **Save and Share work for comparisons too (2026-11-15):** a comparison is an investigation with an optional `compareRegionId` (migration 0003), validated with the same compatibility check, reopened at `/compare`, and summarised on cards by its difference test. Its summary image (`lib/share/comparisonCard.ts` + `drawComparisonCard.ts`, 1200 × 1500 PNG) leads with the difference-test verdict, then one panel per region (rate, own verdict, coverage), the gap / difference test / months-in-both boxes, an overlay chart with both trend lines, one caveat line per flagged region plus the size note, and the source, method, link and not-a-cause footer.

**Screen 7 — Next actions.** Allow-listed chips computed by code: Compare with [neighbor], Try another period, Inspect seasonal pattern, Switch to annual view. Each chip appears only when its data path is verified. No free-text question box.

**Screen 8 — Save / share (revised 2026-11-15).** Result actions are **Share** and **Save**. Share opens a modal (`components/share/ShareDialog.tsx`) with a preview of the summary image (the exact PNG that downloads, drawn on a canvas by `lib/share/drawSummaryCard.ts` from `lib/share/summaryCard.ts`, values copied from the analysis result only) and two choices: **Share to Community** (needs an account; explicit confirmation of public visibility; a separate `community_posts` row, never a change to a saved investigation) and **Download summary image** (works for guests), plus a small "Copy link to this analysis". Save (title + URL state only, never numbers) stays private. `/investigations` shows the user's saved investigations and Community posts as cards with the recomputed verdict; `/community` lists published posts (no filters yet; the feed query takes an options object for them later). Private `/i/<shareId>` links still work. Sign-in (`/sign-in`) is Google (OAuth via Supabase, return route `/auth/callback`) or email + password with no confirmation email. Setup and security model: `docs/accounts.md` (run migrations 0001, 0002 and 0003).

---

## 5. Design system

- **Type:** DM Sans for all text (headings at 700), DM Mono for numbers, units and dates (`font-mono`). Loaded with `next/font/google`. **Exception:** the landing headline uses Inter Tight 800, tracking −0.04em (`font-headline`, loaded only by `app/page.tsx`).
- **Landing variable colours** (tokens `var-rain`, `var-haze`, `var-moisture`, `var-heat`; each ≥ 3:1 on white, enforced by a test): Rainfall `#4164FF`, Haze `#6B7280`, Moisture `#0F8B8D`, Temperature `#FA5C31` (not `#FE6237`, which is 2.99:1).
- **Card fills** (`components/variable/variableColors.ts`, shared with the landing): white text needs 4.5:1, so Moisture fills use `#0D7F81` and Temperature `#CC4317` (tested).
- **Emoji:** Microsoft Fluent Emoji, Flat style (MIT; `public/emoji/`, licence file alongside), self-hosted, never system emoji fonts.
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
- Current version (V07 at time of writing; V08 may replace it). Use one version only and record it. **Verified 2026-11-14: V07 (files V07B), see section 13.**
- Record start and latest available month. **Verified: V07 runs 1998-01 to 2025-09 (it includes the TRMM era; latest month ~14 months behind, not 3–4).**
- **Units: read the units attribute from the file.** The monthly product stores a mean precipitation rate (check whether mm/hr or mm/day). **Display monthly totals in mm/month**, converting by the number of hours or days in each month. Document the conversion.
- Known caveat to disclose: satellite estimates have lower skill in coastal zones and complex terrain, and changes in the satellite constellation can affect multi-year comparisons.
- Access: GES DISC download requires an Earthdata login. Used only by offline scripts, never at runtime.

**Region boundaries:** Malaysian state (ADM1) polygons. Default source: **geoBoundaries** (openly licensed; confirm the licence and record it). Use GADM only if its licence permits redistribution in this project.

**Regional aggregation (offline, Python):**
- Area-weighted mean of grid cells intersecting the polygon; weight = fractional overlap × cos(latitude).
- A month is valid if at least 80% of the region's weighted area has valid data; otherwise it is recorded as missing.
- Readiness: **Ready** if the region covers at least 20 grid cells' worth of area (sum of overlap fractions, so coastal slivers do not count as whole cells; decided 2026-11-14) and at least 90% valid months; **Limited** if less area or more gaps; **Coming soon** if not processed. Small states (Perlis, Melaka, Putrajaya) are expected to be Limited.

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

**Limited regions: what the agent must know (decided 2026-11-14).** Limited states stay selectable on purpose. They have complete records, but their area is too small for a robust state average from a 0.1° grid (about 11 km cells). Ready needs at least 20 cells' worth of area.

| Limited state | Cells touched | Area in cells |
|---|---|---|
| Kuala Lumpur | 6 | 2.0 |
| Labuan | 5 | 0.8 |
| Melaka | 25 | 13.5 |
| Penang | 20 | 8.6 |
| Perlis | 15 | 6.7 |
| Putrajaya | 4 | 0.4 |

When `packet.readiness === "limited"`, the reading must:
- **Say why the state is Limited:** small area, few satellite grid cells, and much of each cell lying outside the state (coast or neighbouring state). This is a caveat, not a "no data" message.
- **Not present the trend as a state-wide finding** with the same confidence as a Ready state. Suggest comparing with a Ready neighbour (e.g. Selangor for Kuala Lumpur and Putrajaya, Kedah for Perlis and Penang, Sabah for Labuan, Negeri Sembilan or Johor for Melaka) only when that action ID is in the packet's allow-list.
- **Expect larger edge effects** for the federal territories: Kuala Lumpur and Putrajaya sit inside Selangor's grid cells, and Labuan is an island covering under one cell.

Other data facts the agent should know:
- The record is IMERG V07, 1998-01 to 2025-09.
- It mixes the TRMM era (to 2014) and the GPM era. Never attribute a change around 2014 to the climate without that caveat.
- Every state has 333 of 333 valid months.

**Haze (MAIAC AOD): what the agent must know (decided 2026-11-15).** Every one of these must be honoured by the AI reading, the deterministic fallback and any future comparison text:
- **AOD is not air quality.** It measures aerosol loading in the whole atmospheric column, not ground-level PM2.5 or what people breathe. Never say "air quality worsened/improved" or give health advice from AOD.
- **All 16 states are Limited for haze**, because of spatial coverage, not missing data. AOD is available for 98–100% of months, but retrievals covered ≥ 80% of the state in only 1–66% of months (Johor 1%, Pahang 2%, Sabah 3%, Sarawak 8% … Labuan 66%), mainly because of cloud. Each state's reason in the catalogue quotes its numbers.
- **Low-coverage months are kept, not dropped** (`validFraction` < 0.8). The analysis card counts them for the selected period; the reading must say such months may not represent the whole state and should be read with caution. Never describe the haze record as complete or high-confidence.
- **January–May 2022:** NASA notes an AOD dip in MAIAC data (product caveat, not corrected). Never interpret a change in early 2022 as real without this caveat.
- **Clouds and smoke:** thick smoke can be screened out as cloud, so the haziest days may be under-represented; monsoon months have the fewest retrievals.
- **Sensors:** Terra (from 2000) and Aqua (from mid-2002) are combined; the number of overpasses changes over the record.
- **Fire (FIRMS) is context only.** Detections can include gas flares and industrial heat (e.g. Labuan). Never say fires caused a haze value or trend; MODIS and VIIRS counts are never joined.
- The 7 null months (Kuala Lumpur 2, Putrajaya 5) had no retrieval at all; they are missing, never zero.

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
- **Motion:** `motion` (Framer Motion's current package; import from `motion/react`) for the landing animation only. **Icons:** `lucide-react` (`components/variable/variableIcons.tsx`).
- **Charts:** hand-written SVG (`components/explorer/TrendChart.tsx`); Recharts not installed (add only if a chart needs it).
- **Maps:** hand-drawn SVG with `d3-geo` (`MalaysiaMap`, region step and analysis sidebar). Leaflet was retired 2026-11-14 (the `leaflet` / `react-leaflet` packages are still installed and can be removed). No tile server or API key: water is the `tint` background, neighbouring land is Natural Earth 1:50m (public domain, `data/regions/context-land.geo.json`), states are geoBoundaries ADM1 (`data/regions/malaysia-adm1.geo.json`), and country/sea/city labels come from `lib/map/labels.ts`. CARTO basemaps were tried and now require an API key. Both geometry files are display-only and are rebuilt by `scripts/boundaries/*.py`; Milestone 2 aggregation must use full-resolution boundaries.
- **Vitest** for TypeScript tests; **pytest** for Python scripts.
- **Offline Python** (`earthaccess` or direct GES DISC download, `xarray`, `pandas`, `numpy`, `geopandas`/`shapely` for polygon overlap, `pymannkendall` for the reference implementation).
- **Vercel** hosting. **Supabase** (Postgres + Auth) only for optional accounts: `@supabase/ssr` server clients, `proxy.ts` refreshes the session, row-level security on `investigations`, public share links through the `get_shared_investigation` function (`supabase/migrations/`). All Supabase calls are server-side; session reads sit inside `<Suspense>`.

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

**`.env.example`:** `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, optional `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SITE_URL` (app runtime, server-only; never the service-role key; Google OAuth credentials live only in Supabase); `EARTHDATA_USERNAME`, `EARTHDATA_PASSWORD` (offline scripts only, never deployed).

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
- [x] Verify IMERG collection, version, units, coverage and access; record findings in section 13. (`scripts/imerg/verify.py`)
- [x] Get Malaysian ADM1 boundaries; confirm licence. (geoBoundaries gbOpen MYS-ADM1, ODbL 1.0; display-simplified copy only. Full-resolution file still needed for aggregation.)
- [x] Python script: download, aggregate, validate, export series with provenance. (`scripts/imerg/download.py` keeps a Malaysia window per month and deletes each 19 MB global file; `aggregate.py` writes `data/series/imerg-monthly/*.json`, `data/catalogue.json`, `lib/catalogue/series.generated.ts`. Setup: `python -m venv .venv` + `scripts/requirements.txt`.)
- [x] Check grid-cell counts and readiness for Pahang, Terengganu, Selangor. (All 16 states processed: 10 Ready, 6 Limited; see section 13.)
- [x] Python reference stats + TypeScript parity test passing. (`scripts/reference/radar_stats.py`, checked against scipy and pymannkendall; 14 shared cases in `tests/parity/cases.json` incl. real IMERG series.)

**Milestone 3 — Single-region explorer**
- [x] Landing with animated tagline from the catalogue and guest entry. (Checked in real Chrome: headline, chips and state row change within ~30 ms of each other; pinning pauses ~8 s; reduced motion static; fits 375 px.)
- [ ] Region map + list, synchronized; unsupported options disabled with reasons. (UI built on the illustrative catalogue; tick when real readiness is wired.)
- [ ] Variable card with readiness and product details. (UI built; product details pending Milestone 2 verification.)
- [ ] Period control limited to valid coverage; coverage panel. (Period page with timeline built on real IMERG coverage; needs a real-browser pass of drag, keyboard and the agent tour.)
- [x] Trend chart with real data, trend line, CI band, gaps, units, source. (Real IMERG V07, all 16 states.)
- [ ] Statistics cards and verdict; recompute on changes; empty and invalid states. (Built on fixtures.)

**Milestone 4 — AI reading and next actions**
- [ ] `/api/interpret` with validation, number check, cache, cap, timeout.
- [ ] Deterministic fallback; tested by forcing failures.
- [ ] Next-action chips from code; shown after the reading.

**Milestone 5 — Comparison**
- [x] Compatibility check; disabled state with reason. (`lib/compare/compatibility.ts`, tested; same region twice falls back to "Pick a second region".)
- [ ] Overlay chart and dual map highlight. (Built and server-rendered for rainfall and haze; needs a real-browser pass of hover, the chart toggle and the agent cursor walkthrough.)
- [x] Per-region trends and difference-series test. (`lib/compare/compare.ts` + walkthrough wording tests, incl. "never says the trends differ unless the difference test is significant".)

**Milestone 6 — Quality and launch**
- [ ] Accessibility and mobile checks.
- [ ] Full guest path test from a clean browser; outage states; verify every citation link.
- [ ] Production deploy; keys server-only.
- [ ] README (setup, provenance, method, limitations, demo steps).
- [ ] Capture demo walkthrough for the 60–90 s video.

**Variables added early:** Haze (MAIAC AOD) imported 2026-11-15 with converter tests; analysis cards show low-coverage months and the Limited reason.

**Stretch:** shareable URL state → more variables → accounts. (URL state, save, share links, accounts, the Community page and the summary images are built, for single regions and comparisons; accounts and Community need a Supabase project with migrations 0001–0003, see `docs/accounts.md`.)
**Never cut:** real data provenance, valid calculations, the chart, citations, a working guest demo.

---

## 13. Verification log

Fill in during Milestone 2. Do not mark readiness until these are confirmed.

| Item | Finding | Source / date checked |
|---|---|---|
| IMERG collection and version | `GPM_3IMERGM` **V07** (granules `3B-MO.MS.MRG.3IMERG.*.V07B.HDF5`), CMR concept C2723754851-GES_DISC, DOI 10.5067/GPM/IMERG/3B-MONTH/07. One version only. | CMR + file headers, 2026-11-14 |
| Record start and latest month | **1998-01 to 2025-09**, 333 monthly granules, no gaps. Spans TRMM era and GPM era (disclosed as a caveat). | CMR search, 2026-11-14 |
| Source units and conversion | `Grid/precipitation` in **mm/hr** (mean rate), dims (time, lon, lat), fill −9999.9, 0.1° cell centres. Display mm/month = rate × 24 × days in month. | HDF5 attributes, 2026-11-14 |
| Access method | Earthdata login (`earthaccess`, credentials in `.env.local`, GES DISC app authorised); offline scripts only. Each global file (~19 MB) is reduced to a 98–121°E, 0.5°S–8.5°N window and deleted. | 2026-11-14 |
| Boundary source and licence | geoBoundaries gbOpen MYS ADM1 (MYS-ADM1-15666254, 16 units, year represented 2017), from OpenStreetMap; **ODbL 1.0** (attribution required; derived data stays ODbL). Neighbouring land: Natural Earth 50m, public domain. | geoboundaries.org API, 2026-11-14 |
| Grid cells per region | Touched (area-equivalent) cells: Johor 213 (155.8) Ready; Kedah 117 (77.4) Ready; Kelantan 159 (121.3) Ready; Kuala Lumpur 6 (2.0) Limited; Labuan 5 (0.8) Limited; Melaka 25 (13.5) Limited; Negeri Sembilan 74 (54.2) Ready; Pahang 358 (294.2) Ready; Penang 20 (8.6) Limited; Perak 219 (169.7) Ready; Perlis 15 (6.7) Limited; Putrajaya 4 (0.4) Limited; Sabah 736 (604.2) Ready; Sarawak 1158 (1006.7) Ready; Selangor 98 (64.6) Ready; Terengganu 152 (104.9) Ready. | `aggregate.py`, 2026-11-14 |
| MAIAC AOD product | MCD19A2 Collection 6.1 (MAIAC), 550 nm, via Earth Engine `MODIS/061/MCD19A2_GRANULES`, DOI 10.5067/MODIS/MCD19A2.061, NASA LP DAAC. Processed in Colab (dataset owner) to monthly state means with `valid` (fraction of state pixels with ≥ 1 qualifying retrieval) and `obs` (mean qualifying retrievals per pixel). | CSV sha256 recorded in each series file, 2026-11-15 |
| MAIAC record and gaps | 2000-03 to 2025-09, 16 states × 307 months, no duplicates; 7 null AOD months (KL 2, Putrajaya 5, all with `valid` = 0). | `maiac_csv_to_series.py`, 2026-11-15 |
| MAIAC pixels and readiness | Pixels: Sarawak 144,804; Sabah 86,628; Pahang 42,276; Perak 24,359; Johor 22,419; Kelantan 17,376; Terengganu 15,052; Kedah 11,089; Selangor 9,270; Negeri Sembilan 7,786; Melaka 1,949; Penang 1,230; Perlis 955; KL 285; Labuan 110; Putrajaya 56. All **Limited**: months with ≥ 80% of pixels covered range 0.7% (Johor) to 65.8% (Labuan). No month removed for low coverage. | Earth Engine counts + `maiac_csv_to_series.py`, 2026-11-15 |
| Valid-month coverage per region | 333 of 333 months valid (100%) in every state under the 80%-valid-area rule. | `aggregate.py`, 2026-11-14 |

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
- The app reads the real `data/catalogue.json` (IMERG V07). `data/fixtures/catalogue.malaysia.fixture.json` remains for schema tests only.
- Decide: default analysis period. The record starts in 1998 (TRMM era); constellation change around 2014 is disclosed but not modelled.
- Context registry `data/context/registry.json` holds metadata only for `fish_landings` and `crops_state` (checked on data.gov.my 2026-11-14); no context values are ingested yet.
- Decide: whether to add a "Malaysia (nationwide)" region, and whether NO₂ becomes a stretch variable (TROPOMI is ESA; NASA's OMI covers 2004–present).
- Haze (MAIAC AOD, MCD19A2 v6.1) is live, all 16 states Limited (section 9 and 13). Rebuild: `python scripts/catalogue/maiac_csv_to_series.py <csv>` then `python scripts/catalogue/import_series.py maiac-aod-monthly`. Low-coverage months are kept and flagged, never dropped (decided 2026-11-15). Still to decide: whether to add AERONET (USM_Penang) agreement to Sources & methods, and whether the landing should show Haze as "Limited" instead of selectable without a tag.
- FIRMS monthly CSVs (MODIS 2000-11–2026-08, VIIRS 2012-01–2026-07, 16 states + 5 Indonesian provinces) are received but not yet in the repo; planned as a "Context only" clue on the period page.
- Blockers: (add here during the build)
