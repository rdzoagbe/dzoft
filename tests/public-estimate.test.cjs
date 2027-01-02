// The public price estimator on the quote page shows a range, never a price.
// Its figures must stay equal to what the site and the terms already publish.
const test=require('node:test');
const assert=require('node:assert');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const E=require('../assets/dzoft-estimate.js');
const text=h=>h.replace(/<[^>]+>/g,' ').replace(/&nbsp;| | /g,' ').replace(/\s+/g,' ');

test('each project type starts at the public « à partir de » price',()=>{
  const services=text(read('services.html'));
  const expected={'Page de présentation':300,'Site vitrine':600,'Application web installable (PWA)':1000,'Application mobile':2000};
  assert.deepStrictEqual(Object.keys(E.KINDS),Object.keys(expected).concat('Vidéo de présentation','Marketing'));
  for(const [kind,from] of Object.entries(expected)){
    assert.strictEqual(E.KINDS[kind].from,from);
    assert.ok(services.includes('à partir de '+String(from).replace(/\B(?=(\d{3})+$)/,' ')+' €'),kind+' price is on services.html');
  }
  // monthly care: 25 € for a site, 50 € for an app, as on Services
  assert.deepStrictEqual(Object.values(E.KINDS).map(k=>k.care),[25,25,50,50,0,0]);
  assert.ok(services.includes('dès 25 € / mois pour un site dès 50 € / mois pour une application'));
  assert.ok(text(read('index.html')).includes('Maintenance dès 25 € par mois pour un site, dès 50 € pour une application.'));
});

test('the project types are exactly the values of the form list, on both pages',()=>{
  for(const page of ['devis.html','en/quote.html']){
    const html=read(page);
    for(const kind of Object.keys(E.KINDS))assert.ok(html.includes('>'+kind+'<')||html.includes('value="'+kind+'"'),page+' lists '+kind);
  }
});

test('the estimate never goes under the starting price and options only add',()=>{
  for(const [kind,k] of Object.entries(E.KINDS)){
    const none=E.compute(kind,[]);
    assert.strictEqual(none.low,k.from);assert.strictEqual(none.high,k.from);
    assert.match(E.range(none,false),/^À partir de /);
    const all=E.compute(kind,k.options.map(o=>o.id));
    assert.ok(all.low>k.from&&all.high>=all.low);
    for(const o of k.options){
      assert.ok(o.low>0&&o.high>=o.low,kind+' '+o.id);
      assert.ok(o.fr&&o.en);
    }
    assert.strictEqual(new Set(k.options.map(o=>o.id)).size,k.options.length);
  }
  assert.strictEqual(E.compute('Je ne sais pas encore',['pay']),null);
  assert.strictEqual(E.compute('constructor',[]),null);
  // an option of another project type is ignored
  assert.strictEqual(E.compute('Page de présentation',['inapp']).high,300);
});

test('a worked example',()=>{
  const r=E.compute('Site vitrine',['booking','lang']);
  assert.strictEqual(r.low,750);assert.strictEqual(r.high,950);
  assert.strictEqual(text(E.summary('Site vitrine',['booking','lang'],false)),'Entre 750 € et 950 € (options : Prise de rendez-vous en ligne, Une deuxième langue)');
  assert.strictEqual(text(E.summary('Application mobile',[],true)),'From 2 000 €');
});

test('the « changes along the way » figures are the scale of the terms (article 3)',()=>{
  const cgv=text(read('cgv.html')).toLowerCase();
  assert.deepStrictEqual(E.CHANGES.map(c=>c.price),[10,25,50,100]);
  for(const c of E.CHANGES){
    const i=cgv.indexOf(c.fr.toLowerCase()+' (');
    assert.ok(i>=0,c.fr+' is named in the terms');
    assert.match(cgv.slice(i,i+200),new RegExp('\\) : '+c.price+' €'),c.fr+' = '+c.price+' € in the terms');
  }
});

