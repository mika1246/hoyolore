import fs from 'node:fs';
import {createClient} from '@supabase/supabase-js';
import {readContent} from './content.mjs';
import {buildImportBatch} from '../lib/import-batch';
import {isEncyclopediaId} from '../lib/encyclopedias';
import type {Entity} from '../lib/schema';
const args=process.argv.slice(2);const outputIndex=args.indexOf('--output');const id=args.find((x,i)=>!x.startsWith('--')&&(outputIndex<0||i!==outputIndex+1))??'teyvat';
if(!isEncyclopediaId(id))throw new Error('Unknown encyclopedia');
const batch=buildImportBatch((readContent() as Entity[]).filter(e=>(e.encyclopediaId??'teyvat')===id),id);
console.log(JSON.stringify({encyclopedia:id,records:batch.records.length,translations:batch.records.reduce((n,r)=>n+r.localizations.length,0),references:batch.records.reduce((n,r)=>n+r.references.length,0),hash:batch.hash,mode:args.includes('--apply')?'apply':'dry-run'},null,2));
if(args.includes('--output')){const filename=args[args.indexOf('--output')+1];if(!filename)throw new Error('--output requires a path');fs.writeFileSync(filename,JSON.stringify(batch,null,2)+'\n');}
if(args.includes('--apply')){const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SECRET_KEY;if(!url||!key)throw new Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY in the local environment. Never paste secrets into chat.');const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});const {data,error}=await db.rpc('import_encyclopedia',{batch});if(error){console.error(`Atomic import failed (${error.code}); transaction rolled back. Check migration and local validation.`);process.exitCode=1;}else console.log(data);}
