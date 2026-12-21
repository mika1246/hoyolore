-- Additive migration. Stable IDs are scoped to an independent encyclopedia.
create table public.encyclopedias (
 id text primary key check (id in ('teyvat','star-rail','honkai-impact')),
 configuration jsonb not null
);
insert into public.encyclopedias values
 ('teyvat','{"game":"Genshin Impact","route":"/teyvat","map":true}'),
 ('star-rail','{"game":"Honkai: Star Rail","route":"/star-rail","map":false}'),
 ('honkai-impact','{"game":"Honkai Impact 3rd","route":"/honkai-impact","map":false}');
create table public.lore_entries (
 encyclopedia_id text not null references public.encyclopedias(id),
 id text not null,
 kind text not null check(kind in ('character','region','location','term','event','relationship','source','claim','era','version','geometry','territory','civilization','faction')),
 evidence_status text not null check(evidence_status in ('confirmed','strongly-implied','approximate','disputed','theory')),
 review_status text not null,
 published boolean not null default false,
 demo boolean not null default false,
 content jsonb not null,
 content_hash text not null,
 updated_at timestamptz not null default now(),
 primary key(encyclopedia_id,id),
 unique(encyclopedia_id,id,kind),
 check(content->>'id'=id and content->>'kind'=kind and content->>'encyclopediaId'=encyclopedia_id)
);
create index lore_entries_listing on public.lore_entries(encyclopedia_id,kind,published);
create index lore_entries_evidence on public.lore_entries(encyclopedia_id,evidence_status);
create table public.localized_content (
 encyclopedia_id text not null, entry_id text not null,
 locale text not null check(locale in ('en','ru')),
 title text not null, summary text not null, fields jsonb not null,
 primary key(encyclopedia_id,entry_id,locale),
 foreign key(encyclopedia_id,entry_id) references public.lore_entries(encyclopedia_id,id)
);
create index localized_content_search on public.localized_content using gin(to_tsvector('simple',title||' '||summary));
-- Explicit, typed references preserve citations, source mentions, membership,
-- chronology ordering, claim subjects, relationships and supersession.
create table public.entry_references (
 encyclopedia_id text not null, entry_id text not null, slot integer not null,
 target_id text not null, target_kind text not null, active boolean not null default true,
 primary key(encyclopedia_id,entry_id,slot),
 foreign key(encyclopedia_id,entry_id) references public.lore_entries(encyclopedia_id,id),
 foreign key(encyclopedia_id,target_id,target_kind) references public.lore_entries(encyclopedia_id,id,kind)
);
create index entry_references_reverse on public.entry_references(encyclopedia_id,target_id) where active;
create table public.chronological_metadata (
 encyclopedia_id text not null, entry_id text not null, calendar_id text not null,
 dating_basis text not null check(dating_basis in ('canonical','reconstructed','unknown')),
 metadata jsonb not null,
 primary key(encyclopedia_id,entry_id),
 foreign key(encyclopedia_id,entry_id) references public.lore_entries(encyclopedia_id,id)
);
create table public.import_runs (
 encyclopedia_id text not null references public.encyclopedias(id),
 import_hash text not null, version text not null, record_count integer not null,
 imported_at timestamptz not null default now(),
 primary key(encyclopedia_id,import_hash)
);
-- Type-specific metadata remains lossless in content; these invoker views expose
-- one canonical record rather than duplicating character/source/event identities.
create view public.historical_events with (security_invoker=true) as select * from public.lore_entries where kind='event';
create view public.characters with (security_invoker=true) as select * from public.lore_entries where kind='character';
create view public.civilizations with (security_invoker=true) as select * from public.lore_entries where kind='civilization';
create view public.factions with (security_invoker=true) as select * from public.lore_entries where kind='faction';
create view public.locations with (security_invoker=true) as select * from public.lore_entries where kind='location';
create view public.sources with (security_invoker=true) as select * from public.lore_entries where kind='source';
create view public.claims with (security_invoker=true) as select * from public.lore_entries where kind='claim';
create view public.entity_relationships with (security_invoker=true) as select * from public.lore_entries where kind='relationship';
create view public.theories with (security_invoker=true) as select * from public.lore_entries where evidence_status='theory';
alter table public.encyclopedias enable row level security;
alter table public.lore_entries enable row level security;
alter table public.localized_content enable row level security;
alter table public.entry_references enable row level security;
alter table public.chronological_metadata enable row level security;
alter table public.import_runs enable row level security;
create policy encyclopedia_read on public.encyclopedias for select to anon,authenticated using(true);
create policy published_read on public.lore_entries for select to anon,authenticated using(published);
create policy translation_read on public.localized_content for select to anon,authenticated using(exists(select 1 from public.lore_entries e where e.encyclopedia_id=localized_content.encyclopedia_id and e.id=entry_id and e.published));
create policy reference_read on public.entry_references for select to anon,authenticated using(active and exists(select 1 from public.lore_entries e where e.encyclopedia_id=entry_references.encyclopedia_id and e.id=entry_id and e.published) and exists(select 1 from public.lore_entries e where e.encyclopedia_id=entry_references.encyclopedia_id and e.id=target_id and e.published));
create policy chronology_read on public.chronological_metadata for select to anon,authenticated using(exists(select 1 from public.lore_entries e where e.encyclopedia_id=chronological_metadata.encyclopedia_id and e.id=entry_id and e.published));
revoke all on public.encyclopedias, public.lore_entries, public.localized_content, public.entry_references, public.chronological_metadata, public.import_runs from anon,authenticated;
grant select on public.encyclopedias,public.lore_entries,public.localized_content,public.entry_references,public.chronological_metadata,public.historical_events,public.characters,public.civilizations,public.factions,public.locations,public.sources,public.claims,public.entity_relationships,public.theories to anon,authenticated;
grant all on public.encyclopedias,public.lore_entries,public.localized_content,public.entry_references,public.chronological_metadata,public.import_runs to service_role;

