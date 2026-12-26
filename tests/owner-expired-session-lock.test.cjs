'use strict';
// 26 Dec 2026: no authenticator code. A live session keeps the workspace
// visible; a gone session hides private data and returns to sign-in.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const admin=fs.readFileSync(path.join(root,'admin/index.html'),'utf8');
function section(src,start,stop){
 const a=src.indexOf(start),b=src.indexOf(stop,a+start.length);
 assert.ok(a>=0&&b>a,'Missing auth guard snippet: '+start);
 return src.slice(a,b);
}
const adminGuard=section(admin,'  function hideOwnerForRecheck(){','  /* ---------------- data ---------------- */');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){
 let resolve,reject;
 const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});
 return {promise,resolve,reject};
}
function ownerHarness(options={}){
 const app={hidden:false},auth={hidden:true},who={textContent:''};
 const modals=[{hidden:false},{hidden:false}],events={};
 const user=options.me||deferred(),owner=options.owner||deferred();
 const messages=[],calls={me:0,isOwner:0,notify:0};
 const sb={
  session:()=>options.session===false?null:{user:{id:'synthetic-owner'}},
  me:()=>{calls.me++;return user.promise;},
  rpc:(name)=>{if(name==='register_notification_owner'){calls.notify++;return Promise.resolve(null);}assert.equal(name,'is_owner');calls.isOwner++;return owner.promise;},
  fn:(name)=>{assert.equal(name,'process-notification-outbox');calls.notify++;return Promise.resolve(null);},
  signOut:()=>Promise.resolve()
 };
 const sandbox={
  sb,$:key=>({app,auth,who}[key]||{hidden:true}),
  document:{hidden:!!options.documentHidden,
   querySelectorAll:()=>modals,
   addEventListener:(name,fn)=>events['document:'+name]=fn
  },
  window:{addEventListener:(name,fn)=>events['window:'+name]=fn},
  setInterval:(fn)=>events.interval=fn,
  showForm:(id,msg)=>messages.push({id,msg}),startPending:false,activeOwnerId:'synthetic-owner',
  loadGeneration:4,loadReady:true,
  returnAfterAuth:()=>false,
  loadAll(){},loadSettings(){},renderMfa(){},renderDevicePasskeys(){},fromHash(){},maybePasskeyPrompt(){},
  location:{reload(){}},Promise
 };
 vm.createContext(sandbox);
 vm.runInContext(adminGuard+';globalThis.__check=checkMfaExpiry;',sandbox);
 return {sandbox,app,auth,modals,events,user,owner,messages,calls,sb};
}
test('live session leaves visible workspace unchanged (no code window)',()=>{
 const x=ownerHarness();
 x.sandbox.__check();
 assert.equal(x.app.hidden,false);
 assert.equal(x.auth.hidden,true);
 assert.equal(x.calls.me,0);
 assert.equal(x.sandbox.loadGeneration,4);
});
test('gone session immediately hides financial app and modals before async identity lookup',()=>{
 const x=ownerHarness({session:false});
 x.events['window:focus']();
 assert.equal(x.app.hidden,true);
 assert.equal(x.auth.hidden,false);
 assert.ok(x.modals.every(modal=>modal.hidden));
 assert.equal(x.sandbox.activeOwnerId,null);
 assert.equal(x.sandbox.loadGeneration,5);
 assert.equal(x.sandbox.loadReady,false);
 assert.equal(x.calls.me,1);
 assert.match(x.messages[0].msg,/session a expiré/);
});
test('auth lookup failure keeps private UI shielded and offers retryable login',async()=>{
 const x=ownerHarness({session:false});
 x.sandbox.__check();
 x.user.reject(new Error('offline synthetic'));
 await tick();
 assert.equal(x.app.hidden,true);
 assert.equal(x.auth.hidden,false);
 assert.equal(x.sandbox.startPending,false);
 assert.equal(x.sandbox.activeOwnerId,null);
 assert.match(x.messages.at(-1).msg,/Session non vérifiable/);
});
test('non-owner denial while server signout is pending never exposes previous owner data',async()=>{
 const x=ownerHarness({session:false});
 x.sandbox.__check();
 x.user.resolve({id:'non-owner',app_metadata:{dzoft_owner:false},factors:[]});
 await tick();
 assert.equal(x.calls.isOwner,1);
 x.owner.resolve(false);
 await tick();
 assert.equal(x.app.hidden,true);
 assert.equal(x.auth.hidden,false);
 assert.equal(x.sandbox.activeOwnerId,null);
});
test('owner with a verified factor is not asked for a code (26 Dec 2026)',async()=>{
 const x=ownerHarness({session:false});
 x.sandbox.__check();
 x.user.resolve({id:'synthetic-owner',app_metadata:{dzoft_owner:true},factors:[{factor_type:'totp',status:'verified',id:'fake-factor'}]});
 await tick();
 assert.equal(x.calls.isOwner,1,'server owner check runs directly, no code first');
 x.owner.resolve(true);
 await tick();
 assert.equal(x.app.hidden,false);
 assert.equal(x.auth.hidden,true);
 assert.equal(x.calls.notify,2,'post-login notification calls mocked separately');
});
test('return target goes straight to the private page',()=>{
 const source=section(admin,'  function safeReturnTarget(){','  function showForm(');
 function check(url){
  const redirects=[];
  const context={URLSearchParams,location:{search:url,replace:v=>redirects.push(v)}};
  vm.createContext(context);
  vm.runInContext(source+';globalThis.__return=returnAfterAuth;',context);
  return {moved:context.__return(),redirects};
 }
 const target='?return='+encodeURIComponent('suivi.html?q=synthetic-quote');
 assert.deepEqual(check(target),{moved:true,redirects:['./suivi.html?q=synthetic-quote']});
 assert.deepEqual(check(''),{moved:false,redirects:[]});
});
function auxiliaryGuard(page,hasSession){
 const txt=fs.readFileSync(path.join(root,page),'utf8');
 const snippet=section(txt,'  function checkMfaExpiry(){','  if (checkMfaExpiry()) return;');
 const redirects=[];
 const document={documentElement:{style:{visibility:'visible'}}};
 const context={
  sb:{session:()=>hasSession?{user:{id:'synthetic-owner'}}:null},
  document,location:{
   pathname:'/dzoft/admin/'+page.split('/').pop(),
   search:'?q=synthetic-quote',hash:'#paiements',
   replace:url=>redirects.push(url)
  },
  encodeURIComponent
 };
 vm.createContext(context);
 vm.runInContext(snippet+';globalThis.__check=checkMfaExpiry;',context);
 const result=context.__check();
 return {result,redirects,source:txt,visibility:document.documentElement.style.visibility};
}
for(const page of ['admin/suivi.html','admin/devis.html']){
 test(page+' redirects when the session is gone, hiding private content first',()=>{
  const x=auxiliaryGuard(page,false);
  assert.equal(x.result,true);
  assert.equal(x.redirects.length,1);
  assert.equal(x.visibility,'hidden');
  assert.ok(x.redirects[0].startsWith('./?return='));
  assert.ok(decodeURIComponent(x.redirects[0].split('?return=')[1]).includes(page.split('/').pop()));
 });
 test(page+' keeps a live session without any code check',()=>{
  const okay=auxiliaryGuard(page,true);
  assert.equal(okay.result,false);
  assert.equal(okay.redirects.length,0);
  assert.equal(okay.visibility,'visible');
  assert.match(okay.source,/window\.addEventListener\('focus', checkMfaExpiry\)/);
  assert.doesNotMatch(okay.source,/MFA_WINDOW|mfaFresh/);
 });
}
