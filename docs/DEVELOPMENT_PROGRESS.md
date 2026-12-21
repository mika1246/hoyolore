# HoyoLore development progress

Updated: 2026-10-10 (Europe/Belgrade)

## Current implementation status

The original five development phases and the entity-relationship/dynamic-timeline phase are locally implemented. Final verification results are recorded below. The application remains file-backed by default. Supabase schema, importer and read integration are functional in local tests; **public hosted connection settings are configured locally; hosted schema/import parity remains incomplete**. Do not describe the hosted migration as complete until the public smoke/parity command passes against the selected project.

No GitHub push, Render deployment or destructive database operation has been performed. Implementation files are staged locally for review; no commit has been created. User-provided research/specification files are preserved.

## Completed tasks

### Phase 1 — audit and preservation

- Read `hoyolore_codex_next_phase.md` and both research packs; audited routes, shared components, content schemas, identifiers, import tools, localization, search, timeline filters, validation and runtime configuration.
- Baseline: 220 records, including 19 labeled demos; 194 provenance-tagged core research records. Existing content tests and validation passed.
- Confirmed there was no Supabase implementation. SQLite/Cloudflare scaffold is retained separately and is not used as a Postgres connection.

### Phase 2 — three independent encyclopedias

- Editorial bilingual HoyoLore landing page; `/teyvat`, `/star-rail`, `/honkai-impact` entry points.
- Central configuration for stable encyclopedia IDs, names, games, prefixes, themes, features, locales and calendars.
- Shared collection context, page templates, articles, navigation, search, directories and timeline filters; all collection access is scoped by encyclopedia.
- Common History, Timeline, Characters, Civilizations, Factions, Locations, Events, Sources and Theories sections. Honkai collections have localized, functional empty states and no fabricated entries.
- Existing Teyvat IDs, prose, relationships, search, filters and language preference preserved. Old public URLs redirect permanently under `/teyvat`, preserving query strings; unknown records/routes return server 404.
- Existing organization terms appear alongside typed faction records without duplicate concepts. Existing civilization concepts remain accessible through the civilization directory.
- `/teyvat/map` is reserved; other universes reject map routes. Schematic map removed from active history UI; no map development performed.
- Dates support independent calendar labels, exact/approximate/range/relative/unknown precision, uncertain ordering, competing accounts, source references and canonical/reconstructed/unknown dating basis. Non-Teyvat calendars stay separate and get no invented BP conversions.

### Phase 3 — Supabase mirror

- Additive versioned Postgres migration for encyclopedia configuration, lossless lore entries, localized fields, typed references, chronology and import tracking. Type-specific invoker views cover entities, sources, claims, relationships and theories.
- Encyclopedia-scoped primary/foreign keys, indexes, published-only RLS; anon/authenticated cannot write or execute imports. Unpublished translations/references are hidden. Server secrets are used only by the CLI importer.
- SDK import tool with dry run, deterministic content/import hashes, duplicate detection, stable-ID upserts, atomic transaction rollback and repeat import markers. No truncation or deletion.
- Public read-only smoke/full parity command compares exact records, translated fields, active typed references and chronology across all three universes.
- Opt-in server database reads verify hashes against files and fall back safely. File content remains authoritative.
- Secret-safe `.env.example` and exact local/Render setup in `docs/SUPABASE_SETUP.md`.
- Existing vinext build/start preserved; standard Next.js `build:render`/`start:render` added without Cloudflare runtime requirements.

### Phase 4 — regional research import

- 122 additive records across the regional pack: 32 characters, 10 locations, 18 events, 2 eras, 34 source leads, 4 claims, 8 factions, 6 civilizations, 2 administrative/unknown versions, 6 relationships.
- Total: **342 records** — 67 characters, 6 civilizations, 24 claims, 13 eras, 50 events, 8 factions, 23 locations, 8 regions, 29 relationships, 69 sources, 32 terms, 11 versions, 1 preserved geometry, 1 preserved territory.
- Full comparison against Git HEAD confirms every original field/value in all 220 original records is preserved, with only explicit `encyclopediaId` added. No existing lore was overwritten.
- `npm run import-regional` previews; `npm run import-regional -- --apply` adds only absent IDs. Repeat import adds zero records.
- Existing core entries/events reused rather than recreated. New regional claims are not marked confirmed. Approximate anchors, disputed Guili arrival order, unresolved Guizhong death cause, title-vs-holder distinctions, narrator bias and source review gaps remain visible.
- No invented primary quotations, URLs, patch numbers or numeric dates for unknown/relative events. New RU summaries are explicitly marked editorial translations, pending official-localization review.
- Source index and machine-readable section coverage generated: `docs/SOURCE_COVERAGE.md`, `docs/research-coverage.json`. Coverage tags indicate partial integration, not full source verification.

### Phase 5 — verification

