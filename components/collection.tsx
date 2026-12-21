'use client';
import {createContext,useContext} from 'react';
import {entities as fileEntities,collectionFor} from '@/lib/data';
import {encyclopedias,type EncyclopediaId} from '@/lib/encyclopedias';
import type {Entity,Kind} from '@/lib/schema';
export const Collection=createContext({encyclopedia:encyclopedias.teyvat,records:collectionFor(fileEntities,'teyvat')});
export function useCollection(){const {encyclopedia,records}=useContext(Collection);return {encyclopedia,entities:records,byId:Object.fromEntries(records.map(e=>[e.id,e])) as Record<string,Entity>,ofKind:<K extends Kind>(kind:K)=>records.filter((e):e is Extract<Entity,{kind:K}>=>e.kind===kind),href:(path:string)=>`${encyclopedia.prefix}${path==='/'?'':path}`};}
export function collectionValue(id:EncyclopediaId,records:Entity[]){return {encyclopedia:encyclopedias[id],records:collectionFor(records,id)}}
