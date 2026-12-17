// Deliverables (17 Dec 2026): preview at once, final file only once the chosen invoice is paid, private storage paths.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('the database keeps files private and tells the client area only what it may know',()=>{
  const m=read('supabase/migrations/20261217100000_deliverables.sql');
  assert.match(m,/add column if not exists deliverables jsonb not null default '\[\]'::jsonb/);
  assert.match(m,/starts with "u\/livrables\/"/);
  assert.match(m,/'deliverables', private\.client_deliverables\(q\.id\)/);
  const cd=m.slice(m.indexOf('function private.client_deliverables'),m.indexOf('revoke all on function private.client_deliverables'));
  assert.doesNotMatch(cd,/'preview', d->>'preview'|'final', d->>'final'/,'no storage path for the client');
  assert.match(m,/revoke all on function private\.invoice_settled\(uuid, text\) from public, anon, authenticated/);
  assert.match(m,/allowed_mime_types[\s\S]*'video\/mp4'/);assert.match(m,/file_size_limit = 52428800/);
});
test('the Edge function checks the caller, the project and the payment before signing a link',()=>{
  const f=read('supabase/functions/deliverable-link/index.ts');
  assert.match(f,/\.eq\("portal_token", b\.token\)\.is\("user_id", null\)/);
  assert.match(f,/q\.client_id !== clientId \|\| !q\.shared/);
  assert.match(f,/!path\.startsWith\("u\/livrables\/"\) \|\| path\.includes\("\.\."\)/);
  assert.match(f,/b\.kind === "final" && !owner && d\.inv[\s\S]*settled\(/);
  assert.match(f,/locked: true \}, 402/);
});
test('the client area only asks the server, and the admin card stores files under u/livrables',()=>{
  const c=read('espace/index.html'),a=read('admin/deliverables.js');
  assert.match(c,/sb\.fnAny\('deliverable-link', \{ quote_id: q, id: id, kind: kind, token: token \|\| undefined/);
  assert.match(c,/h \+= deliverablesBlock\(q\);\n      h \+= officialDocs\(q\);/);
  assert.match(a,/base='u\/livrables\/'\+d\.QID\+'\/'\+id/);
  assert.match(a,/if\(f\.size>MAX\)/);
  assert.match(read('admin/suivi.html'),/<script src="deliverables\.js\?v=20261217" defer><\/script>/);
  assert.match(read('admin/sb.js'),/fnAny: function \(name, body\)/);
});
