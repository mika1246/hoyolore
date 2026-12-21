import {dateBounds} from './knowledge';
import type {Era,HistoricalEvent} from './schema';

export type TimelineExtent={oldest:number;newest:number;min:number;max:number;margin:number};
/** Only finite BP intervals establish a range; open bounds and other calendars do not. */
export function usableEventBounds(event:HistoricalEvent):[number,number]|null{
 if(event.encyclopediaId&&event.encyclopediaId!=='teyvat')return null;
 if(event.evidenceStatus==='theory'||event.evidenceStatus==='disputed')return null;
 if(event.chronology?.calendarId&&event.chronology.calendarId!=='teyvat-bp')return null;
 if(!['exact','approximate','range'].includes(event.date.type))return null;
 const bounds=dateBounds(event.date);return bounds&&bounds.every(Number.isFinite)?bounds:null;
}
export function timelineExtent(events:HistoricalEvent[]):TimelineExtent|null{
 const intervals=events.map(usableEventBounds).filter((x):x is [number,number]=>x!==null);
 if(!intervals.length)return null;
 const oldest=Math.max(...intervals.map(x=>x[1])),newest=Math.min(...intervals.map(x=>x[0]));
 // A small visual margin is display geometry, never an inferred event date.
 const margin=(oldest-newest)*0.03||Math.max(Math.abs(oldest)*0.03,1);
 return {oldest,newest,min:newest-margin,max:oldest+margin,margin};
}
export type TimelineViewport={bp:number;width:number};
export function fullTimelineViewport(extent:TimelineExtent):TimelineViewport{return {bp:(extent.max+extent.min)/2,width:(extent.max-extent.min)/2}}
export function clampViewport(view:TimelineViewport,extent:TimelineExtent):TimelineViewport{
 const full=fullTimelineViewport(extent);const minWidth=Math.min(1,full.width);
 const width=Number.isFinite(view.width)?Math.min(full.width,Math.max(minWidth,view.width)):full.width;
 const bp=Number.isFinite(view.bp)?Math.min(extent.max-width,Math.max(extent.min+width,view.bp)):full.bp;
 return {bp,width};
}
export function visibleInterval(view:TimelineViewport):[number,number]{return [view.bp-view.width,view.bp+view.width]}
export function eventInViewport(event:HistoricalEvent,view:TimelineViewport){const bounds=usableEventBounds(event);return !!bounds&&bounds[0]<=view.bp+view.width&&bounds[1]>=view.bp-view.width}
export function timelineTicks(extent:TimelineExtent,count=6){const span=extent.oldest-extent.newest;if(!span)return [extent.oldest];return Array.from({length:count},(_,i)=>extent.oldest-span*i/(count-1));}
export function zoomWidths(extent:TimelineExtent){const {width}=fullTimelineViewport(extent);return [...new Set([width/64,width/16,width/4,width].map(n=>Number(n.toPrecision(4))))].filter(n=>n>0);}
/** Known ordering is a partial order. Unknown dates never receive a zero sort key. */
export function sortEventsByKnownOrder(events:HistoricalEvent[]):HistoricalEvent[]{
 const byId=new Map(events.map(e=>[e.id,e]));const edges=new Map<string,Set<string>>();const incoming=new Map(events.map(e=>[e.id,0]));
 const edge=(a:string,b:string)=>{if(a===b||!byId.has(a)||!byId.has(b))return;const set=edges.get(a)??new Set();if(!set.has(b)){set.add(b);edges.set(a,set);incoming.set(b,(incoming.get(b)??0)+1)}};
 for(const e of events){const d=e.date;if(d.type==='relative'){if(d.after)edge(d.after,e.id);if(d.before)edge(e.id,d.before)}if(d.type==='calendar'){d.afterEventIds?.forEach(id=>edge(id,e.id));d.beforeEventIds?.forEach(id=>edge(e.id,id))}}
 const original=new Map(events.map((e,i)=>[e.id,i]));const compare=(a:HistoricalEvent,b:HistoricalEvent)=>{const aa=usableEventBounds(a),bb=usableEventBounds(b);return aa&&bb?bb[1]-aa[1]:(original.get(a.id)??0)-(original.get(b.id)??0)};
 const ready=events.filter(e=>incoming.get(e.id)===0).sort(compare),ordered:HistoricalEvent[]=[];
 while(ready.length){const event=ready.shift()!;ordered.push(event);for(const target of edges.get(event.id)??[]){incoming.set(target,incoming.get(target)!-1);if(incoming.get(target)===0){ready.push(byId.get(target)!);ready.sort(compare)}}}
 // Validation reports cycles; keep affected entries discoverable rather than hiding them.
 return [...ordered,...events.filter(e=>!ordered.some(x=>x.id===e.id))];
}
export function undatedEraGroups(events:HistoricalEvent[],eras:Era[],contextEvents=events){
 const eraById=new Map(eras.map(e=>[e.id,e]));const grouped=new Map<string,HistoricalEvent[]>();
 for(const e of sortEventsByKnownOrder(events)){if(usableEventBounds(e))continue;const key=e.era&&eraById.has(e.era)?e.era:'unassigned';grouped.set(key,[...(grouped.get(key)??[]),e]);}
 // Era navigation follows known cross-era order even when an unordered event
 // happens to occur first in the input. No era receives a fabricated BP value.
 const eventById=new Map(contextEvents.map(e=>[e.id,e])),edges=new Map<string,Set<string>>(),incoming=new Map(eras.map(e=>[e.id,0]));
 const edge=(a:string|undefined,b:string|undefined)=>{if(!a||!b||a===b||!incoming.has(a)||!incoming.has(b))return;const set=edges.get(a)??new Set<string>();if(!set.has(b)){set.add(b);edges.set(a,set);incoming.set(b,incoming.get(b)!+1)}};
 for(const e of contextEvents){if(e.date.type==='relative'){if(e.date.after)edge(eventById.get(e.date.after)?.era,e.era);if(e.date.before)edge(e.era,eventById.get(e.date.before)?.era)}else if(e.date.type==='calendar'){e.date.afterEventIds?.forEach(id=>edge(eventById.get(id)?.era,e.era));e.date.beforeEventIds?.forEach(id=>edge(e.era,eventById.get(id)?.era))}}
 for(const era of eras){if(era.start.type==='relative'&&era.start.after)edge(eventById.get(era.start.after)?.era,era.id);if(era.end.type==='relative'&&era.end.before)edge(era.id,eventById.get(era.end.before)?.era);
  if(era.evidenceStatus==='disputed'||era.evidenceStatus==='theory')continue;
  const end=dateBounds(era.end);if(!end?.every(Number.isFinite))continue;
  for(const other of eras){if(other.id===era.id||other.evidenceStatus==='disputed'||other.evidenceStatus==='theory')continue;const start=dateBounds(other.start);if(!start?.every(Number.isFinite)||end[0]<start[1])continue;
   const otherEnd=dateBounds(other.end),eraStart=dateBounds(era.start);if(otherEnd?.every(Number.isFinite)&&eraStart?.every(Number.isFinite)&&otherEnd[0]>=eraStart[1])continue;
   edge(era.id,other.id);
  }
 }
 const ready=eras.filter(e=>incoming.get(e.id)===0).map(e=>e.id),order:string[]=[];
 while(ready.length){const id=ready.shift()!;order.push(id);for(const target of edges.get(id)??[]){incoming.set(target,incoming.get(target)!-1);if(incoming.get(target)===0)ready.push(target)}}
 order.push(...eras.map(e=>e.id).filter(id=>!order.includes(id)),'unassigned');
 return order.filter(id=>grouped.has(id)).map(id=>({id,era:eraById.get(id),events:grouped.get(id)!}));
}
export type EventCluster={position:number;events:HistoricalEvent[]};
/** Same/nearby screen positions share a list, not fabricated different dates. */
export function clusterTimelineEvents(events:HistoricalEvent[],view:TimelineViewport,bins=16):EventCluster[]{
 const clusters=new Map<number,EventCluster>();
 for(const event of events.filter(e=>eventInViewport(e,view)).sort((a,b)=>usableEventBounds(b)![1]-usableEventBounds(a)![1])){
  const bounds=usableEventBounds(event);if(!bounds)continue;
  const midpoint=(Math.max(bounds[0],view.bp-view.width)+Math.min(bounds[1],view.bp+view.width))/2;
  const position=Math.min(100,Math.max(0,(view.bp+view.width-midpoint)/(2*view.width)*100));
  const key=Math.min(bins-1,Math.floor(position/100*bins)),cluster=clusters.get(key);
  if(cluster)cluster.events.push(event);else clusters.set(key,{position,events:[event]});
 }
 return [...clusters.values()];
}
