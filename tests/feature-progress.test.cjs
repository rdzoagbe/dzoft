'use strict';
/* « Avancement par fonction » (15 Dec 2026, step 2 of docs/activity-feed-plan.md): private progress per feature and a
   client summary that only fills the Messages draft box. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const js=read('admin/feature-progress.js'),draft=read('admin/message-draft.js'),feed=read('admin/project-activity.js'),
  suivi=read('admin/suivi.html'),sql=read('supabase/migrations/20261215140000_feature_progress.sql');

test('loaded on the project page, before the timeline and the message draft',()=>{
  new vm.Script(js);
  const a=suivi.indexOf('feature-progress.js?v='),b=suivi.indexOf('project-activity.js?v='),c=suivi.indexOf('message-draft.js?v=');
  assert.ok(a>0&&a<b&&b<c);
});
test('five statuses, in order, the last one being the client’s approval',()=>{
  assert.match(js,/\['planned','Prévu','Planned'\],\['working','En cours','In progress'\],\['built','Construit','Built'\],\['tested','Testé','Tested'\],\['validated','Validé par le client','Approved by the client'\]/);
  assert.match(sql,/@\.s == "planned" \|\| @\.s == "working" \|\| @\.s == "built" \|\| @\.s == "tested" \|\| @\.s == "validated"/);
});
test('the list starts from the signed quote lines and is saved only at the first change',()=>{
  assert.match(js,/q\.accepted_data\|\|\{\}/);
  assert.match(js,/function list\(\)\{return saved\(\)\|\|fromQuote\(\);\}/);
  // The only write: the private field, on an owner action.
  assert.equal((js.match(/sb\.update\(/g)||[]).length,1);
  assert.match(js,/d\.sb\.update\('quotes',d\.QID,\{feature_progress:value\}\)/);
  assert.doesNotMatch(js,/\.rpc\(|\.insert\(|fetch\(|localStorage|sessionStorage/);
});
test('publishing code never validates: « Validé par le client » needs the owner’s confirmation of a written approval',()=>{
  assert.match(js,/if\(s==='validated'&&!confirm\(tr\('Le client a-t-il validé/);
  assert.match(js,/Publier du code ne vaut jamais validation/);
  // Nothing from GitHub changes a status.
  assert.doesNotMatch(js,/DzoftGithubJournal|github/i);
});
test('the summary only ticks features in the Messages draft: nothing is sent from here',()=>{
  assert.match(js,/M\.pick\('feat'\)/);
  assert.doesNotMatch(js,/sb\.insert|send_|notify|\.rpc\(/);
  assert.match(draft,/var FEATURE=\{working:/);
  assert.doesNotMatch(draft,/planned:\[/,'« Prévu » is not announced to the client');
  assert.match(draft,/validated:\['validé par vous, merci\.','approved by you, thank you\.'\]/);
  assert.match(draft,/Voici où en est votre projet :/);
});
test('the timeline shows each status change, privately',()=>{
  assert.match(feed,/feature:\['Fonction','Feature','work','blue'\]/);
  assert.match(feed,/kind:'feature',raw:true/);
  assert.match(feed,/document\.getElementById\('fp-card'\)\|\|document\.getElementById\('pf-follow'\)/);
});
test('never in the client area',()=>{
  for(const f of ['espace/index.html','assets/project-tracking.js','assets/change-requests.js'])
    assert.doesNotMatch(read(f),/feature_progress|feature-progress|DzoftFeatureProgress/,f);
});
test('the database field is private and bounded',()=>{
  assert.match(sql,/add column if not exists feature_progress jsonb/);
  assert.match(sql,/jsonb_array_length\(feature_progress->'items'\) <= 40/);
  assert.match(sql,/coalesce\(jsonb_typeof\(feature_progress->'items'\), ''\) = 'array'/);
  assert.match(read('tests/feature-progress.sql'),/A client function mentions feature_progress/);
});

test('approval by the client (15 Dec 2026): asked only from « Testé », withdrawn if work resumes, client sees only what was asked',()=>{
  assert.match(js,/if\(!it\|\|it\.s!=='tested'\)return;/);
  assert.match(js,/it\.askAt=new Date\(\)\.toISOString\(\);/);
  assert.match(js,/if\(s!=='tested'&&s!=='validated'&&it\.askAt\)\{delete it\.askAt;\}/);
  const mig=read('supabase/migrations/20261215180000_feature_approval.sql');
  assert.match(mig,/after update of feature_progress on public\.quotes/);
  assert.match(mig,/nullif\(f ->> 'askAt', ''\) is not null/);
  assert.match(mig,/grant execute on function public\.portal_feature_approvals\(uuid\), public\.portal_validate_feature\(uuid, uuid, text, text\) to anon, authenticated;/);
  // The client never receives the internal status.
  assert.doesNotMatch(mig.split('client_feature_approvals')[1].split('$$;')[0],/'s', f ->> 's'/);
  const client=read('espace/index.html');
  assert.match(client,/call\('feature_approvals', \{\}\)/);
  assert.match(client,/call\('validate_feature', \{ p_quote: q\.id, p_feature: fid, p_name: D\.client\.nom \|\| 'Client' \}\)/);
});
test('« client informed »: an approval request or a sent message that names the feature',()=>{
  assert.match(js,/document\.addEventListener\('dzoft:message-sent'/);
  assert.match(js,/body\.indexOf\('• '\+y\.t\+' :'\)>=0/);
  assert.match(suivi,/dispatchEvent\(new CustomEvent\('dzoft:message-sent', \{ detail: \{ body: t \} \}\)\)/);
  assert.match(js,/Statut actuel pas encore annoncé au client/);
});
