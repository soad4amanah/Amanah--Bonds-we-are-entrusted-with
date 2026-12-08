# Amanah (أمانة)

“The Bonds We Are Entrusted With” — a private, intentional relationship-care companion for the BuildGood Ramadan Global Buildathon, Productivity track.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

- Day 1 is browser-local only. Do not introduce a database, authentication, analytics, or cloud sync for personal data without a new user request.
- A person has one unified record even when they have multiple roles, such as Aunt and Neighbor. The future Family Tree must reuse these records.
- The four product pillars are Remember, Appreciate, Reconnect, and Express.
- Family Tree connection anchors are social links, not proof of biological lineage. Optional Mahram awareness must disclose role assumptions and missing marriage/milk-kinship context.

## Product

My People & Check-ins provides local people management (including optional manual phone/email fields with zero device permissions), check-in rhythms, Group Outreach by circle/branch (with editable group drafts, copy/mailto/sms helpers, and group check-in logging), and sample-data reset; Kickoff Notes is a local scratchpad. Family Tree is interactive and reuses the same people, with category filters, bond inspection, optional Mahram awareness, pan/zoom, and clean PNG/print export. Gratitude Journal stores private local reflections optionally linked to people or pillars with quick check-in/details actions. The Connection Prompts view offers a Ramadan Mode / Year-Round Mode switcher centering on the self-paced Ramadan Bonds Journey (Deen & Dunya) and Year-Round Bonds Journey (Living Amanah); each intention supports multiple assigned people, per-person check-ins and gratitude handoffs, and private local reflection notes. A single-file dated JSON Export Data action and a validated Import Data (Replace Current) restore action in the shell let users back up and restore all browser-local Amanah data (`amanah-data-YYYY-MM-DD.json`) with instant cross-view sync.

## User preferences

- Warm, calm, inclusive, and respectful for Muslims and non-Muslims.
- Private by default; no guilt-based notifications, relationship rankings, or religious-performance scores.
- Islamic notes or Mahram/family-tie references must be optional, clear, and never presented as definitive rulings or fatwas.
- Keep all views (My People & Check-ins, Family Tree, Gratitude Journal, Connection Prompts & Ramadan Bonds Journey, and Kickoff Notes) synced on the unified localStorage people store.

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
