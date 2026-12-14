// Stage 4 of the simpler project page: « Informations à inclure » prepares a draft in the reply box.
const test=require('node:test');
const assert=require('node:assert');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const js=read('admin/message-draft.js');

function load(project,summary,lang){
  const nodes={},mk=id=>nodes[id]||(nodes[id]={id,value:'',hidden:false,innerHTML:'',dataset:{},addEventListener(){},insertAdjacentElement(){},focus(){}});
  const ctx={window:{DzoftProjectData:project,DzoftProjectSummary:summary},Intl,
    document:{documentElement:{lang:lang||'fr'},getElementById:id=>(id==='c-msg'||id==='reply')?mk(id):null,createElement:()=>mk('md-box'),addEventListener(){}},
    confirm:()=>true,alert(){}};
  ctx.window.window=ctx.window;vm.createContext(ctx);vm.runInContext(js,ctx);
  return {api:ctx.window.DzoftMessageDraft,reply:nodes.reply};
}
const summary={
  openInvoices:()=>[{id:'a',num:'F-2026-0003',left:700,reported:false},{id:'b',num:'F-2026-0004',left:50,reported:true}],
  changes:()=>[{id:'c1',status:'proposed',sent_at:'2026-12-01',proposal_number:'D-1-C1',extra_price:100},{id:'c2',status:'proposed',sent_at:null,proposal_number:'D-1-C2',extra_price:40}]
};
const project=lang=>({Q:{accepted_at:'2026-11-01',steps:[{t:'Maquettes',done:true},{t:'Version de test',ask:true}],docs:[{n:'Guide de test',u:'https://example.invalid/g'},{n:'Sans lien',u:''},{n:'Lien non sûr',u:'http://example.invalid/x'}]},C:{nom:'Camille Durand',lang}});

test('only what the client can act on is offered',()=>{
  const {api}=load(project('fr'),summary);
  const ids=api.items().map(x=>x.id);
  assert.strictEqual(ids.join(','),'inv-a,step-1,chg-c1,doc-0');
  // not offered: an invoice the client reported as paid, a step already done, a draft extra the client cannot see
  assert.ok(!ids.includes('inv-b')&&!ids.includes('step-0')&&!ids.includes('chg-c2'));
  // nor a document the client space would not show (no https:// link)
  assert.ok(!ids.includes('doc-1')&&!ids.includes('doc-2'));
});

test('the draft is written in the client’s language and stays factual',()=>{
  const fr=load(project('fr'),summary).api;
  const text=fr.compose(fr.items());
  assert.match(text,/^Bonjour Camille,\n/);
  assert.match(text,/La facture F-2026-0003 de 700,00\s€ est à régler\./);
  assert.match(text,/L’étape « Version de test » attend votre validation/);
  assert.match(text,/Le supplément D-1-C1 \(100,00\s€\) attend votre signature.*Rien n’est commencé sans votre accord\./);
  assert.match(text,/Bien cordialement,\nRoland · DZOFT$/);
  assert.doesNotMatch(text,/reçu|payé|validé par/i);
  const en=load(project('en'),summary).api;
  const english=en.compose(en.items());
  assert.match(english,/^Hello Camille,\n/);
  assert.match(english,/Invoice F-2026-0003 for €700\.00 is due\./);
  assert.match(english,/Kind regards,\nRoland · DZOFT$/);
  assert.ok(text.length<=2000&&english.length<=2000);
});

test('nothing is sent or saved by the draft',()=>{
  assert.doesNotMatch(js,/\.rpc\(|\.insert\(|\.update\(|\.fn\(|fetch\(|localStorage|sessionStorage|b-reply/);
  assert.match(js,/rien ne part avant « Envoyer la réponse »/);
  assert.match(js,/if\(reply\.value\.trim\(\)&&!confirm\(tr\('Remplacer le texte déjà écrit par ce brouillon \?'/);
});

test('the page loads it after the summary',()=>{
  const html=read('admin/suivi.html');
  assert.ok(html.indexOf('message-draft.js')>html.indexOf('project-summary.js'));
  assert.match(read('admin/project-summary.js'),/openInvoices:function\(\)\{return state\.quote&&state\.tracking\?openInvoices\(\)\.map/);
});
