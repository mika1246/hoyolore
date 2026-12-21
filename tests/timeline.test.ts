import {test} from 'node:test';
import assert from 'node:assert/strict';
import {byId,entities} from '../lib/data';
import type {HistoricalEvent,HistoricalDate,Era} from '../lib/schema';
import {timelineExtent,fullTimelineViewport,clampViewport,eventInViewport,clusterTimelineEvents,sortEventsByKnownOrder,undatedEraGroups,usableEventBounds} from '../lib/timeline';
import {formatDate,dateBounds} from '../lib/knowledge';
import {validateContent} from '../lib/validation';
const fixture=(id:string,date:HistoricalDate):HistoricalEvent=>({...byId['demo-event-mondstadt'] as HistoricalEvent,id,demo:false,evidenceStatus:'confirmed',date,chronology:undefined});
test('data establishes the full documented range with a small margin; older/future additions update it',()=>{
 const current=entities.filter((e):e is HistoricalEvent=>e.kind==='event'&&!e.demo);const extent=timelineExtent(current)!;
 assert.equal(extent.oldest,6000);assert.equal(extent.newest,0);assert.equal(extent.margin,180);assert.equal(extent.max,6180);assert.equal(extent.min,-180);
 const older=fixture('older',{type:'exact',yearsBeforePresent:25000}),future=fixture('future',{type:'exact',yearsBeforePresent:-500});const extended=timelineExtent([...current,older,future])!;
 assert.equal(extended.oldest,25000);assert.equal(extended.newest,-500);assert.equal(extended.margin,765);assert.ok(eventInViewport(older,fullTimelineViewport(extended)));assert.ok(eventInViewport(future,fullTimelineViewport(extended)));
 assert.deepEqual(clampViewport({bp:999999,width:999999},extended),fullTimelineViewport(extended));assert.ok(clampViewport({bp:-999999,width:20},extended).bp>=extended.min+20);
});
test('approximation and range bounds retain uncertainty, including intervals across the present',()=>{
 const approximate=fixture('approx',{type:'approximate',yearsBeforePresent:100,uncertainty:150}),range=fixture('range',{type:'range',startBP:6000,endBP:5000});
 assert.deepEqual(usableEventBounds(approximate),[-50,250]);const extent=timelineExtent([approximate,range])!;assert.equal(extent.oldest,6000);assert.equal(extent.newest,-50);assert.deepEqual(approximate.date,{type:'approximate',yearsBeforePresent:100,uncertainty:150});
 assert.deepEqual(dateBounds({type:'after',yearsBeforePresent:100}),[-Infinity,100]);
 const future=fixture('demo-event-mondstadt',{type:'exact',yearsBeforePresent:-20});assert.equal(validateContent(entities.map(e=>e.id===future.id?future:e)).filter(i=>i.level==='ERROR').length,0);assert.match(formatDate(future.date,'en'),/from now/);assert.match(formatDate(future.date,'ru'),/настоящего/);assert.equal(formatDate({type:'range',startBP:100,endBP:-50},'en'),'100 years ago – 50 years from now');assert.match(formatDate({type:'range',startBP:-20,endBP:-50},'ru'),/20 лет после/);
});
test('undated, one-sided, speculative and independent-calendar dates do not fabricate bounds',()=>{
 const invalid=[fixture('unknown',{type:'unknown'}),fixture('relative',{type:'relative',after:'unknown'}),fixture('before',{type:'before',yearsBeforePresent:100000}),fixture('after',{type:'after',yearsBeforePresent:1}),{...fixture('theory',{type:'exact',yearsBeforePresent:999999}),evidenceStatus:'theory' as const},{...fixture('disputed',{type:'exact',yearsBeforePresent:999999}),evidenceStatus:'disputed' as const},{...fixture('other',{type:'exact',yearsBeforePresent:999999}),chronology:{calendarId:'other-calendar',datingBasis:'canonical' as const}}];
 assert.equal(timelineExtent(invalid),null);assert.equal(timelineExtent([]),null);assert.ok(invalid.every(e=>usableEventBounds(e)===null));
 const single=timelineExtent([fixture('single',{type:'exact',yearsBeforePresent:0})])!;assert.equal(single.oldest,0);assert.equal(single.newest,0);assert.ok(single.margin>0);assert.ok(fullTimelineViewport(single).width>0);
 const bounded=timelineExtent([...invalid,fixture('real',{type:'exact',yearsBeforePresent:500})])!;assert.equal(bounded.oldest,500);assert.equal(bounded.newest,500);
});
test('known ancient partial ordering is preserved without a numeric position, including calendar ordering',()=>{
 const a=fixture('a',{type:'unknown'}),b=fixture('b',{type:'relative',after:'a'}),c=fixture('c',{type:'calendar',calendarId:'ancient',precision:'relative',label:{en:'After b',ru:'После b'},afterEventIds:['b']});
 const ordered=sortEventsByKnownOrder([c,b,a]);assert.deepEqual(ordered.map(e=>e.id),['a','b','c']);assert.ok(ordered.every(e=>usableEventBounds(e)===null));
 const eras=entities.filter((e):e is Era=>e.kind==='era');const groups=undatedEraGroups([c,b,a],eras);assert.equal(groups.reduce((n,g)=>n+g.events.length,0),3);
 const cycle=sortEventsByKnownOrder([{...a,date:{type:'relative',after:'b'}},b]);assert.equal(cycle.length,2);
});
test('clustering retains individually navigable events and never changes authored dates',()=>{
 const records=Array.from({length:25},(_,i)=>fixture('near-'+i,{type:'exact',yearsBeforePresent:500+i}));const before=structuredClone(records);const view={bp:500,width:100};const clusters=clusterTimelineEvents([...records,fixture('outside',{type:'exact',yearsBeforePresent:6000})],view);
 assert.ok(clusters.some(c=>c.events.length>1));assert.equal(clusters.flatMap(c=>c.events).length,25);assert.ok(clusters.every(c=>c.position>=0&&c.position<=100));assert.deepEqual(records,before);
 assert.equal(clusterTimelineEvents(records,{bp:500,width:1}).flatMap(c=>c.events).length,2);
});

test('era groups follow known ancient era order even when an unordered later event is first',()=>{
 const events=entities.filter((e):e is HistoricalEvent=>e.kind==='event'&&!e.demo),eras=entities.filter((e):e is Era=>e.kind==='era'&&!e.demo);
 const groups=undatedEraGroups(events,eras).map(g=>g.id);
 const chain=['era-old-dragon-world','era-heavenly-principles-arrival','era-early-human-order','era-war-of-funerary-flame','era-post-war-restructuring','era-archon-war','era-cataclysm','era-travelers-journey'];
 for(let i=1;i<chain.length;i++)assert.ok(groups.indexOf(chain[i-1])<groups.indexOf(chain[i]),`${chain[i-1]} before ${chain[i]}`);
 assert.equal(undatedEraGroups(events,eras).flatMap(g=>g.events).length,events.filter(e=>!usableEventBounds(e)).length);
});
