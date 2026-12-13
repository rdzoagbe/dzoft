/* DZOFT public price estimator (quote page, FR and EN).
   Shows a RANGE, never a price: only the written quote the client accepts sets the price.
   Rules kept by tests/public-estimate.test.cjs:
   - the starting figure of each project type is the public « à partir de » price (services.html);
   - the « changes along the way » figures are the indicative scale of CGV article 3;
   - nothing here is saved or sent: the form only adds one line to the visitor's own request. */
(function(root,factory){
 'use strict';
 var api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftEstimate=api;
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 /* Options: [id, français, English, low €, high €]. Edit prices here only. */
 var O={
  booking:['booking','Prise de rendez-vous en ligne','Online booking',50,150],
  lang:['lang','Une deuxième langue','A second language',100,200],
  content:['content','Aide pour les textes et les photos','Help with texts and photos',50,150],
  pages:['pages','Six pages ou plus','Six pages or more',100,250],
  edit:['edit','Modifier vous-même les textes et les photos','Edit texts and photos yourself',100,250],
  pay:['pay','Commande ou paiement en ligne','Online orders or payments',150,400],
  accounts:['accounts','Comptes utilisateurs (inscription, connexion)','User accounts (sign-up, sign-in)',150,300],
  notif:['notif','Notifications','Notifications',100,200],
  offline:['offline','Fonctionnement sans connexion','Works without a connection',100,250],
  device:['device','Appareil photo ou position','Camera or location',100,200],
  admin:['admin','Espace d’administration pour vous','An admin area for you',150,400],
  inapp:['inapp','Paiements ou abonnements dans l’application','In-app payments or subscriptions',200,500]
 };
 function opt(key,low,high){var o=O[key];return {id:o[0],fr:o[1],en:o[2],low:low==null?o[3]:low,high:high==null?o[4]:high};}
 /* Keys are the values of the « Type de projet » list (sent in French from both pages). */
 var KINDS={
  'Page de présentation':{from:200,en:'One-page website',options:[opt('booking',50,100),opt('lang',50,100),opt('content')]},
  'Site vitrine':{from:400,en:'Showcase website',options:[opt('pages'),opt('booking'),opt('lang'),opt('edit'),opt('pay'),opt('content')]},
  'Application web installable (PWA)':{from:700,en:'Installable web app (PWA)',options:[opt('accounts'),opt('notif'),opt('offline'),opt('device'),opt('pay'),opt('admin'),opt('lang',100,250)]},
  'Application mobile':{from:1500,en:'Mobile app',options:[opt('accounts'),opt('notif'),opt('offline'),opt('device'),opt('inapp'),opt('admin'),opt('lang',100,250)]}
 };
 /* Indicative scale for requests added after the quote (CGV article 3). */
 var CHANGES=[
  {fr:'Retouche',en:'Small touch-up',price:10},
  {fr:'Petite évolution',en:'Small change',price:25},
  {fr:'Évolution moyenne',en:'Medium change',price:50},
  {fr:'Évolution importante',en:'Major change',price:100}
 ];
 var CARE=15;
 function money(n){return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' €';}
 function compute(kind,ids){
  var k=Object.prototype.hasOwnProperty.call(KINDS,kind)?KINDS[kind]:null;
  if(!k)return null;
  var chosen=k.options.filter(function(o){return (ids||[]).indexOf(o.id)>=0;});
  var low=k.from,high=k.from;
  chosen.forEach(function(o){low+=o.low;high+=o.high;});
  return {from:k.from,low:low,high:high,chosen:chosen};
 }
 function range(r,en){
  if(!r)return '';
  if(!r.chosen.length)return (en?'From ':'À partir de ')+money(r.from);
  return en?('Between '+money(r.low)+' and '+money(r.high)):('Entre '+money(r.low)+' et '+money(r.high));
 }
 /* One line for the visitor's own request, so the quote starts from what they saw. */
 function summary(kind,ids,en){
  var r=compute(kind,ids);
  if(!r)return '';
  var names=r.chosen.map(function(o){return en?o.en:o.fr;});
  return range(r,en)+(names.length?(en?' (options: ':' (options : ')+names.join(', ')+')':'');
 }
 function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
 function attach(box,select){
  if(!box||!select)return null;
  var en=document.documentElement.lang==='en',picked={},opened=false;
  var body=box.querySelector('[data-estimate-body]');
  function ids(){return Object.keys(picked).filter(function(id){return picked[id];});}
  function draw(){
   var kind=select.value,k=KINDS[kind];
   if(!k){
    body.innerHTML='<p class="est-empty">'+(en?'Choose a type of project above to see a price range.':'Choisissez un type de projet ci-dessus pour voir une fourchette de prix.')+'</p>'+
     '<ul class="est-from">'+Object.keys(KINDS).map(function(name){return '<li><span>'+esc(en?KINDS[name].en:name)+'</span><b>'+(en?'from ':'dès ')+money(KINDS[name].from)+'</b></li>';}).join('')+'</ul>';
    return;
   }
   var r=compute(kind,ids());
   body.innerHTML='<fieldset class="brief-group"><legend>'+(en?'What should it include?':'Que doit-il comprendre ?')+'</legend>'+
    '<p class="fhelp">'+(en?'Tick what you need. The range updates as you go; untick to see the difference.':'Cochez ce dont vous avez besoin. La fourchette se met à jour ; décochez pour voir la différence.')+'</p>'+
    '<div class="choice-grid">'+k.options.map(function(o){
     return '<label class="choice"><input type="checkbox" data-estimate-option="'+o.id+'"'+(picked[o.id]?' checked':'')+'><span>'+esc(en?o.en:o.fr)+
      '<small class="est-plus">+ '+money(o.low)+(en?' to ':' à ')+money(o.high)+'</small></span></label>';
    }).join('')+'</div></fieldset>'+
    '<div class="est-result" role="status" aria-live="polite"><span>'+(en?'Indicative estimate':'Estimation indicative')+'</span><strong data-estimate-range>'+esc(range(r,en))+'</strong>'+
    '<small>'+(en?'Optional monthly care: from ':'Suivi mensuel, facultatif : dès ')+money(CARE)+(en?' a month. Accounts in your name (domain, app stores) are not included.':' par mois. Les comptes à votre nom (nom de domaine, stores) ne sont pas compris.')+'</small></div>'+
    '<div class="est-changes"><b>'+(en?'What if the project changes along the way?':'Et si le projet change en cours de route ?')+'</b>'+
    '<p>'+(en?'Anything added after the quote is priced in writing first, and nothing starts without your written “yes”. Indicative scale, per unit:':'Toute demande en plus du devis est d’abord chiffrée par écrit, et rien ne commence sans votre « oui » écrit. Barème indicatif, par unité :')+'</p>'+
    '<ul>'+CHANGES.map(function(c){return '<li><span>'+esc(en?c.en:c.fr)+'</span><b>'+money(c.price)+'</b></li>';}).join('')+'</ul>'+
    '<a href="cgv.html">'+(en?'Details in the terms (article 3)':'Le détail dans les conditions générales (article 3)')+'</a></div>'+
    '<p class="est-legal">'+(en?'This is an indicative estimate with no commitment, not a quote. Only the free written quote you accept sets the price. Net prices, VAT not applicable (article 293 B of the French General Tax Code).':'Estimation indicative et sans engagement : ce n’est pas un devis. Seul le devis écrit et gratuit que vous acceptez fixe le prix. Prix nets, TVA non applicable, article 293 B du CGI.')+'</p>';
  }
  body.addEventListener('change',function(e){
   var id=e.target&&e.target.getAttribute&&e.target.getAttribute('data-estimate-option');
   if(!id)return;
   picked[id]=e.target.checked;
   var r=compute(select.value,ids()),out=body.querySelector('[data-estimate-range]');
   if(out&&r)out.textContent=range(r,en);
  });
  select.addEventListener('change',function(){picked={};draw();});
  box.addEventListener('toggle',function(){if(box.open)opened=true;});
  draw();
  return {
   /* Empty until the visitor has opened the estimator: nothing is added behind their back. */
   line:function(){return opened?summary(select.value,ids(),en):'';},
   reset:function(){opened=false;picked={};box.open=false;draw();}
  };
 }
 return {KINDS:KINDS,CHANGES:CHANGES,CARE:CARE,compute:compute,range:range,summary:summary,money:money,attach:attach};
});
