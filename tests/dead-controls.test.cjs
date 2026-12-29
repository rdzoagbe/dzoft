'use strict';
/* Dead-controls sweep (29 Dec 2026): nothing that looks clickable is inert, and
   nothing inert looks clickable. Invented quotes only. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const W=require('../assets/quote-workspace.js');
const NOW=new Date('2026-12-29T12:00:00');

test('catalogue « ＋ Nouveau devis » tab opens the new-quote choice after routing to #/devis',()=>{
 const js=read('admin/workspace-panels-v7.js');
 assert.match(js,/<button class="q-tab" type="button" data-new-quote data-fr="＋ Nouveau devis"/);
 assert.doesNotMatch(js,/<a class="q-tab" href="#\/devis" data-fr="＋ Nouveau devis"/,
  'the tab is no longer a plain link to the quote list');
 assert.match(js,/closest\('\[data-new-quote\]'\)[\s\S]{0,200}location\.hash='#\/devis';[\s\S]{0,200}getElementById\('b-qnew'\);if\(b\)b\.click\(\)/,
  'mirror dashboard-v3 newQuote: route, then click #b-qnew (brief/template/manual choice)');
});

test('no hover-only affordances on non-clickable cards, rows and tiles',()=>{
 const v4=read('admin/workspace-pages-v4.css');
 assert.doesNotMatch(v4,/#app \.v4-list-card:hover/,'project/quote cards do not lift on hover');
 assert.doesNotMatch(v4,/\.v4-(project|quote)-card:hover/);
 assert.match(v4,/button\.v4-list-card:hover,body\.dzoft-admin #app \.v4-client-card:hover/,
  'hover kept only where the whole card is clickable');
 assert.match(v4,/\.v4-client-card\{cursor:pointer\}/,'client cards are whole-card clickable: pointer cursor');
 const exp=read('assets/dzoft-experience.css');
 assert.doesNotMatch(exp,/\.dzoft-admin \.lead:hover/,'lead cards act through inner buttons: no hover lift');
 const espace=read('espace/simplified-client.css');
 assert.match(espace,/body\.dzoft-client a\.item:hover/);
 assert.doesNotMatch(espace,/body\.dzoft-client \.item:hover/,'only linked client items highlight');
 const unified=read('admin/workspace-unified.css');
 assert.match(unified,/tr\.click:hover td/);
 assert.doesNotMatch(unified,/#app tr:hover td/,'only clickable rows highlight');
});

test('quote stat tiles become real filter buttons with composite filters',()=>{
 const js=read('admin/workspace-panels-v7.js');
 assert.match(js,/QW_STAT_FILTERS=\['attente','relance','accepté-mois','brouillon'\]/);
 assert.match(js,/btn\.dataset\.qfilter=filter/,'reuses the existing #quotes data-qfilter handler');
 assert.match(read('admin/workspace-pages-v4.css'),/button\.qw-stat\{[^}]*cursor:pointer/);
 const rows=[
  {q:{numero:'D-1',status:'brouillon',total:500},client:{nom:'Exemple'}},
  {q:{numero:'D-2',status:'envoyé',sent_at:'2026-12-28',total:1000,data:{f:{valid:'2027-01-20'}}},client:{nom:'Exemple'}},
  {q:{numero:'D-3',status:'envoyé',sent_at:'2026-12-20',viewed_at:'2026-12-29',total:2000,data:{f:{valid:'2027-01-20'}}},client:{nom:'Exemple'}},
  {q:{numero:'D-4',status:'envoyé',sent_at:'2026-12-20',total:700,data:{f:{valid:'2027-01-20'}}},client:{nom:'Exemple'}},
  {q:{numero:'D-5',status:'accepté',accepted_at:'2026-12-10T10:00:00',total:900},client:{nom:'Exemple'}},
  {q:{numero:'D-6',status:'accepté',accepted_at:'2026-11-10T10:00:00',total:900},client:{nom:'Exemple'}}];
 const nums=status=>W.filterRows(rows,{status,now:NOW}).map(r=>r.q.numero);
 assert.deepEqual(nums('attente'),['D-2','D-3','D-4'],'waiting = sent + seen');
 assert.deepEqual(nums('relance'),['D-3','D-4'],'seen without reply + sent 9 days ago unseen');
 assert.deepEqual(nums('accepté-mois'),['D-5'],'accepted this month only');
 assert.deepEqual(nums('brouillon'),['D-1']);
 assert.deepEqual(nums('tous').length,6,'existing filters unchanged');
});

test('RD avatar links to settings with a title',()=>{
 const js=read('admin/unified-app-shell.js');
 assert.match(js,/createElement\('a'\);avatar\.className='dzoft-header-avatar'/);
 assert.match(js,/avatar\.href='#\/parametres'/);
 assert.match(js,/avatar\.title='Paramètres'/);
 assert.doesNotMatch(js,/avatar\.setAttribute\('aria-hidden','true'\)/);
});

test('auth screens use real buttons, not href-less links',()=>{
 const html=read('admin/index.html');
 const auth=html.slice(html.indexOf('id="auth"'),html.indexOf('<!-- ============ app'));
 assert.doesNotMatch(auth,/<a(?![^>]*href)/,'no href-less <a> left in the auth screens');
 assert.match(auth,/<button class="lnk" type="button" id="go-forgot">/);
 assert.equal((auth.match(/<button class="lnk go-login" type="button">/g)||[]).length,3);
 assert.match(auth,/<button class="lnk" type="button" id="mfa-out">/);
 assert.match(read('assets/dzoft-experience.css'),/\.dzoft-admin \.auth \.lnk \{[^}]*cursor: pointer/);
});

test('plombier demo service tiles link to the quote form',()=>{
 const html=read('demos/plombier/index.html');
 assert.equal((html.match(/<a class="svc" href="#devis">/g)||[]).length,6);
 assert.doesNotMatch(html,/<article class="svc">/);
 assert.match(html,/\.svc:focus-visible\{outline:/);
});

test('locked quote toolbar buttons explain why they are disabled',()=>{
 const html=read('admin/devis.html');
 assert.match(html,/lockedTitle=en\?'Sent version locked: duplicate it to revise\.'/);
 assert.match(html,/\$\('b-send-review'\)\.title=quoteLocked\?lockedTitle/);
 assert.match(html,/\$\(id\)\.title=quoteLocked\?lockedTitle/);
 assert.match(html,/Chargement du devis…/,'loading state is explained too');
});
