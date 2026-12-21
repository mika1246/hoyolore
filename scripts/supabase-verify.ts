import {entities,collectionFor} from '../lib/data';
import {encyclopediaIds} from '../lib/encyclopedias';
import {publicDatabase,readDatabaseCollection} from '../lib/supabase';
import {buildImportBatch,hash,normalizedRecord,canonical} from '../lib/import-batch';
import {relationshipProjection} from '../lib/relationship-projection';
import {validateContent} from '../lib/validation';
const db=publicDatabase();
async function readRows(table:string,id:string){const rows:Record<string,unknown>[]=[];for(let start=0;;start+=500){let q=db.from(table).select('*').eq('encyclopedia_id',id).order(table.startsWith('relationship_')?'relationship_id':'entry_id');if(table==='relationship_evidence'||table==='relationship_context_links')q=q.eq('active',true).order('slot');if(table==='relationship_context_links')q=q.order('role');if(table==='entry_references')q=q.eq('active',true).order('slot');if(table==='localized_content')q=q.order('locale');const {data,error}=await q.range(start,start+499);if(error||!data)throw new Error(`Public read failed: ${id}/${table}`);rows.push(...data);if(data.length<500)break;}return rows;}
const sorted=(rows:unknown[])=>rows.map(canonical).sort();
for(const id of encyclopediaIds){const file=collectionFor(entities,id),records=await readDatabaseCollection(id);const errors=validateContent(records).filter(x=>x.level==='ERROR');const expected=new Map(file.map(e=>[e.id,hash(normalizedRecord(e))]));if(errors.length||records.length!==file.length||records.some(e=>e.encyclopediaId!==id||hash(normalizedRecord(e))!==expected.get(e.id)))throw new Error(`Content parity failed: ${id}`);const batch=buildImportBatch(file,id);
 const translations=batch.records.flatMap(r=>r.localizations.map(loc=>({encyclopedia_id:id,entry_id:r.content.id,locale:loc.locale,title:loc.title,summary:loc.summary,fields:loc.fields})));
 const refs=batch.records.flatMap(r=>r.references.map(ref=>({encyclopedia_id:id,entry_id:r.content.id,slot:ref.slot,target_id:ref.id,target_kind:ref.type,active:true})));
 const chronology=batch.records.flatMap(r=>r.chronology?[{encyclopedia_id:id,entry_id:r.content.id,...r.chronology}]:[]);
 const projections=file.filter(e=>e.kind==='relationship').map(r=>relationshipProjection(r,id));
 for(const [table,wanted] of [['localized_content',translations],['entry_references',refs],['chronological_metadata',chronology],['relationship_edges',projections.map(p=>p.edge)],['relationship_evidence',projections.flatMap(p=>p.evidence)],['relationship_context_links',projections.flatMap(p=>p.context)]] as const){const actual=await readRows(table,id);if(canonical(sorted(actual))!==canonical(sorted([...wanted])))throw new Error(`Parity failed: ${id}/${table}`)}
 console.log(`${id}: ${records.length} records; full content, translations, references chronology, edges, evidence and relationship context match.`);
}
console.log('Read-only public Supabase connection and parity verified. No writes performed.');
