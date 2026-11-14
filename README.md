# Radar

Map-led Earth science trend explorer: choose a place, explore a NASA-derived signal, see what the evidence shows.

Status: **Milestone 1 (scaffold and contracts)**. The UI is a placeholder shell; no real data is loaded yet. See `CLAUDE.md` for the brief, rules and checklist.

## Setup

Requires Node 22+.

```bash
npm install
cp .env.example .env.local   # only needed from Milestone 4 (AI reading)
npm run dev                  # http://localhost:3000
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | Vitest (statistics and schema tests on synthetic data) |
| `npm run build` | Production build |
| `npm run check` | All of the above, in order |

## Layout

- `lib/analysis/`: runtime statistics (deseasonalize, Mann-Kendall with TFPW, Sen's slope, OLS cross-check, verdicts, comparison difference series)
- `lib/evidence/schema.ts`: zod contracts for the catalogue, readiness, citations, comparisons and the evidence packet
- `app/`, `components/`: pages and the responsive shell
- `data/fixtures/`: illustrative test fixtures only (`isFixture: true`, not real data)
- `scripts/`: offline Python data pipeline (Milestone 2)

Setup notes, provenance, method, limitations and demo steps are completed in Milestone 6.
