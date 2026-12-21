import {createHash} from 'node:crypto';
import {references} from './knowledge';
import {validateContent} from './validation';
import type {Entity,Locale} from './schema';
import type {EncyclopediaId} from './encyclopedias';
export function canonical(value:unknown):string {if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')+'}';return JSON.stringify(value)}
export const hash=(v:unknown)=>createHash('sha256').update(canonical(v)).digest('hex');
export function normalizedRecord(record:Entity):Entity{const clean={...record,encyclopediaId:record.encyclopediaId??'teyvat'} as Entity & {_file?:string};delete clean._file;return clean}
export function buildImportBatch(records:Entity[],id:EncyclopediaId){
 const clean=records.map(normalizedRecord).sort((a,b)=>a.id.localeCompare(b.id));
 if(clean.some(e=>e.encyclopediaId!==id))throw new Error('Import includes records from another encyclopedia');
 const errors=validateContent(clean).filter(i=>i.level==='ERROR');if(errors.length)throw new Error(errors.map(i=>`${i.id}: ${i.message}`).join('\n'));
 const rows=clean.map(content=>({content,hash:hash(content),published:true,localizations:(['en','ru'] as Locale[]).map(locale=>({locale,title:content.name[locale],summary:content.description[locale],fields:Object.fromEntries(Object.entries(content).filter(([,v])=>v&&typeof v==='object'&&!Array.isArray(v)&&locale in v).map(([key,v])=>[key,(v as Record<string,string>)[locale]]))})),references:references(content).map((ref,slot)=>({...ref,slot})),chronology:content.kind==='event'||content.kind==='era'?{calendar_id:content.chronology?.calendarId??(content.kind==='event'&&content.date.type==='calendar'?content.date.calendarId:id==='teyvat'?'teyvat-bp':'unspecified'),dating_basis:content.chronology?.datingBasis??'unknown',metadata:content.kind==='event'?{date:content.date,...content.chronology}:{start:content.start,end:content.end,...content.chronology}}:null}));
 return {encyclopedia_id:id,version:'hoyolore-mirror-v1',hash:hash(rows),records:rows};
}
