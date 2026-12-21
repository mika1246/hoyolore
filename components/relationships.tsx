'use client';
import Link from 'next/link';
import {useContext,useMemo,useState} from 'react';
import {entityHref} from '@/lib/data';
import {formatDate} from '@/lib/knowledge';
import {buildRelationshipIndex,groupRelationships,relationshipCategories,relationshipEndpoints,relationshipLabel,relationshipsFor,relationshipStatuses} from '@/lib/relationships';
import type {Entity,Kind,Relationship} from '@/lib/schema';
import {useCollection} from './collection';
import {Language,useText,EntityLink,EvidenceBadge,Label,labels} from './core';

function RelationshipContext({relationship:r}:{relationship:Relationship}){
 const l=useContext(Language),t=useText();
 return <>
  <p className="relationship-period">{relationshipStatuses[r.relationshipStatus??'unknown']?.[l]}{r.startDate&&<> · {t('From','С')}: {formatDate(r.startDate,l)}</>}{r.endDate&&<> · {t('Until','До')}: {formatDate(r.endDate,l)}</>}</p>
  {!!r.periodIds?.length&&<p>{t('Historical periods','Исторические периоды')}: {r.periodIds.map(id=><span className="relationship-ref" key={id}><EntityLink id={id}/></span>)}</p>}
  {!!r.relatedEventIds?.length&&<p>{t('Related events','Связанные события')}: {r.relatedEventIds.map(id=><span className="relationship-ref" key={id}><EntityLink id={id}/></span>)}</p>}
  {r.contextualNotes&&<p className="muted">{r.contextualNotes[l]}</p>}
  {r.provenance&&<p className="missing">{t('Research-pack record · primary-text review pending','Запись исследовательского пакета · ожидает сверки с первоисточником')}</p>}
  <div className="relationship-sources"><strong>{t('Sources','Источники')}</strong>{r.sources.length?<ul>{r.sources.map(id=>{
   const citations=r.citations?.filter(c=>c.sourceId===id)??[];
   return <li key={id}><EntityLink id={id}/>{citations.map((citation,i)=><span key={i}> · {citation.role==='contradicts'?t('Contradicting account','Противоречивое свидетельство'):citation.role==='supports'?t('Supporting account','Поддерживающее свидетельство'):t('Source context','Контекст источника')}{citation.locator&&<>: {citation.locator[l]}</>}{citation.notes&&<> · {citation.notes[l]}</>}</span>)}</li>;
  })}</ul>:<p className="missing">{t('Citation needed: no supporting source is attached.','Нужен источник: подтверждающий материал не прикреплён.')}</p>}{r.citationNeeded&&<p className="missing">{t('Exact source passages need review.','Точные фрагменты источников требуют проверки.')}</p>}</div>
  {!!r.competingRelationshipIds?.length&&<p>{t('Competing interpretations','Конкурирующие интерпретации')}: {r.competingRelationshipIds.map(id=><span className="relationship-ref" key={id}><EntityLink id={id}/></span>)}</p>}
 </>;
}
export function RelationshipsSection({entity}:{entity:Entity}){
 const {entities,encyclopedia}=useCollection(),l=useContext(Language),t=useText();
 const [category,setCategory]=useState('all'),[evidence,setEvidence]=useState('all'),[entityType,setEntityType]=useState('all'),[period,setPeriod]=useState('all');
 const index=useMemo(()=>buildRelationshipIndex(entities),[entities]);
 const all=relationshipsFor(index,encyclopedia.id,{id:entity.id,type:entity.kind},{showDemo:entity.demo});
 const items=relationshipsFor(index,encyclopedia.id,{id:entity.id,type:entity.kind},{showDemo:entity.demo,category:category==='all'?undefined:category,evidence:evidence==='all'?undefined:evidence as Relationship['evidenceStatus'],entityType:entityType==='all'?undefined:entityType as Kind,periodId:period==='all'?undefined:period});
 const categoryName=(key:string)=>all.find(item=>item.relationship.category===key)?.relationship.categoryLabel?.[l]??relationshipCategories[key]?.[l]??key;
 return <section id="relationships" className="relationships-section"><h2>{t('Relationships','Отношения')}</h2><p>{t('Documented connections, shown from this entity’s perspective. Distinct historical relationships and competing accounts remain separate.','Документированные связи с точки зрения этой сущности. Разные исторические отношения и противоречивые свидетельства сохраняются отдельно.')}</p>
  {!!all.length&&<div className="relationship-filters">
   <label>{t('Category','Категория')}<select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">{t('All categories','Все категории')}</option>{[...new Set(all.map(item=>item.relationship.category??'other'))].map(key=><option key={key} value={key}>{categoryName(key)}</option>)}</select></label>
   <label>{t('Entity type','Тип сущности')}<select value={entityType} onChange={e=>setEntityType(e.target.value)}><option value="all">{t('All entity types','Все типы сущностей')}</option>{[...new Set(all.map(item=>item.other.type))].map(key=><option key={key} value={key}>{labels[key]?.[l==='en'?0:1]??key}</option>)}</select></label>
   <label>{t('Certainty','Уверенность')}<select value={evidence} onChange={e=>setEvidence(e.target.value)}><option value="all">{t('All evidence levels','Все уровни доказательств')}</option>{['confirmed','strongly-implied','approximate','disputed','theory'].map(key=><option key={key} value={key}>{labels[key][l==='en'?0:1]}</option>)}</select></label>
   <label>{t('Period','Период')}<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="all">{t('All periods','Все периоды')}</option>{[...new Set(all.flatMap(item=>item.relationship.periodIds??[]))].map(id=><PeriodOption key={id} id={id}/>)}</select></label>
  </div>}
  {[...groupRelationships(items)].map(([key,group])=><div className="relationship-category" key={key}><h3>{categoryName(key)}</h3>{group.map(item=>{
   const r=item.relationship,endpoints=relationshipEndpoints(r)!;
   return <article className="relationship-card" data-relationship-id={r.id} key={r.id}>
    <div className="relationship-card-heading"><h4><EntityLink id={item.other.id}/></h4><EvidenceBadge entity={r}/></div>
    <p className="relationship-type"><strong>{relationshipLabel(item,l)}</strong> · <Label id={item.other.type}/>{r.demo&&<> · {t('DEMO','ПРИМЕР')}</>}</p>
    <p className="relationship-direction"><EntityLink id={endpoints.source.id}/> {r.direction==='symmetric'?'↔':r.direction==='directed'?'→':'—'} <EntityLink id={endpoints.target.id}/></p>
    <p>{r.description[l]}</p><RelationshipContext relationship={r}/>
    <Link className="text-button" href={entityHref(r)}>{t('Open relationship record','Открыть запись связи')} ↗</Link>
   </article>;
  })}</div>)}
  {!items.length&&<p className="empty">{all.length?t('No relationships match these filters.','Нет отношений по выбранным фильтрам.'):t('No sourced relationship records have been added yet. Connections are not inferred from names or appearances.','Записи отношений с источниками пока не добавлены. Связи не выводятся из имён или внешности.')}</p>}
 </section>;
}
function PeriodOption({id}:{id:string}){const {byId}=useCollection(),l=useContext(Language);return <option value={id}>{byId[id]?.name[l]??id}</option>}
export function RelationshipDetails({relationship:r}:{relationship:Relationship}){
 const endpoints=relationshipEndpoints(r),l=useContext(Language),t=useText();if(!endpoints)return null;
 return <section id="relationships" className="relationship-details"><h2>{t('Relationship details','Сведения об отношении')}</h2><dl className="facts"><dt>{t('From','От')}</dt><dd><EntityLink id={endpoints.source.id}/></dd><dt>{t('To','К')}</dt><dd><EntityLink id={endpoints.target.id}/></dd><dt>{t('Category','Категория')}</dt><dd>{r.categoryLabel?.[l]??relationshipCategories[r.category??'other']?.[l]??r.category}</dd><dt>{t('Forward label','Прямая связь')}</dt><dd>{r.relationshipType[l]}</dd><dt>{t('Inverse label','Обратная связь')}</dt><dd>{r.direction==='symmetric'?r.relationshipType[l]:r.inverseRelationshipType?.[l]??t('Not yet documented','Пока не установлена')}</dd><dt>{t('Direction','Направление')}</dt><dd>{r.direction==='symmetric'?t('Symmetric','Симметричное'):r.direction==='directed'?t('Directed','Направленное'):t('Not yet reviewed','Пока не проверено')}</dd></dl><RelationshipContext relationship={r}/></section>;
}
