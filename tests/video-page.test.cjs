// « Vidéo de présentation » (17 Dec 2026, Roland's choice: 450 € base, + 100 € vertical, + 100 € English).
// Same prices in French and English, linked from Services, a demo made for a fictional business only.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('the page exists in both languages with the same prices and the demo video',()=>{
  for(const [f,pre,base,opt] of [['video.html','','dès 450 €','+ 100 €'],['en/video.html','../','from €450','+ €100']]){
    const t=read(f);
    assert.ok(t.includes(base),f);assert.equal(t.split(opt).length-1,2,f);
    assert.ok(t.includes('src="'+pre+'assets/videos/demo-fournil.mp4"'),f);
    assert.ok(t.includes('poster="'+pre+'assets/videos/demo-fournil-poster.jpg"'),f);
    assert.match(t,/fictive|fictional/);
    assert.match(t,/cgv\.html#a4/);assert.match(t,/cgv\.html#a11/);
    assert.doesNotMatch(t,new RegExp(['up','zone'].join(''),'i'),'never a client product on this page');
  }
  assert.ok(fs.statSync(path.join(__dirname,'..','assets/videos/demo-fournil.mp4')).size<3e6,'demo stays light');
});
test('Services and the sitemap link to it',()=>{
  assert.match(read('services.html'),/<a href="video\.html">Vidéo de présentation<\/a>[\s\S]*?dès 450 €/);
  assert.match(read('en/services.html'),/<a href="video\.html">Video presentation<\/a>[\s\S]*?from €450/);
  const sm=read('sitemap.xml');assert.ok(sm.includes('dzoft.com/video.html</loc>')&&sm.includes('dzoft.com/en/video.html</loc>'));
});
test('the terms cover presentation videos (articles 2 and 11, FR/EN, 17 Dec 2026)',()=>{
  assert.match(read('cgv.html'),/\(code, maquettes, éléments graphiques, vidéos\)/);
  assert.match(read('en/cgv.html'),/\(code, mock-ups, graphic elements, videos\)/);
  assert.match(read('cgv.html'),/polices, images, musiques, voix de synthèse, bibliothèques/);
  assert.match(read('en/cgv.html'),/fonts, images, music, synthetic voices, libraries/);
  assert.match(read('cgv.html'),/d’applications mobiles et de vidéos de présentation, mise en ligne, et suivi mensuel\./);
  assert.match(read('en/cgv.html'),/mobile apps and presentation videos, publishing online, and monthly support\./);
  assert.match(read('cgv.html'),/articles 2 et 11 complétés le 17 décembre 2026/);
  assert.match(read('en/cgv.html'),/articles 2 and 11 completed on 17 December 2026/);
});
