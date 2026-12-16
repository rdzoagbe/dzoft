// « Prévenir aussi par WhatsApp » (16 Dec 2026): after an update or a recorded payment e-mail, the same news is written
// for WhatsApp in the client's language, with the link to their project page; it only opens WhatsApp.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const load=()=>{const win={};vm.runInNewContext(read('admin/client-whatsapp.js'),{window:win,document:{addEventListener(){},documentElement:{lang:'fr'}}});return win.DzoftClientWhatsApp;};
test('the message is short, in the client language, with the right link',()=>{
  const W=load(),q={id:'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',numero:'D-1'};
  const account={nom:'Alex Martin',user_id:'u1',lang:'fr'},token={nom:'Sam',portal_token:'11111111-2222-4333-8444-555555555555',lang:'en'};
  const fr=W.message('update',account,q);
  assert.match(fr,/^Bonjour Alex, il y a du nouveau sur votre projet D-1\./);
  assert.ok(fr.includes('https://rdzoagbe.github.io/dzoft/espace/?projet=aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'));
  const en=W.message('payment',token,q,{amount:350});
  assert.match(en,/^Hello Sam, I have received your payment of €?350\.00\s?€? for project D-1\./);
  assert.ok(en.includes('espace/#11111111-2222-4333-8444-555555555555'));
  assert.doesNotMatch(W.message('payment',account,q),/ de  /);
});
test('the phone comes from the client record, then a contact that is only a number',()=>{
  const W=load();
  assert.equal(W.phoneOf({phone:'+33 6 98 76 54 32',contact:'a@b.fr'}),'+33 6 98 76 54 32');
  assert.equal(W.phoneOf({contact:'06 12 34 56 78'}),'06 12 34 56 78');
  assert.equal(W.phoneOf({contact:'a@b.fr'}),'');
  assert.equal(W.digits('06 12 34 56 78'),'33612345678');
});
test('the bar is offered only after an e-mail to the client, and sends nothing itself',()=>{
  const tr=read('assets/project-tracking.js'),js=read('admin/client-whatsapp.js'),s=read('admin/suivi.html');
  assert.match(tr,/if\(payload\.p_notify\)\{notify\(sb\);told\('payment',payload\.p_amount\);\}/);
  assert.match(tr,/if\(shouldNotify\)\{notify\(sb\);told\('payment'\);\}/);
  assert.match(tr,/notify\(sb\);told\('update'\);setTimeout\(reload,1200\);/);
  assert.match(s,/<script src="client-whatsapp\.js\?v=20261216"><\/script>/);
  assert.doesNotMatch(js,/sb\.rpc|sb\.insert|fetch\(/);
  assert.match(js,/global\.open\('https:\/\/wa\.me\/'\+n\+'\?text='/);
});
