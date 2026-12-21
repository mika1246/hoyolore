-- Additive normalized edge projection. No table/view drops, deletes or truncation.
-- Both legacy character endpoints and typed endpoints are accepted during migration.
create table public.relationship_edges (
 encyclopedia_id text not null,
 relationship_id text not null,
 relationship_kind text not null default 'relationship' check(relationship_kind='relationship'),
 source_entity_id text not null, source_entity_type text not null,
 target_entity_id text not null, target_entity_type text not null,
 category text not null, category_label jsonb,
 type_id text not null, forward_label jsonb not null,
 direction text not null check(direction in ('directed','symmetric','unspecified')),
 inverse_type_id text, inverse_label jsonb,
 description jsonb not null, contextual_notes jsonb,
 start_date jsonb, end_date jsonb,
 relationship_status text not null check(relationship_status in ('current','historical','ended','disputed','unknown')),
 certainty text not null check(certainty in ('confirmed','strongly-implied','approximate','disputed','theory')),
 primary key(encyclopedia_id,relationship_id),
 foreign key(encyclopedia_id,relationship_id,relationship_kind) references public.lore_entries(encyclopedia_id,id,kind) deferrable initially deferred,
 foreign key(encyclopedia_id,source_entity_id,source_entity_type) references public.lore_entries(encyclopedia_id,id,kind) deferrable initially deferred,
 foreign key(encyclopedia_id,target_entity_id,target_entity_type) references public.lore_entries(encyclopedia_id,id,kind) deferrable initially deferred
);
-- No uniqueness on entity pair: distinct types, interpretations and periods coexist.
create index relationship_edges_source on public.relationship_edges(encyclopedia_id,source_entity_id,source_entity_type);
create index relationship_edges_target on public.relationship_edges(encyclopedia_id,target_entity_id,target_entity_type);
create index relationship_edges_types on public.relationship_edges(encyclopedia_id,type_id);
create index relationship_edges_categories on public.relationship_edges(encyclopedia_id,category,certainty);
create table public.relationship_evidence (
 encyclopedia_id text not null, relationship_id text not null, slot integer not null,
 source_id text not null, source_kind text not null default 'source' check(source_kind='source'),
 role text not null check(role in ('supports','contradicts','context')),
 locator jsonb, notes jsonb, active boolean not null default true,
 primary key(encyclopedia_id,relationship_id,slot),
 foreign key(encyclopedia_id,relationship_id) references public.relationship_edges(encyclopedia_id,relationship_id) deferrable initially deferred,
 foreign key(encyclopedia_id,source_id,source_kind) references public.lore_entries(encyclopedia_id,id,kind) deferrable initially deferred
);
create index relationship_evidence_source on public.relationship_evidence(encyclopedia_id,source_id) where active;
create table public.relationship_context_links (
 encyclopedia_id text not null, relationship_id text not null, role text not null check(role in ('period','event','competing')),
 slot integer not null, target_id text not null, target_kind text not null,
 active boolean not null default true,
 check((role='period' and target_kind='era') or (role='event' and target_kind='event') or (role='competing' and target_kind='relationship')),
 primary key(encyclopedia_id,relationship_id,role,slot),
 foreign key(encyclopedia_id,relationship_id) references public.relationship_edges(encyclopedia_id,relationship_id) deferrable initially deferred,
 foreign key(encyclopedia_id,target_id,target_kind) references public.lore_entries(encyclopedia_id,id,kind) deferrable initially deferred
);
create index relationship_context_reverse on public.relationship_context_links(encyclopedia_id,target_id,role) where active;

alter table public.relationship_edges enable row level security;
alter table public.relationship_evidence enable row level security;
alter table public.relationship_context_links enable row level security;
create policy published_edge_read on public.relationship_edges for select to anon,authenticated using(
 exists(select 1 from public.lore_entries e where e.encyclopedia_id=relationship_edges.encyclopedia_id and e.id=relationship_id and e.published)
 and exists(select 1 from public.lore_entries e where e.encyclopedia_id=relationship_edges.encyclopedia_id and e.id=source_entity_id and e.published)
 and exists(select 1 from public.lore_entries e where e.encyclopedia_id=relationship_edges.encyclopedia_id and e.id=target_entity_id and e.published)
);
create policy relationship_evidence_read on public.relationship_evidence for select to anon,authenticated using(active
 and exists(select 1 from public.relationship_edges r where r.encyclopedia_id=relationship_evidence.encyclopedia_id and r.relationship_id=relationship_evidence.relationship_id)
 and exists(select 1 from public.lore_entries e where e.encyclopedia_id=relationship_evidence.encyclopedia_id and e.id=source_id and e.published));
create policy relationship_context_read on public.relationship_context_links for select to anon,authenticated using(active
 and exists(select 1 from public.relationship_edges r where r.encyclopedia_id=relationship_context_links.encyclopedia_id and r.relationship_id=relationship_context_links.relationship_id)
 and exists(select 1 from public.lore_entries e where e.encyclopedia_id=relationship_context_links.encyclopedia_id and e.id=target_id and e.published));
revoke all on public.relationship_edges,public.relationship_evidence,public.relationship_context_links from public,anon,authenticated;
grant select on public.relationship_edges,public.relationship_evidence,public.relationship_context_links to anon,authenticated;
grant all on public.relationship_edges,public.relationship_evidence,public.relationship_context_links to service_role;

