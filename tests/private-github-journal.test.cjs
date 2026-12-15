const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
class Node {
 constructor(tag){this.tag=tag;this.children=[];this._text='';this.className='';this.attributes={};}
 set textContent(t){this._text=String(t);this.children=[];}
 get textContent(){return this._text+this.children.map(c=>typeof c==='string'?c:c.textContent).join('');}
 append(...n){this.children.push(...n);}
 replaceChildren(...n){this._text='';this.children=n;}
 setAttribute(k,v){this.attributes[k]=v;}
 closest(){return null;}
}
function contextFor(query,commits,repo){
 const root=new Node('div'),calls=[];
 const ctx={
  window:{setInterval:()=>0,DzoftProjectData:repo?{Q:{id:'0f1e2d3c-4b5a-4697-8877-665544332211',github_repo:repo}}:undefined},
  CustomEvent:function(n){this.type=n;},
  document:{
   visibilityState:'visible',
   getElementById(id){return id==='jr-github-slot'?root:null;},
   createElement(tag){return new Node(tag);},
   addEventListener(){},dispatchEvent(){}
  },
  location:{search:query},
  URLSearchParams,Date,console,
  fetch(url,opts){calls.push({url,opts});return Promise.resolve({ok:true,json:()=>Promise.resolve(commits)});}
 };
 return {ctx,root,calls};
}
const commit=(sha,date,message)=>({sha,commit:{committer:{date},message,author:{name:'Claude',email:'private@example.com'}}});
test('Client activity updates automatically without copying AI metadata, commit subjects, code or session URLs',async()=>{
 const data=[
  commit('a'.repeat(40),'2026-11-13T15:10:00Z',
   'Admin portal: print-friendly venue QR code\n\nCo-Authored-By: Claude Fable <noreply@example.com>\nClaude-Session: https://claude.ai/code/session_secret'),
  commit('b'.repeat(40),'2026-11-13T15:10:01Z','Fix user login issue and internal API token leak'),
  commit('c'.repeat(40),'2026-11-12T12:00:00Z','Fix client mobile layout')
 ];
 const {ctx,root,calls}=contextFor('?q=0f1e2d3c-4b5a-4697-8877-665544332211',data,'example-owner/example-repo');
 vm.runInNewContext(read('admin/github-journal.js'),ctx,{filename:'admin/github-journal.js'});
 for(let i=0;i<5;i++)await new Promise(setImmediate);
 assert.equal(calls.length,1);
 assert.match(calls[0].url,/^https:\/\/api\.github\.com\/repos\/example-owner\/example-repo\/commits\?per_page=100$/);
 assert.equal(calls[0].opts.credentials,'omit');
 const visible=root.textContent;
 assert.match(visible,/Activité de développement/);
 assert.match(visible,/3/);
 assert.match(visible,/Administration/);
 assert.doesNotMatch(visible,/Co-Authored-By|Claude-Session|claude\.ai|Claude Fable|noreply@example|internal API token|leak|a{40}|b{40}|print-friendly|user login/i);
});
test('without a GitHub address on the project, nothing is read from GitHub',()=>{
 const {ctx,calls}=contextFor('?q=random-client-project',[]);
 vm.runInNewContext(read('admin/github-journal.js'),ctx);
 assert.equal(calls.length,0);
 const bad=contextFor('?q=x',[],'not a repo/../x');
 vm.runInNewContext(read('admin/github-journal.js'),bad.ctx);
 assert.equal(bad.calls.length,0);
});
test('no client project or repository is written in the journal code',()=>{
 const js=read('admin/github-journal.js');
 assert.doesNotMatch(js,new RegExp(['Project'+'Rodney','Pro'+'Rod','[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'].join('|'),'i'));
});
test('journal quick add and legacy notes remain local and private',()=>{
 const html=read('admin/suivi.html'),js=read('admin/github-journal.js');
 for(const id of ['jr-quick','jr-quick-text','jr-quick-date','jr-quick-type','jr-github-slot','jr-bulk','jr-copy','jr-edit','jr-filters','journal'])
  assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(html,/Q\.journal\.unshift\(\{ d:\$\('jr-quick-date'\)/);
 assert.match(html,/filtered\.slice\(0,8\)/);
 assert.match(html,/github-journal\.js\?v=/);
 assert.doesNotMatch(js,/\.rpc\(|sb\.update|sb\.insert|localStorage|sessionStorage|XMLHttpRequest|POST|PUT|PATCH|DELETE/);
 const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
 for(const m of scripts)if(m[1].trim())new vm.Script(m[1]);
});


test('automatic viewer passes only synthetic safe activity groups into the owner-controlled sync',async()=>{
 const date=new Date().toISOString().slice(0,10);
 const commitData=[
  commit('d'.repeat(40),date+'T12:00:00Z',
   'QR code printable poster\\n\\nCo-Authored-By: Claude <private@example.com>\\nClaude-Session: https://claude.ai/code/secret'),
  commit('e'.repeat(40),date+'T12:30:00Z','Mobile layout update')
 ];
 const {ctx,root,calls}=contextFor('?q=0f1e2d3c-4b5a-4697-8877-665544332211',commitData,'example-owner/example-repo');
 let received=null;
 ctx.window.DzoftWorkItems={syncFromGithub(groups){
  received=groups;return Promise.resolve({added:2,checked:2});
 }};
 vm.runInNewContext(read('admin/github-journal.js'),ctx);
 for(let i=0;i<6;i++)await new Promise(setImmediate);
 assert.equal(calls.length,1);
 assert.ok(Array.isArray(received));
 assert.ok(received.length>=1);
 assert.match(root.textContent,/ajoutées? au résumé de la semaine/);
 assert.doesNotMatch(JSON.stringify(received),/Claude|Co.Authored|claude.ai|private@example|session|QR code printable|Mobile layout update|[de]{40}/i);
 assert.equal(received.reduce((n,r)=>n+Object.keys(r.groups).length,0)>=2,true);
});
