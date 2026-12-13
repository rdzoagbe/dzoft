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
  assert.deepStrictEqual(Object.keys(E.KINDS),Object.keys(expected));
  for(const [kind,from] of Object.entries(expected)){
    assert.strictEqual(E.KINDS[kind].from,from);
    assert.ok(services.includes('à partir de '+String(from).replace(/\B(?=(\d{3})+$)/,' ')+' €'),kind+' price is on services.html');
  }
  // monthly care: 25 € for a site, 50 € for an app, as on Services
  assert.deepStrictEqual(Object.values(E.KINDS).map(k=>k.care),[25,25,50,50]);
  assert.ok(services.includes('dès 25 € / mois pour un site dès 50 € / mois pour une application'));
  assert.ok(text(read('index.html')).includes('Suivi mensuel dès 25 € par mois pour un site, dès 50 € pour une application.'));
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
    assert.match(html,/assets\/dzoft-estimate\.js\?v=4/);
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
    assert.strictEqual((html.match(/class="kind" data-kind="/g)||[]).length,5);
    assert.doesNotMatch(html,/quoteMore\.open = true/,'the optional brief never opens by itself');
    assert.match(html,/<details class="full quote-more" id="quote-more">/);
    assert.match(html,/id="pay-note"/);
    // the fields the admin relies on are all still there
    for(const id of ['prenom','projet','contact','message','essentiels','comptes-utilisateurs','mise-en-ligne','decideur','budget'])assert.match(html,new RegExp('id="'+id+'"'),page+' keeps #'+id);
  }
});
