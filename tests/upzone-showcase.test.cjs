const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
// UPZONE in « Réalisations » (13 Dec 2026): card first in the list, its own page in French and English, in the sitemap.
test('UPZONE has a card, a page in both languages and sitemap entries',()=>{
 for(const [list,page,pre] of [['realisations.html','projet-upzone.html',''],['en/realisations.html','en/projet-upzone.html','../']]){
  const l=read(list),p=read(page);
  assert.ok(l.indexOf('href="projet-upzone.html"')>0&&l.indexOf('href="projet-upzone.html"')<l.indexOf('href="projet-bakery.html"'),list);
  assert.match(p,/<h1>UPZONE<\/h1>/);
  assert.match(p,/href="https:\/\/upzoneapp\.fr\/"/);
  for(const img of ['upzone.webp','upzone-scan.jpg','upzone-people.jpg','upzone-profile.jpg']){
   assert.ok(p.includes(pre+'assets/realisations/'+img),img);
   assert.ok(fs.existsSync(path.join(__dirname,'..','assets/realisations',img)),img);
  }
  // Presentation screenshots use made-up data, and the page says so. No price, no payment claim.
  assert.match(p,/données inventées|made-up data/);
  assert.doesNotMatch(p,/€|simul/i);
 }
 const sm=read('sitemap.xml');
 assert.ok(sm.includes('/dzoft/projet-upzone.html')&&sm.includes('/dzoft/en/projet-upzone.html'));
});
