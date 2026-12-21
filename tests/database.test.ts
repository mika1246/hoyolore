import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {entities,collectionFor} from '../lib/data';
import {buildImportBatch} from '../lib/import-batch';
import {relationshipProjection} from '../lib/relationship-projection';
import {canonical} from '../lib/import-batch';
import {validateContent} from '../lib/validation';
import type {Relationship} from '../lib/schema';

test('Postgres migration, atomic imports, parity, idempotence and RLS',async()=>{
 const db=new PGlite();try{
 await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
 for(const file of fs.readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort())await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'));
 const batch=buildImportBatch(collectionFor(entities,'teyvat'),'teyvat');
 await db.exec('set role service_role');
 await db.query('select public.import_encyclopedia($1::jsonb)',[JSON.stringify(batch)]);
 await db.query('select public.import_encyclopedia($1::jsonb)',[JSON.stringify(batch)]);
 const count=async(table:string)=>Number((await db.query<{n:number}>(`select count(*) as n from public.${table}`)).rows[0].n);
 assert.equal(await count('lore_entries'),entities.length);assert.equal(await count('localized_content'),entities.length*2);assert.equal(await count('import_runs'),1);assert.equal(await count('relationship_edges'),entities.filter(e=>e.kind==='relationship').length);
 const projections=entities.filter(e=>e.kind==='relationship').map(r=>relationshipProjection(r,'teyvat'));
 for(const [table,expected] of [['relationship_edges',projections.map(p=>p.edge)],['relationship_evidence',projections.flatMap(p=>p.evidence)],['relationship_context_links',projections.flatMap(p=>p.context)]] as const){const rows=(await db.query(`select * from public.${table}`)).rows;assert.deepEqual(rows.map(canonical).sort(),expected.map(canonical).sort(),table)}
 const stored=(await db.query<{content:unknown}>('select content from public.lore_entries order by id')).rows.map(r=>r.content);
 assert.deepEqual(stored,batch.records.map(r=>r.content));assert.equal(await count('entry_references'),batch.records.reduce((n,r)=>n+r.references.length,0));
 const invalid=structuredClone(batch);invalid.records[0].references.push({id:'missing',type:'source',slot:999});invalid.records[0].content.description.en='Should roll back';invalid.records[0].hash='bad';
 await assert.rejects(db.query('select public.import_encyclopedia($1::jsonb)',[JSON.stringify(invalid)]));
 assert.deepEqual((await db.query<{content:unknown}>('select content from public.lore_entries order by id')).rows.map(r=>r.content),stored);
 const outgoing=(await db.query<{id:string}>("select id from public.relationships_for_entity('teyvat','rhinedottir','character')")).rows;const incoming=(await db.query<{id:string}>("select id from public.relationships_for_entity('teyvat','durin','character')")).rows;assert.ok(outgoing.some(r=>r.id==='rhinedottir-durin'));assert.ok(incoming.some(r=>r.id==='rhinedottir-durin'));assert.equal((await db.query("select * from public.relationships_for_entity('star-rail','rhinedottir','character')")).rows.length,0);
 await db.exec("update public.lore_entries set published=false where id='venti'");
 await db.exec('reset role; set role anon');
 assert.equal(await count('lore_entries'),entities.length-1);
 assert.equal((await db.query("select * from public.localized_content where entry_id='venti'")).rows.length,0);
 assert.equal((await db.query("select * from public.entry_references where entry_id='venti' or target_id='venti'")).rows.length,0);
 assert.equal((await db.query("select * from public.characters where id='venti'")).rows.length,0);assert.equal((await db.query("select * from public.relationship_edges where source_entity_id='venti' or target_entity_id='venti'")).rows.length,0);assert.equal((await db.query("select * from public.relationships_for_entity('teyvat','venti','character')")).rows.length,0);
 assert.equal((await db.query("select * from public.lore_entries where encyclopedia_id='star-rail'")).rows.length,0);
 await assert.rejects(db.query("update public.lore_entries set published=true where id='venti'"));await assert.rejects(db.query("update public.relationship_edges set category='fake'"));
 await assert.rejects(db.query('select public.import_encyclopedia($1::jsonb)',[JSON.stringify(batch)]));
 await db.exec('reset role; set role authenticated');await assert.rejects(db.query("insert into public.encyclopedias values('fake','{}')"));
 }finally{await db.close()}
});
test('collections reject contamination and duplicate imports',()=>{
 assert.equal(collectionFor(entities,'star-rail').length,0);assert.equal(collectionFor(entities,'honkai-impact').length,0);
 assert.throws(()=>buildImportBatch(entities,'star-rail'),/another encyclopedia/);
 assert.throws(()=>buildImportBatch([...entities,entities[0]],'teyvat'),/Duplicate ID/);
 const changed=entities.map(e=>e.id==='venti'?{...e,encyclopediaId:'star-rail' as const}:e);
 assert.ok(validateContent(changed).some(i=>i.level==='ERROR'));
});

