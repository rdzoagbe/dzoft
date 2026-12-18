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
 assert.ok(html.indexOf('id="sd-stats"')<html.indexOf('id="sd-yourloyalty"'),'under the dashboard figures');
 assert.match(js,/RDsb\.fn\('yourloyalty-summary',\{\}\)/);
 assert.doesNotMatch(js,/fetch\(|XMLHttpRequest|localStorage|\.insert\(|\.update\(|\.rpc\(|Bearer|secret\s*[:=]/i);
 // Only the yourloyalty link leaves the page, in the same tab (Roland's request), without handing over the opener.
 assert.deepStrictEqual(js.match(/https:\/\/[^'"\s]+/g),['https://fidelite.dzoft.com/admin']);
 assert.doesNotMatch(js,/target="_blank"/);
});
test('everything the console has: owner address, offers, last visit, suspend or restore',()=>{
 const y=load();
 const h=y.body({totals:{shops:2,subscribed:1,trial:0,suspended:1,clients:3,visits_30d:2},events:[{created_at:'2026-12-01T09:00:00Z',action:'shop_suspended',shop_name:'B',reason:'Impayé'}],
  shops:[shop({id:'11111111-1111-1111-1111-111111111111',name:'A',plan:'salon',owner_email:'gerant@exemple.fr',clients:3,clients_offers:2,offers_month:1,last_visit_at:'2026-12-17T09:00:00Z'}),
   shop({id:'22222222-2222-2222-2222-222222222222',name:'B',plan:'suspended'}),shop({name:'C'})]});
 assert.match(h,/gerant@exemple\.fr/);assert.match(h,/Offres acceptées : 2 · offres ce mois-ci : 1/);assert.match(h,/Dernier passage : 17 déc\. 2026/);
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
 const owner=f.indexOf('dzoft_owner !== true'),factor=f.indexOf('second_factor_required'),secret=f.indexOf('Deno.env.get("YOURLOYALTY_PANEL_SECRET")'),call=f.indexOf('await fetch(');
 assert.ok(owner>0&&factor>owner&&secret>factor&&call>secret,'owner, second factor, then the secret, then any call');
 assert.match(f,/7 \* 24 \* 60 \* 60/);
 assert.match(f,/secret\.length < 32\) return json\(\{ error: "not_configured" \}, 503\)/);
 assert.strictEqual((f.match(/redirect: "error"/g)||[]).length,2);
 // Only three actions; a suspension needs a shop and a reason before anything is sent.
 assert.match(f,/\["summary", "suspend", "restore"\]\.includes\(action\)/);
 assert.match(f,/!uuid\(b\?\.shop_id\) \|\| \(action === "suspend" && \(reason\.length < 3 \|\| reason\.length > 200\)\)\) return json\(\{ error: "bad_request" \}, 400\)/);
 // The secret is read from the function's settings, never written here, and never returned.
 assert.doesNotMatch(f,/YOURLOYALTY_PANEL_SECRET\s*=|json\([^)]*secret[^_]/);
 assert.doesNotMatch(f,/phone|first_name/i);
});
