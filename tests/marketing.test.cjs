'use strict';
/* Marketing (21 Dec 2026, Roland's request and prices): a project type on the quote page, a menu entry in the admin,
   and quote editor buttons. Plan 300 €, flyer 150 € / 250 €, social media from 300 € a month (never in the one-off total). */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const E=require('../assets/dzoft-estimate.js');
const n=s=>String(s).normalize('NFC').replace(/\s/g,' ');

test('marketing prices are Roland’s, and the monthly service stays apart',()=>{
  const k=E.KINDS.Marketing;
  assert.equal(k.from,150);
  const price=Object.fromEntries(k.options.map(o=>[o.id,[o.low,o.high,!!o.month]]));
  assert.deepEqual(price,{plan:[300,300,false],flyer1:[150,150,false],flyer2:[250,250,false],social:[300,300,true]});
  assert.equal(n(E.range(E.compute('Marketing',[],{}))),n('À partir de 150 €'));
  assert.equal(n(E.range(E.compute('Marketing',['plan','flyer2'],{}))),n('À partir de 550 €'));
  assert.equal(n(E.range(E.compute('Marketing',['social'],{}))),n('À partir de 300 € par mois'));
  assert.equal(n(E.range(E.compute('Marketing',['flyer1','social'],{}),true)),n('From 150 € + 300 € a month'));
  // The two questions describe the request only: they never change a price.
  assert.equal(E.compute('Marketing',['plan'],{goal:'launch',for:'new'}).low,300);
  assert.match(E.payNote(E.compute('Marketing',['social'],{})),/^Gestion des réseaux sociaux : facturée chaque mois\.$/);
  assert.match(E.summary('Marketing',['flyer1'],false,{goal:'clients',for:'dzoft'}),/marketing : Attirer plus de clients, Un site ou une application réalisé par DZOFT ; services : Flyer recto/);
  // The video estimate is unchanged.
  assert.equal(n(E.range(E.compute('Vidéo de présentation',['voice'],{style:'anim',len:'60'}))),n('À partir de 900 €'));
});

test('both quote pages offer Marketing, ask for the vision and send the brief lines the admin reads',()=>{
  for(const [page,en] of [['devis.html',false],['en/quote.html',true]]){
    const html=read(page);
    assert.match(html,/<button type="button" class="kind" data-kind="Marketing" aria-pressed="false">/,page);
    assert.match(html,en?/<option value="Marketing">Marketing<\/option>/:/<option>Marketing<\/option>/,page);
    assert.match(html,/<div class="full project-brief" id="marketing-brief" hidden>/,page);
    for(const n of ['mk_audience','mk_ads','mk_channels','mk_links'])assert.ok(html.includes('name="'+n+'"'),page+' '+n);
    assert.match(html,/'Marketing': 'marketing-brief'/);
    assert.match(html,/add\('Public visé : ', 'Target audience: '/);
    assert.match(html,/add\('Canaux souhaités : ', 'Desired channels: '/);
    assert.match(html,en?/'Your vision for the project'/:/'Votre vision du projet'/);
    assert.match(html,en?/paid directly to the platforms/:/payé directement aux plateformes/);
  }
  assert.match(read('assets/quote-prefill.js'),/marketing: 'Marketing'/);
  assert.match(read('admin/project-form-link.js'),/\['marketing','Marketing','Marketing'\]/);
});

test('Services shows the same marketing prices, in French and English',()=>{
  const plain=f=>read(f).replace(/[\u202f\u00a0]/g,' '),fr=plain('services.html'),en=plain('en/services.html');
  // prices live in the folded Marketing options (built from dzoft-estimate.js), the card only names the services
  for(const s of ['calendrier)</span><b>300 €','Flyer recto (fichier prêt à imprimer)</span><b>150 €','Flyer recto verso (fichier prêt à imprimer)</span><b>250 €','<b>300 € par mois','Impression et budget publicitaire non compris','dès 150 €'])assert.ok(fr.includes(s),s);
  for(const s of ['channels, calendar)</span><b>300 €','One-sided flyer (print-ready file)</span><b>150 €','Two-sided flyer (print-ready file)</span><b>250 €','<b>300 € a month','Printing and advertising budget not included','from €150'])assert.ok(en.includes(s),s);
});

test('the admin has a Marketing entry and page, read only',()=>{
  const nav=read('admin/workspace-nav-v6.js'),ed=read('admin/editor-navigation.js'),html=read('admin/index.html');
  assert.match(nav,/\{slug:'marketing',fr:'Marketing',en:'Marketing',glyph:'✦'\}/);
  assert.match(ed,/\{route:'\.\/#\/marketing',fr:'Marketing',en:'Marketing',icon:'✦'\}/);
  assert.match(html,/<section id="v-marketing" hidden>/);
  assert.match(html,/marketing:'marketing'/);
  assert.match(html,/if\(v==='marketing'\)renderMarketing\(\);/);
  const fn=html.slice(html.indexOf('function renderMarketing'),html.indexOf('function quoteFromLead'));
  assert.ok(fn.length>200);
  assert.doesNotMatch(fn,/sb\.(insert|update|remove)\(/,'the page reads, it never writes');
  assert.deepEqual([...fn.matchAll(/sb\.rpc\('([^']+)'/g)].map(m=>m[1]),['owner_list_change_requests'],'its only server call lists the extras');
  assert.match(fn,/quoteFromLead\(l\)/,'« Créer le devis » is the usual action');
  // The brief lines are grouped under « Marketing ».
  for(const l of ['Public visé','Canaux souhaités','Budget publicitaire','Pages actuelles'])assert.match(html,new RegExp("\\['"+l+"', '[^']+', '"+l+"', 'm'\\]"));
});

test('the quote editor adds marketing lines and says what is not included',()=>{
  const ed=read('admin/devis.html');
  for(const [n,l] of [[7,'Plan marketing'],[8,'Flyer recto'],[9,'Flyer recto verso'],[10,'Réseaux sociaux (mois)']])
    assert.match(ed,new RegExp('data-preset="'+n+'">\\+ '+l.replace(/[()]/g,'\\$&')+'<'));
  const block=ed.slice(ed.indexOf("{l:'Plan marketing'"),ed.indexOf('  ];',ed.indexOf("{l:'Plan marketing'")));
  const sum=re=>{const m=block.slice(block.indexOf(re));return [...m.slice(0,m.indexOf(']]}')+3).matchAll(/, (\d+)\]/g)].reduce((a,x)=>a+Number(x[1]),0);};
  assert.equal(sum("{l:'Plan marketing'"),300);
  assert.equal(sum("{l:'Flyer recto',"),150);
  assert.equal(sum("{l:'Flyer recto verso'"),250);
  assert.match(block,/\{l:'Gestion des réseaux sociaux', s:'[^']*Budget publicitaire non compris\.', u:'mois', p:300, excl:'ads'\}/);
  assert.match(ed,/'L’impression des flyers et les frais d’envoi',\n    'Le budget publicitaire \(payé directement aux plateformes\)'/);
  assert.match(ed,/if \(p\.excl\) addExcl\(MARKETING_EXCL\[p\.excl\]\);/);
});

test('the admin Marketing page shows the marketing and video prices of the Catalogue, read only',()=>{
  const html=read('admin/index.html');
  assert.match(html,/var MK_PRICE = \/flyer\|marketing\|réseaux\|vid\[ée\]o\|voix\|sous-titres\|version verticale\|version anglaise\|secondes\/i;/);
  assert.match(html,/Mes tarifs marketing et vidéo/);
  assert.match(html,/<a href="#\/catalogue">Modifier dans le Catalogue<\/a>/);
});
