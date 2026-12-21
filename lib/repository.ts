import 'server-only';
import {entities,collectionFor} from './data';
import type {EncyclopediaId} from './encyclopedias';
import {readDatabaseCollection} from './supabase';
import {hash,normalizedRecord} from './import-batch';
export async function loadCollection(id:EncyclopediaId){const files=collectionFor(entities,id);if(process.env.CONTENT_BACKEND!=='supabase')return files;try{const rows=await readDatabaseCollection(id);const expected=new Map(files.map(e=>[e.id,hash(normalizedRecord(e))]));if(rows.length!==expected.size||rows.some(e=>e.encyclopediaId!==id||hash(normalizedRecord(e))!==expected.get(e.id)))throw new Error('Parity mismatch');return rows;}catch{console.warn(`Supabase collection ${id} unavailable or differs from files; using validated file content.`);return files;}}
