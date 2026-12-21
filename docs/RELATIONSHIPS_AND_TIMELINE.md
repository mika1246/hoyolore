# Entity relationships and chronology

## Authoring relationships

Create a UTF-8 `content/relationships/<stable-id>.json` record. For other encyclopedias, use a corresponding subfolder under `content/star-rail/` or `content/honkai-impact/` and set the explicit `encyclopediaId`. Relationships are ordinary canonical entities with all common name, description, source, evidence, provenance and maintenance fields. Historical figures and deities use `character` with their existing category; nations use `region`; organizations use `faction` or their existing `term` record. Reuse IDs rather than creating duplicate concepts.

Additional relationship fields:

| Field | Meaning |
| --- | --- |
| `sourceEntity`, `targetEntity` | Typed `{id,type}` endpoints in the same encyclopedia |
| `category`, `categoryLabel` | Open slug and optional EN/RU display label |
| `typeId`, `relationshipType` | Open stable type slug and authored EN/RU forward label |
| `direction` | `directed`, `symmetric`, or `unspecified` when direction needs review |
| `inverseTypeId`, `inverseRelationshipType` | Reverse type and EN/RU label, where documented |
| `relationshipStatus` | `current`, `historical`, `ended`, `disputed`, `unknown` |
| `startDate`, `endDate` | Optional shared historical-date structures; omit unknown boundaries |
| `periodIds` | Existing historical era IDs; associations do not establish exact duration |
| `relatedEventIds` | Contextual event IDs, distinct from the endpoints |
| `citations` | `{sourceId,role,locator?,notes?}`; role is `supports`, `contradicts`, or `context`; locator and notes are EN/RU |
| `competingRelationshipIds` | Separate interpretation records; never silently supersede them |
| `contextualNotes` | EN/RU qualification and historical explanation |
| `introducedInVersion` | Existing version record ID |

Every citation source must also occur in the common `sources` array. Repeated citations can represent different passages/roles from the same source. A source title without a checked passage is context, not proof. Keep `citationNeeded`, review state and provenance honest. Evidence uses the existing `confirmed`, `strongly-implied`, `approximate`, `disputed`, `theory` values.

Categories include family, friendship, rivalry, hostility, alliance, mentorship, romance, political, hierarchy, service, affiliation, historical, geography, chronology, evidence and other. New categories/types require no enum migration; author a localized category label. The category list does not license inventing lore.

Example field fragment for a **synthetic template**, not a canonical assertion:

```json
{
  "encyclopediaId": "teyvat",
  "sourceEntity": {"id": "existing-mentor-id", "type": "character"},
  "targetEntity": {"id": "existing-student-id", "type": "character"},
  "category": "mentorship",
  "typeId": "mentor",
  "relationshipType": {"en": "Mentor of", "ru": "Наставник"},
  "direction": "directed",
  "inverseTypeId": "student",
  "inverseRelationshipType": {"en": "Student of", "ru": "Ученик"},
  "relationshipStatus": "unknown",
  "periodIds": [],
  "relatedEventIds": [],
  "citations": []
}
```

This fragment must be merged with required common fields and researched existing IDs before validation. Legacy `sourceCharacter`/`targetCharacter` are supported; if retained alongside typed endpoints, they must agree. Missing inverse labels are shown as incoming assertions, never as reversed forward claims. Symmetric relationships use one record and the same label from both endpoints. Start/end dates and different historical types coexist as separate IDs; there is no uniqueness constraint on entity pairs.

`buildRelationshipIndex` and `relationshipsFor` provide scoped bidirectional retrieval, entity-type/category/era/certainty/status filters and localized perspectives for the current articles and a future graph. No graph visualization is implemented. Contextual sources, periods and events do not make an entity an endpoint.

## Existing archive conversion

`npm run normalize-relationships` previews and `npm run normalize-relationships -- --apply` applies additive changes after validating the complete dataset. Repeating it is idempotent. Existing records are enriched without replacing fields. Materialized links use only explicit `event.participants`, `event.locations`, `event.sources` and `faction/civilization.memberIds` fields, preserve originating IDs/fields in `derivation`, and remain review-marked. Location and membership labels are conservative associations; sources are cited in the archive, not claimed independently verified. New links downgrade an originally confirmed parent to strongly implied and retain weaker certainty. Dates/durations, kinship, romance, formal employment, founder status and causation are never inferred.

If an origin field is corrected later, review its derived relationship too. Normalization deliberately does not silently remove or rewrite historical records. It is an authoring step; no automatic publication or remote import occurs. All three namespaces are handled independently.

## Database projection

Apply both migrations in order; see [Supabase setup](SUPABASE_SETUP.md). The second adds `relationship_edges`, `relationship_evidence`, and `relationship_context_links`, with typed encyclopedia-scoped FKs and endpoint/type/category/source/context indexes. A trigger projects legacy and typed relationships inside the existing atomic import transaction. Existing records are backfilled without changing original JSON. Evidence/context slots become inactive when removed; records are not deleted.

The public `relationships_for_entity` RPC retrieves both directions and supports category, certainty and historical-period filters. `readDatabaseRelationships` adds entity-type/status/demo filtering. RLS requires published relationship and endpoints; evidence/context also require published referenced records. Public/authenticated roles have read access only. Server-only imports use a privileged key; the deployed website requires only a public key. `db:verify` compares full content and all normalized projections through public reads, across every encyclopedia.

The current UI consumes the validated collection from files or the mirrored database. It uses the same endpoint index either way. Hosted Supabase is still pending project configuration; working local SQL tests are not a hosted connection.

## Teyvat chronology

The initial full view comes from usable finite `exact`, `approximate` and `range` event intervals. BP runs from larger (older) to smaller (newer). Approximation includes the authored uncertainty radius; ranges retain both original endpoints. Signed BP supports future narrative dates without altering historical data. The present is the narrative reference, not the computer date.

Only Teyvat BP events with usable evidence set numerical bounds. Theory/disputed chronology, foreign calendars, unknown/relative dates and one-sided before/after bounds stay outside the numerical lanes. Their original dates, certainty and conflicts remain accessible in era groups; they never receive a fallback date. Partial ordering uses explicit before/after references. Era groups follow cross-era ordering constraints, authored relative boundaries and non-overlapping documented era ranges; independent ties remain undated. Where no bounded dates exist, there are no numerical controls or invented chronology. A single dated point gets a small display-only margin.

The range is oldest and newest usable endpoints plus 3% visual margin (not inferred dates). The current non-demo archive spans 6000–0 BP, displayed with 6180 to −180 BP margins. New older/future entries extend it automatically. Filters derive the selected dataset's bounds. Era navigation, window presets, zoom, reset-to-full, jump controls and reading mode share the same range. Saved filters persist; old arbitrary viewports migrate to a full data-derived overview.

Nearby dated positions cluster into expandable lists; each original event remains individually navigable. Coordinates are display-only and never mutate dates. On small screens, cards stack with a position marker and explicit date rather than overflow offscreen. Ancient era groups retain unknown/open/relative dates, supporting sources via previews and full records, and documented partial order. Other encyclopedias keep their independent calendar presentation.

## Validation

Run `npm test`, `npm run validate-content`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run build:render`. After the Next build, run `npm run test:e2e`. Tests cover forward/inverse EN/RU labels, symmetric records, multiple historical/competing edges, citations, namespaces and broken references; actual SQL/backfill/import/RLS/projection parity; dynamically extended bounds, future dates, uncertainty, absent dates, partial order, clustering and production browser navigation/mobile behavior. Canonical content remains reviewed independently of structural tests.
