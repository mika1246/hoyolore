import {test,expect} from '@playwright/test';
import fs from 'node:fs';
import type {Entity} from '../lib/schema';
const entities=JSON.parse(fs.readFileSync('lib/content.generated.json','utf8')) as Entity[];
const routes:Record<string,string>={character:'characters',region:'regions',location:'locations',term:'terminology',event:'events',relationship:'relationships',source:'sources',claim:'claims',era:'eras',version:'versions',geometry:'geometry',territory:'territories',civilization:'civilizations',faction:'factions'};
const entityHref=(e:Entity)=>`/${e.encyclopediaId}/${routes[e.kind]}/${e.id}`;
import {encyclopediaIds,sections} from '../lib/encyclopedias';

test('entry points, legacy redirects, every record and scoped sections',async({request})=>{
 test.setTimeout(120000);
 for(const id of encyclopediaIds){expect((await request.get('/'+id)).status()).toBe(200);for(const section of [...sections,'search'])expect((await request.get(`/${id}/${section}`)).status(),`${id}/${section}`).toBe(200);}
 for(const e of entities){expect((await request.get(entityHref(e))).status(),e.id).toBe(200);}
 const old=await request.get('/characters/venti?q=wind',{maxRedirects:0});expect(old.status()).toBe(308);expect(old.headers().location).toBe('/teyvat/characters/venti?q=wind');
 for(const url of ['/star-rail/map','/honkai-impact/map','/star-rail/characters/venti','/teyvat/characters/not-real','/not-real'])expect((await request.get(url)).status(),url).toBe(404);
 expect((await request.get('/teyvat/map')).status()).toBe(200);
});
test('bilingual homepage, encyclopedia navigation and search isolation',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');await expect(page.getByRole('heading',{name:'Worlds with stories. Archives with evidence.'})).toBeVisible();
 await page.getByRole('button',{name:'RU',exact:true}).click();await expect(page.getByRole('heading',{name:'Миры с историями. Архивы с источниками.'})).toBeVisible();
 await page.getByRole('link').filter({has:page.getByRole('heading',{name:'Тейват',exact:true})}).click();await expect(page.getByRole('heading',{name:'У каждой истории есть своё место.'})).toBeVisible();
 await page.getByRole('button',{name:'EN',exact:true}).click();
 await page.goto('/teyvat/search?q=Irminsul');await expect(page.locator('.search-result').filter({hasText:'Irminsul'}).first()).toBeVisible();
 await page.getByRole('textbox',{name:'Search',exact:true}).fill('Ирминсуль');await expect(page.locator('.search-result').filter({hasText:'Irminsul'}).first()).toBeVisible();
 for(const id of ['star-rail','honkai-impact']){await page.goto(`/${id}/search?q=Irminsul`);await expect(page.locator('.search-result')).toHaveCount(0);await expect(page.getByText('No results. Try another spelling.')).toBeVisible();await page.goto(`/${id}/timeline`);await expect(page.getByText('No historical events have been added. This collection awaits sourced research.')).toBeVisible();await expect(page.getByRole('button',{name:'Map',exact:true})).toHaveCount(0);}
 expect(errors).toEqual([]);
});
test('Teyvat filters, timeline controls and source trails',async({page})=>{
 await page.goto('/teyvat/characters');await page.getByRole('textbox',{name:'Filter entries'}).fill('Guizhong');await expect(page.locator('.entity-card')).toHaveCount(1);await page.locator('.entity-card').click();await expect(page.getByRole('heading',{name:'Guizhong',exact:true})).toBeVisible();await expect(page.getByText('Research-pack import · primary-text review pending')).toBeVisible();
 await page.goto('/teyvat/timeline');await expect(page.getByRole('heading',{name:'History, in perspective.'})).toBeVisible();await page.getByRole('spinbutton',{name:'Jump to BP'}).fill('2600');for(const cluster of await page.locator('.timeline-cluster details').all())await cluster.locator('summary').click();await expect(page.locator('.chronology-event').filter({hasText:'Rebellion against Decarabian'})).toBeVisible();
 await page.getByRole('combobox',{name:'Evidence filter'}).selectOption('theory');await expect(page.locator('.chronology-event')).toHaveCount(0);
 await page.goto('/teyvat/factions');await expect(page.getByRole('heading',{name:'Knights of Favonius',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Fatui',exact:true})).toBeVisible();
});
test('mobile landing page fits and all links stay within the selected universe',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await expect(page.getByRole('heading',{name:'Worlds with stories. Archives with evidence.'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.goto('/star-rail');const links=await page.locator('a[href^="/"]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href')));expect(links.every(href=>href==='/'||href?.startsWith('/star-rail'))).toBe(true);
});
