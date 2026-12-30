'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=require('../assets/brand-kit-bk4.js');
const B=require('../assets/brand-kit-bk3.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const NOW='2026-12-30T12:00:00Z';
const logo=(rights,variant='principal')=>({kind:'logo',variant,storage_path:'u/x/brand/c/a.png',
 mime:'image/png',bytes:10,source:'client',version:1,rightsDetail:rights});

test('rights: internal-only and expired assets are blocked, unknown warns',()=>{
 assert.equal(R.rightsStatus(logo({use:'internal'}),NOW).usable,false);
 assert.deepEqual(R.rightsStatus(logo({use:'internal'}),NOW).reasons,['internal-only']);
 assert.equal(R.rightsStatus(logo({use:'allowed',expiresAt:'2026-12-29'}),NOW).expired,true);
 const unknown=R.rightsStatus(logo(null),NOW);
 assert.equal(unknown.usable,true);
 assert.ok(unknown.warnings.includes('use-unknown'));
 /* legacy BK1 encoding: JSON in rights text + consent boolean */
 const legacy=R.normaliseRights({kind:'photo',rights:JSON.stringify({use:'allowed',consent:'na'}),consent:null});
 assert.equal(legacy.use,'allowed');assert.equal(legacy.consent,'na');
});

test('rights: photo needs consent yes or no-people',()=>{
 const photo=c=>({kind:'photo',variant:'photo',storage_path:'u/x/brand/c/p.jpg',rightsDetail:{use:'allowed',consent:c}});
 assert.equal(R.rightsStatus(photo('unknown'),NOW).usable,false);
 assert.equal(R.rightsStatus(photo('no'),NOW).usable,false);
 assert.equal(R.rightsStatus(photo('yes'),NOW).usable,true);
 assert.equal(R.rightsStatus(photo('na'),NOW).usable,true);
});

test('templates exclude blocked logo/photo and ask rights questions',()=>{
 const kit={identity:{displayName:'Boulangerie',phone:'0600',legalLine:'Ne pas jeter'},
  colours:{primary:'#7a3b12'},fonts:[],socials:{},texts:{}};
 const assets=[logo({use:'internal'}),
  {kind:'photo',variant:'photo',storage_path:'u/x/brand/c/p.jpg',rightsDetail:{use:'allowed',consent:'unknown'}}];
 const draft=B.templateDraft('flyer-recto',kit,{nom:'B'},assets,'flyer -20% rentrée');
 assert.equal(draft.logo,null);
 assert.equal(draft.photo,null);
 assert.ok(draft.questions.some(q=>/non utilisé/.test(q)&&/interne/.test(q)));
 assert.ok(draft.questions.some(q=>/consentement/.test(q)));
 assert.ok(!draft.questions.some(q=>/Aucun logo dans le kit/.test(q)));
 const en=B.questionEn(draft.questions.find(q=>/non utilisé/.test(q)));
 assert.match(en,/not used/);
 /* a usable variant is picked instead of the blocked principal */
 const draft2=B.templateDraft('flyer-recto',kit,{nom:'B'},
  [logo({use:'internal'}),logo({use:'allowed'},'mono')], 'flyer promo');
 assert.equal(draft2.logo.variant,'mono');
});

test('expiry reminders: expired first, 30-day window, archived ignored',()=>{
 const assets=[logo({use:'allowed',expiresAt:'2027-01-15'}),
  logo({use:'allowed',expiresAt:'2026-12-01'},'mono'),
  logo({use:'allowed',expiresAt:'2027-06-01'},'blanc'),
  Object.assign(logo({use:'allowed',expiresAt:'2026-12-01'},'icone'),{archived_at:'2026-12-02'})];
 const r=R.expiryReminders(assets,NOW);
 assert.equal(r.length,2);
 assert.equal(r[0].expired,true);
 assert.equal(r[1].days,16);
});

test('export manifest + stored ZIP round-trip',()=>{
 const kit={identity:{displayName:'Boulangerie Test'},colours:{primary:'#7a3b12'},fonts:[{name:'Poppins'}],socials:{},texts:{}};
 const assets=[logo({use:'allowed',note:'client, tous supports'}),
  Object.assign(logo({use:'internal'},'mono'),{archived_at:'2026-12-01'})];
 const m=R.exportManifest(kit,{nom:'B',entreprise:'Boulangerie Test'},assets,NOW);
 assert.equal(m.format,'dzoft-brand-kit');
 assert.equal(m.assets[0].usableInMarketing,true);
 assert.equal(m.assets[1].current,false);
 assert.match(R.exportReadme(m,false),/usableInMarketing:false/);
 const zip=R.zipStore([{name:'kit.json',data:JSON.stringify(m)},
  {name:R.assetFileName(assets[0],0),data:new Uint8Array([137,80,78,71])}]);
 /* parse local headers back */
 const names=[];let off=0;
 while(off+30<=zip.length&&zip[off]===0x50&&zip[off+1]===0x4b&&zip[off+2]===3){
  const size=zip[off+18]|zip[off+19]<<8|zip[off+20]<<16|zip[off+21]<<24;
  const nlen=zip[off+26]|zip[off+27]<<8;
  names.push(Buffer.from(zip.slice(off+30,off+30+nlen)).toString());
  off+=30+nlen+size;
 }
 assert.deepEqual(names,['kit.json','assets/logo-principal-v1.png']);
 assert.equal(R.crc32(new TextEncoder().encode('123456789')),0xCBF43926);
});

test('review fixes: empty detail, cleared expiry, persisted rights win',()=>{
 /* BK4 migration default {} must not shadow BK1 JSON restrictions */
 const migrated={kind:'logo',rights:JSON.stringify({use:'internal',expiresAt:'2026-01-01',note:'stock'}),
  rights_detail:{},marketing_use:null,rights_expires_at:null,consent:null};
 assert.equal(R.rightsStatus(migrated,NOW).usable,false);
 assert.equal(R.normaliseRights(migrated).note,'stock');
 /* explicitly cleared expiry / unknown use beat stale scalar columns */
 const cleared={kind:'logo',rightsDetail:{use:'unknown',consent:'unknown',expiresAt:'',note:''},
  marketing_use:false,rights_expires_at:'2026-01-01',consent:false};
 const cr=R.normaliseRights(cleared);
 assert.equal(cr.use,'unknown');assert.equal(cr.expiresAt,'');
 assert.equal(R.rightsStatus(cleared,NOW).usable,true);
 const store=fs.readFileSync(path.join(__dirname,'..','admin/brand-kit-store.js'),'utf8');
 assert.match(store,/Persisted rights \(BK4 columns or BK1 JSON\) beat a stale device/);
 const dossier=fs.readFileSync(path.join(__dirname,'..','admin/dossier-brandkit.js'),'utf8');
 assert.match(dossier,/kitState\.clientId!==client\.id\)return;/);
 assert.match(dossier,/Keep unsaved kit edits/);
});

test('wiring: bk4 loaded before bk3/store, migration held additive, phase5 labels',()=>{
 const index=read('admin/index.html');
 assert.ok(index.indexOf('brand-kit-bk4.js')<index.indexOf('brand-kit-bk3.js'));
 assert.match(read('admin/dossier-brandkit.js'),/dz-kit-export/);
 assert.match(read('admin/dossier-brandkit.js'),/data-rights-use/);
 assert.match(read('admin/brand-kit-store.js'),/saveRightsOwner/);
 const mig=read('supabase/migrations/20261230090000_brand_kit_bk4.sql');
 assert.match(mig,/add column if not exists marketing_use/);
 assert.match(mig,/held behind the restore drill/);
 assert.doesNotMatch(mig,/drop table|delete from/i);
 const suivi=read('admin/suivi.html');
 assert.doesNotMatch(suivi,/créez-la aussi dans Revolut Pro/);
 assert.doesNotMatch(suivi,/complétez son numéro et son lien Revolut/);
 assert.match(suivi,/<h2>Maintenance /);
 /* stored invoice name/kind deliberately unchanged (display-map only) */
 assert.match(suivi,/n: 'Suivi mensuel · ' \+ m/);
 assert.match(suivi,/Facture suivi mensuel/);
});
