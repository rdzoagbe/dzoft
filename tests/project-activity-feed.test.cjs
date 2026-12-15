'use strict';
/* « Fil du projet » (15 Dec 2026, step 1 of docs/activity-feed-plan.md): one private, read-only timeline on the
   project page. It never saves or sends anything and never reaches the client area. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const feed=read('admin/project-activity.js'),suivi=read('admin/suivi.html');
test('loaded on the project page, after the follow-ups, in Travaux et demandes',()=>{
  new vm.Script(feed);
  assert.match(suivi,/<script src="project-activity\.js\?v=[^"]+" defer><\/script>/);
  assert.match(feed,/document\.getElementById\('project-panel-work'\)/);
  assert.match(feed,/document\.getElementById\('pf-follow'\)/);
});
test('read-only: no write, no call to the server, nothing stored',()=>{
  assert.doesNotMatch(feed,/\b(?:sb|RDsb)\.|\.rpc\(|\.insert\(|\.update\(|\.remove\(|fetch\(|localStorage|sessionStorage/);
});
test('sources: events, messages, payments received, private journal — from data the page already loaded',()=>{
  assert.match(suivi,/window\.DzoftProjectData = \{ Q: Q, C: C, sb: sb, QID: QID, events: events, msgs: msgs, outbox: outbox, TRK: TRK(?:, sent: sent)? \};/);
  assert.match(suivi,/document\.dispatchEvent\(new CustomEvent\('dzoft:project-data'\)\)/);
  for(const s of ['d.events','d.outbox','d.msgs','trk.receipts','q.journal'])assert.ok(feed.includes(s),s);
  // « Client informé » only for an e-mail really sent to the client, never the owner's copy.
  assert.match(feed,/j\.event_id===ev\.id&&j\.recipient_role!=='owner'&&j\.status==='sent'/);
});
test('never shown in the client area',()=>{
  for(const f of ['espace/index.html','assets/project-tracking.js','assets/change-requests.js'])assert.doesNotMatch(read(f),/project-activity|DzoftProjectActivity|pa-feed/,f);
});
test('text typed by people is never rewritten by the page translator',()=>{
  assert.match(feed,/'<span'\+\(x\.raw\?' data-no-translate':''\)\+'>'/);
  assert.match(feed,/<b data-no-translate>'\+esc\(x\.who\)/);
});

test('review fixes (15 Dec 2026): real event names, receipt identity, this project only, journal refresh',()=>{
  for(const n of ['client_step_validated:\'client\'','change_signed:\'client\'','step_validation_requested:\'work\'','payment_reopened:\'money\''])assert.ok(feed.includes(n),n);
  assert.match(feed,/withEvent\[ev\.event_key\.slice\(8\)\]=true/);
  assert.match(feed,/if\(m\.quote_id&&q\.id&&m\.quote_id!==q\.id\)return;/);
  assert.match(feed,/messageMailed\[ev\.message_id\]=true/);
  assert.match(suivi,/select=id,event_key,event_type,summary,created_at,message_id/);
  assert.match(suivi,/function renderJournal\(\)\{\n    Q\.journal = [^\n]+\n    document\.dispatchEvent\(new CustomEvent\('dzoft:project-data'\)\)/);
});

test('GitHub days (15 Dec 2026): counts and fixed categories only, from the address saved on the project',()=>{
  assert.match(feed,/github:\['GitHub','GitHub','work','grey'\]/);
  assert.match(feed,/gh\.days\(\)/);
  assert.match(feed,/gh\.label\(c\)/);
  assert.match(feed,/'dzoft:github-days'/);
  // Never a commit message, author or link: only the day's total and category names.
  const block=feed.slice(feed.indexOf('var gh=window.DzoftGithubJournal'),feed.indexOf('return out.sort'));
  assert.ok(block.length>100);
  assert.doesNotMatch(block,/\.message|\.sha|\.author|html_url|api\.github/);
  const gh=read('admin/github-journal.js');
  assert.match(gh,/days:function\(\)\{return lastSummary\.slice\(\);\}/);
  assert.match(gh,/dispatchEvent\(new CustomEvent\('dzoft:github-days'\)\)/);
});
