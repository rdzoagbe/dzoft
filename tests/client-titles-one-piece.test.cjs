'use strict';
/* Client area (15 Dec 2026): box titles are laid out as a row (.card>h2 is flex). A title made of text and a name
   is wrapped in one span, so it reads as one line instead of two columns. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','espace/index.html'),'utf8');
test('no box title mixes text and a raw name outside one span',()=>{
  const bad=[...html.matchAll(/<h2>' \+ L\([^)]*\) \+ raw\(/g)];
  assert.equal(bad.length,0,bad.map(m=>m[0]).join('\n'));
  assert.match(html,/<h2><span>' \+ L\('Votre validation est attendue : ', 'Your approval is needed: '\) \+ raw\(stepT\(s\)\) \+ '<\/span><\/h2>/);
});
test('the project header does not repeat the step to approve',()=>{
  assert.match(html,/if \(cur && cur\.ask && st\[1\] === ''\) st = \[L\('En cours', 'In progress'\), ''\];/);
});
