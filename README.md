# Radar

### Follow the signal. Investigate the change.

Radar is an agentic earth science trend explorer that helps people investigate environmental change with data, clear visualizations, and statistical evidence.

Choose a supported place and Earth science variable. Explore a cited time series. Then see **what is changing, where it is changing, how much it is changing, and whether the observed trend is statistically significant**.

Radar’s agent guides the investigation by checking data availability, suggesting relevant comparisons, and explaining computed results. The analysis remains grounded in data and statistical methods—not chatbot guesswork.

---

## How it works

1. **Choose a place** with data available for the investigation.
2. **Select an Earth science variable** and review its coverage.
3. **Explore the time series** and adjust the region or period.
4. **Inspect the evidence:** trend estimate, significance, sources, and limitations.
5. **Follow a clue** by comparing a compatible nearby region.

## What Radar includes

- **Time-series analysis** with seasonal deseasonalization, Mann–Kendall testing with TFPW, Sen’s slope, and an OLS cross-check.
- **Comparison support** for difference series between regions.
- **Evidence contracts** that validate catalogue entries, readiness, citations, comparisons, and analysis packets.
- **Agent-guided exploration** for data availability, useful comparisons, and plain-language interpretation of computed results.
- **Responsive interface** for exploring the investigation on different screen sizes.

> Radar distinguishes measurements, statistical results, and interpretation. Illustrative fixtures are not presented as real-world findings.

## Get started

### Requirements

- Node.js 22 or newer
- npm

### Install and run

```bash
npm install
cp .env.example .env.local   # needed from Milestone 4 (AI reading)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Development commands

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks without emitting files |
| `npm test` | Run Vitest tests, including statistics and schema tests on synthetic data |
| `npm run build` | Create a production build |
| `npm run check` | Run the full check sequence |

## Project structure

```text
app/                    Application routes and pages
components/             Responsive interface and reusable UI
lib/analysis/           Trend statistics and comparison calculations
lib/evidence/schema.ts  Zod contracts for data, readiness, citations, and evidence
data/fixtures/           Illustrative test fixtures (not real-world data)
scripts/                Offline Python data pipeline (Milestone 2)
```

`data/fixtures/` contains illustrative test data only. Fixtures are marked `isFixture: true` and should not be interpreted as NASA observations or analysis results.

## Analysis and evidence

Radar’s runtime analysis lives in `lib/analysis/`. It includes:

- Deseasonalization
- Mann–Kendall trend testing with trend-free pre-whitening (TFPW)
- Sen’s slope
- An ordinary least squares (OLS) cross-check
- Trend verdicts
- Comparison difference series

Evidence and data contracts are defined in `lib/evidence/schema.ts` using Zod. They cover the catalogue, readiness, citations, comparisons, and the evidence packet passed through the application.

## Project status

Setup guidance, data provenance, statistical method, limitations, and demo steps are documented as part of **Milestone 6**. Offline data preparation is handled by the Python pipeline under `scripts/` as part of **Milestone 2**.

## Contributing and verification

Before submitting changes, run the project check sequence:

```bash
npm run check
```

This runs the configured lint, type, test, and production-build checks.
