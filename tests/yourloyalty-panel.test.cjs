'use strict';
// yourloyalty panel of the dashboard (18 Dec 2026): Roland's other product, figures only, read through a server function
// that checks the owner. Nothing secret in the page or in the repository; no shop's client list.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
function load(lang){
 const win={document:{documentElement:{lang:lang||'fr'},addEventListener(){},getElementById(){return null;}},addEventListener(){}};
 win.window=win;vm.runInNewContext(read('admin/yourloyalty-panel.js'),win);return win.DzoftYourloyalty;
}
const shop=o=>Object.assign({name:'Exemple',city:'Bondy',plan:'trial',created_at:'2026-12-01T09:00:00Z',trial_ends_at:null,subscription_status:null,
 subscription_period_end:null,subscription_cancel_at_period_end:false,clients:0,visits_30d:0},o);
test('where a shop stands, in plain words',()=>{
 const y=load(),now=Date.parse('2026-12-18T00:00:00Z');
 assert.match(y.standing(shop({trial_ends_at:'2026-12-24T09:00:00Z'}),now),/^Essai jusqu’au 24 déc\. 2026$/);
 assert.match(y.standing(shop({trial_ends_at:'2026-12-10T09:00:00Z'}),now),/^Essai terminé le 10 déc\. 2026$/);
 assert.match(y.standing(shop({plan:'salon',subscription_status:'active',subscription_period_end:'2027-01-01T09:00:00Z'}),now),/^Abonné, prochaine échéance le 1 janv\. 2027$/);
 assert.match(y.standing(shop({plan:'salon',subscription_status:'active',subscription_period_end:'2027-01-01T09:00:00Z',subscription_cancel_at_period_end:true}),now),/^Abonnement résilié, actif jusqu’au/);
 assert.strictEqual(y.standing(shop({plan:'salon',subscription_status:'past_due'}),now),'Paiement en retard');
 assert.match(y.standing(shop({plan:'suspended',subscription_status:'active'}),now),/^Page publique et création de cartes fermées$/);
 assert.strictEqual(load('en').standing(shop({plan:'salon',subscription_status:'past_due'}),now),'Payment overdue');
});
test('a missing date is a dash, and a name is never markup',()=>{
 const y=load();
 assert.strictEqual(y.day(null),'—');assert.strictEqual(y.day('nope'),'—');
 const h=y.body({totals:{shops:1,subscribed:0,trial:1,suspended:0,clients:2,visits_30d:1},shops:[shop({name:'<img src=x onerror=1>',created_at:null})],
  events:[{created_at:'2026-12-01T09:00:00Z',action:'<i>x</i>',shop_name:'<b>y</b>'}]});
 assert.doesNotMatch(h,/<img|<i>x|<b>y/);assert.doesNotMatch(h,/Invalid Date/);
 assert.match(y.body({totals:{},shops:[],events:[]}),/Aucun commerce inscrit pour le moment\./);
});
test('every refusal has its sentence, in both languages',()=>{
 for(const lang of ['fr','en']){const y=load(lang);
  const all=['not_configured','secret_refused','second_factor_required','unavailable'].map(c=>y.problem(c));
  assert.strictEqual(new Set(all).size,4);all.forEach(s=>assert.ok(s.length>20));}
});
test('the panel talks only to the owner-checked function, and holds no secret',()=>{
 const js=read('admin/yourloyalty-panel.js'),html=read('admin/index.html');
 assert.match(html,/<section class="sd-yourloyalty" id="sd-yourloyalty"[^>]*data-no-translate hidden><\/section>/);
 assert.match(html,/<script src="yourloyalty-panel\.js\?v=\w+"><\/script>/);
 // The console is a page of its own, reached from the dashboard card and, since 26 Dec 2026 (Phase 1), its own « Fidélité » menu entry (nine entries).
 assert.match(html,/<section id="v-loyalty" aria-labelledby="yl-title" hidden><div class="yl-console" id="yl-console" data-no-translate><\/div><\/section>/);
 assert.match(html,/loyalty:'yourloyalty',dossier:'dossier'\}/);
 assert.match(js,/<a class="btn main" href="#\/yourloyalty">/);
 const nav=read('admin/workspace-nav-v6.js');
 assert.match(nav,/\{slug:'yourloyalty',fr:'Fidélité',en:'Loyalty'/);assert.strictEqual((nav.match(/\{slug:'/g)||[]).length,10); // flat nav incl. Assistant
 assert.ok(html.indexOf('id="sd-stats"')<html.indexOf('id="sd-yourloyalty"'),'under the dashboard figures');
 assert.match(js,/RDsb\.fn\('yourloyalty-summary',\{\}\)/);
 assert.doesNotMatch(js,/fetch\(|XMLHttpRequest|localStorage|\.insert\(|\.update\(|\.rpc\(|Bearer|secret\s*[:=]/i);
 // Only the yourloyalty link leaves the page, in the same tab (Roland's request), without handing over the opener.
 // and the sign-up link he shares is only copied, never fetched.
 assert.deepStrictEqual(js.match(/https:\/\/[^'"\s]+/g),['https://fidelite.dzoft.com/dashboard','https://fidelite.dzoft.com/signup','https://fidelite.dzoft.com/s/']);
 assert.doesNotMatch(js,/target="_blank"/);
 assert.strictEqual((js.match(/yl-dashboard-link/g)||[]).length,1);
 assert.match(js,/<a class="btn main yl-dashboard-link" href="'\+CONSOLE\+'" rel="noopener noreferrer">'\+esc\(tr\('Ouvrir le dashboard YourLoyalty ↗','Open the YourLoyalty dashboard ↗'\)\)/);
 assert.doesNotMatch(js,/Ouvrir l’espace commerçant|Open the shop dashboard/);
 assert.ok(js.indexOf('yl-dashboard-link')<js.indexOf('data-yl="refresh"'),'the dashboard link leads the header actions');
});
test('everything the console has: owner address, offers, last visit, suspend or restore',()=>{
 const y=load();
 const h=y.body({totals:{shops:2,subscribed:1,trial:0,suspended:1,clients:3,visits_30d:2},events:[{created_at:'2026-12-01T09:00:00Z',action:'shop_suspended',shop_name:'B',reason:'Impayé'}],
  shops:[shop({id:'11111111-1111-1111-1111-111111111111',name:'A',plan:'salon',owner_email:'gerant@exemple.fr',clients:3,clients_offers:2,offers_month:1,last_visit_at:'2026-12-17T09:00:00Z'}),
   shop({id:'22222222-2222-2222-2222-222222222222',name:'B',plan:'suspended'}),shop({name:'C'})]});
 assert.match(h,/gerant@exemple\.fr/);assert.match(h,/Offres acceptées : 2 · offres ce mois-ci : 1/);assert.match(h,/data-label="Dernier passage"><span>17 déc\. 2026<\/span>/);
 assert.match(h,/data-yl="suspend" data-id="11111111-1111-1111-1111-111111111111"/);
 assert.match(h,/data-yl="restore" data-id="22222222-2222-2222-2222-222222222222"/);
 assert.strictEqual((h.match(/data-yl="(suspend|restore)"/g)||[]).length,2,'no action on a shop without an id');
 assert.match(h,/Commerce suspendu \(motif : Impayé\)/);
 // Nothing is sent by opening the form: a suspension goes through the form's own button, a restore through a confirmation.
 const js=read('admin/yourloyalty-panel.js');
 assert.match(js,/Fermer sans rien changer/);assert.match(js,/global\.confirm\(/);
 assert.match(js,/if\(ui\.sending\|\|!global\.RDsb\)return/);
 assert.match(js,/reason\.length<3\|\|reason\.length>200/);
});
test('the server function checks the owner first and keeps the secret on the server',()=>{
 const f=read('supabase/functions/yourloyalty-summary/index.ts');
 const owner=f.indexOf('dzoft_owner !== true'),secret=f.indexOf('Deno.env.get("YOURLOYALTY_PANEL_SECRET")'),call=f.indexOf('await fetch(');
 assert.ok(owner>0&&secret>owner&&call>secret,'owner, then the secret, then any call (no code since 26 Dec 2026)');
 assert.doesNotMatch(f,/second_factor_required|aal2/);
 assert.match(f,/secret\.length < 32\) return json\(\{ error: "not_configured" \}, 503\)/);
 assert.strictEqual((f.match(/redirect: "error"/g)||[]).length,(f.match(/await fetch\(/g)||[]).length,'no call follows a redirect');
 // Five actions; a suspension needs a shop and a reason before anything is sent; a trial is extended by 1 to 365 whole days.
 assert.match(f,/\["summary", "suspend", "restore", "shop", "extend_trial"\]\.includes\(action\)/);
 assert.match(f,/Number\.isInteger\(days\)/);
 // Every address called is yourloyalty's own panel address, built from the fixed base.
 assert.deepStrictEqual(Array.from(new Set(f.match(/"\/api\/dzoft\/[a-z]+/g))).sort(),['"/api/dzoft/shop','"/api/dzoft/summary','"/api/dzoft/suspend','"/api/dzoft/trial']);
 assert.match(f,/!uuid\(b\?\.shop_id\) \|\| \(action === "suspend" && \(reason\.length < 3 \|\| reason\.length > 200\)\)\) return json\(\{ error: "bad_request" \}, 400\)/);
 // The secret is read from the function's settings, never written here, and never returned.
 assert.doesNotMatch(f,/YOURLOYALTY_PANEL_SECRET\s*=|json\([^)]*secret[^_]/);
 assert.doesNotMatch(f,/phone|first_name/i);
});

test('what to look at: failed payment first, then trials, then quiet shops; never a suspended shop',()=>{
 const y=load(),now=Date.parse('2026-12-19T12:00:00Z');
 const list=y.attention([
  shop({name:'Calme',plan:'salon',subscription_status:'active',clients:5,last_visit_at:'2026-12-01T09:00:00Z'}),
  shop({name:'Bientôt',trial_ends_at:'2026-12-21T09:00:00Z'}),
  shop({name:'Fini',trial_ends_at:'2026-12-10T09:00:00Z'}),
  shop({name:'Loin',trial_ends_at:'2026-12-30T09:00:00Z'}),
  shop({name:'Impayé',plan:'salon',subscription_status:'past_due'}),
  shop({name:'Fermé',plan:'suspended',subscription_status:'past_due',clients:3,last_visit_at:'2026-11-01T09:00:00Z'}),
  shop({name:'Sans client',plan:'salon',clients:0,last_visit_at:null}),
  shop({name:'Actif',plan:'salon',clients:9,last_visit_at:'2026-12-18T09:00:00Z'})],now);
 assert.deepStrictEqual(Array.from(list,i=>i.fr+' · '+i.shop.name),['Paiement échoué · Impayé','Essai se termine bientôt · Bientôt','Essai terminé · Fini','Aucun passage depuis 18 jours · Calme']);
 assert.match(y.summary({totals:{},shops:[shop({plan:'salon',subscription_status:'past_due'})]},now),/1 chose à regarder\./);
 assert.match(y.summary({totals:{},shops:[]},now),/Rien à signaler pour le moment\./);
 // The owner can be written to only when his address is known.
 const h=y.body({totals:{},events:[],shops:[shop({name:'A',plan:'salon',subscription_status:'past_due',owner_email:'gerant@exemple.fr'}),shop({name:'B',plan:'salon',subscription_status:'past_due'})]},now);
 assert.strictEqual((h.match(/href="mailto:gerant@exemple\.fr"/g)||[]).length,1);assert.strictEqual((h.match(/class="btn line yl-mail"/g)||[]).length,1);
});
test('monthly revenue is what yourloyalty sent, or a dash: never a guess',()=>{
 const y=load();
 assert.strictEqual(y.euros(null),'—');assert.strictEqual(y.euros(undefined),'—');assert.strictEqual(y.euros(-5),'—');assert.strictEqual(y.euros('2900'),'—');
 assert.match(y.euros(2900),/^29\s€$/);assert.match(y.euros(2417),/^24,17\s€$/);assert.strictEqual(load('en').euros(5317),'€53.17');
 assert.match(y.body({totals:{shops:1},shops:[],events:[]}),/<strong>—<\/strong><span>Revenu mensuel<\/span><small>Prix des abonnements en cours, pas les encaissements<\/small>/);
 assert.match(y.body({totals:{monthly_cents:5317},shops:[shop({plan:'salon',monthly_cents:2900})],events:[]}),/<strong>53,17\s€<\/strong>[\s\S]*29\s€ par mois/);
 // The server function passes an amount on only when it is a whole, positive number of cents.
 const f=read('supabase/functions/yourloyalty-summary/index.ts');
 assert.match(f,/const cents = \(v: unknown\) => typeof v === "number" && Number\.isInteger\(v\) && v >= 0 && v <= 100_000_000 \? v : null;/);
 assert.match(f,/monthly_cents: cents\(t\.monthly_cents\)/);assert.match(f,/monthly_cents: cents\(s\?\.monthly_cents\)/);
});
test('new shops per week: eight weeks from Monday, each shop in its own week',()=>{
 const y=load(),now=new Date(2026,11,19,12).getTime(); // Saturday 19 Dec 2026
 const w=y.weeks([shop({created_at:new Date(2026,11,14,0,30).toISOString()}),shop({created_at:new Date(2026,11,13,23).toISOString()}),
  shop({created_at:new Date(2026,9,26,9).toISOString()}),shop({created_at:new Date(2026,9,25,9).toISOString()}),shop({created_at:null})],now);
 assert.strictEqual(w.length,8);assert.strictEqual(new Date(w[7].start).getDay(),1);
 assert.deepStrictEqual(Array.from(w,x=>x.n),[1,0,0,0,0,0,1,1]);
});
test('filter and search are applied in the page, on name, town and owner address only',()=>{
 const y=load(),a=shop({name:'Barbier',city:'Bondy',plan:'salon',owner_email:'gerant@exemple.fr'}),b=shop({name:'Salon',city:null,plan:'suspended'});
 assert.ok(y.matches(a,'all',''));assert.ok(y.matches(a,'subscribed','BOND'));assert.ok(y.matches(a,'all','exemple.fr'));
 assert.ok(!y.matches(a,'trial',''));assert.ok(!y.matches(a,'suspended',''));assert.ok(y.matches(b,'suspended',' salon '));assert.ok(!y.matches(b,'all','bondy'));
 const js=read('admin/yourloyalty-panel.js');
 assert.strictEqual((js.match(/RDsb\.fn\(/g)||[]).length,3,'the list, one shop, one action: nothing else calls the server');
});

test('one shop’s page: details, payments and journal; never markup, never a client',()=>{
 const y=load();
 const s=shop({id:'11111111-1111-4111-8111-111111111111',name:'<b>A</b>',slug:'a',plan:'salon',subscription_status:'active',monthly_cents:2900,address_line:'1 rue <i>x</i>',postal_code:'93140',city:'Bondy',owner_name:'<u>Sam</u> Exemple',business_type:'barber',siret:'73282932000074',opening_hours:'9 h – 19 h',stamp_target:10,reward_text:'Une coupe',
  payments:[{created_at:'2026-12-01T09:00:00Z',amount_cents:2900,refunded_cents:0,currency:'eur',state:'paid'},{created_at:'2026-11-01T09:00:00Z',amount_cents:2900,refunded_cents:1000,currency:'eur',state:'paid'},
   {created_at:'2026-10-01T09:00:00Z',amount_cents:2900,refunded_cents:2900,currency:'eur',state:'refunded'},{created_at:'2026-09-01T09:00:00Z',amount_cents:2900,refunded_cents:0,currency:'eur',state:'failed'}],
  events:[{created_at:'2026-12-02T09:00:00Z',action:'trial_extended',days:30,reason:null},{created_at:'2026-12-01T09:00:00Z',action:'trial_extended',days:1,reason:null}]});
 const h=y.shopPage(s);
 assert.doesNotMatch(h,/<b>A|<i>x|<u>Sam/);
 // What the merchant gave when signing up: their name, the kind of shop in words, the SIRET in groups, the postal code with the town.
 assert.match(h,/Gérant<\/dt><dd>&lt;u&gt;Sam&lt;\/u&gt; Exemple/);assert.match(h,/Type de commerce<\/dt><dd>Barbier</);assert.match(h,/SIRET<\/dt><dd>732 829 320 00074</);assert.match(h,/Ville<\/dt><dd>93140 Bondy</);
 assert.match(y.shopPage(shop({business_type:'bank',siret:'12',payments:[],events:[]})),/Type de commerce<\/dt><dd>—<[\s\S]*SIRET<\/dt><dd>—</);
 assert.match(load('en').shopPage(s),/Kind of shop<\/dt><dd>Barber</);
 // « Autre » comes with the merchant’s own words, escaped; the words alone, with another kind, are not shown.
 assert.match(y.shopPage(shop({business_type:'other',business_type_other:'<b>Fleuriste</b>',payments:[],events:[]})),/Type de commerce<\/dt><dd>Autre : &lt;b&gt;Fleuriste&lt;\/b&gt;</);
 assert.match(y.shopPage(shop({business_type:'barber',business_type_other:'Fleuriste',payments:[],events:[]})),/Type de commerce<\/dt><dd>Barbier</);
 assert.match(h,/Paiements reçus/);assert.match(h,/10 passages → Une coupe/);assert.match(h,/Essai prolongé \(30 jours\)/);assert.match(h,/Essai prolongé \(1 jour\)/);
 assert.strictEqual((h.match(/yl-pay-paid/g)||[]).length,2);assert.match(h,/yl-pay-failed">Échoué/);assert.match(h,/yl-pay-refunded">Remboursé/);assert.match(h,/dont 10,00\s€ remboursés/);
 // Received = paid minus refunds; a failed payment counts for nothing: 29 + 19 + 0.
 assert.strictEqual(y.received(s.payments),4800);assert.strictEqual(y.received(null),null);
 assert.match(y.shopPage(shop({payments:null,events:[]})),/n’ont pas pu être lus chez Stripe/);
 assert.match(y.shopPage(shop({payments:[],events:[]})),/Aucun paiement pour le moment\./);
 assert.match(load('en').shopPage(s),/Payments received[\s\S]*Trial extended \(30 days\)/);
 assert.doesNotMatch(read('admin/yourloyalty-panel.js'),/first_name|phone/i);
});
test('the alert door: the shared key first, a known kind only, never an amount',()=>{
 const f=read('supabase/functions/yourloyalty-alert/index.ts'),m=read('supabase/migrations/20261219120000_yourloyalty_alert.sql');
 const key=f.indexOf('YOURLOYALTY_PANEL_SECRET'),rpc=f.indexOf('.rpc(');
 assert.ok(key>0&&rpc>key,'the key is checked before anything is queued');
 assert.match(f,/length < 32/);assert.doesNotMatch(f,/YOURLOYALTY_PANEL_SECRET\s*=[^=]/);
 assert.match(m,/security definer/);assert.match(m,/revoke all on function public\.yourloyalty_alert\(text, ?text\) from public/i);assert.match(m,/to service_role/);
 assert.match(m,/private\.owner_push_enqueue/);assert.match(m,/'index\.html#\/yourloyalty'/);
 assert.doesNotMatch(m.split('$$')[1],/amount|cents|€|\d+,\d\d/i);
 assert.match(read('supabase/schema.sql'),/function public\.yourloyalty_alert\(p_kind text, p_shop text\)/i);
});

test('every figure card is clickable: console buttons filter, dashboard links carry the filter',()=>{
 const y=load(),data={totals:{shops:3,subscribed:1,trial:1,suspended:1,monthly_cents:2900,clients:4,visits_30d:5},shops:[],events:[]};
 const h=y.body(data);
 assert.strictEqual((h.match(/<button type="button" class="yl-tile yl-tile-go" data-yl="tile"/g)||[]).length,6,'six console cards are native buttons (keyboard accessible)');
 for(const f of ['all','subscribed','trial'])assert.match(h,new RegExp('data-yl="tile" data-id="'+f+'"'));
 assert.match(h,/aria-label="1 En essai — Voir les commerces en essai"/);assert.match(h,/aria-label="29\s€ Revenu mensuel — Voir les abonnements en cours"/);
 assert.match(h,/data-yl="tile" data-id="suspended"/,'suspended note filters too');
 assert.match(h,/id="yl-shops"/);assert.match(h,/id="yl-journal"/);assert.match(h,/id="yl-shops-title" tabindex="-1"/);
 const card=y.summary(data);
 assert.strictEqual((card.match(/<a class="yl-tile yl-tile-go" href="#\/yourloyalty" data-yl-goto=/g)||[]).length,6,'dashboard cards link to the console');
 assert.match(load('en').body(data),/aria-label="1 On trial — See the shops on trial"/);
 const js=read('admin/yourloyalty-panel.js'),css=read('admin/dashboard-v3.css');
 assert.match(js,/what==='tile'\)goShops\(id\)/);assert.match(js,/pendingShops/);
 assert.match(js,/<a href="#\/tableau-de-bord">/,'breadcrumb Today is a link');
 assert.match(css,/\.yl-tile-go:hover/);assert.match(css,/\.yl-tile-go:focus-visible/);assert.match(css,/\.yl-crumb a:hover/);
});
