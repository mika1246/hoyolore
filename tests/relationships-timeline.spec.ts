import {test,expect} from '@playwright/test';

test('creator and creation show inverse labels in EN/RU with resolvable sources and filters',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/teyvat/characters/rhinedottir');const forward=page.locator('[data-relationship-id="rhinedottir-durin"]');
 await expect(forward.locator('.relationship-type')).toContainText('Creator');await expect(forward.getByRole('link',{name:'Durin',exact:true}).first()).toHaveAttribute('href','/teyvat/characters/durin');await expect(forward.locator('.relationship-sources a')).toHaveCount(2);
 await page.goto('/teyvat/characters/durin');const reverse=page.locator('[data-relationship-id="rhinedottir-durin"]');await expect(reverse.locator('.relationship-type')).toContainText('Creation of');await expect(reverse.locator('.relationship-card-heading a')).toHaveAttribute('href','/teyvat/characters/rhinedottir');
 await page.getByRole('button',{name:'RU',exact:true}).click();await expect(page.locator('#relationships h2')).toHaveText('Отношения');await expect(reverse.locator('.relationship-type')).toContainText('Создание');await expect(reverse.locator('.relationship-sources')).toContainText('Контекст источника');
 await page.getByRole('button',{name:'EN',exact:true}).click();await page.locator('#relationships').getByRole('combobox',{name:'Entity type',exact:true}).selectOption('event');await expect(reverse).toHaveCount(0);await expect(page.locator('#relationships .relationship-card')).not.toHaveCount(0);
 await page.goto('/teyvat/characters/neuvillette');await page.locator('#relationships').getByRole('combobox',{name:'Period',exact:true}).selectOption('era-travelers-journey');await expect(page.locator('[data-relationship-id="focalors-neuvillette"]')).toBeVisible();await expect(page.locator('[data-relationship-id="neuvillette-sovereign"]')).toHaveCount(0);
 await page.goto('/teyvat/factions/four-winds');await expect(page.locator('#relationships .relationship-card').filter({hasText:'Dvalin'})).not.toHaveCount(0);
 await page.goto('/teyvat/events/durin-attack-on-mondstadt');await expect(page.locator('[data-relationship-id="rhinedottir-durin"]')).toHaveCount(0);await expect(page.locator('#relationships .relationship-card').filter({hasText:'Durin'})).not.toHaveCount(0);
 await page.goto('/star-rail/relationships');await expect(page.locator('.entity-card')).toHaveCount(0);expect(errors).toEqual([]);
});

test('full timeline is data-derived; clusters open individual events and ancient eras stay undated',async({page})=>{
 await page.goto('/teyvat/timeline');const range=page.locator('.timeline-range');
 await expect(range).toHaveAttribute('data-oldest','6000');await expect(range).toHaveAttribute('data-newest','0');await expect(range).toHaveAttribute('data-min','-180');await expect(range).toHaveAttribute('data-max','6180');
 await expect(page.locator('.time-slider')).toHaveAttribute('max','6180');await page.locator('.chronology').screenshot({path:'test-results/timeline-desktop.png'});await expect(page.locator('.undated-era[data-era-id="era-old-dragon-world"]')).toBeVisible();expect((await page.locator('.undated-era').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-era-id'))))[0]).toBe('era-old-dragon-world');
 const cluster=page.locator('.timeline-cluster details').first();await expect(cluster).toBeVisible();await cluster.locator('summary').click();await cluster.locator('.chronology-event').first().click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
 const input=page.getByRole('spinbutton',{name:'Jump to BP'});const fullWidth=Number(await input.inputValue());await page.getByRole('button',{name:'Zoom in',exact:true}).click();await expect(page.getByRole('combobox',{name:'Window',exact:true})).not.toHaveValue('3180');await page.getByRole('button',{name:'Full documented range',exact:true}).click();await expect(input).toHaveValue(String(fullWidth));
 await page.getByRole('button',{name:'☷ Reading view',exact:true}).click();await expect(page.locator('.reading-event')).not.toHaveCount(0);await page.getByRole('combobox',{name:'Era',exact:true}).selectOption('era-old-dragon-world');await expect(page.locator('.time-slider')).toHaveCount(0);await expect(page.locator('.undated-event')).not.toHaveCount(0);
 await page.locator('.undated-event button').first().click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'RU',exact:true}).click();await expect(page.getByRole('heading',{name:'За пределами датированной шкалы',exact:false})).toBeVisible();await expect(page.getByRole('combobox',{name:'Эпоха',exact:true})).toBeVisible();
});

test('relationship sections and timeline remain usable at mobile width',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/teyvat/characters/durin');await expect(page.locator('#relationships h2')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.goto('/teyvat/timeline');await expect(page.locator('.timeline-range')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.screenshot({path:'test-results/timeline-mobile.png'});await page.locator('.chronology').screenshot({path:'test-results/timeline-mobile-lanes.png'});
});
