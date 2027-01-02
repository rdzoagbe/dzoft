import {test,expect} from '@playwright/test';
import {mount} from './client-fixture.mjs';

// Phone auto-fit (29 Dec 2026): no page may scroll sideways at
// 360/390/430px, installed-app mode included. Regression: the
// Catalogue price table measured 767px on a 360px phone.
const WIDTHS=[360,390,430];
async function expectFits(page,width,label){
 const m=await page.evaluate(()=>({
  scroll:document.documentElement.scrollWidth,
  client:document.documentElement.clientWidth}));
 expect(m.scroll,label+' at '+width+'px extends beyond the viewport')
  .toBeLessThanOrEqual(Math.max(m.client,width)+1);
}
const stub=`
(function(){
 const user={id:'owner-synthetic',email:'owner@example.invalid',app_metadata:{dzoft_owner:true},factors:[]};
 const client={id:'fictional-client',nom:'Synthetic Test Customer',entreprise:'Example Ltd',email:'demo@example.invalid',contact:'demo@example.invalid',user_id:null};
 const quote={id:'0f1e2d3c-4b5a-4697-8877-665544332211',numero:'D-SYNTHETIC-001',client_id:'fictional-client',
  status:'accepté',shared:true,accepted_at:new Date().toISOString(),accepted_total:1500,total:1500,
  invoices:[],steps:[],journal:[],care:{},env:{},data:{f:{},lines:[{l:'Application web installable',q:1,p:1500}]}};
 window.RDsb={ADMIN:location.origin+'/admin/',PORTAL:location.origin+'/espace/',
  session:()=>({access_token:'synthetic-test-only',user}),me:()=>Promise.resolve(user),
  fromUrl:()=>null,aal:()=>'aal2',mfaFresh:()=>true,
  mfa:{passkey:{supported:()=>false},challenge:()=>Promise.reject('disabled'),verify:()=>Promise.reject('disabled')},
  select:async(table)=>{
   if(table==='quotes')return [quote];
   if(table==='clients')return [client];
   if(table==='settings')return [{id:1,payment:{},price_tiers:[],price_blocks:[
    {label:'Flyer recto',price:150,scope:'extra',words:['flyer'],description:'Flyer une face, fichier prêt à imprimer, livraison rapide.'},
    {label:'Gestion des réseaux sociaux',price:300,unit:'mois',scope:'extra',words:['reseaux sociaux'],description:'Huit publications, quatre stories et un reel chaque mois.'},
    {label:'Vidéo de présentation',price:450,scope:'extra',words:['video'],description:'Vidéo animée jusqu’à 30 secondes avec voix off.'}]}];
   return [];},
  rpc:async(name)=>name==='is_owner'?true:name==='owner_backup_status'?{last_backup_at:null,last_change_at:null}:null,
  insert:()=>Promise.reject(Error('Read-only fixture')),
  update:()=>Promise.reject(Error('Read-only fixture')),
  remove:()=>Promise.reject(Error('Read-only fixture')),signOut:async()=>{}};
})();`;
async function syntheticOwner(page){
 const ctx=page.context();
 await ctx.route(url=>url.pathname.endsWith('/admin/sb.js'),
  route=>route.fulfill({status:200,contentType:'text/javascript; charset=utf-8',body:stub}));
 await ctx.route('https://*.supabase.co/**',route=>route.abort('blockedbyclient'));
 await ctx.route('**/admin/sw.js',route=>route.abort('blockedbyclient'));
 // Installed-app mode, as on Oheneba's phone home screen.
 await page.addInitScript(()=>{
  const real=window.matchMedia.bind(window);
  window.matchMedia=q=>q.includes('display-mode: standalone')
   ?{matches:true,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}
   :real(q);
 });
}
for(const width of WIDTHS)test('Admin pages fit '+width+'px in installed-app mode',async({page},testInfo)=>{
 test.skip(!testInfo.project.name.includes('mobile'),'Mobile-only fit check');
 await syntheticOwner(page);
 {
  await page.setViewportSize({width,height:800});
  for(const route of ['tableau-de-bord','clients','dossier/fictional-client','devis','projets','messages','comptabilite','marketing','yourloyalty','parametres','catalogue','corbeille']){
   await page.goto('admin/#/'+route,{waitUntil:'domcontentloaded'});
   await page.waitForTimeout(450);
   await expectFits(page,width,'admin/'+route);
  }
  // Stacked catalogue cards keep visible labels (thead hidden on phone).
  await page.goto('admin/#/catalogue',{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(450);
  const labels=await page.evaluate(()=>[...document.querySelectorAll('.dzoft-price-list td[data-label]')]
   .map(td=>getComputedStyle(td,'::before').content));
  for(const want of ['Prestation','Prix','Description','Forfait','Mots repérés'])
   expect(labels.some(c=>c.includes(want)),'catalogue label '+want+' visible at '+width+'px').toBe(true);
  await page.goto('admin/devis.html',{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(600);
  await expectFits(page,width,'admin/devis editor');
  await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(600);
  await expectFits(page,width,'admin/suivi');
 }
});
for(const width of WIDTHS)test('Client espace and public pages fit '+width+'px',async({page},testInfo)=>{
 test.skip(!testInfo.project.name.includes('mobile'),'Mobile-only fit check');
 await mount(page.context());
 {
  await page.setViewportSize({width,height:800});
  await page.goto('espace/',{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(700);
  await expectFits(page,width,'espace');
  for(const path of ['','devis.html','services.html','marketing.html','faq.html','realisations.html','en/','en/quote.html']){
   await page.goto(path,{waitUntil:'domcontentloaded'});
   await page.waitForTimeout(300);
   await expectFits(page,width,'public/'+(path||'home'));
  }
 }
});
for(const width of [390,1280])test('Passkey banner sits below top bar at '+width+'px',async({page})=>{
 await syntheticOwner(page);
 await page.setViewportSize({width,height:900});
 await page.goto('admin/#/parametres',{waitUntil:'domcontentloaded'});
 await page.waitForTimeout(500);
 await page.evaluate(()=>{const b=document.getElementById('passkey-prompt');b.hidden=false;window.scrollTo(0,0);});
 const m=await page.evaluate(()=>{const b=document.getElementById('passkey-prompt').getBoundingClientRect(),t=document.querySelector('#app .top').getBoundingClientRect(),main=document.querySelector('#app main').getBoundingClientRect();return{bannerTop:b.top,bannerLeft:b.left,bannerRight:b.right,topBottom:t.bottom,mainLeft:main.left,mainRight:main.right,display:getComputedStyle(document.getElementById('passkey-prompt')).display};});
 expect(m.display).toBe('flex');
 expect(m.bannerTop).toBeGreaterThanOrEqual(m.topBottom);
 expect(m.bannerLeft).toBeGreaterThanOrEqual(m.mainLeft);
 expect(m.bannerRight).toBeLessThanOrEqual(m.mainRight+1);
 await page.evaluate(()=>{document.getElementById('passkey-prompt').hidden=true;});
 await expect(page.locator('#passkey-prompt')).toBeHidden();
});
// « + Créer » menus on a phone (2 Jan 2027): the installed header puts the
// button top-left; right-aligning its 280px menu pushed the items off the
// left edge, leaving a blank white panel. Admin + dossier menus, and the
// installed ☰ panel, must open fully inside the viewport with items visible.
for(const width of WIDTHS)test('Créer menus open inside the viewport at '+width+'px',async({page},testInfo)=>{
 test.skip(!testInfo.project.name.includes('mobile'),'Mobile-only menu check');
 await syntheticOwner(page);
 await page.setViewportSize({width,height:800});
 const menuGeometry=selector=>page.evaluate(sel=>{
  const menu=document.querySelector(sel),r=menu.getBoundingClientRect();
  return{left:r.left,right:r.right,width:r.width,
   items:[...menu.querySelectorAll('.dz-create-item b')].map(b=>b.textContent)};
 },selector);
 const expectInside=(m,label)=>{
  expect(m.left,label+' left edge on screen at '+width+'px').toBeGreaterThanOrEqual(0);
  expect(m.right,label+' right edge on screen at '+width+'px').toBeLessThanOrEqual(width+1);
  expect(m.items,label+' items visible at '+width+'px').toEqual(['Devis','Flyer','Post','Vidéo']);
 };
 await page.goto('admin/#/parametres',{waitUntil:'domcontentloaded'});
 await page.waitForTimeout(500);
 await page.locator('#dz-create-admin summary').click();
 await page.waitForTimeout(150);
 expectInside(await menuGeometry('#dz-create-admin .dz-create-menu'),'admin Créer menu');
 await page.locator('#dz-create-admin summary').click();
 // Installed ☰ panel: anchored to the right-hand hamburger, also on screen.
 await page.locator('.installed-app-menu summary').click();
 await page.waitForTimeout(150);
 const panel=await page.evaluate(()=>{const r=document.querySelector('.installed-app-menu-panel').getBoundingClientRect();return{left:r.left,right:r.right};});
 expect(panel.left,'installed menu left edge at '+width+'px').toBeGreaterThanOrEqual(0);
 expect(panel.right,'installed menu right edge at '+width+'px').toBeLessThanOrEqual(width+1);
 await page.locator('.installed-app-menu summary').click();
 // Dossier « Créer »: same menu, wherever the dossier actions wrap.
 await page.goto('admin/#/dossier/fictional-client',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('.dz-create-dossier summary',{timeout:5000});
 await page.locator('.dz-create-dossier summary').click();
 await page.waitForTimeout(150);
 expectInside(await menuGeometry('.dz-create-dossier .dz-create-menu'),'dossier Créer menu');
});
