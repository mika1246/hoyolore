import {notFound,permanentRedirect} from 'next/navigation';
import {Archive} from '@/components/archive';
import {isEncyclopediaId,encyclopedias,sections} from '@/lib/encyclopedias';
import {routes} from '@/lib/data';
import {loadCollection} from '@/lib/repository';
export const dynamic='force-dynamic';
export default async function Page({params,searchParams}:{params:Promise<{route:string[]}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {route}=await params;const [prefix,...rest]=route;
 if(!isEncyclopediaId(prefix)){
  if(![...Object.values(routes),'history','timeline','search','admin'].includes(prefix))notFound();
  const query=new URLSearchParams();for(const [k,v] of Object.entries(await searchParams)){if(Array.isArray(v))v.forEach(x=>query.append(k,x));else if(v!==undefined)query.set(k,v)}
  permanentRedirect(`/teyvat/${route.join('/')}${query.size?'?'+query.toString():''}`);
 }
 if(rest.length>2)notFound();
 const section=rest[0];
 if(section==='map'){if(!encyclopedias[prefix].features.map)notFound();return <Archive encyclopediaId={prefix} route={rest} records={[]}/>}
 if(section&&![...sections,...Object.values(routes),'search','admin'].includes(section))notFound();
 if(section==='admin'&&prefix!=='teyvat')notFound();
 const records=await loadCollection(prefix);
 if(rest[1]&&section!=='admin'&&!records.some(e=>e.id===rest[1]&&routes[e.kind]===section))notFound();
 return <Archive encyclopediaId={prefix} route={rest} records={records}/>;
}
