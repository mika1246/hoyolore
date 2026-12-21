import {createClient} from '@supabase/supabase-js';
import type {EncyclopediaId} from './encyclopedias';
import type {Entity,Ref,Relationship} from './schema';
import type {RelationshipFilters} from './relationships';
import {relationshipEndpoints} from './relationships';
export function publicDatabase(){const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;if(!url||!key)throw new Error('Configure SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in local env or Render secrets.');return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})}
// Server/CLI-only module. This file is never imported by a client component.
export async function readDatabaseCollection(id:EncyclopediaId){const db=publicDatabase();const records:Entity[]=[];for(let start=0;;start+=500){const {data,error}=await db.from('lore_entries').select('content').eq('encyclopedia_id',id).eq('published',true).order('id').range(start,start+499);if(error)throw new Error(`Database read failed (${error.code})`);if(!data)throw new Error('Database returned no response');records.push(...data.map(row=>row.content as Entity));if(data.length<500)break;}return records;}
export async function readDatabaseRelationships(id:EncyclopediaId,entity:Ref,filters:RelationshipFilters={}){
 const db=publicDatabase(),rows:Relationship[]=[];
 for(let start=0;;start+=500){const {data,error}=await db.rpc('relationships_for_entity',{encyclopedia_id:id,entity_id:entity.id,entity_type:entity.type,relationship_category:filters.category??null,certainty:filters.evidence??null,period_id:filters.periodId??null}).range(start,start+499);
  if(error||!data)throw new Error('Public relationship retrieval failed; apply the relationship migration and verify parity.');
  rows.push(...data.map((row:{content:Relationship})=>row.content));if(data.length<500)break;
 }
 return rows.filter(r=>{const endpoints=relationshipEndpoints(r);const sourceMatches=endpoints?.source.id===entity.id&&endpoints.source.type===entity.type;const other=sourceMatches?endpoints?.target:endpoints?.source;return (filters.showDemo||!r.demo)&&(!filters.status||(r.relationshipStatus??'unknown')===filters.status)&&(!filters.entityType||other?.type===filters.entityType)});
}
