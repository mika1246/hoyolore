import type {EncyclopediaId} from './encyclopedias';
import type {Relationship} from './schema';
import {relationshipEndpoints} from './relationships';

/** Expected public projection, independently compared with PostgreSQL by tests/verification. */
export function relationshipProjection(r:Relationship,encyclopediaId:EncyclopediaId){
 const endpoints=relationshipEndpoints(r);if(!endpoints)throw new Error(`Missing endpoints: ${r.id}`);
 const identity={encyclopedia_id:encyclopediaId,relationship_id:r.id};
 const edge={...identity,relationship_kind:'relationship',source_entity_id:endpoints.source.id,source_entity_type:endpoints.source.type,target_entity_id:endpoints.target.id,target_entity_type:endpoints.target.type,category:r.category??'other',category_label:r.categoryLabel??null,type_id:r.typeId??'documented-association',forward_label:r.relationshipType,direction:r.direction??'unspecified',inverse_type_id:r.inverseTypeId??null,inverse_label:r.inverseRelationshipType??null,description:r.description,contextual_notes:r.contextualNotes??null,start_date:r.startDate??null,end_date:r.endDate??null,relationship_status:r.relationshipStatus??'unknown',certainty:r.evidenceStatus};
 const citations=[...(r.citations??[])];for(const sourceId of r.sources)if(!citations.some(c=>c.sourceId===sourceId))citations.push({sourceId,role:'context'});
 const evidence=citations.map((c,slot)=>({...identity,slot,source_id:c.sourceId,source_kind:'source',role:c.role,locator:c.locator??null,notes:c.notes??null,active:true}));
 const context=[{role:'period',kind:'era',ids:r.periodIds??[]},{role:'event',kind:'event',ids:r.relatedEventIds??[]},{role:'competing',kind:'relationship',ids:r.competingRelationshipIds??[]}].flatMap(({role,kind,ids})=>ids.map((target_id,slot)=>({...identity,role,slot,target_id,target_kind:kind,active:true})));
 return {edge,evidence,context};
}