- All three entry points and common section routes work; all 342 canonical record URLs return 200.
- Old URLs redirect with queries; nonexistent/cross-universe records and Honkai map pages return 404.
- Browser-tested EN/RU language persistence, bilingual/alias search, Honkai isolation, directory filters, timeline period/evidence controls, source notices and mobile layout.
- Both production runtimes build without database credentials. Standard Next.js production server tested locally.
- Required source files and `.env.example` are not excluded by `.gitignore`; existing tracked starter build plugin is preserved.
- Public client bundles contain no secret-key variable, service-role key marker or server-secret usage.

## Validation results — current implementation

- `npm test`: **24/24 passed**, including actual SQL migrations/RPC execution in isolated PostgreSQL (PGlite); full records and normalized relationship projection parity; idempotence, atomic rollback, legacy backfill, historical and competing edges, contradictory evidence, slot updates, RLS, denied writes/imports and encyclopedia isolation.
- Relationship tests cover authored EN/RU forward/inverse labels, single-record symmetric connections, missing inverse fallback, typed endpoint integrity, open categories, multiple historical types, period/status/entity-type/certainty filtering and contextual references that are not endpoints.
- Timeline tests cover existing 6000–0 BP anchors; newly added 25000 BP and future −500 BP events; exact/approximate/range intervals, display margin, signed future labels, clamp/zoom inputs, empty/single-date datasets, open/unknown/foreign-calendar/theoretical dates, partial order, ancient era ordering and clusters preserving original event dates.
- `npm run validate-content`: **525 records, 0 errors, 595 citation/review warnings** retained intentionally.
- `npm run typecheck` and `npm run lint`: passed.
- `npm run build`: passed (vinext starter; existing large-chunk warning).
- `npm run build:render`: passed (standard Next.js).
- `npm run test:e2e`: **7/7 passed on the final production build**, including the final era-order and mobile refinements. Tests cover all 525 record URLs, scoped sections/404/redirect behavior, EN/RU inverse labels and source trails, relationship/era/evidence filters, data-derived range, ancient events, clustering, event previews, zoom/reading mode and mobile layouts.
- Import dry run: **525 records, 1050 translations, 2739 typed references**. No credentials or remote writes.
- Repeat relationship normalization: **0 metadata updates, 0 new relationships**, retaining all 212 records.
- Exact field comparison preserves all 342 baseline records; 183 relationships are purely additive. Existing dates, EN/RU prose, source IDs and certainty are unchanged.
- Opt-in Supabase missing-configuration fallback was verified in the original phase. Hosted public parity remains untested without configuration.
- Both public production bundles contain no privileged key markers. `git diff --check` passed.

## Known issues and limitations

- Hosted Supabase connection, imports and public parity are pending configuration; local PostgreSQL validation does not establish a hosted connection.
- Research packs are secondary material. Exact primary passages, source applicability, official RU names and northern game versions need manual review. 49 of 69 source records explicitly flag citation/locator review; this session independently certifies none of the primary texts.
- File fallback bundle remains large; vinext reports a >500 kB chunk warning. This is a performance opportunity, not a failed build.
- Render production health is unverified because no deployment has been requested or performed.
- The in-app Browser runtime failed to initialize (`node:process` import restriction); local Playwright/Chromium performed UI verification instead.
- Duplicate generated `.next` files with ` 2` suffix temporarily caused TypeScript declaration conflicts. Removed only duplicate generated artifacts and rebuilt; source files were untouched. If this recurs, inspect filesystem synchronization of build outputs.
- npm installation reports dependency advisories (32 at installation). No unrelated force upgrades performed; dependency assessment remains separate follow-up work.

## Pending tasks and required manual actions

1. Select one Supabase project. Apply `supabase/migrations/202610100001_hoyolore.sql`, then `supabase/migrations/202610100002_relationships.sql`, in order through the SQL editor or normal migration workflow. No destructive commands are included.
2. Copy `.env.example` to `.env.local`; configure the URL, publishable key and importer-only server secret locally. Never paste credentials into chat or commit them.
3. Run `npm run db:import -- teyvat --dry-run`, then `npm run db:import -- teyvat --apply` against the selected project.
4. Run `npm run db:verify`. Only after full hosted public parity succeeds, opt into `CONTENT_BACKEND=supabase` locally/through Render Environment settings. The deployed site needs no server secret.
5. Confirm actual existing Render settings. Standard Node commands are documented in `docs/SUPABASE_SETUP.md`; both build paths are locally validated. Obtain explicit approval before any push/deployment.
6. Verify exact primary source passages, official localization and version metadata. Enrich remaining smaller figures, tribal histories and detailed regional chains; do not rerun architectural analysis or replace existing prose.
7. An additional untracked `hoyolore_teyvat_enkanomiya_bilingual_01.json` and README appeared during implementation and were inspected/preserved. They contain 15 records, 9 relationships, 6 anchors, prewritten EN/RU text and a distinct schema. Before publication: map existing canonical IDs (Enkanomiya/Orobashi/core sources), preserve original IDs as external identifiers when mapping to existing records, resolve temporary `book_sunchildren`, accommodate artifact type and inverse relation labels, and check source/localization review queue. Do not overwrite richer records or auto-translate this pack.

