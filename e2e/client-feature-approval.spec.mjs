import {test,expect} from '@playwright/test';
import {mount,TOKEN} from './client-fixture.mjs';

/* Feature approval by the client (15 Dec 2026): the client sees only the features Roland asked him to approve,
   approves one with his name, and it moves to « Fonctions validées ». Invented data only. */
const Q='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
async function features(context,state){
 await context.route('https://*.supabase.co/**',async r=>{
  const n=new URL(r.request().url()).pathname.split('/').pop();
  if(n==='portal_feature_approvals')return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({[Q]:state.items})});
  if(n==='portal_validate_feature'){
   const b=JSON.parse(r.request().postData()||'{}');state.calls.push(b);
   state.items=state.items.map(f=>f.id===b.p_feature?Object.assign({},f,{validated:true,vat:'2026-12-15T10:00:00Z',vby:b.p_name}):f);
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true})});
  }
  return r.fallback();
 });
}
test('Client approves a feature Roland asked about; nothing else is shown',async({page,context})=>{
 await mount(context);
 const state={calls:[],items:[{id:'f1',t:'Comptes utilisateurs',asked_at:'2026-12-14T09:00:00Z',validated:false}]};
 await features(context,state);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Home: the request is in the to-do list.
 await page.goto('espace/index.html#/accueil',{waitUntil:'domcontentloaded'});
 await expect(page.locator('main, body').first()).toContainText('Votre validation est attendue : « Comptes utilisateurs »');
 // Project page: one card with the approve button.
 await page.goto('espace/index.html#/projets/'+Q,{waitUntil:'domcontentloaded'});
 const card=page.locator('.valid-feature[data-feature="f1"]');
 await expect(card).toContainText('Votre validation est attendue : Comptes utilisateurs');
 await card.locator('[data-fv]').click();
 await expect(card).toHaveCount(0);
 expect(state.calls).toEqual([{p_token:TOKEN,p_quote:Q,p_feature:'f1',p_name:'Camille Martin'}]);
 // It is listed as approved in « Avancement et demandes ».
 await page.goto('espace/index.html#/projets/'+Q+'/avancement',{waitUntil:'domcontentloaded'});
 await expect(page.locator('.feat-done')).toContainText('Comptes utilisateurs');
 await expect(page.locator('.feat-done')).toContainText('validée le');
 expect(errors).toEqual([]);
});
test('In English, the client sees the same request in English, the feature name as written',async({page,context})=>{
 await mount(context);
 const state={calls:[],items:[{id:'f1',t:'Comptes utilisateurs',asked_at:'2026-12-14T09:00:00Z',validated:false}]};
 await features(context,state);
 await page.addInitScript(()=>{try{localStorage.setItem('dzoft-ui-locale','en');}catch(_){}});
 await page.goto('espace/index.html#/projets/'+Q,{waitUntil:'domcontentloaded'});
 const card=page.locator('.valid-feature[data-feature="f1"]');
 await expect(card).toContainText('Your approval is needed');
 await expect(card).toContainText('Comptes utilisateurs');
 await expect(card.locator('[data-fv]')).toContainText('I approve');
});
