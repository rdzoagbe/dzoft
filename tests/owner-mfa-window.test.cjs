// 26 Dec 2026 (Roland's choice): no authenticator code at admin sign-in.
// Email magic link or password only; is_owner() is the owner marker alone.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('no code gate in pages, shared client, edge functions or database',()=>{
 for(const page of ['admin/index.html','admin/suivi.html','admin/devis.html']){
  assert.doesNotMatch(read(page),/MFA_WINDOW/,page);
  assert.doesNotMatch(read(page),/mfaFresh/,page);
 }
 assert.doesNotMatch(read('admin/sb.js'),/mfaFresh\(7 \* 24/);
 for(const fn of ['notify-client','owner-push','yourloyalty-summary','process-notification-outbox']){
  const src=read('supabase/functions/'+fn+'/index.ts');
  assert.doesNotMatch(src,/aal2|second_factor_required|hasRecentTotp|recentSecondFactor/,fn);
 }
 const mig=read('supabase/migrations/20261226120000_owner_no_authenticator_code.sql');
 assert.match(mig,/dzoft_owner/);
 assert.doesNotMatch(mig,/aal2|mfa_factors|interval '7 days'/);
 const schema=read('supabase/schema.sql');
 const isOwner=schema.slice(schema.indexOf('create or replace function public.is_owner()'));
 assert.doesNotMatch(isOwner.slice(0,isOwner.indexOf('$function$;')),/aal2|mfa_factors/);
});
test('decision and risk are documented',()=>{
 const doc=read('docs/admin-sign-in.md');
 assert.match(doc,/inbox is now the master key/i);
 assert.match(doc,/Rollback/);
});
