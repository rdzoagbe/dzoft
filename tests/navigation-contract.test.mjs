import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const admin = readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
const project = readFileSync(new URL('../admin/projet.html', import.meta.url), 'utf8');

test('owner dashboard preserves the global workspace without forced project redirects', () => {
  assert.doesNotMatch(admin, /openFinanceDashboard\s*\(/);
  assert.doesNotMatch(admin, /&&routeToPrimaryWorkspace\(\)/);
  assert.match(admin, /Never redirect the whole app into the last accepted client project/);
  assert.match(admin, /if\(h==='vue-globale'\)/);
  assert.match(admin, /function fromHash\(\)/);
  assert.match(admin, /dash:'tableau-de-bord'/);
});
test('all cross-client navigation targets remain available', () => {
  for (const slug of ['tableau-de-bord','dossiers','demandes','clients','devis','projets','messages','comptabilite','parametres','corbeille']) {
    assert.ok(admin.includes("'"+slug+"'"), 'Missing route: '+slug);
  }
});
// 17 Nov 2026: one project page (suivi.html); projet.html only redirects old links to the right tab.
test('the old project address keeps a way back and redirects to the project page', () => {
  assert.match(project, /href="\.\/#\/projets"/);
  assert.match(project, /location\.replace\('suivi\.html\?q='/);
});
test('new visual layer is loaded by main admin entry', () => {
  assert.match(admin, /workspace-unified\.css/);
});

const dashboardV3 = readFileSync(new URL('../admin/dashboard-v3.js', import.meta.url), 'utf8');
const dashboardV3Styles = readFileSync(new URL('../admin/dashboard-v3.css', import.meta.url), 'utf8');

test('owner dashboard markup uses the new portfolio layout, not legacy Today', () => {
  assert.match(admin, /id="sd-dashboard"/);
  for (const id of ['sd-stats','sd-project-list','sd-action-list','sd-verification']) {
    assert.ok(admin.includes('id="' + id + '"'), 'Missing new dashboard section: ' + id);
  }
  assert.doesNotMatch(admin, /<div class="bar"><h2>Tableau de bord<\/h2>/);
  assert.doesNotMatch(admin, /<script src="workspace-home\.js/);
  assert.match(admin, /dashboard-v3\.css/);
  assert.match(admin, /dashboard-v3\.js/);
});
test('new dashboard only displays authorized verified financial tracking', () => {
  assert.match(dashboardV3, /tracking/);
  assert.match(dashboardV3, /d\.received/);
  assert.match(dashboardV3, /d\.remaining/);
  assert.match(dashboardV3, /d\.total/);
  assert.doesNotMatch(dashboardV3, /\.update\(|\.insert\(|\.delete\(|\.rpc\(/);
  assert.match(dashboardV3, /projectUrl/);
});
test('new dashboard has mobile responsive breakpoints', () => {
  assert.match(dashboardV3Styles, /max-width:900px/);
  assert.match(dashboardV3Styles, /max-width:600px/);
});

test('client names open the Phase 3 client dossier hub, not the legacy editing modal', () => {
  assert.match(admin, /class="dzoft-client-link" href="#\/dossier\//);
  assert.match(admin, /data-client-edit/);
  assert.match(admin, /location\.hash='#\/dossier\/'\+id;/);
});
test('project page uses the same primary destinations as main workspace', () => {
  const editorNav=readFileSync(new URL('../admin/editor-navigation.js',import.meta.url),'utf8');
  for(const path of ['./#/tableau-de-bord','./#/clients','./#/devis','./#/projets','./#/messages','./#/marketing','./#/yourloyalty','./#/comptabilite','./#/catalogue','./#/parametres','./#/corbeille'])
    assert.ok(editorNav.includes("route:'"+path+"'"),path);
});

test('every primary admin route shares the new DZOFT shell', () => {
  const shellCss=readFileSync(new URL('../admin/unified-app-shell.css',import.meta.url),'utf8');
  const shellJs=readFileSync(new URL('../admin/unified-app-shell.js',import.meta.url),'utf8');
  assert.match(admin,/unified-app-shell\.css/);
  assert.match(admin,/unified-app-shell\.js/);
  assert.match(shellCss,/grid-template-columns:238px minmax\(0,1fr\)/);
  assert.match(shellCss,/\.side/);
  assert.match(shellJs,/dzoft-side-brand/);
  for(const slug of ['tableau-de-bord','dossiers','messages','comptabilite','parametres']){
    assert.ok(admin.includes("'"+slug+"'"), 'missing route '+slug);
  }
});
test('specialized quote and project editors share nav without replacing secure workflows', () => {
  const quoteEditor=readFileSync(new URL('../admin/devis.html',import.meta.url),'utf8');
  const tracking=readFileSync(new URL('../admin/suivi.html',import.meta.url),'utf8');
  const editorNav=readFileSync(new URL('../admin/editor-navigation.js',import.meta.url),'utf8');
  for(const html of [quoteEditor,tracking]){
    assert.match(html,/editor-navigation\.css/);
    assert.match(html,/editor-navigation\.js/);
  }
  // Same seven entries as the dashboard (17 Nov 2026); a project's own sections live in the project page.
  for(const path of ['./#/tableau-de-bord','./#/clients','./#/devis','./#/projets','./#/messages','./#/marketing','./#/yourloyalty','./#/comptabilite','./#/catalogue','./#/parametres','./#/corbeille'])
    assert.ok(editorNav.includes(path),'missing route '+path);
  for(const old of ['./#/paiements','./#/factures','./#/rapports','./#/journal','./#/documents','#work/c-journal','#work/c-docs','ce projet'])
    assert.ok(!editorNav.includes(old),'old menu entry still present: '+old);
  assert.doesNotMatch(editorNav,/\bsb\.(?:update|insert|remove|rpc)\(/);
  assert.match(editorNav,/valid=/);
});

test('one navigation owner with a separate chrome-only shell', () => {
  const chrome=readFileSync(new URL('../admin/unified-app-shell.js', import.meta.url),'utf8');
  const nav=readFileSync(new URL('../admin/workspace-nav-v6.js', import.meta.url),'utf8');
  assert.match(chrome, /dzoft-side-brand/);
  assert.match(chrome, /dzoft-header-section/);
  assert.match(chrome, /#\/tableau-de-bord/);
  assert.doesNotMatch(chrome, /dzoft-global-overview|dzoft-project-nav|dzoft-mobile-project/);
  assert.match(nav, /nav\.replaceChildren\(\)/);
  assert.match(nav, /dzoft-v6-link/);
  assert.match(nav, /aria-current/);
  assert.doesNotMatch(chrome, /\bsb\.(?:insert|update|remove|rpc)\(/);
});

test('all primary operational views use new DZOFT components instead of legacy tables',()=>{
 const css=readFileSync(new URL('../admin/workspace-pages-v4.css',import.meta.url),'utf8');
 assert.match(admin,/workspace-pages-v4\.css/);
 for(const cls of ['v4-clients','v4-quotes','v4-project-list','v4-messages']){
   assert.ok(admin.includes(cls),'Missing new view: '+cls);
 }
 assert.match(css,/\.v4-list-card/);
 assert.match(css,/max-width:550px/);
 assert.match(admin,/v4-lead-more/);
});
test('new card actions keep existing client and quote handlers',()=>{
 assert.match(admin,/data-client-edit/);
 assert.match(admin,/\.v4-client-card\[data-id\]/);
 assert.match(admin,/b\.closest\('\[data-id\]'\)\.dataset\.id/);
 assert.match(admin,/e\.target\.closest\('\[data-id\]'\)\.dataset\.id/);
 assert.match(admin,/data-a="open"/);
 assert.match(admin,/data-a="follow"/);
 assert.match(admin,/data-a="st"/);
 assert.match(admin,/data-a="del"/);
 assert.match(admin,/data-go="thread:/);
 assert.match(admin,/href="suivi\.html\?q=/);
});

test('accepted quote links open the project page, drafts remain editable', () => {
 assert.match(admin,/q&&q\.accepted_at\?'suivi\.html\?q=':'devis\.html\?q='/);
 assert.match(admin,/q&&q\.accepted_at\?'#overview':''/);
 assert.match(admin,/q\.accepted_at\?'suivi\.html\?q=':'devis\.html\?q='/);
});

test('new project cards are searchable from the shared dossiers search', () => {
  const simplified=readFileSync(new URL('../admin/simplified-ui.js',import.meta.url),'utf8');
  assert.match(simplified, /#projects \.v4-project-card/);
  assert.match(admin, /simplified-ui\.js\?v=(?:20261116-nav-audit1|20261117-nav7|20261229-accent-search|20261229-argent)/);
});
test('installed mobile app exposes global overview and closes on project links', () => {
  const mobile=readFileSync(new URL('../admin/installed-app-menu.js',import.meta.url),'utf8');
  // Seven entries since 17 Nov 2026: the old « vue-globale » address now opens the Tableau de bord (alias).
  assert.match(mobile, /slug:'tableau-de-bord'/);
  assert.match(mobile, /\.dzoft-mobile-project a\[href\]/);
  assert.match(mobile, /menu\.open=false/);
  assert.match(admin, /installed-app-menu\.js\?v=(?:20261116-nav-audit1|20261117-nav7|20261119-audit-nav|20261229-nav)/);
});
test('all visible sidebar destinations map to real app views', () => {
  for(const value of ['tableau-de-bord','vue-globale','dossiers','demandes','clients','devis','projets','messages','comptabilite','parametres','corbeille']) {
    assert.ok(admin.includes(value),'Unknown destination '+value);
  }
  // Inside a project the menu is the same seven entries; « Projets » is current (17 Nov 2026).
  assert.match(readFileSync(new URL('../admin/editor-navigation.js', import.meta.url),'utf8'),/active:!quotePage/);
});