## Recommended next steps / exact resume point

Start with this document and the current git diff. The shared architecture, migrations, importer, regional batch and tests already exist; do not rebuild them. The relationship/timeline architecture, migration, source conversion and tests are already implemented; do not rerun architectural analysis or overwrite existing content. Next actionable phase is hosted Supabase setup/parity if configured. Otherwise continue primary-source verification and the additional Enkanomiya schema adapter, preserving current data. Interactive cartography and graph visualization remain deferred. Review derived archive links against primary passages before upgrading their certainty; if their origin fields change, review the corresponding relationship records too.

## Relationship and timeline phase — locally complete and validated (2026-10-10)

- Universal typed, encyclopedia-scoped endpoint index supports every existing entity kind; directed inverse labels and single-record symmetric edges. Sources and contextual event/period references no longer masquerade as endpoints.
- Open categories/type IDs; EN/RU forward/inverse/category labels; current/historical/ended/disputed/unknown status; optional dates, periods, events, notes, supporting/contradicting/context citations and competing interpretations.
- Dedicated relationship sections on entity articles, grouped categories and filters for type/category/period/certainty, source trails, directional navigation and review warnings. No graph visualization.
- Preserved all original fields across the 342-record start-of-phase baseline. Enriched 29 existing relationships and materialized 183 explicitly recorded participant/location/source/group links, recording originating fields and review status. No family, romance, founder or causal relationships inferred. New links are never automatically confirmed canon.
- Total now 525 records and 212 relationships. Repeat normalization previews zero additions/updates. Canonical lore dates and existing EN/RU text are unchanged.
- Added `202610100002_relationships.sql`: normalized edge/evidence/context tables, typed scoped deferred foreign keys, endpoint/category/type/context indexes, public-read RLS and bidirectional read RPC. Additive backfill and triggers share existing atomic importer; no destructive database operations.
- Public SDK relationship retrieval and read-only parity verification include normalized edges, source roles and historical context.
- Teyvat range uses finite exact/approximate/range events, excluding speculative/disputed anchors and other calendars. Current dated anchors: 6000–0 BP; 3% visual margin gives 6180 to −180 BP. Older and signed future BP additions automatically extend the range. No invented default chronology.
- Ancient relative/unknown/open-ended events remain visible in era groups with partial ordering, notes and conflicting accounts. Era groups now follow documented cross-era constraints and non-overlapping era bounds; mobile cards retain explicit date/position markers without scrolling offscreen. Era navigation, zoom/full overview, saved-state migration, clusters with individual events and reading view are implemented.
- Final validation: 24/24 unit/database tests passed; migration/backfill, repeated imports, full projection parity, historical multi-edge changes, contradictory sources, stale-slot deactivation, public privacy/write denial and cross-universe FK isolation covered. Standard Next production build passed. 525 content records: 0 errors, 595 intentional citation/review warnings. Import preview: 1050 translations, 2739 typed references. Both production builds, typecheck and lint passed on the final changes; 7/7 browser tests passed against the final Next production build.
- No local implementation tasks remain for this specification. Exact resume point: configure hosted Supabase and apply the two existing migrations in order; import the validated 525-record Teyvat batch and run public `db:verify` before opting into the database backend. If hosted configuration is still unavailable, proceed with primary-source/localization review and the separate Enkanomiya adapter backlog. See `docs/RELATIONSHIPS_AND_TIMELINE.md` and `docs/SUPABASE_SETUP.md`; preserve the current architecture and authored records. No remote write, push or deployment was performed.

## Hosted Supabase connection check (2026-10-10)

- Saved the supplied project URL and publishable key to git-ignored `.env.local` with owner-only file permissions; no real credentials added to tracked files.
- Actual public REST requests reached the selected project. `lore_entries`, `encyclopedias`, and `relationship_edges` each returned HTTP 404 / PGRST205: the required tables are not available in the API schema cache.
- `npm run db:verify` therefore failed before parity comparison. This is not a completed hosted database integration. File content remains the active/default backend.
- Required manual actions: apply migration 1 and then migration 2 using the project's SQL editor or an authorized migration connection. Configure `SUPABASE_SECRET_KEY` locally for the importer (never in chat or Git), run `npm run db:import -- teyvat --apply`, then rerun `npm run db:verify`. Enable `CONTENT_BACKEND=supabase` only after public parity passes.
- The publishable key provides public API access; it does not supply the privileged database/migration/import access needed for these remaining actions. No remote writes, push, deployment or destructive operations were performed.
