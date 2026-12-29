'use strict';
/* Phase 1 safety & truth (29 Dec 2026): send marks sent on every path, global
   search over already-loaded owner data opening the record, version/actor
   tracking with optimistic concurrency where safe. Invented data only. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const W=require('../assets/quote-workspace.js');
const G=require('../admin/case-finder.js');
const AT='2026-12-29T12:00:00Z';

test('sendPatch: every channel marks sent (status + timestamp + lock)',()=>{
 for(const channel of ['espace','email','whatsapp']){
  const p=W.sendPatch({status:'brouillon',data:{f:{num:'D-1'}}},channel,AT);
  assert.equal(p.status,'envoyé',channel);
  assert.equal(p.sent_at,AT,channel);
  assert.equal(p.data.qw.lockedAt,AT,channel+' locks the version');
  assert.equal(p.data.qw.sentChannel,channel);
  assert.equal(!!p.shared,channel==='espace','shared only for the client space');
 }
 /* Whatever the previous status was (suivi toggle on a legacy row). */
 assert.equal(W.sendPatch({status:'en cours',data:{}},'espace',AT).status,'envoyé');
 assert.equal(W.sendPatch({status:null,data:{}},'email',AT).status,'envoyé');
});

test('sendPatch: first send wins; accepted/declined keep their status',()=>{
 const again=W.sendPatch({status:'envoyé',sent_at:'2026-12-01T10:00:00Z',shared:true,
  data:{qw:{version:1,lockedAt:'2026-12-01T10:00:00Z',sentChannel:'espace'}}},'whatsapp',AT);
 assert.equal(again.sent_at,'2026-12-01T10:00:00Z','sent_at never rewritten');
 assert.equal(again.data.qw.lockedAt,'2026-12-01T10:00:00Z','first lock wins');
 assert.equal(again.data.qw.sentChannel,'espace');
 assert.equal(W.sendPatch({status:'accepté',accepted_at:AT,data:{}},'espace',AT).status,undefined);
 assert.equal(W.sendPatch({status:'refusé',data:{}},'email',AT).status,undefined);
 assert.ok(W.isSent({shared:true})&&W.isSent({sent_at:AT})&&W.isSent({status:'envoyé'}));
 assert.ok(!W.isSent({status:'brouillon',data:{}}));
});

