// DZOFT private workspace navigation contract: synthetic, no Supabase calls.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('project page presents exactly five navigable sections and retains all original controls',()=>{
 const html=read('admin/suivi.html');
 const js=read('admin/project-workspace-tabs.js');
 const base=read('admin/project-workspace.js');
 const css=read('admin/project-workspace-tabs.css');
 assert.match(html,/project-workspace\.js\?v=.*" defer/);
 assert.match(html,/project-workspace-tabs\.js\?v=(?:20261117-quick|20261117-blue|20261117-docs|20261117-onepage2?|20261214-simple2?|20261214-follow2|20261215-money2?)" defer/);
 assert.match(html,/project-workspace-tabs\.css\?v=(?:20261229-rows|20261217-dv|20261216-wa|20261215-approval|20261215-tracked|20261215-features|20261215-feed|20261215-money2?|20261214-draft|20261214-follow|20261214-simple2?|20261115-v2|20261117-blue|20261117-onepage|20261118-newchoice|20261118-backup)/);
 for(const key of ["overview","work","billing","documents","messages"])
  assert.match(js,new RegExp("id:'"+key+"'"));
 for(const id of ["c-steps","c-changes","c-inv","c-care","c-msg","c-note","c-activity","c-share","c-acc","c-env","c-rv","c-journal","c-docs","c-files"]){
  assert.ok(html.includes('id="'+id+'"'),'existing project component '+id+' retained');
  assert.ok(base.includes("'"+id+"'")||js.includes("'"+id+"'"),'component '+id+' kept in layout');
 }
 assert.match(js,/aria-selected/);
 assert.match(js,/aria-controls/);
 assert.match(js,/role','tabpanel'/);
 assert.match(js,/ArrowLeft/);
 assert.match(js,/ArrowRight/);
 assert.match(js,/document\.addEventListener\('dzoft:locale-change',translate\)/);
 assert.match(css,/project-focus-tabs/);
 assert.match(css,/@media\(max-width:700px\)/);
 assert.match(css,/project-focus-panel\[hidden\]\{display:none!important\}/);
 new vm.Script(js,{filename:'admin/project-workspace-tabs.js'});
});

test('quick actions open the existing forms without initiating payments, invoices or client messages',()=>{
 const js=read('admin/project-workspace-tabs.js');
 // 17 Nov 2026: they use the same addresses as the dashboard quick buttons; the form opens, nothing is submitted.
 assert.match(js,/\{payment:'billing\/pay',progress:'work\/publish',message:'messages\/c-msg'\}/);
 assert.match(js,/window\.dispatchEvent\(new HashChangeEvent\('hashchange'\)\)/);
 assert.doesNotMatch(js,/\.click\(\)|\.submit\(|requestSubmit/);
 assert.doesNotMatch(js,/\bsb\.(?:rpc|update|insert|remove|select|fn)\(|\bfetch\(/);
 assert.doesNotMatch(js,/localStorage|sessionStorage/);
});

test('new owner dashboard provides real client, quote, finance and case finder routes',()=>{
 const js=read('admin/dashboard-v3.js');
 const html=read('admin/index.html');
 const css=read('admin/dashboard-v3.css');
 assert.match(html,/dashboard-v3\.js\?v=(?:20261215-first|20261117-dash2|20261117-blue|20261117-onepage|20261118-newchoice|20261118-backup)/);
 assert.match(html,/dashboard-v3\.css\?v=(?:20270102-assistant|20261229-yltiles|20261219-yls|20261219-ylc|20261218-yl2|20261218-yl|20261217-form|20261215-first|20261117-dash2|20261117-blue|20261118-newchoice|20261118-onebutton)/);
 assert.match(html,/case-finder\.js/);
 assert.match(html,/id="sd-dashboard"/);
 assert.match(html,/id="sd-project-list"/);
 // 17 Nov 2026: the « Dossier sélectionné » panel and the « Raccourcis » block were removed (project tools live in the project).
 assert.doesNotMatch(html,/id="sd-project-select"|class="sd-shortcuts"/);
 assert.match(js,/location\.hash="#\/devis"/);
 assert.match(js,/"orange","finance"/,'the money tiles lead to billing');
 assert.match(js,/"Prêt à facturer","Ready to invoice"/);
 assert.match(js,/projectUrl/);
 assert.doesNotMatch(js,/\.rpc\(|\.update\(|\.insert\(|fetch\(|service_role|localStorage/);
 assert.match(css,/max-width:600px/);
 assert.match(read('admin/simplified-ui.js'),/workspace-trash-link/);
 new vm.Script(js,{filename:'admin/dashboard-v3.js'});
});

test('client portal is neither hidden nor modified by the admin-only redesign',()=>{
 const client=read('espace/index.html');
 assert.doesNotMatch(client,/project-workspace-tabs|workspace-home/);
 assert.match(client,/DzoftTracking\.client\(sb\)/);
});
