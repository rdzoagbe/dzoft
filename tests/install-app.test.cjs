const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('no admin page cancels the browser’s own install offer',()=>{
 for(const f of fs.readdirSync(path.join(__dirname,'../admin')).filter(f=>/\.(js|html)$/.test(f))){
  const s=read('admin/'+f);
  for(const m of s.matchAll(/beforeinstallprompt'[\s\S]{0,200}/g))assert.doesNotMatch(m[0].replace(/\/\/.*/g,''),/\.preventDefault\(/,f);
 }
});
test('Paramètres loads the install section',()=>{
 const html=read('admin/index.html');
 assert.match(html,/id="settings-install"/);assert.match(html,/id="install-app"/);assert.match(html,/install-app\.js\?v=/);
});
test('the installable app has valid paths and icons',()=>{
 const m=JSON.parse(read('admin/manifest.webmanifest'));
 assert.equal(m.id,'/admin/');assert.equal(m.scope,'./');assert.equal(m.start_url,'./');assert.equal(m.display,'standalone');
 for(const i of m.icons){const b=fs.readFileSync(path.join(__dirname,'../admin',i.src));assert.equal(b.readUInt32BE(16)+'x'+b.readUInt32BE(20),i.sizes);}
 assert.ok(m.icons.some(i=>i.sizes==='192x192')&&m.icons.some(i=>i.sizes==='512x512'));
});
