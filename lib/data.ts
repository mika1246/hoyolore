import raw from './content.generated.json';
import type {EncyclopediaId} from './encyclopedias';
import type {Entity,Kind} from './schema';
export const entities:Entity[] = (raw as unknown as Entity[]).map(e=>({...e,encyclopediaId:e.encyclopediaId??'teyvat'}));
export const byId = Object.fromEntries(collectionFor(entities,'teyvat').map(e=>[e.id,e])) as Record<string,Entity>;
export function ofKind<K extends Kind>(kind:K,id:EncyclopediaId='teyvat') {return collectionFor(entities,id).filter((e):e is Extract<Entity,{kind:K}>=>e.kind===kind)}
export const routes:Record<Kind,string>={character:'characters',region:'regions',location:'locations',term:'terminology',event:'events',relationship:'relationships',source:'sources',claim:'claims',era:'eras',version:'versions',geometry:'geometry',territory:'territories',civilization:'civilizations',faction:'factions'};
export const entityHref=(e:Entity)=>`/${e.encyclopediaId??'teyvat'}/${routes[e.kind]}/${e.id}`;

export function collectionFor(records:Entity[],id:EncyclopediaId){return records.filter(e=>(e.encyclopediaId??'teyvat')===id)}
