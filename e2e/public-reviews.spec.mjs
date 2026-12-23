import {test,expect} from '@playwright/test';
/* Client reviews on the home page. Invented data only. */
const review=(n,o={})=>({name:'Camille M.',activity:'Boulangerie (exemple)',rating:5,body:'Exemple '+n+' : projet clair, délais tenus.',reply:'',at:'2026-12-20T10:00:00Z',published_at:'2026-12-2'+(5-n)+'T10:00:00Z',edited_at:null,live_on:'2026-12-11',signed_on:'2026-11-02',...o});
async function mount(page,list,status=200){
 await page.route('https://*.supabase.co/**',r=>r.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(list)}));
}
for(const en of [false,true])test('Home: reviews with dates, order, rules and "see all"'+(en?' (English)':''),async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await mount(page,[review(1,{reply:'Merci !',edited_at:'2026-12-22T10:00:00Z'}),review(2,{rating:2,body:'<img src=x onerror=alert(1)> moyen'}),review(3,{live_on:null}),review(4)]);
 await page.goto(en?'en/index.html':'index.html');
 const s=page.locator('#avis-clients');
 await expect(s).toBeVisible();
 await expect(s.locator('.rv:visible')).toHaveCount(3);
 await expect(s.locator('.rv-sum')).toHaveText(en?'Average rating: 4.3 / 5, from 4 reviews.':'Note moyenne : 4,3 / 5, sur 4 avis.');
 await expect(s.locator('.rv').first()).toContainText(en?'Review published on 24 December 2026, edited by its author on 22 December 2026':'Avis publié le 24 décembre 2026, modifié par son auteur le 22 décembre 2026');
 await expect(s.locator('.rv').first()).toContainText(en?'Project went live on 11 December 2026':'Projet mis en ligne le 11 décembre 2026');
 await expect(s.locator('.rv').nth(2)).toContainText(en?'Project ordered on 2 November 2026':'Projet commandé le 2 novembre 2026');
 await expect(s.locator('.rv').nth(1).locator('.rv-stars')).toHaveAttribute('aria-label',en?'2 out of 5':'2 sur 5');
 await expect(s.locator('.rv img')).toHaveCount(0);
 await s.locator('.rv-more').click();
 await expect(s.locator('.rv:visible')).toHaveCount(4);
 await expect(s.locator('.rv-more')).toBeHidden();
 await s.locator('summary').click();
 await expect(s.locator('.rv-rules li').first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
 expect(errors).toEqual([]);
 if(process.env.SHOTS)await s.screenshot({path:process.env.SHOTS+'/reviews-'+(en?'en-':'fr-')+test.info().project.name+'.png'});
});
for(const [name,list,status] of [['no review',[],200],['service down',{message:'down'},500]])test('Home: nothing shown with '+name,async({page})=>{
 await mount(page,list,status);
 const answered=page.waitForResponse(/public_reviews/);
 await page.goto('index.html');await answered;
 await expect(page.locator('#avis-clients')).toBeHidden();
});
