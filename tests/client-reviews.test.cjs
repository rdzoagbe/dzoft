const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
/* Client reviews on the home page (23 Dec 2026): Code de la consommation L111-7-2, D111-10 to D111-12. */
for(const [page,words] of [['index.html',['Avis contrôlés avant publication, classés du plus récent au plus ancien','positifs comme négatifs','Contrepartie :</b> aucune','sous 14 jours','5 ans au plus','peut modifier son avis','Son auteur en reçoit la raison']],
 ['en/index.html',['checked before publication and sorted from newest to oldest','positive or negative','Reward:</b> none','within 14 days','5 years at most','can edit their review','Its author is told why']]])
 test(page+': the section is hidden until a review exists and carries the required information',()=>{
  const html=read(page),section=html.match(/<section class="section reviews" id="avis-clients"[\s\S]*?<\/section>/)[0];
  assert.match(section,/^<section[^>]* hidden>/);
  for(const w of words)assert.ok(section.includes(w),w);
  assert.match(html,/assets\/rd-reviews\.js/);
  assert.doesNotMatch(html,/AggregateRating|"Review"/,'no self-written rating for search engines');
 });
test('the page reads reviews without a session, with the public key of admin/sb.js',()=>{
 const js=read('assets/rd-reviews.js'),key=s=>s.match(/KEY = '([^']+)'/)[1];
 assert.equal(key(js),key(read('admin/sb.js')));
 assert.doesNotMatch(js,/localStorage|sessionStorage|cookie/);
 for(const d of ['published_at','edited_at','live_on'])assert.ok(js.includes(d));
});
test('consent to publication is never ticked in advance',()=>{
 assert.match(read('espace/index.html'),/id="rv-ok"' \+ \(r && r\.consent \? ' checked' : ''\)/);
});
test('privacy page and database apply the same five years',()=>{
 assert.match(read('confidentialite.html'),/Avis publiés<\/b> : affichés cinq ans au plus/);
 assert.match(read('en/confidentialite.html'),/Published reviews<\/b>: displayed for five years at most/);
 assert.match(read('supabase/migrations/20261223230000_public_reviews_dates.sql'),/interval '5 years'/);
});
