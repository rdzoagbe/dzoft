// Client details typed once, filled in everywhere (16 Dec 2026, Roland's request): the phone has its own field on the
// client record and on quote requests, and every WhatsApp box reads it; a number typed once is kept on the record.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('the database has a checked phone on clients and requests, and the client area shows it',()=>{
  const m=read('supabase/migrations/20261216090000_client_phone.sql');
  assert.match(m,/alter table public\.clients add column if not exists phone text/);
  assert.match(m,/alter table public\.leads add column if not exists phone text/);
  assert.match(m,/clients_phone_format/);assert.match(m,/leads_phone_format/);
  assert.match(m,/'phone', coalesce\(nullif\(btrim\(c\.phone\), ''\)/);
  assert.match(m,/insert into public\.clients \(nom, entreprise, contact, email, phone, user_id\)/);
});
test('the admin client record edits, prints and exports the phone; a request passes it on',()=>{
  const a=read('admin/index.html');
  assert.match(a,/<label for="mc-phone">Téléphone \(WhatsApp\)<\/label><input id="mc-phone" type="tel"/);
  assert.match(a,/phone: \$\('mc-phone'\)\.value\.trim\(\)/);
  assert.match(a,/phone: leadPhone\(l\)/);
  assert.match(a,/'Contact', 'Téléphone', 'Adresse'/);
  assert.match(a,/function leadPhone\(l\)/);
});
test('every WhatsApp box of the project page reads the client phone and remembers a typed one',()=>{
  const s=read('admin/suivi.html');
  assert.match(s,/function clientPhone\(\)\{ return \(C && \(C\.phone \|\| ''\)\.trim\(\)\)/);
  assert.match(s,/phone=waNumber\(clientPhone\(\)\)/);
  assert.match(s,/clientPhone:clientPhone\(\),onPhone:rememberPhone/);
  assert.doesNotMatch(s,/waNumber\(C&&C\.contact\)/);
  assert.match(s,/if \(!C \|\| \(C\.phone \|\| ''\)\.trim\(\) \|\| !waNumber\(v\)\) return;/);
  assert.match(read('assets/change-requests.js'),/if\(typeof opt\.onPhone==='function'\)opt\.onPhone\(q\('\[data-share-phone\]'\)\.value\)/);
  const f=read('supabase/functions/payment-reminder/index.ts');
  assert.match(f,/select\("id,nom,email,contact,phone,user_id,lang"\)/);
  assert.match(f,/phone:phone\(c\.phone\) \|\| phone\(c\.contact\)/);
  assert.match(f,/phone\(b\.phone \|\| c\.phone \|\| c\.contact\)/);
  assert.match(f,/if \(!String\(c\.phone \|\| ""\)\.trim\(\) && phone\(typedPhone\)/);
});
test('the quote request form asks for an optional phone, in French and English, sent only when it is a number',()=>{
  for(const [f,label,line] of [['devis.html','Votre téléphone (facultatif)','Téléphone : '],['en/quote.html','Your phone (optional)','Phone: ']]){
    const t=read(f);
    assert.ok(t.includes('<label for="phone">'+label+'</label>'),f);
    assert.match(t,/<input id="phone" name="phone" type="tel"/);
    assert.ok(t.includes("if (/^\\+?[0-9][0-9 ().-]{5,38}$/.test(tel)) row.phone = tel;"),f);
    assert.ok(t.includes("L.push('"+line+"' + d.get('phone').trim())"),f);
  }
  assert.match(read('admin/devis.html'),/'téléphone':'phone'/);
});
