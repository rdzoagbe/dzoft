/* DZOFT public price estimator (quote page, FR and EN).
   Shows a RANGE, never a price: only the written quote the client accepts sets the price.
   Rules kept by tests/public-estimate.test.cjs:
   - the payment sentence is the rule of CGV article 4;
   - the starting figure of each project type is the public « à partir de » price (services.html);
   - the « changes along the way » figures are the indicative scale of CGV article 3;
   - nothing here is saved or sent: the form only adds one line to the visitor's own request. */
(function(root,factory){
 'use strict';
 var catalogue=null;
 if(typeof module==='object'&&module.exports){try{catalogue=require('./pricing-catalogue.js');}catch(e){}}
 if(!catalogue&&root)catalogue=root.DzoftPricingCatalogue;
 var api=factory(catalogue);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftEstimate=api;
})(typeof window!=='undefined'?window:null,function(C){
 'use strict';
 /* Prices live in assets/pricing-catalogue.js (single versioned source, 29 Dec 2026):
    this file only turns them into the public range estimator. */
 /* Video (2 Jan 2027, Roland's duration ladder): one choice per group. « base » = starting price of a style,
    « total » = TOTAL price of an animated video of that length (15 s 250 € … 1 min 30 600 €, one format included),
    « quote » = priced case by case (filming, 3D, over 1 min 30): no figure is shown.
    Editing the client's own footage has one starting price whatever the length. */
 var VIDEO_GROUPS=[
  {id:'goal',fr:'À quoi servira la vidéo ?',en:'What is the video for?',items:[
   {id:'present',fr:'Présenter mon activité',en:'Present my business'},
   {id:'product',fr:'Promouvoir un produit, un site ou une application',en:'Promote a product, a site or an app'},
   {id:'ad',fr:'Publicité pour les réseaux sociaux',en:'Social media ad'},
   {id:'howto',fr:'Tutoriel ou mode d’emploi',en:'Tutorial or how-to'},
   {id:'event',fr:'Annoncer ou montrer un événement',en:'Announce or show an event'}]},
  {id:'style',fr:'Quel style de vidéo ?',en:'Which style of video?',items:[
   {id:'anim',fr:'Animation de textes, de photos et d’écrans',en:'Animated text, photos and screens',base:C.byId('video.anim').price},
   {id:'edit',fr:'Montage de vos propres images',en:'Editing of your own footage',base:C.byId('video.editing').price},
   {id:'real',fr:'Personnes réelles filmées',en:'Real people on camera',quote:true},
   {id:'3d',fr:'Animation 3D',en:'3D animation',quote:true}]},
  {id:'len',fr:'Quelle durée ?',en:'How long?',items:[
   {id:'15',fr:'Jusqu’à 15 secondes',en:'Up to 15 seconds',total:C.byId('video.anim').price},
   {id:'30',fr:'Jusqu’à 30 secondes',en:'Up to 30 seconds',total:C.byId('video.len30').price},
   {id:'45',fr:'Jusqu’à 45 secondes',en:'Up to 45 seconds',total:C.byId('video.len45').price},
   {id:'60',fr:'Jusqu’à 60 secondes',en:'Up to 60 seconds',total:C.byId('video.len60').price},
   {id:'75',fr:'Jusqu’à 1 minute 15',en:'Up to 1 minute 15',total:C.byId('video.len75').price},
   {id:'90',fr:'Jusqu’à 1 minute 30',en:'Up to 1 minute 30',total:C.byId('video.len90').price},
   {id:'more',fr:'Plus de 1 minute 30',en:'More than 1 minute 30',quote:true}]}
 ];
 /* Marketing (21 Dec 2026, Roland's prices: plan 300 €, flyer 150 € / 250 €, social media 300 € a month). The two questions
    describe the request only: they change no price. Monthly options (« month ») are shown apart, never added to the one-off total. */
 var MARKETING_GROUPS=[
  {id:'goal',fr:'Quel est votre objectif ?',en:'What is your goal?',items:[
   {id:'known',fr:'Faire connaître mon activité',en:'Make my business known'},
   {id:'clients',fr:'Attirer plus de clients',en:'Attract more customers'},
   {id:'launch',fr:'Lancer un produit, un site ou une application',en:'Launch a product, a site or an app'},
   {id:'event',fr:'Annoncer un événement ou une offre',en:'Announce an event or an offer'},
   {id:'unsure',fr:'Je ne sais pas encore',en:'Not sure yet'}]},
  {id:'for',fr:'Pour quel projet ?',en:'For which project?',items:[
   {id:'dzoft',fr:'Un site ou une application réalisé par DZOFT',en:'A site or an app built by DZOFT'},
   {id:'business',fr:'Mon activité actuelle',en:'My current business'},
   {id:'new',fr:'Un nouveau projet',en:'A new project'}]}
 ];
 var KINDS=C.publicKinds();
 KINDS['Vidéo de présentation'].groups=VIDEO_GROUPS;
 KINDS['Marketing'].groups=MARKETING_GROUPS;
 /* Indicative scale for requests added after the quote (CGV article 3). */
 var CHANGES=[
  {fr:'Retouche',en:'Small touch-up',price:10},
  {fr:'Petite évolution',en:'Small change',price:25},
  {fr:'Évolution moyenne',en:'Medium change',price:50},
  {fr:'Évolution importante',en:'Major change',price:100}
 ];
 function money(n){return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' €';}
 function compute(kind,ids,picks){
  var k=Object.prototype.hasOwnProperty.call(KINDS,kind)?KINDS[kind]:null;
  if(!k)return null;
  var chosen=k.options.filter(function(o){return (ids||[]).indexOf(o.id)>=0;});
  var low=k.from,high=k.from,out={from:k.from,chosen:chosen};
  if(k.groups){
   // One item per group; an unknown or missing choice falls back to the first item (the starting price).
   var pick={};
   k.groups.forEach(function(g){
    var want=picks&&Object.prototype.hasOwnProperty.call(picks,g.id)?String(picks[g.id]):'';
    pick[g.id]=g.items.filter(function(i){return i.id===want;})[0]||g.items[0];
   });
   out.picked=pick;out.open=true; // « à partir de »: the quote may be higher, never a ceiling
   if(pick.style){
    low=high=pick.style.base||k.from;
    if(pick.style.id==='anim'&&pick.len.total){low=high=pick.len.total;}
    out.quote=!!(pick.style.quote||pick.len.quote);
   }else low=high=0; // marketing: the price is what is ticked
  }
  var monthly=0;
  chosen.forEach(function(o){if(o.month)monthly+=o.low;else{low+=o.low;high+=o.high;}});
  if(k.groups&&!out.picked.style&&!low&&!monthly)low=high=k.from;
  out.low=low;out.high=high;out.monthly=monthly;
  return out;
 }
 function range(r,en){
  if(!r)return '';
  if(r.quote)return en?'Priced on request':'Sur devis';
  if(r.monthly){
   var month=money(r.monthly)+(en?' a month':' par mois');
   return (en?'From ':'À partir de ')+(r.low?money(r.low)+' + '+month:month);
  }
  if(r.open)return (en?'From ':'À partir de ')+money(r.low);
  if(!r.chosen.length)return (en?'From ':'À partir de ')+money(r.from);
  return en?('Between '+money(r.low)+' and '+money(r.high)):('Entre '+money(r.low)+' et '+money(r.high));
 }
 /* Payment rule of the terms (article 4): everything before the start under 500 €, half from 500 €. */
 var FULL_UNDER=500;
 function payNote(r,en){
  if(!r)return '';
  if(r.monthly){
   var each=en?'Social media management: invoiced every month.':'Gestion des réseaux sociaux : facturée chaque mois.';
   return r.low?payNote({low:r.low,high:r.high,open:r.open},en)+' '+each:each;
  }
  // A « from » price or a price on request can end on either side of 500 €: both cases are stated.
  if(!(r.quote||(r.open&&r.low<FULL_UNDER))){
  if(r.high<FULL_UNDER)return en?'Payment: in full before work starts.':'Paiement : en totalité avant le démarrage.';
  if(r.low>=FULL_UNDER)return en?'Payment: 50% before work starts, the balance on delivery.':'Paiement : 50 % avant le démarrage, le solde à la livraison.';
  }
  return en?'Payment: in full before the start under €500; from €500, 50% before the start and the balance on delivery.':'Paiement : en totalité avant le démarrage en dessous de 500 € ; à partir de 500 €, 50 % avant le démarrage et le solde à la livraison.';
 }
 /* One line for the visitor's own request, so the quote starts from what they saw. */
 function summary(kind,ids,en,picks){
  var r=compute(kind,ids,picks);
  if(!r)return '';
  var names=r.chosen.map(function(o){return en?o.en:o.fr;});
  if(r.picked&&!r.picked.style){
   var asked=['goal','for'].map(function(g){return en?r.picked[g].en:r.picked[g].fr;});
   return range(r,en)+(en?' (marketing: ':' (marketing : ')+asked.join(', ')+(names.length?(en?'; services: ':' ; services : ')+names.join(', '):'')+')';
  }
  if(r.picked){
   var what=['style','len','goal'].map(function(g){return en?r.picked[g].en:r.picked[g].fr;});
   return range(r,en)+(en?' (video: ':' (vidéo : ')+what.join(', ')+(names.length?(en?'; options: ':' ; options : ')+names.join(', '):'')+')';
  }
  return range(r,en)+(names.length?(en?' (options: ':' (options : ')+names.join(', ')+')':'');
 }
 function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
 function attach(box,select){
  if(!box||!select)return null;
  var en=document.documentElement.lang==='en',picked={},picks={},opened=false;
  var body=box.querySelector('[data-estimate-body]');
  function ids(){return Object.keys(picked).filter(function(id){return picked[id];});}
  function draw(){
   var kind=select.value,k=KINDS[kind];
   if(!k){
    body.innerHTML='<p class="est-empty">'+(en?'No problem: describe your idea below and I will suggest the right format. Starting prices:':'Pas de souci : décrivez votre idée ci-dessous, je vous proposerai la formule adaptée. Prix de départ :')+'</p>'+
     '<ul class="est-from">'+Object.keys(KINDS).map(function(name){return '<li><span>'+esc(en?KINDS[name].en:name)+'</span><b>'+(en?'from ':'dès ')+money(KINDS[name].from)+'</b></li>';}).join('')+'</ul>';
    return;
   }
   var r=compute(kind,ids(),picks);
   var groups=(k.groups||[]).map(function(g){
    return '<fieldset class="brief-group est-group" data-estimate-group="'+g.id+'"><legend>'+esc(en?g.en:g.fr)+'</legend><div class="choice-grid">'+g.items.map(function(i){
     var hint=i.quote?(en?'priced on request':'sur devis'):i.base?((en?'from ':'dès ')+money(i.base)):i.add?('+ '+money(i.add)):'';
     return '<label class="choice"><input type="radio" name="est-'+g.id+'" value="'+i.id+'"'+(r.picked[g.id].id===i.id?' checked':'')+'><span>'+esc(en?i.en:i.fr)+
      (hint?'<small class="est-plus">'+esc(hint)+'</small>':'')+'</span></label>';
    }).join('')+'</div>'+(g.id==='len'?'<p class="fhelp" data-estimate-len-note hidden>'+(en?'The length changes the price of an animated video only.':'La durée ne change le prix que pour une vidéo animée.')+'</p>':'')+'</fieldset>';
   }).join('');
   var included=k.groups&&!k.groups.some(function(g){return g.id==='style';})?
    (en?'Included: a first talk to understand your project, proposals to approve before the final version, and the final files. Not included: printing, advertising budget, bought photos or licences.':'Compris : un premier échange pour comprendre votre projet, des propositions à valider avant la version finale et les fichiers finaux. Non compris : impression, budget publicitaire, achat de photos ou de licences.'):
    k.groups?
    (en?'Included: a script approved before production, two rounds of corrections and royalty-free music. Not included: filming, actors, paid licences and any change after the final file is delivered.':'Compris : un script validé avant la production, deux séries de corrections et une musique libre de droits. Non compris : tournage, comédiens, licences payantes et toute modification après la remise du fichier final.'):
    (en?'Optional maintenance: from ':'Maintenance, facultative : dès ')+money(k.care)+(en?' a month. Accounts in your name (domain, app stores) are not included.':' par mois. Les comptes à votre nom (nom de domaine, stores) ne sont pas compris.');
   body.innerHTML=groups+'<fieldset class="brief-group" aria-label="'+(en?'Options':'Options')+'">'+
    '<p class="fhelp">'+(en?'Tick what you need. The range updates as you go; untick to see the difference.':'Cochez ce dont vous avez besoin. La fourchette se met à jour ; décochez pour voir la différence.')+'</p>'+
    '<div class="choice-grid">'+k.options.map(function(o){
     return '<label class="choice"><input type="checkbox" data-estimate-option="'+o.id+'"'+(picked[o.id]?' checked':'')+'><span>'+esc(en?o.en:o.fr)+
      '<small class="est-plus">+ '+money(o.low)+(o.high>o.low?(en?' to ':' à ')+money(o.high):'')+(o.month?(en?' a month':' par mois'):'')+'</small></span></label>';
    }).join('')+'</div></fieldset>'+
    '<div class="est-result" role="status" aria-live="polite"><span>'+(en?'Indicative estimate':'Estimation indicative')+'</span><strong data-estimate-range>'+esc(range(r,en))+'</strong>'+
    '<small>'+esc(included)+'</small><small class="est-pay" data-estimate-pay>'+esc(payNote(r,en))+'</small></div>'+
    '<details class="est-changes"><summary>'+(en?'What if the project changes along the way?':'Et si le projet change en cours de route ?')+'</summary>'+
    '<p>'+(en?'Anything added after the quote is priced in writing first, and nothing starts without your written “yes”. Indicative scale, per unit:':'Toute demande en plus du devis est d’abord chiffrée par écrit, et rien ne commence sans votre « oui » écrit. Barème indicatif, par unité :')+'</p>'+
    '<ul>'+CHANGES.map(function(c){return '<li><span>'+esc(en?c.en:c.fr)+'</span><b>'+money(c.price)+'</b></li>';}).join('')+'</ul>'+
    '<a href="cgv.html">'+(en?'Details in the terms (article 3)':'Le détail dans les conditions générales (article 3)')+'</a></details>'+
    '<p class="est-legal">'+(en?'This is an indicative estimate with no commitment, not a quote. Only the free written quote you accept sets the price. Net prices, VAT not applicable (article 293 B of the French General Tax Code).':'Estimation indicative et sans engagement : ce n’est pas un devis. Seul le devis écrit et gratuit que vous acceptez fixe le prix. Prix nets, TVA non applicable, article 293 B du CGI.')+'</p>';
  }
  // Only the figures are rewritten on a choice: the fields keep the focus.
  function refresh(){
   var r=compute(select.value,ids(),picks),out=body.querySelector('[data-estimate-range]');
   if(out&&r)out.textContent=range(r,en);
   var pay=body.querySelector('[data-estimate-pay]');
   if(pay&&r)pay.textContent=payNote(r,en);
   var note=body.querySelector('[data-estimate-len-note]');
   if(note&&r&&r.picked&&r.picked.style)note.hidden=r.picked.style.id!=='edit';
  }
  body.addEventListener('change',function(e){
   var t=e.target,id=t&&t.getAttribute&&t.getAttribute('data-estimate-option');
   var group=t&&t.type==='radio'&&t.closest?t.closest('[data-estimate-group]'):null;
   if(group){picks[group.getAttribute('data-estimate-group')]=t.value;refresh();return;}
   if(!id)return;
   picked[id]=t.checked;
   /* Flyer recto XOR recto-verso (29 Dec 2026): one flyer, one face choice — never both billed. */
   if(t.checked&&(id==='flyer1'||id==='flyer2')){
    var other=id==='flyer1'?'flyer2':'flyer1';picked[other]=false;
    var box=body.querySelector('[data-estimate-option="'+other+'"]');if(box)box.checked=false;
   }
   refresh();
  });
  select.addEventListener('change',function(){picked={};picks={};draw();});
  draw();
  return {
   /* Empty until the visitor has opened the estimator: nothing is added behind their back. */
   line:function(){return opened?summary(select.value,ids(),en,picks):'';},
   /* Called when the visitor reaches the step that shows the estimate. */
   seen:function(){opened=true;},
   reset:function(){opened=false;picked={};picks={};draw();}
  };
 }
 return {KINDS:KINDS,CHANGES:CHANGES,FULL_UNDER:FULL_UNDER,payNote:payNote,compute:compute,range:range,summary:summary,money:money,attach:attach};
});