test('stable IDs may recur in independent encyclopedia namespaces',()=>{
 const version=entities.find(e=>e.id==='demo-1')!;
 assert.equal(validateContent([version,{...version,encyclopediaId:'star-rail'}]).filter(i=>i.level==='ERROR').length,0);
});

test('additive migration backfills legacy data; historical/competing edges remain separate and update atomically',async()=>{
 const db=new PGlite();try{
 await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
 await db.exec(fs.readFileSync('supabase/migrations/202610100001_hoyolore.sql','utf8'));
 const original=entities.find((e):e is Relationship=>e.id==='rhinedottir-durin')!;
 const legacy={...original,sourceEntity:undefined,targetEntity:undefined,category:undefined,typeId:undefined,direction:undefined,inverseTypeId:undefined,inverseRelationshipType:undefined,periodIds:undefined,citations:undefined};
 const legacyRecords=entities.map(e=>e.id===legacy.id?legacy:e);const batch=buildImportBatch(legacyRecords,'teyvat');
 await db.query('select public.import_encyclopedia($1::jsonb)',[JSON.stringify(batch)]);
 await db.exec(fs.readFileSync('supabase/migrations/202610100002_relationships.sql','utf8'));
 const projected=(await db.query<{category:string;source_entity_type:string;inverse_label:unknown}>("select * from public.relationship_edges where relationship_id='rhinedottir-durin'")).rows[0];
 assert.equal(projected.category,'other');assert.equal(projected.source_entity_type,'character');assert.equal(projected.inverse_label,null);
 const first={...original,id:'test-temporal-alliance',typeId:'custom-alliance',category:'alliance',relationshipStatus:'ended' as const,startDate:{type:'exact' as const,yearsBeforePresent:3000},endDate:{type:'exact' as const,yearsBeforePresent:2000},periodIds:['era-archon-war'],competingRelationshipIds:['test-temporal-hostility'],citations:[{sourceId:original.sources[0],role:'supports' as const},{sourceId:original.sources[1],role:'contradicts' as const}]};
 const second={...original,id:'test-temporal-hostility',typeId:'custom-hostility',category:'hostility',evidenceStatus:'disputed' as const,relationshipStatus:'historical' as const,periodIds:['era-cataclysm']};
 const records=[...entities,first,second];await db.exec('set role service_role');
 await db.query('select public.import_encyclopedia($1::jsonb)',[JSON.stringify(buildImportBatch(records,'teyvat'))]);
 const pair=(await db.query("select * from public.relationship_edges where source_entity_id='rhinedottir' and target_entity_id='durin'")).rows;assert.equal(pair.length,3);
 const evidence=(await db.query<{role:string}>("select role from public.relationship_evidence where relationship_id='test-temporal-alliance' and active order by slot")).rows;assert.deepEqual(evidence.map(e=>e.role),['supports','contradicts']);
 // Filtered public queries retain history rather than replacing it with the later edge.
 await db.exec('reset role; set role anon');
 assert.deepEqual((await db.query<{id:string}>("select id from public.relationships_for_entity('teyvat','durin','character','alliance',null,'era-archon-war')")).rows.map(r=>r.id),[first.id]);
 assert.deepEqual((await db.query<{id:string}>("select id from public.relationships_for_entity('teyvat','durin','character','hostility','disputed','era-cataclysm')")).rows.map(r=>r.id),[second.id]);
 // The FK cannot borrow an otherwise valid endpoint from a different universe.
 await db.exec('reset role; set role service_role');
 await assert.rejects(db.query("update public.relationship_edges set encyclopedia_id='star-rail' where relationship_id='test-temporal-alliance'"));
 const changed={...first,periodIds:[],competingRelationshipIds:[],citations:[first.citations[0]],sources:[original.sources[0]]};
 await db.query('select public.import_encyclopedia($1::jsonb)',[JSON.stringify(buildImportBatch(records.map(e=>e.id===changed.id?changed:e),'teyvat'))]);
 assert.equal((await db.query("select * from public.relationship_evidence where relationship_id='test-temporal-alliance' and active")).rows.length,1);
 assert.equal((await db.query("select * from public.relationship_context_links where relationship_id='test-temporal-alliance' and active")).rows.length,0);
 assert.equal((await db.query("select * from public.relationship_edges where relationship_id='test-temporal-hostility'")).rows.length,1);
 await db.exec(`update public.lore_entries set published=false where id='${original.sources[0]}'`);
 await db.exec('reset role; set role anon');assert.equal((await db.query("select * from public.relationship_evidence where relationship_id='test-temporal-alliance'")).rows.length,0);
 }finally{await db.close()}
});
