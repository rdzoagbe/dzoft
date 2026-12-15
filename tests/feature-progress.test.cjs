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
  assert.match(js,/window\.DzoftFeatureTold\.apply\(list\(\),body,today\(\)\)/);
  assert.ok(suivi.indexOf('feature-told.js?v=')>0&&suivi.indexOf('feature-told.js?v=')<suivi.indexOf('feature-progress.js?v='));
  assert.match(suivi,/dispatchEvent\(new CustomEvent\('dzoft:message-sent', \{ detail: \{ body: t \} \}\)\)/);
  assert.match(js,/Statut actuel pas encore annoncé au client/);
});

// Same rule on the Messages screen (15 Dec 2026): a reply that names a feature marks it « client informed » on that project.
test('feature-told: one rule for the project page and the Messages screen',async()=>{
  const vm=require('vm'),win={};vm.runInNewContext(read('admin/feature-told.js'),{window:win});
  const T=win.DzoftFeatureTold;
  const items=[{id:'f1',t:'Connexion',s:'built'},{id:'f2',t:'Profil',s:'planned'},{id:'f3',t:'Paiement',s:'tested'}];
  const r=T.apply(items,'Bonjour,\n• Connexion : terminée\n• Profil : prévu\n',  '2026-12-15');
  assert.equal(r.changed,true);
  assert.equal(JSON.stringify(r.items[0].told),'{"s":"built","d":"2026-12-15"}');
  assert.equal(r.items[1].told,undefined,'planned is never announced');
  assert.equal(r.items[2].told,undefined,'not named');
  assert.equal(items[0].told,undefined,'the list given is not changed');
  assert.equal(T.apply(items,'Merci !').changed,false);
  // Messages screen: only the client's projects that changed are saved, the rest of feature_progress is kept.
  const calls=[];const sb={
    select:(table,q)=>{calls.push(['select',table,q]);return Promise.resolve([{id:'q1',feature_progress:{items,extra:1}},{id:'q2',feature_progress:{items:[{id:'f1',t:'Autre',s:'built'}]}}]);},
    update:(table,id,row)=>{calls.push(['update',table,id,row]);return Promise.resolve({});}};
  const n=await T.markForClient(sb,'c1','• Paiement : testé');
  assert.equal(n,1);
  assert.match(calls[0][2],/client_id=eq\.c1&feature_progress=not\.is\.null&deleted_at=is\.null/);
  assert.equal(calls.length,2);assert.equal(calls[1][2],'q1');
  assert.equal(calls[1][3].feature_progress.extra,1);
  assert.equal(calls[1][3].feature_progress.items[2].told.s,'tested');
  assert.equal(await T.markForClient(sb,'c1','  '),0);
  const index=read('admin/index.html');
  assert.match(index,/<script src="feature-told\.js\?v=20261215"><\/script>/);
  assert.match(index,/window\.DzoftFeatureTold\.markForClient\(sb, id, t\)/);
});
