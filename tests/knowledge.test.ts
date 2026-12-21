import {test} from 'node:test';import assert from 'node:assert/strict';
import {entities,byId} from '../lib/data';
import {dateBounds,inWindow,searchRecords,patchImpact,citationAudit,references} from '../lib/knowledge';
import {validateContent} from '../lib/validation';
import type {HistoricalEvent,Entity} from '../lib/schema';
test('seed content is structurally valid with intentional citation warnings',()=>{const issues=validateContent(entities);assert.equal(issues.filter(i=>i.level==='ERROR').length,0);assert.ok(issues.some(i=>i.message==='Citation needed'))});
test('both languages and aliases resolve to the same canonical entity',()=>{for(const q of ['Irminsul','Ирминсуль','Irminsuul'])assert.equal(searchRecords(entities,q)[0].id,'irminsul');assert.equal(searchRecords(entities,'Барбатос')[0].id,'venti')});
test('uncertainty overlaps the window; unknown and relative dates get no fabricated coordinate',()=>{const e=byId['demo-event-mondstadt'] as HistoricalEvent;assert.deepEqual(dateBounds(e.date),[420,580]);assert.ok(inWindow(e,620,50));assert.ok(!inWindow(e,700,50));assert.equal(dateBounds({type:'relative',after:e.id}),null);assert.equal(dateBounds({type:'unknown'}),null);assert.deepEqual(dateBounds({type:'range',startBP:1000,endBP:500}),[500,1000]);assert.ok(inWindow({...e,date:{type:'before',yearsBeforePresent:500}},800,50))});
test('new source mentions and changed claims propagate to dependents',()=>{const r=patchImpact(entities,'demo-2');for(const id of ['venti','irminsul','demo-event-mondstadt','demo-venti-dvalin','demo-claim'])assert.ok(r.review.some(e=>e.id===id),id);assert.ok(r.timeline.length);assert.ok(r.map.length);const reviewed=entities.map(e=>({...e,lastReviewedInVersion:'demo-2',reviewStatus:'current' as const})) as Entity[];assert.equal(patchImpact(reviewed,'demo-2').review.length,0)});
test('source audit detects missing and broken citations',()=>{assert.ok(citationAudit(entities).some(i=>i.entity.id==='demo-claim'));const fixture={...byId.venti,sources:['missing-source']};assert.ok(citationAudit([fixture]).some(i=>i.reason.includes('Unknown source')))});
test('runtime validator rejects malformed records without crashing',()=>{for(const mutation of [{id:'venti'},{date:{type:'range',startBP:100,endBP:500}},{locations:['does-not-exist']},{name:{en:'Missing Russian'}},{sources:['missing']},{evidenceStatus:'invented'},{lastReviewedInVersion:'no-version'}]){const data=entities.map(e=>e.id==='demo-event-mondstadt'?{...e,...mutation}:e);assert.ok(validateContent(data).some(i=>i.level==='ERROR'),JSON.stringify(mutation))}});
test('validator rejects cyclic relative dates and broken geometry references',()=>{const data=entities.map(e=>e.id==='demo-event-mondstadt'?{...e,date:{type:'relative',after:'demo-undated'}}:e);assert.ok(validateContent(data).some(i=>i.message.includes('Cyclic')));assert.ok(validateContent(entities.map(e=>e.kind==='territory'?{...e,geometryId:'missing'}:e)).some(i=>i.level==='ERROR'))});
test('event cross-links reference shared records and react to one record update',()=>{const e=byId['demo-event-mondstadt'] as HistoricalEvent;assert.ok(references(e).some(r=>r.id==='venti'));const changed={...e,date:{type:'approximate' as const,yearsBeforePresent:2600}};assert.ok(!inWindow(changed,500,150));assert.ok(inWindow(changed,2600,150));assert.equal(changed.id,e.id)});
test('independent calendars retain labels and ordering without BP conversion',()=>{
 const date={type:'calendar' as const,calendarId:'test-local-calendar',precision:'range' as const,value:'10',endValue:'20',label:{en:'Local years 10–20',ru:'Местные годы 10–20'}};
 assert.equal(dateBounds(date),null);assert.equal(inWindow({...byId['demo-event-mondstadt'],date} as HistoricalEvent,500,150),false);
 const fixture=entities.map(e=>e.id==='demo-event-mondstadt'?{...e,date,chronology:{calendarId:date.calendarId,datingBasis:'reconstructed',ordering:'uncertain',conflictsWith:['missing-calendar-account']}}:e);
 // Missing conflict targets must be caught instead of accepted as untraceable accounts.
 assert.ok(validateContent(fixture).some(i=>i.level==='ERROR'));
 const clean=fixture.map(e=>e.id==='demo-event-mondstadt'?{...e,chronology:{calendarId:date.calendarId,datingBasis:'reconstructed',ordering:'uncertain',sourceIds:['src-before-sun-and-moon']}}:e);
 assert.equal(validateContent(clean).filter(i=>i.level==='ERROR').length,0);
 const cyclic=entities.map(e=>e.id==='demo-event-mondstadt'?{...e,date:{...date,afterEventIds:['demo-event-mondstadt']}}:e);assert.ok(validateContent(cyclic).some(i=>i.message.includes('Cyclic')));
});