-- Projection shares the existing atomic importer transaction. Deferred FKs permit
-- relationships before their endpoints in an alphabetically sorted import batch.
create function public.sync_relationship_edge(entry public.lore_entries) returns void
language plpgsql security invoker set search_path='' as $$
declare c jsonb:=entry.content; citation jsonb; item jsonb; i integer; role_name text; field_name text; kind_name text;
begin
 if entry.kind<>'relationship' then return; end if;
 insert into public.relationship_edges(encyclopedia_id,relationship_id,source_entity_id,source_entity_type,target_entity_id,target_entity_type,category,category_label,type_id,forward_label,direction,inverse_type_id,inverse_label,description,contextual_notes,start_date,end_date,relationship_status,certainty)
 values(entry.encyclopedia_id,entry.id,coalesce(c->'sourceEntity'->>'id',c->>'sourceCharacter'),coalesce(c->'sourceEntity'->>'type','character'),coalesce(c->'targetEntity'->>'id',c->>'targetCharacter'),coalesce(c->'targetEntity'->>'type','character'),coalesce(c->>'category','other'),c->'categoryLabel',coalesce(c->>'typeId','documented-association'),c->'relationshipType',coalesce(c->>'direction','unspecified'),c->>'inverseTypeId',c->'inverseRelationshipType',c->'description',c->'contextualNotes',c->'startDate',c->'endDate',coalesce(c->>'relationshipStatus','unknown'),entry.evidence_status)
 on conflict(encyclopedia_id,relationship_id) do update set source_entity_id=excluded.source_entity_id,source_entity_type=excluded.source_entity_type,target_entity_id=excluded.target_entity_id,target_entity_type=excluded.target_entity_type,category=excluded.category,category_label=excluded.category_label,type_id=excluded.type_id,forward_label=excluded.forward_label,direction=excluded.direction,inverse_type_id=excluded.inverse_type_id,inverse_label=excluded.inverse_label,description=excluded.description,contextual_notes=excluded.contextual_notes,start_date=excluded.start_date,end_date=excluded.end_date,relationship_status=excluded.relationship_status,certainty=excluded.certainty;
 update public.relationship_evidence set active=false where encyclopedia_id=entry.encyclopedia_id and relationship_id=entry.id;
 i:=0;
 if c ? 'citations' then
  for citation in select value from jsonb_array_elements(c->'citations') loop
   insert into public.relationship_evidence(encyclopedia_id,relationship_id,slot,source_id,role,locator,notes) values(entry.encyclopedia_id,entry.id,i,citation->>'sourceId',citation->>'role',citation->'locator',citation->'notes')
   on conflict(encyclopedia_id,relationship_id,slot) do update set source_id=excluded.source_id,role=excluded.role,locator=excluded.locator,notes=excluded.notes,active=true;
   i:=i+1;
  end loop;
 end if;
 -- Preserve base source lists as context even if a richer citation list covers only some sources.
 for item in select value from jsonb_array_elements(coalesce(c->'sources','[]'::jsonb)) loop
  if exists(select 1 from public.relationship_evidence where encyclopedia_id=entry.encyclopedia_id and relationship_id=entry.id and source_id=item#>>'{}' and active) then continue; end if;
  insert into public.relationship_evidence(encyclopedia_id,relationship_id,slot,source_id,role) values(entry.encyclopedia_id,entry.id,i,item#>>'{}','context')
  on conflict(encyclopedia_id,relationship_id,slot) do update set source_id=excluded.source_id,role='context',locator=null,notes=null,active=true;
  i:=i+1;
 end loop;
 update public.relationship_context_links set active=false where encyclopedia_id=entry.encyclopedia_id and relationship_id=entry.id;
 for role_name,field_name,kind_name in values('period','periodIds','era'),('event','relatedEventIds','event'),('competing','competingRelationshipIds','relationship') loop
  i:=0;
  for item in select value from jsonb_array_elements(coalesce(c->field_name,'[]'::jsonb)) loop
   insert into public.relationship_context_links(encyclopedia_id,relationship_id,role,slot,target_id,target_kind) values(entry.encyclopedia_id,entry.id,role_name,i,item#>>'{}',kind_name)
   on conflict(encyclopedia_id,relationship_id,role,slot) do update set target_id=excluded.target_id,target_kind=excluded.target_kind,active=true;
   i:=i+1;
  end loop;
 end loop;
end; $$;
create function public.project_relationship_edge() returns trigger
language plpgsql security invoker set search_path='' as $$
begin perform public.sync_relationship_edge(new); return new; end; $$;
create trigger project_relationship_edge after insert or update of content,evidence_status on public.lore_entries for each row when(new.kind='relationship') execute function public.project_relationship_edge();
revoke all on function public.sync_relationship_edge(public.lore_entries),public.project_relationship_edge() from public,anon,authenticated;
grant execute on function public.sync_relationship_edge(public.lore_entries),public.project_relationship_edge() to service_role;
-- Backfill existing published/private relationships without changing their source records.
select public.sync_relationship_edge(e) from public.lore_entries e where e.kind='relationship';

create function public.relationships_for_entity(encyclopedia_id text,entity_id text,entity_type text,relationship_category text default null,certainty text default null,period_id text default null) returns setof public.lore_entries
language sql stable security invoker set search_path='' as $$
 select e.* from public.relationship_edges r join public.lore_entries e on e.encyclopedia_id=r.encyclopedia_id and e.id=r.relationship_id
 where r.encyclopedia_id=$1 and ((r.source_entity_id=$2 and r.source_entity_type=$3) or (r.target_entity_id=$2 and r.target_entity_type=$3))
 and ($4 is null or r.category=$4) and ($5 is null or r.certainty=$5)
 and ($6 is null or exists(select 1 from public.relationship_context_links l where l.encyclopedia_id=r.encyclopedia_id and l.relationship_id=r.relationship_id and l.role='period' and l.target_id=$6 and l.active))
 order by e.id;
$$;
revoke all on function public.relationships_for_entity(text,text,text,text,text,text) from public;
grant execute on function public.relationships_for_entity(text,text,text,text,text,text) to anon,authenticated,service_role;
