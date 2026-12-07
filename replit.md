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

## Product

Day 1 scope: My People & Check-ins, local people management and check-in rhythms, sample-data reset, and a local Kickoff Notes scratchpad. Family Tree is a Day 2 placeholder; Gratitude Journal and Connection Prompts are Day 4 placeholders.

## User preferences

- Warm, calm, inclusive, and respectful for Muslims and non-Muslims.
- Private by default; no guilt-based notifications, relationship rankings, or religious-performance scores.
- Islamic notes or Mahram/family-tie references must be optional, clear, and never presented as definitive rulings or fatwas.
- Build only the Day 1 foundation for this initial request; keep code modular for the later interactive Family Tree.

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
