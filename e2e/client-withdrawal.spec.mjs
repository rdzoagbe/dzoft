import {test,expect} from '@playwright/test';
import {mount,TOKEN} from './client-fixture.mjs';
/* Online withdrawal (23 Dec 2026). Invented data only. */
const Q='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',C='cccccccc-bbbb-4ccc-8ddd-eeeeeeeeeeee';
export async function withdrawals(context,state){
 await context.route('https://*.supabase.co/**',async r=>{
  const n=new URL(r.request().url()).pathname.split('/').pop(),json=(b,s=200)=>r.fulfill({status:s,contentType:'application/json',body:JSON.stringify(b)});
  if(n==='portal_withdrawals')return state.down?json({message:'down'},500):json(state.items);
  if(n==='portal_withdraw'){
   const b=JSON.parse(r.request().postData()||'{}');state.calls.push(b);
   if(state.refuse)return json({message:'délai de rétractation terminé'},400);
   state.items=state.items.map(c=>c.quote_id===b.p_quote&&c.change_id===b.p_change?{...c,declared:{name:b.p_name,email:b.p_email,at:'2026-12-23T17:05:00Z'}}:c);
   return json({ok:true});
  }
  return r.fallback();
 });
}
const items=()=>[{quote_id:Q,change_id:null,ref:'D-2026-900',title:null,signed_at:'2026-12-20T10:00:00Z',early_start:false,last_day:'2027-01-04',declared:null},
 {quote_id:Q,change_id:C,ref:'D-2026-900-C1',title:'Écran de statistiques',signed_at:'2026-12-22T10:00:00Z',early_start:false,last_day:'2027-01-05',declared:null}];
for(const en of [false,true])test('Online withdrawal: found from the home page, confirmed, acknowledged'+(en?' (English)':''),async({page,context})=>{
 await mount(context);const state={calls:[],items:items()};await withdrawals(context,state);
 if(en)await page.addInitScript(()=>{try{localStorage.setItem('dzoft-ui-locale','en');}catch(_){}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('espace/index.html#/accueil',{waitUntil:'domcontentloaded'});
 const card=page.locator('#withdraw-card');
 await expect(card).toContainText(en?'4 January 2027':'4 janvier 2027');
 await expect(card.getByRole('link',{name:en?'Withdraw from the contract here':'Renoncer au contrat ici'})).toHaveCount(2);
 await card.getByRole('link').nth(1).click(); // the extra
 await expect(page.locator('[name="wd-c"]:checked')).toHaveValue(Q+'/'+C);
 await expect(page.locator('#wd-name')).toHaveValue('Camille Martin');
 await page.locator('#wd-mail').fill('pas une adresse');
 const go=page.getByRole('button',{name:en?'Confirm the withdrawal':'Confirmer la rétractation'});
 await go.click();await expect(page.locator('#wd-msg')).toHaveClass(/err/);expect(state.calls).toEqual([]);
 await page.locator('#wd-mail').fill('accuse@exemple.invalid');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await go.click();
 await expect(page.locator('.okbox')).toContainText('D-2026-900-C1');await expect(page.locator('.okbox')).toContainText('accuse@exemple.invalid');await expect(page.locator('.okbox')).toContainText('18:05');
 expect(state.calls).toEqual([{p_token:TOKEN,p_quote:Q,p_change:C,p_name:'Camille Martin',p_email:'accuse@exemple.invalid'}]);
 await expect(page.locator('[name="wd-c"]')).toHaveCount(1); // the other contract is untouched
 // Also on the project page.
 await page.goto('espace/index.html#/projets/'+Q,{waitUntil:'domcontentloaded'});
 await expect(page.locator('.infobox').filter({hasText:'D-2026-900-C1'})).toContainText(en?'You withdrew':'Vous avez renoncé');
 await expect(page.getByRole('link',{name:en?'Withdraw from the contract here':'Renoncer au contrat ici'})).toHaveCount(1);
 expect(errors).toEqual([]);
});
test('Online withdrawal: too late, unreadable list, and no contract in the period',async({page,context})=>{
 await mount(context);const state={calls:[],items:items(),refuse:true};await withdrawals(context,state);
 await page.goto('espace/index.html#/renoncer',{waitUntil:'domcontentloaded'});
 await page.locator('#wd-mail').fill('a@exemple.invalid');await page.locator('#wd-go').click();
 await expect(page.locator('#wd-msg')).toContainText('terminé');await expect(page.locator('#wd-go')).toBeEnabled();
 state.down=true;await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('#view')).toContainText('dzoft.pro@outlook.com');
 state.down=false;state.items=[];await page.locator('#wd-retry').click();
 await expect(page.locator('#view')).toContainText('Aucun contrat');
 await page.goto('espace/index.html#/accueil');await expect(page.locator('#withdraw-card')).toHaveCount(0);
 await expect(page.locator('footer a[href="#/renoncer"]')).toHaveCount(1);
});
