'use strict';
/* Dashboard (15 Dec 2026, step 3 of the admin review): what needs doing comes first, then the projects;
   shortcuts and figures follow. Same blocks as before, nothing removed. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const html=read('admin/index.html'),js=read('admin/dashboard-v3.js'),css=read('admin/dashboard-v3.css');

test('« À faire » then the projects, before the shortcuts and the figures',()=>{
  const at=s=>{const i=html.indexOf(s);assert.ok(i>0,s);return i;};
  const order=[at('class="sd-head"'),at('class="sd-surface sd-actions"'),at('class="sd-surface sd-projects"'),at('id="sd-quick"'),at('id="sd-stats"')];
  assert.deepEqual(order,[...order].sort((a,b)=>a-b));
  // Reading order = screen order: no CSS reordering of the two cards any more.
  assert.doesNotMatch(css,/\.sd-actions\{order:-1\}/);
});

test('nothing left the dashboard',()=>{
  for(const id of ['sd-find','sd-new-quote','sd-quick','sd-stats','sd-project-list','sd-action-list','sd-verification','sd-new','sd-pick'])assert.ok(html.includes('id="'+id+'"'),id);
  assert.equal((html.match(/data-quick="/g)||[]).length,2);
});

test('the line under the title says how many things are waiting, in both languages, never on the global view',()=>{
  assert.match(js,/function waitingLine\(data,n\)\{[\s\S]*?if\(!data\.ready\|\|global\)return;/);
  assert.match(js,/" choses à faire\.":" chose à faire\."/);
  assert.match(js,/" things to do\.":" thing to do\."/);
  assert.match(js,/Rien d’urgent : tout est à jour\./);
  assert.match(js,/waitingLine\(data,list\.length\);/,'counts the whole list, not only the first eight');
});