test('editor e-mail/WhatsApp buttons go through the send review until sent',()=>{
 const devis=read('admin/devis.html');
 assert.match(devis,/\$\('b-mail'\)\.onclick = function\(\)\{\s*if\(!quoteLocked&&!quoteAccepted\)\{openSendReview\('email'\);return;\}/);
 assert.match(devis,/\$\('b-wa'\)\.onclick = function\(\)\{\s*if\(!quoteLocked&&!quoteAccepted\)\{openSendReview\('whatsapp'\);return;\}/);
 assert.match(devis,/function openSendReview\(channel\)/);
 assert.match(devis,/channel==='email'\?' checked'/,'e-mail pre-ticked from the e-mail button');
 assert.match(devis,/channel==='whatsapp'\?' checked'/,'WhatsApp pre-ticked from the WhatsApp button');
 assert.match(devis,/DzoftQuoteWorkspace\.sendPatch\(/,'confirm uses the one send definition');
 assert.doesNotMatch(devis,/Avant d’envoyer ce lien au client/,'no internal instruction in the client message');
});

test('suivi espace toggle uses sendPatch; copy link is guarded; unshare never unlocks',()=>{
 const suivi=read('admin/suivi.html');
 assert.match(suivi,/DzoftQuoteWorkspace\.sendPatch\(Q, 'espace'\)/);
 assert.doesNotMatch(suivi,/if \(on && Q\.status === 'brouillon'\) row\.status = 'envoyé';/,
  'the old brouillon-only status rule is gone');
 assert.match(suivi,/\$\('b-copy'\)\.onclick = function\(\)\{\s*if \(!Q\.shared && !Q\.accepted_at\)/);
});

const DATA={
 clients:[{id:'c1',nom:'Léa Martin',entreprise:'Boulangerie',contact:'lea@exemple.fr'}],
 quotes:[
  {id:'q1',numero:'D-2026-001',status:'brouillon',client_id:'c1',invoices:[]},
  {id:'q2',numero:'D-2026-002',status:'accepté',accepted_at:'2026-12-01',client_id:'c1',
   steps:[{t:'Maquettes'}],invoices:[{num:'F-2026-009',label:'Acompte'}]},
  {id:'q3',numero:'D-2026-003',status:'brouillon',client_id:'c1',deleted_at:'2026-12-02'}],
 leads:[{id:'l1',prenom:'Karim',projet:'Site vitrine',message:'Bonjour',status:'nouvelle'}],
 messages:[{id:'m1',client_id:'c1',body:'Merci pour les maquettes'}]};

test('global search covers clients/devis/projets/demandes/documents/messages',()=>{
 const kinds=q=>G.search(DATA,q,false).map(r=>r.kind);
 assert.deepEqual(kinds('lea'),['client','quote','project','document','message'],'accent-insensitive');
 assert.deepEqual(kinds('D-2026-001'),['quote']);
 assert.deepEqual(kinds('D-2026-002'),['project','document'],'accepted = project, once');
 assert.deepEqual(kinds('F-2026-009'),['document']);
 assert.deepEqual(kinds('facture'),['document']);
 assert.deepEqual(kinds('karim'),['lead']);
 assert.deepEqual(kinds('maquettes'),['project','message']);
 assert.deepEqual(kinds('D-2026-003'),[],'deleted rows never appear');
 assert.deepEqual(kinds('introuvable'),[]);
 assert.deepEqual(G.search(null,'lea',false),[],'nothing before sign-in/load');
 assert.deepEqual(G.search(DATA,'l',false),[],'two characters minimum');
 assert.equal(G.search(DATA,'karim',true)[0].label,'Request','EN label');
 assert.equal(G.search(DATA,'karim',false)[0].label,'Demande','FR label');
 const doc=G.search(DATA,'F-2026-009',false)[0];
 assert.equal(doc.quoteId,'q2','document deep-links to its project');
});

test('global search wiring: Cmd-K, escape, arrows, opens records not scrolls',()=>{
 const finder=read('admin/case-finder.js'),index=read('admin/index.html');
 assert.match(finder,/metaKey\|\|e\.ctrlKey/,'Cmd/Ctrl-K');
 assert.match(finder,/e\.key==='Escape'/);
 assert.match(finder,/ArrowDown/);assert.match(finder,/ArrowUp/);
 assert.match(finder,/suivi\.html\?q='\+encodeURIComponent\(r\.quoteId\)\+'#billing'/,'document opens suivi billing');
 assert.match(finder,/devis\.html\?q='/,'quote opens the editor');
 assert.doesNotMatch(finder,/scrollIntoView/,'no scroll-to-row results anymore');
 assert.match(index,/window\.DzoftAdminSearch = \{/,'bridge over already-loaded data');
 assert.match(index,/data: function\(\)\{ return loadReady \? data : null; \}/,'nothing before load/sign-in');
 assert.match(index,/openLead: function/);assert.match(index,/openClient: function/);
 assert.match(index,/case-finder\.js\?v=20261229-global-search-lock/);
});

test('updateVersioned: plain update before migration, conflict after',async()=>{
 const calls=[];
 const context={console,localStorage:{getItem:()=>JSON.stringify({access_token:'t',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'u1'}}),setItem:()=>{},removeItem:()=>{}},
  fetch:(url,opt)=>{calls.push({url,opt});
   const empty=/row_version=eq\.7/.test(url);
   return Promise.resolve({ok:true,text:()=>Promise.resolve(JSON.stringify(empty?[]:[{id:'q1',row_version:8}]))});}};
 context.window=context;vm.createContext(context);
 vm.runInContext(read('admin/sb.js'),context);
 const sb=context.RDsb;
 const plain=await sb.updateVersioned('quotes','q1',{status:'envoyé'},null);
 assert.equal(plain.row_version,8);
 assert.doesNotMatch(calls[0].url,/row_version/,'no version filter before the migration');
 const checked=await sb.updateVersioned('quotes','q1',{status:'envoyé'},8);
 assert.match(calls[1].url,/id=eq\.q1&row_version=eq\.8/);
 await assert.rejects(sb.updateVersioned('quotes','q1',{status:'envoyé'},7),
  e=>e.code==='version_conflict','stale tab writes nothing');
});

test('versioned writes are wired where safe, field autosaves stay plain',()=>{
 const devis=read('admin/devis.html'),suivi=read('admin/suivi.html'),index=read('admin/index.html');
 assert.match(devis,/updateVersioned\('quotes',QID,row,quoteRowVersion\)/,'editor autosave + send');
 assert.match(devis,/version_conflict/,'stale editor tab is told, not overwritten');
 assert.match(suivi,/'shared' in row \|\| 'data' in row/,'suivi checks quote-defining writes only');
 assert.match(index,/updateVersioned\('clients', editing\.id, clientRow\(\), editing\.row_version\)/);
 assert.match(index,/sb\.js\?v=20261226-nocode/,'cache-buster contract kept; updateVersioned is guarded');
 assert.match(index,/updateVersioned\('leads', l\.id, patch, l\.row_version\)/);
});

test('migration is additive, trigger-stamped, RLS untouched',()=>{
 const sql=read('supabase/migrations/20261229180000_row_version_actor.sql');
 for(const table of ['quotes','clients','leads'])
  for(const col of ['row_version','updated_by','updated_actor'])
   assert.match(sql,new RegExp('alter table public\\.'+table+'\\s+add column if not exists '+col),table+'.'+col);
 assert.match(sql,/new\.row_version := coalesce\(old\.row_version, 1\) \+ 1/,'counter cannot be forged');
 assert.match(sql,/when auth\.uid\(\) is not null and public\.is_owner\(\) then 'owner'/);
 assert.match(sql,/before insert or update on public\.quotes/);
 assert.doesNotMatch(sql,/create policy|drop policy|drop table|delete from|truncate/i,'no RLS or destructive change');
});

test('P2 lock: global search dialog closes and clears when the session hides',()=>{
 const finder=read('admin/case-finder.js'),index=read('admin/index.html');
 assert.match(finder,/closeAndClear:closeAndClear/,'lock hook is exported');
 assert.match(finder,/input\.value='';box\.replaceChildren\(\)/,'dialog input + results wiped');
 assert.match(finder,/if\(field\)field\.value=''/,'dossiers box wiped too');
 assert.match(finder,/panelEl\.hidden=true/,'results panel hidden');
 assert.match(finder,/new MutationObserver\(function\(\)\{if\(app\.hidden\)closeImpl\(\);\}\)/,
  'every #app hide path (recheck, logout, MFA, other tab) closes the dialog');
 assert.match(index,/function hideOwnerForRecheck\(\)\{\s*\/\/[^\n]*\n\s*\/\/[^\n]*\n\s*if \(typeof window !== 'undefined' && window\.DzoftGlobalSearch\) window\.DzoftGlobalSearch\.closeAndClear\(\);/,
  'hideOwnerForRecheck closes search before hiding #app');
 assert.match(index,/function logoutPrivateWorkspace\(\)\{[^}]*closeAndClear\(\)/s,'logout closes search too');
});

test('P2 send: confirmation is serialized behind a running autosave',()=>{
 const devis=read('admin/devis.html');
 assert.match(devis,/remoteFlight = Promise\.resolve\(\)/,'autosave flight is tracked');
 assert.match(devis,/function drainRemote\(\)\{/);
 assert.match(devis,/if\(remoteInFlight && remoteFlight\)return remoteFlight\.then\(drainRemote\)/,
  'send queues behind the in-flight autosave');
 assert.match(devis,/return Promise\.resolve\(!remoteSaveFailed\)/,'a failed autosave blocks the send');
 const confirm=devis.slice(devis.indexOf("$('qw-send-confirm').onclick"));
 assert.ok(confirm.indexOf('drainRemote().then')>-1 &&
  confirm.indexOf('drainRemote().then')<confirm.indexOf('DzoftQuoteWorkspace.sendPatch('),
  'patch is built only after the autosave queue drains');
 assert.ok(confirm.indexOf('drainRemote().then')<confirm.indexOf('lockData(currentData()'),
  'version is locked from post-autosave state');
 assert.match(confirm,/updateVersioned\('quotes',QID,row,quoteRowVersion\)/,
  'send expects the version the autosave returned');
 assert.match(devis,/if\(saved&&saved\.row_version!=null\)quoteRowVersion=saved\.row_version;/,
  'autosave return updates the expected version');
});

test('P2 lead reveal: dossier filter cannot keep the opened lead hidden',()=>{
 const index=read('admin/index.html'),simplified=read('admin/simplified-ui.js');
 const openLead=index.slice(index.indexOf('openLead: function'),index.indexOf('openThread: function'));
 assert.match(openLead,/if \(f\) f\.value = 'all';\s*\n\s*renderLeads\(\);/,
  'filter cleared and list re-rendered even when it was already all');
 assert.match(openLead,/card\.hidden = false;/,'selected card explicitly revealed');
 assert.ok(openLead.indexOf('card.hidden = false')<openLead.indexOf('card.scrollIntoView'),
  'reveal happens before scroll/focus');
 assert.match(simplified,/function foldSearch\(s\)\{[^}]*normalize\('NFD'\)/,
  'dossier filter folds accents like the global search');
 assert.match(simplified,/foldSearch\(el\.textContent\)\.includes\(term\)/,
  '« lea » keeps Léa visible in the lead list');
 assert.equal(G.norm('Léa'),'lea','global search already matched her');
});

test('P2 suivi sharing: no stale full-data blob before the migration',()=>{
 const suivi=read('admin/suivi.html');
 assert.match(suivi,/if \(row && 'data' in row && !\(Q && Number\(Q\.row_version\) > 0\)\) \{\s*\n\s*row = Object\.assign\(\{\}, row\); delete row\.data;/,
  'save() drops the data blob while unversioned');
 const share=suivi.slice(suivi.indexOf("$('shared').onchange"),suivi.indexOf("$('b-copy').onclick"));
 assert.match(share,/if \(Number\(Q\.row_version\) > 0\) \{[^}]*lockedData = patch\.data;/s,
  'post-migration the locked blob rides the version-checked write');
 assert.match(share,/delete row\.data; delete row\.steps;/,
  'pre-migration sharing sends scalar fields only');
 assert.match(share,/if \(!\(Number\(Q\.row_version\) > 0\)\) delete row\.steps;/,
  'unshare/fallback also drop the stale steps blob');
 assert.doesNotMatch(share,/Q\.data = patch\.data;/,'local copy not locked before the write lands');
 assert.match(share,/if \(lockedData\) Q\.data = lockedData;/,'local copy updated only on success');
 /* Scalar send state still applies pre-migration, and the editor lock
    follows it even without qw.lockedAt in the blob. */
 const p=W.sendPatch({status:'brouillon',data:{f:{num:'D-1'}}},'espace',AT);
 delete p.data;
 assert.equal(p.status,'envoyé');assert.equal(p.sent_at,AT);assert.equal(p.shared,true);
 assert.ok(W.isLocked({status:p.status,sent_at:p.sent_at,shared:true,data:{}}),
  'editor stays locked from scalar send state alone');
});

test('changed pages still parse',()=>{
 for(const f of ['admin/index.html','admin/devis.html','admin/suivi.html'])
  for(const m of read(f).matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))
   if(m[1].trim())new vm.Script(m[1]);
 new vm.Script(read('admin/case-finder.js'));
 new vm.Script(read('admin/simplified-ui.js'));
 new vm.Script(read('admin/sb.js'));
});
