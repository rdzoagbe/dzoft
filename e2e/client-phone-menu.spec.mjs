import {test,expect} from '@playwright/test';
import {mount} from './client-fixture.mjs';

/* Client area phone bar: Phase 3 five entries (Paiements visible) + « Plus ». */
test('Client area on a phone: five entries and « Plus », which opens every other page',async({page,context},testInfo)=>{
 test.skip(!testInfo.project.name.includes('mobile'),'Phone layout only');
 await mount(context);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('espace/index.html#/accueil',{waitUntil:'domcontentloaded'});
 const bar=page.locator('#cbar');
 await expect(bar).toBeVisible();
 await expect(page.locator('#nav')).toBeHidden();
 expect(await bar.locator(':scope > a').evaluateAll(a=>a.map(x=>x.getAttribute('href')))).toEqual(['#/accueil','#/projets','#/paiements','#/messages','#/compte']);
 await expect(bar.locator(':scope > a[aria-current="page"]')).toHaveAttribute('href','#/accueil');
 // Every label fits: nothing is cut off.
 expect(await bar.locator(':scope > a span, .cbar-more span').evaluateAll(s=>s.every(x=>x.scrollWidth<=x.clientWidth+1))).toBe(true);
 const more=bar.locator('.cbar-more'),panel=page.locator('#cbar-panel');
 await expect(panel).toBeHidden();
 await more.click();
 await expect(more).toHaveAttribute('aria-expanded','true');
 expect(await panel.locator('a').evaluateAll(a=>a.map(x=>x.getAttribute('href')).sort())).toEqual(['#/demandes','#/devis','#/documents','#/environnement','#/marque','https://fidelite.dzoft.com/dashboard']);
 await page.keyboard.press('Escape');
 await expect(panel).toBeHidden();await expect(more).toBeFocused();
 await more.click();
 await panel.locator('a[href="#/documents"]').click();
 await expect(page).toHaveURL(/#\/documents$/);
 await expect(panel).toBeHidden();
 await expect(more).toHaveClass(/here/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 // Reading Messages removes the unread badge from the phone bar at once.
 await expect(bar.locator('a[href="#/messages"] i')).toHaveText('1');
 await bar.locator('a[href="#/messages"]').click();
 await expect(page).toHaveURL(/#\/messages$/);
 await expect(page.locator('#cbar a[href="#/messages"] i')).toHaveCount(0);
 expect(errors).toEqual([]);
});

test('Client area on a computer keeps its side menu and no phone bar',async({page,context},testInfo)=>{
 test.skip(testInfo.project.name.includes('mobile'),'Desktop layout only');
 await mount(context);
 await page.goto('espace/index.html#/accueil',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#nav')).toBeVisible();
 await expect(page.locator('#cbar')).toBeHidden();
});

test('Client home: every action at the top, the project card does not repeat it, invoice « à régler »',async({page,context})=>{
 await mount(context);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('espace/index.html#/accueil',{waitUntil:'domcontentloaded'});
 const view=page.locator('#view');
 await expect(view.locator('.dashboard-focus h2')).toContainText('Maquettes');
 const next=view.locator('section.card').filter({hasText:'autres choses à faire'});
 await expect(next).toContainText('Facture à régler : Facture de solde n° F-2026-0903');
 await expect(next.locator('a',{hasText:'Voir et payer'})).toHaveAttribute('href',/\/paiements$/);
 const order=await page.evaluate(()=>{const v=document.getElementById('view');const a=[...v.children];return [a.findIndex(x=>/autres choses à faire/.test(x.textContent)),a.findIndex(x=>x.classList.contains('current-project'))];});
 expect(order[0]).toBeGreaterThan(-1);expect(order[0]).toBeLessThan(order[1]);
 await expect(view.locator('.current-project .pill').first()).toHaveText('En cours');
 expect(errors).toEqual([]);
});

test('Client project page: the approval title reads as one line; the header does not repeat it',async({page,context})=>{
 await mount(context);
 await page.goto('espace/index.html#/projets/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',{waitUntil:'domcontentloaded'});
 const title=page.locator('.card.accept.valid h2');
 await expect(title).toHaveText('Votre validation est attendue : Maquettes');
 expect(await title.evaluate(h=>h.children.length)).toBe(1);
 await expect(page.locator('.phead .pill').first()).toHaveText('En cours');
});

test('Client area: invoice numbers stay on one line',async({page,context})=>{
 await mount(context);
 await page.goto('espace/index.html#/documents',{waitUntil:'domcontentloaded'});
 const nums=page.locator('.invl .nb');
 await expect(nums.first()).toBeVisible();
 const lines=await nums.evaluateAll(n=>n.map(x=>x.getClientRects().length));
 expect(lines.every(l=>l===1)).toBe(true);
});
