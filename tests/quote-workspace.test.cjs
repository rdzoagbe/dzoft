'use strict';
/* Devis redo (29 Dec 2026, approved mockup): list workspace, three create entries,
   3-zone editor, send review + version lock/duplicate, client question/deposit,
   one-click project after acceptance. Invented quotes only. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const C=require('../assets/pricing-catalogue.js');
const W=require('../assets/quote-workspace.js');
const NOW=new Date('2026-12-29T12:00:00');

const launch={id:'q5',numero:'D-2026-048',status:'accepté',shared:true,accepted_at:'2026-12-10T10:00:00Z',
 accepted_total:1530,total:1530,steps:[],invoices:[],client_note:'',
 data:{f:{deppct:50,novat:true},qw:{version:1,source:'brief',questions:['Quelle quantité de flyers ?']},
  lines:[{h:1,l:'Lancement'},{l:'Pack lancement commerce',q:1,p:890,qpId:'mkt.pack.lancement'},
   {l:'Vidéo animée 30 s',q:1,p:450},{l:'Mise en place fidélité',q:1,p:190},
   {l:'Gestion des réseaux sociaux',q:1,p:300,u:'mois',qpId:'mkt.social.gestion'}]}};

test('statuses derive from existing fields: legacy quotes need no migration',()=>{
 assert.equal(W.deriveStatus({status:'brouillon'},NOW),'brouillon');
 assert.equal(W.deriveStatus({status:'envoyé',sent_at:'2026-12-28',data:{f:{valid:'2027-01-27'}}},NOW),'envoyé');
 assert.equal(W.deriveStatus({status:'envoyé',shared:true,viewed_at:'2026-12-29',data:{f:{valid:'2027-01-27'}}},NOW),'vu');
 assert.equal(W.deriveStatus({status:'envoyé',sent_at:'2026-11-01',valid:'2026-12-01'},NOW),'expiré');
 assert.equal(W.deriveStatus({status:'refusé',sent_at:'2026-12-01'},NOW),'refusé');
 assert.equal(W.deriveStatus(launch,NOW),'accepté');
 assert.equal(W.statusLabel('vu',false),'Vu');assert.equal(W.statusLabel('vu',true),'Seen');
 assert.deepEqual(W.STATUSES,['brouillon','envoyé','vu','accepté','refusé','expiré']);
});

test('next action and stats: who waits for what, in one glance',()=>{
 const qs=[
  {numero:'D-1',status:'brouillon',total:500},
  {numero:'D-2',status:'envoyé',sent_at:'2026-12-20',total:1000,data:{f:{valid:'2027-01-20'}}},
  {numero:'D-3',status:'envoyé',sent_at:'2026-12-28',viewed_at:'2026-12-29',total:2000,data:{f:{valid:'2027-01-20'}}},
  {numero:'D-4',status:'envoyé',sent_at:'2026-11-01',total:700,data:{f:{valid:'2026-12-01'}}},
  launch];
 assert.equal(W.nextAction(qs[0],NOW).kind,'finish');
 assert.equal(W.nextAction(qs[1],NOW).kind,'relance','sent 9 days ago, unseen');
 assert.equal(W.nextAction(qs[2],NOW).kind,'relance','seen, no reply');
 assert.equal(W.nextAction(qs[3],NOW).kind,'reissue');
 assert.equal(W.nextAction(launch,NOW).kind,'start-project');
 const st=W.stats(qs,NOW);
 assert.equal(st.waitingAmount,3000);assert.equal(st.waiting,2);
 assert.equal(st.toChase,2);assert.equal(st.seenNoReply,1);assert.equal(st.expired,1);
 assert.equal(st.drafts,1);assert.equal(st.acceptedThisMonth,1530);
 const rows=qs.map(q=>({q,client:{nom:'Exemple',entreprise:'Boulangerie'}}));
 assert.equal(W.filterRows(rows,{status:'vu',now:NOW}).length,1);
 assert.equal(W.filterRows(rows,{term:'d-2026-048',now:NOW}).length,1);
 assert.equal(W.filterRows(rows,{term:'boulangerie',status:'accepté',now:NOW}).length,1);
 assert.equal(W.filterRows(rows,{term:'introuvable',now:NOW}).length,0);
});

test('templates price from the single catalogue; launch = 1 330 € + 300 €/month',()=>{
 const tpls=W.templates(C);
 assert.deepEqual(tpls.map(t=>t.key),['site','app','lancement','video3d','social','fidelite']);
 const launchTpl=tpls.find(t=>t.key==='lancement');
 assert.equal(launchTpl.once,1330);assert.equal(launchTpl.monthly,300);
 assert.ok(launchTpl.exclusions.some(e=>/impression/i.test(e)),'printing excluded in writing');
 const social=tpls.find(t=>t.key==='social');
 assert.equal(social.monthly,300,'defined social pack, monthly separate');
 const d3=tpls.find(t=>t.key==='video3d');
 const item=C.byId('video.3d');
 assert.ok(item.low===900&&item.high===1500&&item.tranche.low===400&&item.tranche.high===700,
  'approved 3D internal range 900–1 500 + 400–700/tranche');
 assert.ok(d3.once>900&&d3.once<2000);
 for(const t of tpls){
  const ids=t.lines.filter(l=>!l.h&&l.qpId).map(l=>l.qpId);
  assert.equal(new Set(ids).size,ids.length,t.key+': no duplicated line id');
  assert.ok(t.lines.every(l=>l.h||Number(l.p)>=0),t.key+': no invented negative price');
 }
 /* Owner override reconciles template parts instead of double-counting. */
 const overridden=W.templateLines(C,'site',{'base.site':{price:700}});
 assert.equal(overridden.once,700);
});

