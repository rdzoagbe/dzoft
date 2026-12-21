import {test,expect} from '@playwright/test';
import {mount,D,TOKEN} from './client-fixture.mjs';

/* Deliverables (17 Dec 2026): the client watches the preview at once; « Télécharger » appears only once the invoice is
   paid, and every link comes from the Edge function deliverable-link. Invented data only. */
const Q='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
async function withDeliverable(context,unlocked,calls){
 const data=JSON.parse(JSON.stringify(D));
 data.quotes[0].deliverables=[{id:'v1',t:'Vidéo de présentation',has_preview:true,has_final:true,unlocked,invoice:'F-2026-0903'}];
 await context.route('https://*.supabase.co/**',async r=>{
  const u=new URL(r.request().url()),n=u.pathname.split('/').pop();
  if(n==='portal_get')return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
  if(n==='deliverable-link'){
   const b=JSON.parse(r.request().postData()||'{}');calls.push(b);
   if(b.kind==='final'&&!unlocked)return r.fulfill({status:402,contentType:'application/json',body:JSON.stringify({error:'locked'})});
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({url:'https://files.example.invalid/'+b.kind+'.mp4'})});
  }
  return r.fallback();
 });
 await context.route('https://files.example.invalid/**',r=>r.fulfill({status:200,contentType:'video/mp4',body:''}));
}
test('Deliverable before payment: the preview plays, no download, a link to pay',async({page,context})=>{
 await mount(context);const calls=[];await withDeliverable(context,false,calls);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('espace/index.html#/projets/'+Q+'/documents',{waitUntil:'domcontentloaded'});
 const card=page.locator('.deliverables');
 await expect(card).toContainText('Vos livrables');
 await expect(card).toContainText('Vidéo de présentation');
 await expect(card.locator('video[data-dv-preview]')).toHaveAttribute('src','https://files.example.invalid/preview.mp4');
 await expect(card.locator('[data-dv-dl]')).toHaveCount(0);
 await expect(card).toContainText('Téléchargement disponible après le règlement de la facture n° F-2026-0903');
 await expect(card.locator('a[href="#/projets/'+Q+'/paiements"]')).toBeVisible();
 expect(calls).toEqual([{quote_id:Q,id:'v1',kind:'preview',token:TOKEN,lang:'fr'}]);
 expect(errors).toEqual([]);
});
test('Deliverable once paid: « Télécharger » asks the server for the final file',async({page,context})=>{
 await mount(context);const calls=[];await withDeliverable(context,true,calls);
 await page.goto('espace/index.html#/projets/'+Q+'/documents',{waitUntil:'domcontentloaded'});
 const dl=page.locator('.deliverables [data-dv-dl]');
 await expect(dl).toBeVisible();
 const [req]=await Promise.all([page.waitForRequest('https://files.example.invalid/final.mp4'),dl.click()]);
 expect(req.url()).toBe('https://files.example.invalid/final.mp4');
 expect(calls.map(c=>c.kind)).toEqual(['preview','final']);
 expect(calls[1]).toMatchObject({quote_id:Q,id:'v1',token:TOKEN});
});

test('Client home: what the client can ask for, with starting prices, each opening the quote form on that type',async({page,context})=>{
 await mount(context);
 await page.goto('espace/index.html#/accueil',{waitUntil:'domcontentloaded'});
 const card=page.locator('.offers');
 await expect(card.locator('.offer')).toHaveCount(6);
 await expect(card.locator('.offer',{hasText:'Vidéo de présentation'})).toHaveAttribute('href','../devis.html#type=video');
 await expect(card.locator('.offer',{hasText:'Vidéo de présentation'})).toContainText('dès 450');
 await expect(card.locator('.offer',{hasText:'Marketing'})).toHaveAttribute('href','../devis.html#type=marketing');
 await expect(card.locator('.offer',{hasText:'Marketing'})).toContainText('flyers');
});

