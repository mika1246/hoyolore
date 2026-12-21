import {test} from 'node:test';
import assert from 'node:assert/strict';
import {entities,byId} from '../lib/data';
import type {Entity,Relationship} from '../lib/schema';
import {buildRelationshipIndex,relationshipLabel,relationshipsFor,groupRelationships} from '../lib/relationships';
import {validateContent} from '../lib/validation';

const creator=byId['rhinedottir-durin'] as Relationship;
const query=(records:Entity[],id:string,encyclopedia:'teyvat'|'star-rail'='teyvat')=>relationshipsFor(buildRelationshipIndex(records),encyclopedia,{id,type:'character'});
test('both endpoint perspectives use authored localized inverse labels; context is not an endpoint',()=>{
 const forward=query(entities,'rhinedottir').find(x=>x.relationship.id===creator.id)!;
 const reverse=query(entities,'durin').find(x=>x.relationship.id===creator.id)!;
 assert.equal(forward.side,'source');assert.equal(reverse.side,'target');assert.equal(reverse.other.id,'rhinedottir');
 for(const locale of ['en','ru'] as const){assert.equal(relationshipLabel(forward,locale),creator.relationshipType[locale]);assert.equal(relationshipLabel(reverse,locale),creator.inverseRelationshipType![locale]);assert.notEqual(relationshipLabel(forward,locale),relationshipLabel(reverse,locale));}
 const records=[...entities.filter(e=>e.kind!=='relationship'),{...creator,relatedEventIds:['fall-of-khaenriah']}];
 assert.equal(relationshipsFor(buildRelationshipIndex(records),'teyvat',{id:'fall-of-khaenriah',type:'event'}).length,0);
 for(const id of creator.sources)assert.equal(relationshipsFor(buildRelationshipIndex(records),'teyvat',{id,type:'source'}).length,0);
});
test('symmetric edges need one record; missing inverse never asserts a reversed claim',()=>{
 const symmetric={...creator,direction:'symmetric' as const,inverseRelationshipType:undefined};const records=[...entities.filter(e=>e.kind!=='relationship'),symmetric];
 assert.equal(query(records,'rhinedottir').length,1);assert.equal(query(records,'durin').length,1);assert.equal(relationshipLabel(query(records,'durin')[0],'ru'),symmetric.relationshipType.ru);
 const legacy={...creator,sourceEntity:undefined,targetEntity:undefined,direction:undefined,inverseRelationshipType:undefined};
 const reverse=query([...records.filter(e=>e.kind!=='relationship'),legacy],'durin')[0];assert.match(relationshipLabel(reverse,'en'),/^Incoming relationship:/);assert.match(relationshipLabel(reverse,'ru'),/^Входящая связь:/);
});
test('multiple types, historical periods, competing citations and open categories coexist',()=>{
 const old={...creator,id:'test-early-alliance',category:'future-category',categoryLabel:{en:'New category',ru:'Новая категория'},typeId:'custom-alliance',relationshipStatus:'ended' as const,startDate:{type:'exact' as const,yearsBeforePresent:3000},endDate:{type:'exact' as const,yearsBeforePresent:2000},periodIds:['era-archon-war'],competingRelationshipIds:['test-late-hostility'],citations:[{sourceId:creator.sources[0],role:'supports' as const},{sourceId:creator.sources[0],role:'contradicts' as const}]};
 const recent={...creator,id:'test-late-hostility',category:'hostility',typeId:'custom-hostility',relationshipStatus:'historical' as const,startDate:{type:'exact' as const,yearsBeforePresent:500},endDate:{type:'unknown' as const},periodIds:['era-cataclysm'],evidenceStatus:'disputed' as const};
 const records=[...entities.filter(e=>e.kind!=='relationship'),old,recent];assert.equal(validateContent([...entities,old,recent]).filter(i=>i.level==='ERROR').length,0);
 const index=buildRelationshipIndex(records),ref={id:'durin',type:'character' as const};assert.equal(relationshipsFor(index,'teyvat',ref).length,2);assert.equal(groupRelationships(relationshipsFor(index,'teyvat',ref)).size,2);
 for(const filters of [{category:'future-category'},{status:'ended'},{periodId:'era-archon-war'},{evidence:'confirmed' as const}])assert.deepEqual(relationshipsFor(index,'teyvat',ref,filters).map(x=>x.relationship.id),[old.id]);
 assert.equal(relationshipsFor(index,'teyvat',ref,{entityType:'event'}).length,0);
});
test('namespaced identifiers and typed endpoints isolate every encyclopedia',()=>{
 const base=[byId.rhinedottir,byId.durin,creator];const other=base.map(e=>({...e,encyclopediaId:'star-rail' as const}));const records=[...base,...other];
 assert.equal(query(records,'durin').length,1);assert.equal(query(records,'durin','star-rail').length,1);assert.equal(relationshipsFor(buildRelationshipIndex(records),'honkai-impact',{id:'durin',type:'character'}).length,0);
 assert.equal(query([byId.rhinedottir,{...byId.durin,encyclopediaId:'star-rail'},creator],'rhinedottir').length,0);
 assert.ok(validateContent(entities.map(e=>e.id===creator.id?{...e,targetEntity:{id:'durin',type:'location'}}:e)).some(i=>i.level==='ERROR'));
 for(const mutation of [{startDate:{type:'exact',yearsBeforePresent:20},endDate:{type:'exact',yearsBeforePresent:30}},{startDate:{type:'range',startBP:100,endBP:20},endDate:{type:'range',startBP:500,endBP:200}},{periodIds:['missing']},{citations:[{sourceId:'missing',role:'supports'}]},{direction:'wrong'},{inverseRelationshipType:{en:'Missing RU'}}])assert.ok(validateContent(entities.map(e=>e.id===creator.id?{...e,...mutation}:e)).some(i=>i.level==='ERROR'));
});
test('all canonical relationship endpoints and contextual references resolve without confirmed inferred additions',()=>{
 assert.equal(validateContent(entities).filter(i=>i.level==='ERROR').length,0);
 const generated=entities.filter((e):e is Relationship=>e.kind==='relationship'&&!!e.derivation);assert.ok(generated.length>0);assert.ok(generated.every(r=>r.evidenceStatus!=='confirmed'&&r.citationNeeded&&r.sources.length>0));
 for(const r of entities.filter((e):e is Relationship=>e.kind==='relationship'&&!e.demo))assert.ok(r.category&&r.typeId&&r.direction&&r.relationshipStatus&&r.sourceEntity&&r.targetEntity);
});
