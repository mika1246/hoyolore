# HoyoLore

A bilingual English/Russian research platform with three independent HoYoverse lore encyclopedias:

- Genshin Impact / Teyvat: `/teyvat`
- Honkai: Star Rail: `/star-rail`
- Honkai Impact 3rd: `/honkai-impact`

The homepage at `/` links to each universe. Shared configuration, templates, collection-scoped search, directories and timelines keep content and chronologies independent. The two Honkai collections currently have localized empty states and no fabricated entries.

Teyvat contains 342 structured records, including 19 clearly labeled architecture demos. All 220 previous records and stable identifiers are preserved. Research-pack records retain source references, evidence levels, uncertainty and primary-text review notices. Pack-only content is not independently verified canon. New regional RU prose is marked as editorial translation; the additional prewritten Enkanomiya pack remains pending schema mapping and source review.

## Run locally

Node >=22.13.0 and npm are required.

```sh
npm ci
npm run dev
```

The starter's vinext runtime remains available: `npm run build`, then `npm start`. For standard Next.js / Render Node hosting:

```sh
npm run build:render
npm run start:render
```

Both builds work without Supabase credentials. No GitHub push or deployment is performed by these scripts.

## Architecture

`content/` remains authoritative: one JSON file per record, stable language-independent IDs, explicit encyclopedia ownership, bilingual content, source/claim relationships and uncertain chronology. `scripts/content.mjs` generates the local bundle before development/build. `lib/encyclopedias.ts` centralizes identity, routes, themes, locales and features. `components/collection.tsx` supplies scoped data to shared components. Old public archive URLs permanently redirect under `/teyvat`, preserving queries.

Timeline dates support BP dates for Teyvat and explicitly named independent calendars, exact/approximate/range/relative/unknown precision, uncertain ordering, source references, conflicting accounts and dating basis. Non-Teyvat calendars are displayed separately without invented conversions. `/teyvat/map` is reserved for future historical cartography; Honkai has no map pages or map navigation.

The optional Supabase mirror uses a versioned Postgres migration, typed scoped foreign keys, localized fields, chronology and atomic idempotent imports. Published-only RLS permits public reads and denies public writes. Production reads are opt-in and fall back to validated files on errors or parity mismatch. **Hosted Supabase is not connected or tested yet.** See [Supabase setup](docs/SUPABASE_SETUP.md) for local environment and Render configuration.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run index-content` | Refresh the file bundle |
| `npm run validate-content` | Validate schema, references, ownership, dates and localization |
| `npm test` | Knowledge and actual local PostgreSQL migration/import/RLS tests |
| `npm run test:e2e` | Browser/HTTP checks against a built standard Next.js server on port 3100 |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm run import-regional` | Preview additive regional pack import |
| `npm run import-regional -- --apply` | Add absent regional IDs without overwriting existing lore |
| `npm run audit-content` | Generate source index and research coverage report |
| `npm run db:import -- teyvat --dry-run` | Validate and preview deterministic Supabase import |
| `npm run db:import -- teyvat --apply` | Import atomically using local server-only credentials |
| `npm run db:verify` | Public read-only hosted connection and full parity checks |
| `npm run patch-report -- VERSION_ID` | Review dependency impact |
| `npm run apply-review -- review-decisions.json` | Apply exported reviews to local canonical files |
| `npm run new-record -- event my-event` | Create an incomplete authoring scaffold |

Browser tests require Chromium (`npx playwright install chromium` if unavailable). Build with `npm run build:render` before running them. Citation/review warnings are expected; structural errors are not.

## Development handoff

Read [persistent progress](docs/DEVELOPMENT_PROGRESS.md) before continuing. [Source coverage](docs/SOURCE_COVERAGE.md) and [machine-readable section coverage](docs/research-coverage.json) document integrated material and outstanding review. [Authoring guide](docs/authoring.md) describes the existing record/review workflow.

Remaining external work: configure Supabase, apply the migration, import and validate hosted parity before enabling database reads. Remaining research work: primary-text passages, source applicability, official localizations, exact northern version metadata and further enrichment. Interactive maps and advanced visualizations belong to future phases.

Entity relationship and dynamic chronology authoring: [docs/RELATIONSHIPS_AND_TIMELINE.md](docs/RELATIONSHIPS_AND_TIMELINE.md). Preview additive archive normalization with `npm run normalize-relationships`; applying requires `-- --apply`. Both Supabase migrations are required for normalized bidirectional queries.
