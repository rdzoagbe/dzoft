'use strict';
/* Owner notifications (15 Dec 2026): Web Push to the installed admin app when a client acts. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const page=read('admin/owner-push.js'),sw=read('admin/sw.js'),fn=read('supabase/functions/owner-push/index.ts'),
  sql=read('supabase/migrations/20261215160000_owner_push.sql'),html=read('admin/index.html');

test('Paramètres has a Notifications section loading owner-push.js',()=>{
  new vm.Script(page);new vm.Script(sw);
  assert.match(html,/id="settings-push"/);
  assert.match(html,/<script src="owner-push\.js\?v=[^"]+"><\/script>/);
});
test('the permission question comes straight from the tap; nothing secret in the page',()=>{
  assert.match(page,/if\(e\.target\.closest\('\[data-push-on\]'\)\)\{\n  busy=true;note='';render\(\);\n  \/\/ The permission question comes first/);
  assert.match(page,/pushManager\.subscribe\(\{userVisibleOnly:true,applicationServerKey:keyBytes\(key\)\}\)/);
  assert.doesNotMatch(page,/private_key|privateKey|localStorage|sessionStorage/);
  assert.match(page,/Sur iPhone, les notifications ne marchent que dans l’app installée/);
});
test('the key pair is created and kept on the server, never in Git',()=>{
  assert.match(fn,/webpush\.generateVAPIDKeys\(\)/);
  assert.match(fn,/owner_push_save_keys/);
  assert.doesNotMatch(fn,/BEGIN PRIVATE KEY|VAPID_PRIVATE_KEY\s*=\s*["']/);
  assert.match(sql,/create table if not exists private\.owner_push_keys/);
  assert.match(sql,/revoke all on private\.owner_push_keys, private\.owner_push_subscriptions, private\.owner_push_queue from public, anon, authenticated/);
});
test('only the owner (second factor) manages devices; only the database delivers',()=>{
  assert.match(fn,/me\.app_metadata\?\.dzoft_owner !== true/);
  assert.match(fn,/c\.aal !== "aal2" \|\| !recentSecondFactor\(c\)/);
  assert.match(fn,/if \(fromDatabase !== \(action === "deliver"\)\) return json\(\{ error: "forbidden" \}, 403\);/);
  assert.match(fn,/verify_owner_push_token/);
});
test('the notification names the client by first name only, never a message text or an amount',()=>{
  assert.match(sql,/who \|\| ' vous a écrit\.'/);
  assert.match(sql,/split_part\(btrim\(c\.nom\), ' ', 1\)/);
  assert.doesNotMatch(sql,/new\.body|new\.summary|amount|montant/);
  assert.match(fn,/body: item\.body, url: safeUrl\(item\.url\)/); // the text comes only from the database rows above
});
test('the owner’s own actions are not announced; a notification never blocks the client',()=>{
  assert.match(sql,/if new\.author is distinct from 'client' then return null; end if;/);
  assert.match(sql,/else return null; -- the owner's own actions/);
  assert.match(sql,/exception when others then\n  -- A notification must never block what the client is doing\./);
});
test('a notification only opens a page of the admin app',()=>{
  assert.match(sql,/url text not null check \(url ~ '\^\(index\|suivi\)\\\.html'/);
  assert.match(fn,/export const safeUrl = \(url: string\) => \/\^\(index\|suivi\)\\\.html/);
  assert.match(sw,/d\.url\.indexOf\(self\.registration\.scope\)===0/);
  assert.doesNotMatch(sw,/caches\.put|c\.put\(|localStorage/);
});
test('never in the client area',()=>{
  for(const f of ['espace/index.html','assets/project-tracking.js'])assert.doesNotMatch(read(f),/owner-push|DzoftOwnerPush/,f);
});
