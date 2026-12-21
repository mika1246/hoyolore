# Supabase setup and validation

Status: migration and database logic tested against local PostgreSQL (PGlite). Hosted Supabase is **not connected or tested**. File content remains the default.

## Configure one project

1. Create/select one Supabase project for all three encyclopedias.
2. Apply `supabase/migrations/202610100001_hoyolore.sql`, then `supabase/migrations/202610100002_relationships.sql`, each once in order using the Supabase SQL editor or your normal migration workflow. This creates new tables and views; it does not truncate or delete existing data. Do not run it over unrelated tables with the same names. Preserve migration history.
3. Copy `.env.example` to `.env.local`. Set the actual project URL, publishable key and server secret through your local editor. The legacy anon/service_role keys are also accepted by the SDK. Never send credentials through chat or commit them. Only the CLI importer reads the secret key.
4. Preview: `npm run db:import -- teyvat --dry-run`. This requires no credentials and validates the complete graph before calculating counts and a deterministic hash.
5. Import: `npm run db:import -- teyvat --apply`. This calls a server-only RPC restricted to service_role, in a single transaction. Stable `(encyclopedia_id,id)` keys prevent duplicate entries. Repeating the same batch retains one import marker; a failed reference rolls back the entire batch. Existing entries not in the batch are retained. Old reference/evidence/context slots are marked inactive, never deleted. Relationship projections share the same transaction; endpoint FKs are deferred until commit. Different types and historical periods between the same entities remain separate records.
6. Run `npm run db:verify`. This uses the publishable key for actual public reads and compares full records, translations, typed references, chronology, normalized relationship edges, evidence roles and historical-context links across all three universes. No writes occur. Empty Honkai collections are expected.
7. Only after parity passes, set `CONTENT_BACKEND=supabase`. Every request also checks record hashes against local content and falls back to files if unavailable or inconsistent. This is a mirrored store, not an authoring database yet.

## Relationship migration

If migration 1 is already applied, apply only migration 2 next. It backfills existing legacy/typed relationships and adds automatic import projections without overwriting source JSON. Scoped endpoint FKs, source/target/type/category indexes and the public `relationships_for_entity` RPC support efficient retrieval in both directions. Evidence roles allow supporting and contradictory citations; period/event/competing links remain distinct from endpoints. Public edge reads require the relationship and both endpoints published. See [relationship authoring and timeline behavior](RELATIONSHIPS_AND_TIMELINE.md).

## Render

Preserve existing Render commands if already working. For an ordinary Node web service, use `npm ci && npm run build:render` and `npm run start:render` (Node >=22.13). These use standard Next.js and do not require Cloudflare bindings. Existing `build`/`start` vinext commands remain available for the starter runtime.

Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and optionally `CONTENT_BACKEND=supabase` in the Render Environment dashboard. The running site does not need `SUPABASE_SECRET_KEY`; keep ingestion on the local machine. Build works with no database credentials. Deployment and GitHub pushes require explicit approval and have not been performed.

## Data and access design

`lore_entries` is the canonical lossless entity store, with type-specific invoker views for characters, civilizations, factions, events, locations, sources, claims, relationships and theories. `localized_content` stores EN/RU fields with stable entry IDs. `entry_references` has typed, encyclopedia-scoped foreign keys, preserving evidence and citation links. `chronological_metadata` keeps independent calendar identifiers, uncertainty, dating basis and full original dates. `import_runs` records deterministic import versions.

RLS allows public reads of published records only. Translation/chronology rows require a published parent; reference rows require both endpoints published. Anon/authenticated roles have no write privileges or import execution rights. Public readers cannot read import tracking. No privileged credentials enter client code.

Primary-source verification and publication are separate: research entries are readable with their existing evidence/review labels, citation warnings and pack-only provenance. `published` does not imply verified canon.

Tests: `npm test` executes the actual SQL migration and RPC against isolated local PostgreSQL, checks idempotence, lossless parity, rollback, scoped access, unpublished visibility and denied public writes/imports. This is database validation, not a hosted Supabase connection test.

References: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [API keys](https://supabase.com/docs/guides/getting-started/api-keys), [Database functions](https://supabase.com/docs/guides/database/functions).
