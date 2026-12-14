// Stage 3 of the simpler project page: one read-only list of follow-ups (steps, validations, tasks, client requests).
const test=require('node:test');
const assert=require('node:assert');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const js=read('admin/project-follow.js');

test('the list never saves or sends anything',()=>{
  new vm.Script(js);
  assert.doesNotMatch(js,/\.rpc\(|\.update\(|\.insert\(|\.remove\(|fetch\(|localStorage|sessionStorage/);
});

test('it reads the three existing sources and nothing else',()=>{
  assert.match(js,/window\.DzoftProjectData&&window\.DzoftProjectData\.Q/);
  assert.match(js,/window\.DzoftWorkItems\.list\(\)/);
  assert.match(js,/window\.DzoftProjectSummary\.changes\(\)/);
  // one exported object only: an earlier separate assignment was overwritten by the final one
  const wi=read('admin/work-items.js');
  assert.strictEqual((wi.match(/window\.DzoftWorkItems=/g)||[]).length,1);
  assert.match(wi,/window\.DzoftWorkItems=\{syncFromGithub:syncFromGithub,refresh:load,[\s\S]{0,120}list:function\(\)\{return items\.slice\(\);\}\}/);
  // after a change in Paiements, the list is refreshed when Travaux et demandes is shown again
  assert.match(read('admin/project-workspace-tabs.js'),/if\(id!=='billing'&&window\.DzoftProjectSummary&&window\.DzoftProjectSummary\.refreshIfStale\)/);
  assert.match(read('admin/project-summary.js'),/changes:function\(\)\{return \(state\.changes\|\|\[\]\)\.slice\(\);\}/);
});

test('statuses: a draft extra is never shown as waiting for the client; closed proposals stay in the archives',()=>{
  assert.match(js,/r\.status==='proposed'&&r\.sent_at\)\{status='client'/);
  assert.match(js,/else if\(r\.status==='proposed'\)\{status='todo';sub=tr\('Brouillon à relire et à envoyer'/);
  assert.match(js,/var CLOSED=\['withdrawn','rejected','declined','cancelled'\]/);
  assert.match(js,/status=s\.done\?'done':s\.ask\?'client':i===first\?'doing':'todo'/);
});

test('a line only opens the real place; « Ajouter un suivi » only opens an existing form',()=>{
  assert.match(js,/if\(r\.go\.type==='change'\)\{if\(W\)W\.open\('billing'\)/);
  assert.match(js,/window\.DzoftProjectWorkspace\.newExtra\(\)/);
  assert.match(js,/var add=document\.getElementById\('st-add'\)/);
  assert.match(js,/rien n’est créé ni envoyé ici/);
});

test('the page loads it after the tabs and the tasks',()=>{
  const html=read('admin/suivi.html');
  const a=html.indexOf('project-workspace-tabs.js'),b=html.indexOf('work-items.js'),c=html.indexOf('project-follow.js');
  assert.ok(a>0&&b>a&&c>b);
});
