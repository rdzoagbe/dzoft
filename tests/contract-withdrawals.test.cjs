/* Legal fixes (23 Dec 2026): full address in the legal notice, online withdrawal (Code de la consommation L221-21, D221-5). */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const pages=dir=>fs.readdirSync(path.join(root,dir)).filter(f=>f.endsWith('.html')&&!/^cgv-|^google|^404/.test(f)).map(f=>path.join(dir,f));
test('every current page with a legal notice gives the full address; nothing half-filled is left',()=>{
 for(const p of [...pages('.'),...pages('en')]){
  const s=read(p);if(!/SIRET/.test(s))continue;
  assert.match(s,/89 avenue Carnot, 93140 Bondy/,p);assert.doesNotMatch(s,/DZOFT\)?, 93140 Bondy/,p);
  if(/<details id="mentions"/.test(s))assert.match(s,/(Directeur de la publication|Publication director)[\s\S]{0,260}GitHub, Inc\.[\s\S]{0,200}support\.github\.com\/contact/,p);
 }
});
test('the terms say that the online function exists and where it is, in French and English',()=>{
 const fr=read('cgv.html'),en=read('en/cgv.html');
 for(const [s,b,ok] of [[fr,'Renoncer au contrat ici','Confirmer la rétractation'],[en,'Withdraw from the contract here','Confirm the withdrawal']]){
  assert.match(s,/L221-21/);assert.match(s,/D221-5/);assert.match(s,/L221-19/);assert.ok(s.includes(b)&&s.includes(ok));assert.match(s,/espace\/#\/renoncer/);
 }
});
test('client area: button, declaration and confirmation use the words of the decree; the information comes before signing',()=>{
 const s=read('espace/index.html');
 assert.match(s,/'Renoncer au contrat ici'/);assert.match(s,/'Confirmer la rétractation'/);
 assert.match(s,/h \+= withdrawCard\(\)/);assert.match(s,/h \+= withdrawText\(q\)/);
 assert.match(s,/var tWithdraw = [^\n]*« Renoncer au contrat ici »/);
 assert.match(read('assets/change-requests.js'),/« Renoncer au contrat ici » reste affiché/);
});
test('the acknowledgement carries the declaration with its date and time, and never the secret link',()=>{
 const w=read('supabase/functions/process-notification-outbox/index.ts');
 const f=w.slice(w.indexOf('function withdrawalCopy'),w.indexOf('function eventCopyEn('));
 for(const x of ['contract_ref','signed_at','w.name','w.email','declared_at','second: "2-digit"','heure de Paris'])assert.ok(f.includes(x),x);
 assert.ok(w.indexOf('else if (!isOwner && withdrawal) link = PORTAL;')<w.indexOf('client.portal_token;'));
});
test('admin notice: refund date, early start, handled',()=>{
 global.window={};global.document={documentElement:{lang:'fr'}};
 delete require.cache[require.resolve('../admin/withdrawal-notice.js')];require('../admin/withdrawal-notice.js');
 const W=global.window.DzoftWithdrawals,row={id:'1',contract_ref:'D-1',name:'<b>X</b>',declared_at:'2026-12-23T17:05:00Z',early_start:true};
 const h=W.html([row]);assert.match(h,/6 janvier 2027/);assert.match(h,/18:05/);assert.match(h,/&lt;b&gt;X/);assert.match(h,/proportion/);
 assert.match(W.html([{...row,handled_at:'2026-12-24T10:00:00Z'}]),/Traitée le 24 décembre 2026/);
 delete global.window;delete global.document;
 const src=read('admin/withdrawal-notice.js');assert.deepEqual([...src.matchAll(/sb\.(insert|update|remove|rpc|fn)\(/g)].map(m=>m[1]),['update']);
});
