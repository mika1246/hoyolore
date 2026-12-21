import fs from 'node:fs';
import path from 'node:path';
import {readContent} from './content.mjs';
import {relationshipCategories,relationshipEndpoints} from '../lib/relationships';
import {validateContent} from '../lib/validation';
import type {Entity,Localized,Relationship,Ref} from '../lib/schema';

const records=readContent();
const scopedKey=(e:Pick<Entity,'encyclopediaId'>,id:string)=>`${e.encyclopediaId??'teyvat'}:${id}`;
const byId=new Map(records.map(e=>[scopedKey(e,e.id),e]));
const L=(en:string,ru:string):Localized=>({en,ru});
type Metadata={category:string;typeId:string;direction:'directed'|'symmetric'|'unspecified';inverse?:Localized;events?:string[];periods?:string[]};
const directed=(category:string,typeId:string,en:string,ru:string):Metadata=>({category,typeId,direction:'directed',inverse:L(en,ru)});
const symmetric=(category:string,typeId:string):Metadata=>({category,typeId,direction:'symmetric'});
// Conservative grammatical inverses of existing assertions, never new lore claims.
const metadata:Record<string,Metadata>={
 'demo-venti-dvalin':{category:'other',typeId:'research-association',direction:'unspecified'},
 'deshret-forbidden':directed('historical','pursued-and-unleashed','Pursued and unleashed by','Обретено и высвобождено'),
 'deshret-nabu-cooperation':symmetric('alliance','cooperation'),
 'deshret-rukkhadevata-cooperation':symmetric('alliance','cooperation'),
 'egeria-authority':directed('political','archon-authority','Associated with a Hydro Archon, not the Sovereign','Связано с Архонтом Гидро, а не Владыкой'),
 'focalors-egeria':directed('political','successor','Predecessor as Hydro Archon','Предшественница на посту Архонта Гидро'),
 'focalors-neuvillette':{...directed('historical','restored-authority','Received Hydro Authority through destruction of the Divine Throne','Получил Прерогативу Гидро через разрушение Божественного Престола'),events:['destruction-of-hydro-divine-throne','restoration-of-hydro-authority'],periods:['era-travelers-journey']},
 'guizhong-morax-alliance':{...symmetric('alliance','political-divine-alliance'),periods:['era-archon-war']},
 'heavenly-authority':directed('historical','seized-and-restructured','Seized and restructured by','Присвоено и переустроено'),
 'heavenly-sovereigns':{...directed('hostility','conquered-older-order','Older order conquered and replaced by','Прежний порядок завоёван и заменён'),events:['war-against-seven-sovereigns']},
 'istaroth-shades':directed('affiliation','member-associated-with-time','Includes a member associated with Time','Включает участника, связанного со Временем'),
 'makoto-ei':directed('family','twin-and-archon-succession','Twin / successor to the original Electro Archon','Близнец / преемница изначального Архонта Электро'),
 'morax-osial-conflict':{...symmetric('hostility','ancient-conflict'),events:['sealing-of-osial'],periods:['era-archon-war']},
 'neuvillette-sovereign':directed('historical','sovereign-identity','Reborn Sovereign identified as','Перерождённый Владыка, отождествлённый с'),
 'nibelung-heavenly':symmetric('hostility','ancient-opposition'),
 'nibelung-sovereigns':directed('political','dragon-king','Old dragon order associated with its Dragon King','Прежний порядок драконов, связанный с его королём'),
 'primordial-shades':directed('historical','creator','Created by, according to Before Sun and Moon','Созданы согласно «До солнца и луны»'),
 'rhinedottir-durin':directed('historical','creator','Creation of','Создание'),
 'rhinedottir-sinners':directed('affiliation','member','Includes as a member','Включает участника'),
 'ronova-shades':directed('affiliation','member-associated-with-death','Includes a member associated with Death','Включает участника, связанного со Смертью'),
 'rukkhadevata-forbidden':directed('historical','resisted-and-purified','Resisted and purified by','Противостояние и очищение со стороны'),
 'rukkhadevata-irminsul':symmetric('historical','systemic-connection'),
 'rukkhadevata-nabu-cooperation':symmetric('alliance','cooperation'),
 'saarelainen-third-descender':symmetric('historical','possible-identity'),
 'sibling-irminsul':directed('historical','recorded-in','Records as belonging to Teyvat; reason unresolved','Содержит запись как о принадлежащем Тейвату; причина неизвестна'),
 'third-descender-gnoses':directed('historical','remains-used-to-create','Created using the remains of','Созданы из останков'),
 'traveler-descenders':directed('historical','fourth-descender','Fourth Descender identified as','Четвёртый Сошедший, отождествлённый с'),
 'venti-dvalin-defense-of-mondstadt':{...symmetric('alliance','allied-defense'),events:['durin-attack-on-mondstadt'],periods:['era-cataclysm']},
 'venti-nameless-bard-appearance':directed('historical','commemorative-appearance','Appearance commemorated by','Облик увековечен'),
};
const changes:{file:string;record:Entity}[]=[];
for(const record of records){if(record.kind!=='relationship')continue;const endpoints=relationshipEndpoints(record);if(!endpoints)continue;
 const m=((record.encyclopediaId??'teyvat')==='teyvat'?metadata[record.id]:undefined)??{category:'other',typeId:'documented-association',direction:'unspecified'};
 const updated:Relationship={...record,sourceEntity:endpoints.source,targetEntity:endpoints.target,category:record.category??m.category,categoryLabel:record.categoryLabel??relationshipCategories[record.category??m.category],typeId:record.typeId??m.typeId,direction:record.direction??m.direction,relationshipStatus:record.relationshipStatus??'unknown',periodIds:record.periodIds??m.periods??[],relatedEventIds:record.relatedEventIds??m.events??[],citations:record.citations??record.sources.map(sourceId=>({sourceId,role:'context' as const})),contextualNotes:record.contextualNotes??L('Existing evidence classification is preserved. Source passages and relationship duration require review unless explicitly documented.','Существующая оценка доказательств сохранена. Фрагменты источников и длительность связи требуют проверки, если они явно не установлены.')};
 if(m.inverse&&!record.inverseRelationshipType){updated.inverseRelationshipType=m.inverse;updated.inverseTypeId=record.inverseTypeId??`inverse-${m.typeId}`;}
 if(m.direction==='symmetric'&&!record.inverseRelationshipType)updated.inverseRelationshipType=record.relationshipType;
 const {_file,...clean}=updated as Relationship & {_file:string};if(JSON.stringify(clean)!==JSON.stringify((({_file,...e})=>{void _file;return e})(record)))changes.push({file:_file,record:clean});
}
// Materialize explicit existing cross-links, with traceable origin fields. Do not
// infer family, romance, membership, conflict or causation from proximity.
const additions:Relationship[]=[];
function add(origin:Entity,field:string,source:Ref,target:Ref,typeId:string,inverseTypeId:string,category:string,label:Localized,inverse:Localized){
 const id=`rel-${typeId}-${source.id}-${target.id}`;if(byId.has(scopedKey(origin,id))||additions.some(e=>scopedKey(e,e.id)===scopedKey(origin,id)))return;
 const subject=byId.get(scopedKey(origin,source.id)),object=byId.get(scopedKey(origin,target.id));if(!subject||!object||!origin.sources.length||origin.demo)return;
 const existing=records.some(e=>e.kind==='relationship'&&(e.encyclopediaId??'teyvat')===(origin.encyclopediaId??'teyvat')&&e.typeId===typeId&&relationshipEndpoints(e)?.source.id===source.id&&relationshipEndpoints(e)?.target.id===target.id);if(existing)return;
 const evidence=origin.evidenceStatus==='confirmed'?'strongly-implied':origin.evidenceStatus;
 additions.push({id,kind:'relationship',encyclopediaId:origin.encyclopediaId??'teyvat',name:label,relationshipType:label,description:L(`${subject.name.en} → ${object.name.en}: ${label.en}.`,`${subject.name.ru} → ${object.name.ru}: ${label.ru}.`),alternativeNames:[],sources:origin.sources,demo:false,citationNeeded:true,evidenceStatus:evidence,reviewStatus:'needs-review',relatedEntities:[],createdInVersion:origin.createdInVersion,lastModifiedInVersion:origin.lastModifiedInVersion,lastReviewedInVersion:origin.lastReviewedInVersion,introducedInVersion:origin.createdInVersion,sourceEntity:source,targetEntity:target,category,categoryLabel:relationshipCategories[category],typeId,direction:'directed',inverseTypeId,inverseRelationshipType:inverse,relationshipStatus:'unknown',periodIds:origin.kind==='event'&&origin.era?[origin.era]:[],relatedEventIds:origin.kind==='event'?[origin.id]:[],citations:origin.sources.map(sourceId=>({sourceId,role:'context'})),contextualNotes:L(`Materialized from the existing ${origin.id}.${field} field. This is a documented archive association, pending primary-source review; no duration or stronger certainty is inferred.`,`Выделено из существующего поля ${origin.id}.${field}. Это зафиксированная связь архива, ожидающая сверки с первоисточником; длительность и более высокая уверенность не выводятся.`),derivation:{recordId:origin.id,field},...(origin.provenance?{provenance:origin.provenance}:{})});
}
for(const e of records){if(e.kind==='faction'||e.kind==='civilization'){for(const id of e.memberIds??[])add(e,'memberIds',{id,type:'character'},{id:e.id,type:e.kind},'recorded-affiliation','associated-figure','affiliation',L('Recorded association with','Зафиксированная связь с'),L('Associated historical figure','Связанная историческая фигура'));}if(e.kind==='event'){
 for(const id of e.participants)add(e,'participants',{id,type:'character'},{id:e.id,type:'event'},'participant','has-participant','historical',L('Participant in','Участник события'),L('Has participant','Участник'));
 for(const id of e.locations)add(e,'locations',{id:e.id,type:'event'},{id,type:'location'},'associated-location','associated-event','geography',L('Associated location','Связанное место'),L('Associated historical event','Связанное историческое событие'));
 for(const id of e.sources)add(e,'sources',{id,type:'source'},{id:e.id,type:'event'},'cited-for-event','cites-source','evidence',L('Cited in the archive for','Указан в архиве как источник для'),L('Cites source','Ссылается на источник'));
}}
const combined=records.map(e=>changes.find(c=>scopedKey(c.record,c.record.id)===scopedKey(e,e.id))?.record??e).concat(additions);
const errors=validateContent(combined).filter(i=>i.level==='ERROR');if(errors.length)throw new Error(errors.map(e=>`${e.id}: ${e.message}`).join('\n'));
if(process.argv.includes('--apply')){for(const {file,record} of changes)fs.writeFileSync(file,JSON.stringify(record,null,2)+'\n');for(const e of additions){const folder=path.join('content',...(e.encyclopediaId==='teyvat'?[]:[e.encyclopediaId!]),'relationships');fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,`${e.id}.json`),JSON.stringify(e,null,2)+'\n',{flag:'wx'});}}
console.log(JSON.stringify({mode:process.argv.includes('--apply')?'apply':'dry-run',metadataUpdates:changes.length,newRelationships:additions.length,preservedExistingRelationships:records.filter(e=>e.kind==='relationship').length,validationErrors:errors.length},null,2));
