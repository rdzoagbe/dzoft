'use strict';
/* Client area (15 Dec 2026): invoice and quote numbers stay whole, together with « n° »
   (F-2026-0903 never breaks after « F-2026- », and a line never ends on « n° »). */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','espace/index.html'),'utf8');
test('numbers are wrapped in a no-break span',()=>{
  assert.match(html,/\.nb\{white-space:nowrap\}/);
  assert.ok(html.includes(`'<span class="nb">' + L('n° ', 'no. ') + esc(x.num) + '</span></span>'`),'invoice number');
  assert.ok(html.includes(`'<span class="nb">' + L('n° ', 'no. ') + esc(f.num || q.numero || '') + '</span></span><small`),'signed quote number');
});