-- One RPC is one Postgres transaction. A failure rolls back the entire batch.
create function public.import_encyclopedia(batch jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare rec jsonb; loc jsonb; link jsonb; eid text; n integer;
begin
 eid := batch->>'encyclopedia_id';
 if not exists(select 1 from public.encyclopedias where id=eid) then raise exception 'Unknown encyclopedia'; end if;
 if jsonb_typeof(batch->'records') <> 'array' then raise exception 'Records must be an array'; end if;
 n:=jsonb_array_length(batch->'records');
 if n <> (select count(distinct x->'content'->>'id') from jsonb_array_elements(batch->'records') x) then raise exception 'Duplicate stable IDs'; end if;
 -- Serialize imports for the same universe, while other universes remain independent.
 perform pg_advisory_xact_lock(hashtext('hoyolore-import-'||eid));
 for rec in select value from jsonb_array_elements(batch->'records') loop
  insert into public.lore_entries(encyclopedia_id,id,kind,evidence_status,review_status,published,demo,content,content_hash)
  values(eid,rec->'content'->>'id',rec->'content'->>'kind',rec->'content'->>'evidenceStatus',rec->'content'->>'reviewStatus',(rec->>'published')::boolean,(rec->'content'->>'demo')::boolean,rec->'content',rec->>'hash')
  on conflict(encyclopedia_id,id) do update set kind=excluded.kind,evidence_status=excluded.evidence_status,review_status=excluded.review_status,published=excluded.published,demo=excluded.demo,content=excluded.content,content_hash=excluded.content_hash,updated_at=now()
  where public.lore_entries.content_hash is distinct from excluded.content_hash or public.lore_entries.published is distinct from excluded.published;
 end loop;
 for rec in select value from jsonb_array_elements(batch->'records') loop
  for loc in select value from jsonb_array_elements(rec->'localizations') loop
   insert into public.localized_content values(eid,rec->'content'->>'id',loc->>'locale',loc->>'title',loc->>'summary',loc->'fields')
   on conflict(encyclopedia_id,entry_id,locale) do update set title=excluded.title,summary=excluded.summary,fields=excluded.fields;
  end loop;
  -- Retain historical edges for audit without deleting database records.
  update public.entry_references set active=false where encyclopedia_id=eid and entry_id=rec->'content'->>'id';
  for link in select value from jsonb_array_elements(rec->'references') loop
   insert into public.entry_references values(eid,rec->'content'->>'id',(link->>'slot')::integer,link->>'id',link->>'type',true)
   on conflict(encyclopedia_id,entry_id,slot) do update set target_id=excluded.target_id,target_kind=excluded.target_kind,active=true;
  end loop;
  if rec->'chronology' is not null and rec->'chronology' <> 'null'::jsonb then
   insert into public.chronological_metadata values(eid,rec->'content'->>'id',rec->'chronology'->>'calendar_id',rec->'chronology'->>'dating_basis',rec->'chronology'->'metadata')
   on conflict(encyclopedia_id,entry_id) do update set calendar_id=excluded.calendar_id,dating_basis=excluded.dating_basis,metadata=excluded.metadata;
  end if;
 end loop;
 insert into public.import_runs values(eid,batch->>'hash',batch->>'version',n,now()) on conflict do nothing;
 return jsonb_build_object('encyclopedia_id',eid,'records',n,'hash',batch->>'hash');
end; $$;
revoke all on function public.import_encyclopedia(jsonb) from public,anon,authenticated;
grant execute on function public.import_encyclopedia(jsonb) to service_role;
