// Phase 4 collaboration: pure logic + wiring + migration shape.
// The capability matrix exists twice (assets/collaboration.js and the SQL
// migration); these tests keep them identical.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const C=require(path.join(root,'assets/collaboration.js'));
const sql=fs.readFileSync(path.join(root,'supabase/migrations/20261229200000_collaboration.sql'),'utf8');
const owner={role:'owner',scope:'all',status:'active'};
const pm={role:'pm',scope:'all',status:'active'};
const pmAssigned={role:'pm',scope:'assigned',status:'active'};
const viewer={role:'viewer',scope:'assigned',status:'active'};

test('flag is off by default, ?collab=1 on, ?collab=0 wins over stored',()=>{
 assert.equal(C.flagEnabled('',''),false);
 assert.equal(C.flagEnabled('?collab=1',''),true);
 assert.equal(C.flagEnabled('?collab=0','1'),false);
 assert.equal(C.flagEnabled('','1'),true);
});
test('owner can do everything, pm day-to-day only, viewer read+comment',()=>{
 assert.ok(C.can(owner,'team.invite'));
 assert.ok(C.can(pm,'quote.send'));assert.ok(C.can(pm,'assign'));
 assert.ok(!C.can(pm,'team.invite'));assert.ok(!C.can(pm,'finance.record'));
 assert.ok(C.can(viewer,'dossier.read',{assignedToMe:true}));
 assert.ok(!C.can(viewer,'quote.edit',{assignedToMe:true}));
 assert.ok(!C.can(viewer,'message.send',{assignedToMe:true}));
});
test('assigned scope blocks unassigned dossiers, revoked/pending get nothing',()=>{
 assert.ok(!C.can(pmAssigned,'dossier.read',{assignedToMe:false}));
 assert.ok(C.can(pmAssigned,'dossier.read',{assignedToMe:true}));
 assert.ok(!C.can({role:'pm',status:'revoked'},'dossier.read'));
 assert.ok(!C.can(null,'dossier.read'));
 assert.ok(!C.can({role:'admin',status:'active'},'dossier.read'));
});
test('sensitive actions need a fresh step-up, daily work does not',()=>{
 assert.ok(C.needsStepUp('team.revoke'));assert.ok(C.needsStepUp('finance.correct'));
 assert.ok(!C.needsStepUp('quote.send'));
 const now=new Date('2026-12-29T12:00:00Z');
 assert.ok(C.canSensitive(owner,'team.invite',{},'2026-12-29T11:55:00Z',now));
 assert.ok(!C.canSensitive(owner,'team.invite',{},'2026-12-29T11:30:00Z',now));
 assert.ok(!C.canSensitive(owner,'team.invite',{},null,now));
 assert.ok(C.canSensitive(pm,'quote.send',{},null,now));
});
test('invite validation: no owner invites, viewer defaults to assigned',()=>{
 assert.equal(C.validateInvite({email:'a@b.fr',role:'owner'}).ok,false);
 assert.equal(C.validateInvite({email:'nope',role:'pm'}).ok,false);
 const v=C.validateInvite({email:' A@B.fr ',role:'viewer'});
 assert.ok(v.ok);assert.equal(v.invite.email,'a@b.fr');
 assert.equal(v.invite.scope,'assigned');assert.equal(v.invite.expiresInDays,7);
 assert.equal(C.validateInvite({email:'a@b.fr',role:'pm'}).invite.scope,'all');
});
test('invite state: pending, expired, accepted, revoked',()=>{
 const now=new Date('2026-12-29T12:00:00Z');
 assert.equal(C.inviteState({expires_at:'2027-01-05T00:00:00Z'},now),'pending');
 assert.equal(C.inviteState({expires_at:'2026-12-20T00:00:00Z'},now),'expired');
 assert.equal(C.inviteState({accepted_at:'2026-12-29T00:00:00Z'},now),'accepted');
 assert.equal(C.inviteState({revoked_at:'2026-12-29T00:00:00Z'},now),'revoked');
});
test('queue filter: mine + unassigned by default, counts add up',()=>{
 const items=[{assignee_id:'me'},{assignee_id:'other'},{}];
 assert.equal(C.filterQueue(items,'me').length,2);
 assert.equal(C.filterQueue(items,'me','mine').length,1);
 assert.equal(C.filterQueue(items,'me','unassigned').length,1);
 assert.equal(C.filterQueue(items,'me','all').length,3);
 assert.deepEqual(C.queueCounts(items,'me'),{all:3,mine:1,unassigned:1,others:1});
});
test('comments default internal, plain text capped, subject required',()=>{
 const ok=C.validateComment({subjectType:'client',subjectId:'x',body:' vu '});
 assert.ok(ok.ok);assert.equal(ok.comment.visibility,'internal');
 assert.equal(C.validateComment({subjectType:'client',subjectId:'x',body:' '}).ok,false);
 assert.equal(C.validateComment({body:'hi'}).ok,false);
 assert.equal(C.validateComment({subjectType:'client',subjectId:'x',
  body:'a'.repeat(4001)}).ok,false);
});
test('activity lines FR/EN',()=>{
 assert.match(C.activityLine({actor_name:'Sam',kind:'assigned',detail:'Devis 12'},'fr'),
  /Sam a assigné · Devis 12/);
 assert.match(C.activityLine({actor_name:'Sam',kind:'commented'},'en'),/Sam commented/);
});
test('SQL mirrors the JS capability matrix and step-up list',()=>{
 for(const role of ['pm','viewer'])
  for(const cap of C.CAPS[role])assert.ok(sql.includes("'"+cap+"'"),role+' '+cap+' in SQL');
 for(const a of C.STEP_UP)assert.ok(sql.includes("'"+a+"'"),a+' in SQL');
});
test('migration is additive and grants a second person nothing by itself',()=>{
 assert.doesNotMatch(sql,/\b(drop table|alter table public\.(quotes|clients|leads)|delete from)\b/i);
 assert.match(sql,/create table if not exists public\.team_members/);
 assert.match(sql,/token_hash text not null unique/);
 assert.match(sql,/role in \('pm','viewer'\)/);
 // activity_log append-only: no update/delete policy
 assert.doesNotMatch(sql,/create policy[^;]*on public\.activity_log[^;]*for (update|delete)/i);
});
test('SQL member reads are subject-scoped, not capability-only',()=>{
 assert.match(sql,/create or replace function public\.team_scope_allows/);
 assert.match(sql,/a\.member_id = m\.id/);
 // assignments, comments and activity reads all gate on the subject
 for(const pol of ['assignments_member_read','comments_member_read','activity_owner_read']){
  const m=sql.match(new RegExp('create policy '+pol+'[\\s\\S]*?;'));
  assert.ok(m,pol+' exists');
  assert.match(m[0],/team_scope_allows\(subject_type, subject_id\)/,pol+' scoped');
 }
 const append=sql.match(/create policy activity_append[\s\S]*?;/);
 assert.match(append[0],/team_scope_allows\(subject_type, subject_id\)/);
});
test('queue filter really narrows Aujourd’hui rows; controls survive re-renders',()=>{
 const ui=fs.readFileSync(path.join(root,'admin/collaboration.js'),'utf8');
 const dossier=fs.readFileSync(path.join(root,'admin/dossier-brandkit.js'),'utf8');
 assert.match(ui,/DzoftCollabQueueFilter=function\(items\)\{\s*return C\.filterQueue\(items,[^,]+,state\.queueMode\);/);
 assert.match(dossier,/DzoftCollabQueueFilter\(items\)/);
 assert.match(ui,/applyQueue\(\)/);
 // every dossier render announces itself; collaboration restores + draft
 assert.match(dossier,/dispatchEvent\(new Event\('dzoft:dossier-rendered'\)\)/);
 assert.match(ui,/addEventListener\('dzoft:dossier-rendered'/);
 assert.match(ui,/captureDraft/);
 assert.match(ui,/draft\.subjectId===clientId\?draft\.body/);
});
test('UI is flag-gated, labelled preview, wired after the dossier',()=>{
 const ui=fs.readFileSync(path.join(root,'admin/collaboration.js'),'utf8');
 assert.match(ui,/flagEnabled/);
 assert.match(ui,/rien n’est envoyé ni enregistré/);
 assert.doesNotMatch(ui,/fetch\(|XMLHttpRequest|supabase/i);
 const index=fs.readFileSync(path.join(root,'admin/index.html'),'utf8');
 assert.ok(index.indexOf('collaboration.js')>index.indexOf('dossier-brandkit.js'));
 assert.ok(index.includes('../assets/collaboration.js'));
});
