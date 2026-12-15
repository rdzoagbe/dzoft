'use strict';
/* Payment reminders tracked (15 Dec 2026, Roland's request; 7 days chosen by him). */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const dash=read('admin/index.html'),suivi=read('admin/suivi.html'),feed=read('admin/project-activity.js'),win=read('assets/payment-reminder.js');
test('« À faire » proposes a reminder again only after 7 days, and says when the last one was',()=>{
  assert.match(dash,/var REMIND_AFTER_DAYS = 7;/);
  assert.match(dash,/if \(ago !== null && ago < REMIND_AFTER_DAYS\) return;/);
  assert.match(dash,/'jamais relancée' : 'dernière relance il y a '/);
  assert.match(dash,/sb\.select\('notifications','select=quote_id,kind,ref,created_at&ok=eq\.true&kind=in\.\(payment_email,payment_whatsapp\)/);
});
test('each unpaid invoice shows its last reminder; a paid one shows nothing',()=>{
  assert.match(suivi,/function reminderLine\(x\)\{\n    if \(!x \|\| x\.paid \|\| !Q \|\| !Q\.accepted_at\) return '';/);
  assert.match(suivi,/reminderLine\(x\)\+/);
  assert.match(suivi,/Dernière relance : /);
  assert.match(suivi,/Aucune relance de paiement envoyée\./);
});
test('a reminder sent from the window is shown at once, and appears in the « Fil du projet »',()=>{
  assert.match(win,/dispatchEvent\(new CustomEvent\('dzoft:reminder-sent'/);
  assert.match(suivi,/document\.addEventListener\('dzoft:reminder-sent'/);
  assert.match(feed,/Relance de paiement envoyée par e-mail/);
  assert.match(feed,/Relance de paiement préparée dans WhatsApp/);
  // Read-only: nothing is written by the tracking itself.
  assert.doesNotMatch(feed,/sb\.(insert|update)|\.rpc\(/);
});