test('the page says it is not a quote, in French and in English',()=>{
  const js=read('assets/dzoft-estimate.js');
  assert.ok(js.includes('Estimation indicative et sans engagement : ce n’est pas un devis.'));
  assert.ok(js.includes('Seul le devis écrit et gratuit que vous acceptez fixe le prix.'));
  assert.ok(js.includes('TVA non applicable, article 293 B du CGI'));
  assert.ok(js.includes('not a quote'));
  assert.ok(js.includes('rien ne commence sans votre « oui » écrit'));
  for(const page of ['devis.html','en/quote.html']){
    const html=read(page);
    assert.match(html,/<div class="full estimate" id="estimate"><div data-estimate-body><\/div><\/div>/);
    assert.match(html,/assets\/dzoft-estimate\.js\?v=9/);
    assert.ok(html.includes("add('Estimation vue sur le site : ', 'Estimate shown on the site: ', estimate.line())"));
  }
  assert.ok(read('admin/index.html').includes("['Estimation vue sur le site', 'Estimate shown on the site', 'Estimation vue sur le site', 'p']"));
});

test('the estimator saves and sends nothing by itself',()=>{
  const js=read('assets/dzoft-estimate.js');
  assert.doesNotMatch(js,/fetch\(|XMLHttpRequest|localStorage|sessionStorage|supabase|sendBeacon|document\.cookie/i);
});

test('the payment sentence follows the rule of the terms (article 4)',()=>{
  assert.strictEqual(E.FULL_UNDER,500);
  assert.match(text(read('cgv.html')),/100 % lorsque le montant du devis est inférieur à 500 €, et de 50 % à partir de 500 €/);
  assert.match(E.payNote(E.compute('Page de présentation',['booking']),false),/^Paiement : en totalité avant le démarrage\.$/);
  assert.match(E.payNote(E.compute('Site vitrine',[]),false),/^Paiement : 50 % avant le démarrage, le solde à la livraison\.$/);
  // a range that crosses 500 € states both cases
  const page=E.KINDS['Page de présentation'],all=E.compute('Page de présentation',page.options.map(o=>o.id));
  assert.ok(all.low<500&&all.high>=500);
  assert.match(E.payNote(all,false),/en dessous de 500 € ; à partir de 500 €, 50 %/);
  assert.match(E.payNote(all,true),/under €500; from €500, 50%/);
});

test('the quote page is three short steps and the long brief stays closed',()=>{
  for(const page of ['devis.html','en/quote.html']){
    const html=read(page);
    assert.strictEqual((html.match(/data-wiz-step="/g)||[]).filter(Boolean).length>=3,true);
    for(const n of [1,2,3])assert.match(html,new RegExp('<div class="full wiz-step" data-wiz-step="'+n+'"'+(n>1?' hidden':'')+'>'));
    assert.strictEqual((html.match(/class="kind" data-kind="/g)||[]).length,7);
    assert.doesNotMatch(html,/quoteMore\.open = true/,'the optional brief never opens by itself');
    assert.match(html,/<details class="full quote-more" id="quote-more">/);
    assert.match(html,/id="pay-note"/);
    // the fields the admin relies on are all still there
    for(const id of ['prenom','projet','contact','message','essentiels','comptes-utilisateurs','mise-en-ligne','decideur','budget'])assert.match(html,new RegExp('id="'+id+'"'),page+' keeps #'+id);
  }
});

test('video: Roland\'s duration ladder (2 Jan 2027), equal on the estimator, the video page and Services',()=>{
  const K='Vidéo de présentation',k=E.KINDS[K];
  assert.strictEqual(k.from,250);
  const low=(ids,picks)=>E.compute(K,ids,picks).low;
  // total price per length, one format included: 15/30/45/60/75/90 s
  for(const [len,price] of [['15',250],['30',350],['45',450],['60',500],['75',550],['90',600]])
    assert.strictEqual(low([],{len}),price,'len '+len);
  assert.strictEqual(low([],{}),250);
  assert.strictEqual(low([],{style:'edit'}),300);
  assert.strictEqual(low([],{style:'edit',len:'90'}),300,'editing has one starting price whatever the length');
  // extras: extra format +100, English +100, voice-over +150, subtitles +50
  assert.strictEqual(low(['vertical','english','voice','subs'],{}),250+100+100+150+50);
  assert.strictEqual(low(['voice','subs'],{len:'90'}),600+150+50);
  // always « à partir de », never a ceiling; filming, 3D and over 1 min 30 show no figure
  assert.strictEqual(text(E.range(E.compute(K,['voice'],{len:'60'}),false)),'À partir de 650 €');
  for(const picks of [{style:'real'},{style:'3d'},{len:'more'}]){
    assert.strictEqual(text(E.range(E.compute(K,[],picks),false)),'Sur devis');
    assert.strictEqual(text(E.range(E.compute(K,['voice'],picks),true)),'Priced on request');
  }
  // an unknown choice falls back to the starting price
  assert.strictEqual(low([],{style:'constructor',len:'__proto__'}),250);
  // payment: a « from » price under 500 € states both cases of article 4
  assert.match(E.payNote(E.compute(K,[],{}),false),/en dessous de 500 € ; à partir de 500 €, 50 %/);
  assert.match(E.payNote(E.compute(K,[],{len:'60'}),false),/^Paiement : 50 % avant le démarrage/);
  assert.match(E.payNote(E.compute(K,[],{style:'3d'}),false),/en dessous de 500 €/);
  assert.strictEqual(text(E.summary(K,['subs'],false,{len:'60',goal:'ad'})),'À partir de 550 € (vidéo : Animation de textes, de photos et d’écrans, Jusqu’à 60 secondes, Publicité pour les réseaux sociaux ; options : Sous-titres)');
  const fr=text(read('video.html')),en=text(read('en/video.html'));
  for(const t of ['jusqu’à 15 secondes dès 250 €','jusqu’à 30 secondes dès 350 €','jusqu’à 45 secondes dès 450 €','jusqu’à 60 secondes dès 500 €','jusqu’à 1 minute 15 dès 550 €','jusqu’à 1 minute 30 dès 600 €','Montage de vos propres images dès 300 €','+ 150 €','Sous-titres + 50 €','sur devis'])assert.ok(fr.includes(t),'video.html: '+t);
  for(const t of ['up to 15 seconds from €250','up to 30 seconds from €350','up to 45 seconds from €450','up to 60 seconds from €500','up to 1 minute 15 from €550','up to 1 minute 30 from €600','Editing of your own footage from €300','+ €150','Subtitles + €50','on request'])assert.ok(en.includes(t),'en/video.html: '+t);
  assert.ok(fr.includes('Deux allers-retours')&&en.includes('Two rounds of changes'));
  assert.ok(read('assets/dzoft-estimate.js').includes('deux séries de corrections'));
  assert.match(text(read('services.html')),/Vidéo de présentation[\s\S]*?dès 250 €/);
  // the link from the video page opens the quote page on the video type
  assert.ok(read('video.html').includes('href="./devis.html#type=video"')&&read('en/video.html').includes('href="./quote.html#type=video"'));
  assert.ok(read('assets/quote-prefill.js').includes("video: 'Vidéo de présentation'"));
  // quote editor: the preset comes from the single pricing catalogue and is the 15-second base price
  const C=require('../assets/pricing-catalogue.js');
  const preset=C.presets().find(x=>x.id==='video.anim');
  assert.strictEqual(preset.parts.reduce((a,x)=>a+x.p,0),250);
  assert.match(read('admin/devis.html'),/DzoftPricingCatalogue\.presets\(\)/);
  // catalogue ladder + extras, the same source the assistant and the calculator read
  for(const [id,price] of [['video.anim',250],['video.len30',350],['video.len45',450],['video.len60',500],['video.len75',550],['video.len90',600],['video.voice',150],['video.subs',50],['video.vertical',100],['video.square',100]])
    assert.strictEqual(C.byId(id).price,price,id);
});

test('video: nothing more once the final file is delivered (21 Dec 2026, Roland)',()=>{
  const ed=read('admin/devis.html');
  assert.ok(ed.includes("VIDEO_FIX = 'Deux séries de corrections avant le fichier final ; aucune après sa remise'"));
  assert.ok(ed.includes("'Toute modification après la remise du fichier final (nouveau devis)'"));
  assert.match(ed,/if \(p\.l === 'Vidéo de présentation'\) videoTerms\(\);/);
  // the default « 1 month free » is replaced, a text Roland typed himself is kept
  assert.match(ed,/fix\.value\.trim\(\) === DEFAULT_FIX/);
  assert.ok(text(read('video.html')).includes('Une fois le fichier final remis, il n’y a plus de modification comprise'));
  assert.ok(text(read('en/video.html')).includes('Once the final file is delivered, no further changes are included'));
  assert.ok(read('assets/dzoft-estimate.js').includes('toute modification après la remise du fichier final'));
});