test('totals: monthly never enters the deposit, options stay out',()=>{
 const t=W.totals([{l:'Pack',q:1,p:890},{l:'Social',q:1,p:300,u:'mois'},{l:'Option',q:1,p:200,o:true}],50,true);
 assert.equal(t.once,890);assert.equal(t.monthly,300);assert.equal(t.options,200);
 assert.equal(t.deposit,445);assert.equal(t.balance,445);
});

test('send locks the version; revising duplicates to v2, history untouched',()=>{
 const data={f:{num:'D-2026-048',valid:'2027-01-28'},lines:[{l:'Pack',q:1,p:890}],qw:{version:1,source:'brief',questions:['Q ?']}};
 const locked=W.lockData(data,'2026-12-29T12:00:00Z','espace');
 assert.equal(locked.qw.lockedAt,'2026-12-29T12:00:00Z');
 assert.equal(data.qw.lockedAt,undefined,'original object not mutated');
 assert.ok(W.isLocked({status:'envoyé',sent_at:'2026-12-01',data:{}}),'legacy sent quote is locked v1');
 assert.ok(!W.isLocked({status:'brouillon',data:{}}));
 assert.ok(!W.isLocked(launch),'accepted snapshot is frozen; editor edits stay possible as before');
 const v2=W.duplicateData(locked,{supersedesId:'q1',now:NOW});
 assert.equal(v2.qw.version,2);assert.equal(v2.qw.supersedes,'q1');
 assert.equal(v2.qw.lockedAt,undefined,'the copy starts unsent and editable');
 assert.deepEqual(v2.qw.questions,['Q ?']);
 assert.equal(v2.f.num,'D-2026-048','same number, new version');
 assert.ok(v2.f.valid>'2026-12-29','fresh validity');
});

test('after acceptance: one click reuses accepted lines, idempotent, no invoice issued',()=>{
 const out=W.acceptancePatch(launch,NOW);
 assert.equal(out.plan.once,1530);assert.equal(out.plan.monthly,300);
 assert.equal(out.plan.deposit,765,'50 % of the one-off, monthly excluded');
 assert.equal(out.plan.depositRequest.amount,765);
 assert.ok(out.addedSteps.includes('Pack lancement commerce'));
 assert.equal(out.patch.care,undefined,'social monthly is not mislabelled as hosting care');
 assert.ok(out.patch.client_note);
 assert.ok(!('invoices' in out.patch),'deposit invoice stays issued on receipt, never fabricated here');
 const again=W.acceptancePatch(Object.assign({},launch,{steps:out.patch.steps,client_note:out.patch.client_note}),NOW);
 assert.deepEqual(again.addedSteps,[],'second click adds nothing');
 const careQuote={accepted_at:'2026-12-10',accepted_total:600,total:600,steps:[],invoices:[],
  data:{f:{deppct:50},lines:[{l:'Site vitrine',q:1,p:600},{l:'Suivi mensuel',q:1,p:25,u:'mois',qpId:'care.site'}]}};
 assert.equal(W.acceptancePatch(careQuote,NOW).patch.care.price,25,'care line starts the monthly follow-up');
});

test('pages are wired: list, three entries, 3-zone editor, review, client, one-click',()=>{
 const index=read('admin/index.html'),devis=read('admin/devis.html'),
       suivi=read('admin/suivi.html'),espace=read('espace/index.html');
 for(const needle of ['Depuis un brief','Depuis un modèle','id="q-template-choice"','qw-stats','data-qfilter',
   'Prochaine action','quote-workspace.js'])assert.ok(index.includes(needle),'index: '+needle);
 for(const needle of ['id="qw-left"','id="qw-preview"','id="qw-sticky"','Relire &amp; envoyer',
   'id="qw-send-dialog"','Retour à l’éditeur','Dupliquer en version','envoyée et verrouillée',
   'quote-workspace.js'])assert.ok(devis.includes(needle),'devis: '+needle);
 assert.match(devis,/quoteLocked.*return;|if\(quoteLocked\)return;/,'a locked version cannot be saved over');
 assert.match(devis,/process-notification-outbox/,'sending reuses the existing notification path');
 assert.ok(suivi.includes('Créer projet + suivi + préparer l’acompte'),'suivi one-click');
 assert.ok(suivi.includes('acceptancePatch'),'suivi uses the shared acceptance logic');
 for(const needle of ['version révisée','Poser une question sur ce devis','q-question-send',
   'Payer l’acompte','mark_quote_viewed','Questions pour finaliser'])
  assert.ok(espace.includes(needle),'espace: '+needle);
 assert.match(espace,/call\('message', \{ p_quote: q\.id/,'question reuses the existing message path');
 for(const html of [index,devis,suivi,espace])
  for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))
   if(m[1].trim())new vm.Script(m[1]);
});

test('navigation shell script parses (the CI failure: a missing + broke every page)',()=>{
 new vm.Script(read('admin/workspace-panels-v7.js'));
 assert.match(read('admin/workspace-panels-v7.js'),/<\/nav>'\+'<div class="dzoft-prices-admin"/);
});

test('migration is additive only and keeps brief_snapshot private',()=>{
 const sql=read('supabase/migrations/20261229120000_quote_workspace.sql');
 for(const col of ['viewed_at','version','supersedes_id','sent_snapshot','brief_snapshot'])
  assert.match(sql,new RegExp('add column if not exists '+col),col);
 assert.doesNotMatch(sql,/drop table|delete from|truncate/i,'nothing destructive');
 assert.match(sql,/my_mark_quote_viewed/);assert.match(sql,/portal_mark_quote_viewed/);
 assert.match(sql,/client_id = p_client and shared/,'a client can only stamp their own shared quote');
});
