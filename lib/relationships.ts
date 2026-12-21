import type {EncyclopediaId} from './encyclopedias';
import type {Entity,Evidence,Kind,Locale,Localized,Ref,Relationship} from './schema';

export const relationshipCategories:Record<string,Localized>={
 family:{en:'Family & ancestry',ru:'Семья и происхождение'},friendship:{en:'Friendship',ru:'Дружба'},
 rivalry:{en:'Rivalry',ru:'Соперничество'},hostility:{en:'Hostility',ru:'Вражда'},alliance:{en:'Alliance',ru:'Союз'},
 mentorship:{en:'Mentorship',ru:'Наставничество'},romance:{en:'Romantic relationships',ru:'Романтические отношения'},
 political:{en:'Political relationships',ru:'Политические отношения'},hierarchy:{en:'Organizational hierarchy',ru:'Иерархия организаций'},
 service:{en:'Employment & service',ru:'Работа и служба'},affiliation:{en:'Affiliation',ru:'Принадлежность'},
 historical:{en:'Historical associations',ru:'Исторические связи'},geography:{en:'Places & geography',ru:'Места и география'},
 chronology:{en:'Chronological order',ru:'Хронологический порядок'},evidence:{en:'Sources & accounts',ru:'Источники и свидетельства'},
 other:{en:'Other documented relationships',ru:'Другие документированные связи'},
};
export const relationshipStatuses:Record<string,Localized>={current:{en:'Current',ru:'Действующая'},historical:{en:'Historical',ru:'Историческая'},ended:{en:'Ended',ru:'Завершённая'},disputed:{en:'Disputed',ru:'Спорная'},unknown:{en:'Period / status unknown',ru:'Период / статус неизвестен'}};
export function relationshipEndpoints(r:Relationship):{source:Ref;target:Ref}|null{
 const source=r.sourceEntity??(r.sourceCharacter?{id:r.sourceCharacter,type:'character' as const}:undefined);
 const target=r.targetEntity??(r.targetCharacter?{id:r.targetCharacter,type:'character' as const}:undefined);
 return source&&target?{source,target}:null;
}
export type RelationshipPerspective={relationship:Relationship;other:Ref;side:'source'|'target';label:Localized;inverseKnown:boolean};
export type RelationshipFilters={category?:string;entityType?:Kind;evidence?:Evidence;periodId?:string;status?:string;showDemo?:boolean};
const entityKey=(encyclopedia:EncyclopediaId,ref:Ref)=>`${encyclopedia}:${ref.type}:${ref.id}`;
/** Endpoint index only: citations and contextual event links are never endpoints. */
export function buildRelationshipIndex(records:Entity[]){
 const index=new Map<string,RelationshipPerspective[]>();
 const entities=new Map(records.map(e=>[entityKey(e.encyclopediaId??'teyvat',{id:e.id,type:e.kind}),e]));
 const put=(key:string,item:RelationshipPerspective)=>index.set(key,[...(index.get(key)??[]),item]);
 for(const r of records){if(r.kind!=='relationship')continue;const endpoints=relationshipEndpoints(r);if(!endpoints)continue;
  const encyclopedia=r.encyclopediaId??'teyvat';const a=entityKey(encyclopedia,endpoints.source),b=entityKey(encyclopedia,endpoints.target);
  if(!entities.has(a)||!entities.has(b))continue;
  put(a,{relationship:r,other:endpoints.target,side:'source',label:r.relationshipType,inverseKnown:true});
  if(a!==b){const symmetric=r.direction==='symmetric';put(b,{relationship:r,other:endpoints.source,side:'target',label:symmetric?r.relationshipType:r.inverseRelationshipType??r.relationshipType,inverseKnown:symmetric||!!r.inverseRelationshipType});}
 }
 return index;
}
export function relationshipsFor(index:ReturnType<typeof buildRelationshipIndex>,encyclopedia:EncyclopediaId,ref:Ref,filters:RelationshipFilters={}){
 return (index.get(entityKey(encyclopedia,ref))??[]).filter(({relationship:r,other})=>
  (filters.showDemo||!r.demo)&&(!filters.category||(r.category??'other')===filters.category)&&
  (!filters.entityType||other.type===filters.entityType)&&(!filters.evidence||r.evidenceStatus===filters.evidence)&&
  (!filters.periodId||r.periodIds?.includes(filters.periodId))&&(!filters.status||(r.relationshipStatus??'unknown')===filters.status)
 );
}
export function relationshipLabel(item:RelationshipPerspective,locale:Locale){
 if(item.side==='target'&&!item.inverseKnown)return locale==='en'?`Incoming relationship: ${item.label.en}`:`Входящая связь: ${item.label.ru}`;
 return item.label[locale];
}
export function groupRelationships(items:RelationshipPerspective[]){
 const groups=new Map<string,RelationshipPerspective[]>();for(const item of items){const key=item.relationship.category??'other';groups.set(key,[...(groups.get(key)??[]),item]);}return groups;
}
