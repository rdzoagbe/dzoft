'use strict';
/* Clients and Quotes (15 Dec 2026, step 5 of the admin review): one search box per page. The box at the top
   (« Trouver un client, un devis, un projet… ») fills the section boxes, which stay in the page but hidden. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const html=read('admin/index.html'),ui=read('admin/simplified-ui.js');
test('the section search boxes are hidden and still fed by the top box',()=>{
  for(const k of ['c','q'])assert.match(html,new RegExp('<input type="search" id="'+k+'-search" placeholder="Rechercher…" hidden aria-hidden="true" tabindex="-1">'));
  assert.match(ui,/\[\['c-search','clients'\],\['q-search','quotes'\]\]\.forEach/);
  assert.match(ui,/input\.dispatchEvent\(new Event\('input',\{bubbles:true\}\)\)/);
});
test('a missing date shows a dash, never « Invalid Date »',()=>{
  assert.ok(html.includes("var day = function(d){ var x = new Date(d); return d && !isNaN(x.getTime()) ? "),'checks the date first');
  assert.ok(html.includes(" : '—'; }; // never « Invalid Date »"),'a dash otherwise');
});
