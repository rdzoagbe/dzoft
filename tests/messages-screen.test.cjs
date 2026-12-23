// 15 Dec 2026 (Roland): the Messages page shows the list and the open conversation in the page itself, never in a pop-up.
const fs=require('node:fs'),assert=require('node:assert/strict'),{test}=require('node:test');
const admin=fs.readFileSync('admin/index.html','utf8'),lang=fs.readFileSync('assets/dzoft-language.js','utf8');
test('a conversation opens in the page, at its own address, never in a pop-up',()=>{
 assert.doesNotMatch(admin,/id="m-thread"/,'the conversation pop-up is gone');
 assert.match(admin,/<div class="msgs" id="msgs" data-open="false">/);
 assert.match(admin,/id="msgs-thread"/);
 assert.match(admin,/function openThread\(c\)\{[\s\S]{0,200}'#\/messages\/' \+ c\.id/,'every door leads to #/messages/<client>');
 assert.match(admin,/if\(h\.indexOf\('messages\/'\)===0\)h='messages';/);
 assert.match(admin,/\.msgs\[data-open="true"\] \.msgs-list\{display:none\}/,'phone: one pane at a time');
 assert.match(admin,/class="msgs-back" href="#\/messages"/);
});
test('nothing the old screen did is lost',()=>{
 for(const part of ["data-go=\"thread:'","v4-unread","sb.insert('messages', { client_id: id, quote_id: q ? q.id : null, author: 'moi', body: t })","sb.fn('process-notification-outbox', {})","sb.update('messages', m.id, { read_at: now })","Compte client actif : il voit vos réponses dans son espace.","Le client reçoit automatiquement un e-mail de notification."])assert.ok(admin.includes(part),part);
 assert.match(admin,/\$\('mc-msgs'\)\.onclick = function\(\)\{ \$\('m-client'\)\.hidden = true; openThread\(editing\); \};/,'the client card still opens its conversation');
});
test('a reply being typed is never rebuilt, and is kept per conversation',()=>{
 assert.match(admin,/if \(threadFor === id && \$\('mt-list'\)\) \{ paintThreadHead\(\); return; \}/);
 assert.match(admin,/msgDrafts\[id\] = this\.value/);
 assert.match(admin,/if \(sendingReply\) return;/,'no double send');
});
test('unread messages refresh by themselves without redrawing the rest of the page',()=>{
 assert.match(admin,/setInterval\(refreshMessages, 60000\)/);
 assert.match(admin,/document\.addEventListener\('visibilitychange', refreshMessages\)/);
 const body=admin.slice(admin.indexOf('function refreshMessages(){'),admin.indexOf('setInterval(refreshMessages'));
 assert.doesNotMatch(body,/loadAll\(\)|render\(\)/,'only the messages are re-read');
 assert.match(admin,/navigator\.setAppBadge/);
});
test('client text is shown as written: never rewritten by the translator',()=>{
 assert.match(admin,/<span data-no-translate>' \+ esc\(m\.body\) \+ '<\/span>/);
 assert.match(lang,/closest\('script,style,svg,textarea,\[contenteditable\]'\)\|\|kept\(n\.parentElement\)/,'the translator leaves every text box alone');
 for(const k of ['Sélectionnez une conversation','Rechercher un client ou un message','Ouvrir le projet'])assert.ok(lang.includes("'"+k+"':"),k);
});

test('review fixes: header painted on its own, open conversation read on return, unread counts refreshed elsewhere',()=>{
  const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','admin/index.html'),'utf8');
  // A conversation opened by its address before the clients are loaded gets its name and project link later, reply untouched.
  assert.match(html,/if \(threadFor === id && \$\('mt-list'\)\) \{ paintThreadHead\(\); return; \}/);
  assert.match(html,/function paintThreadHead\(\)\{[\s\S]*?if \(known === threadKnown && head\.firstChild\) return;/);
  // Same messages but unread ones in the open conversation: they are read when the owner comes back.
  assert.match(html,/if \(sign\(rows\) === sign\(data\.messages\)\) \{[\s\S]*?m\.client_id === threadFor && m\.author === 'client' && !m\.read_at; \}\)\) loadThread\(\);/);
  // Dashboard and cards follow the unread counts, never while the owner types outside Messages.
  assert.match(html,/unreadStale = true; refreshUnreadViews\(\);/);
  assert.match(html,/function refreshUnreadViews\(leaving\)\{[\s\S]*?renderLeads\(\); renderClients\(\); renderQuotes\(\); renderDash\(\);/);
  assert.match(html,/if\(typeof refreshUnreadViews==='function'\)refreshUnreadViews\(true\);/,'caught up at the next change of page');
});
