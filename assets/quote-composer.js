/* DZOFT quote composer (31 Dec 2026, « Préparer depuis un projet »).
   Deterministic templates per service family, filled with the facts the
   owner ticked (assets/project-context.js). Prices come only from the
   Catalogue callback or stay « prix à fixer » for the owner to type —
   this module never invents a price (AI-video family included, decision
   31 Dec 2026: prix à fixer each time until a day rate is set).
   Negations in the client's intent are respected (« sans paroles » ->
   no voice-over line, an exclusion instead), legal flags become
   questions + conditions (mention IA, loi Évin, lieu/logo réel,
   licence musique, droits d'image), and every line keeps its source. */
(function(root,factory){
 'use strict';
 var api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftQuoteComposer=api;
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 function plain(s){return String(s==null?'':s).toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();}
 function has(text,re){return re.test(plain(text));}

 var EXCL_VIDEO='Toute modification après la remise du fichier final (nouveau devis)';
 var EXCL_PRINT='L’impression des flyers et les frais d’envoi';
 var EXCL_ADS='Le budget publicitaire (payé directement aux plateformes)';

 /* Catalogue-backed classic services (same ids as marketing-prepare). */
 var CLASSIC={
  video:{catalogueId:'video.anim',label:'Vidéo de présentation'},
  flyer1:{catalogueId:'mkt.print.flyer-recto',label:'Flyer recto'},
  flyer2:{catalogueId:'mkt.print.flyer-recto-verso',label:'Flyer recto verso'},
  plan:{catalogueId:'mkt.strategie.plan',label:'Plan marketing'},
  social:{catalogueId:'mkt.social.gestion',label:'Gestion des réseaux sociaux',month:true}};

 function line(l,s,q,u,p,source,extra){
  return Object.assign({l:l,s:s||'',q:q==null?1:q,u:u||'forfait',
   p:p==null?null:p,o:false,source:source||'manuel',
   priceToFix:p==null},extra||{});
 }
 function included(l,s,source){return line(l,s,1,'forfait',0,source||'inclus');}

 /* How many AI videos, and which shapes, from the intent text. */
 function aiVideoShape(intent){
  var t=plain(intent);
  var two=/\b(deux|2)\b[^.]{0,30}\bvideo/.test(t)||/\bvideo 1\b/.test(t)||
   (/histoire/.test(t)&&/lieu connecte|qr code/.test(t));
  var story=/histoire|story|recit/.test(t);
  var venue=/lieu connecte|qr code|sur place|dans le lieu|venue/.test(t);
  var d1=/30\s*(?:a|-)?\s*45/.test(String(intent||''))?'30 à 45 secondes':'30 à 45 secondes';
  var d2=/10\s*(?:a|-)?\s*15/.test(String(intent||''))?'10 à 15 secondes':'10 à 15 secondes';
  return {count:two?2:1,story:story||two,venue:venue&&two,d1:d1,d2:d2};
 }

 function aiVideoLines(intent,facts,mode){
  var sh=aiVideoShape(intent),n=sh.count;
  var name=factValue(facts,'name');
  var qr=facts.some(function(f){return /qr code/i.test(f.value);})||
   has(intent,/qr code/);
  var lines=[{h:1,l:'Vidéos IA'+(name?' — '+name:''),
   s:'Vidéos générées par intelligence artificielle, relues et montées par DZOFT.',
   source:'modèle vidéo IA'}];
  if(mode==='time'){
   lines.push(line('Production des '+(n>1?'deux vidéos':'vidéos IA'),
    'Storyboard, génération IA cohérente, montage, déclinaisons 9:16 et 16:9, mention IA et retouches compris.',
    n>1?2.5:1.5,'jour',null,'modèle vidéo IA · temps'));
   lines.push(included('Musique sous licence','Licence vérifiée avant livraison (voir conditions).','inclus'));
   return {lines:lines,shape:sh};
  }
  lines.push(line('Storyboard et direction créative',
   'Scènes, textes à l’écran et ordre de lecture validés avant génération.',
   1,'forfait',null,'modèle vidéo IA'));
  if(sh.story)lines.push(line('Vidéo 1 — histoire ('+sh.d1+')',
   'Le parcours du client, de la découverte à l’usage'+(qr?', avec le QR code':'')+'.',
   1,'forfait',null,'modèle vidéo IA'));
  if(sh.venue)lines.push(line('Vidéo 2 — lieu connecté ('+sh.d2+')',
   'Le lieu en action'+(qr?' : on scanne le QR code et tout s’ouvre':'')+'.',
   1,'forfait',null,'modèle vidéo IA'));
  if(!sh.story&&!sh.venue)lines.push(line('Vidéo IA ('+sh.d1+')',
   'Présentation du produit en images générées, textes courts lisibles sans le son.',
   1,'forfait',null,'modèle vidéo IA'));
  lines.push(line('Génération IA cohérente',
   'Personnages, lieux et couleurs constants d’une scène à l’autre ; coût de l’outil IA compris.',
   n,'vidéo',null,'modèle vidéo IA'));
  lines.push(line('Montage et finitions',
   'Rythme, textes, logo et appel à l’action ajoutés au montage.',
   n,'vidéo',null,'modèle vidéo IA'));
  lines.push(line('Musique sous licence',
   'Musique licenciée pour la diffusion prévue, justificatif conservé.',
   n,'vidéo',null,'modèle vidéo IA'));
  lines.push(line('Déclinaisons 9:16 et 16:9',
   'Version verticale (Instagram, TikTok, Stories) et horizontale, fichiers MP4 haute définition.',
   n,'vidéo',null,'modèle vidéo IA'));
  lines.push(included('Mention « images générées par IA »',
   'Mention portée sur les vidéos et dans la description de publication.','légal'));
  lines.push(included('Retouches',
   'Deux séries de corrections avant le fichier final ; aucune après sa remise.','inclus'));
  return {lines:lines,shape:sh};
 }

 function factValue(facts,kind){
  var f=(facts||[]).filter(function(x){return x.kind===kind;})[0];
  return f?f.value:'';
 }

 /* compose({intent, services, facts (ticked only), billing, priceFor,
    pricingMode:'lines'|'time', projectTitle})
    priceFor(catalogueId,label) -> {price,description,unit} | null */
 function compose(input){
  input=input||{};
  var intent=String(input.intent||''),services=input.services||[];
  var facts=input.facts||[],mode=input.pricingMode==='time'?'time':'lines';
  var lines=[],excl=[],conditions=[],questions=[];
  function addExcl(x){if(excl.indexOf(x)<0)excl.push(x);}
  function addQ(x){if(questions.indexOf(x)<0)questions.push(x);}
  function addCond(x){if(conditions.indexOf(x)<0)conditions.push(x);}

  var wantsAi=services.indexOf('videoai')>=0||
   (has(intent,/\bvideo ia\b|\bvideo generee|\bintelligence artificielle\b/)&&
    services.indexOf('video')<0);
  var shape=null;
  if(wantsAi){
   var ai=aiVideoLines(intent,facts,mode);shape=ai.shape;
   lines=lines.concat(ai.lines);
   addExcl(EXCL_VIDEO);
   addExcl('Le tournage avec des personnes réelles et la location de lieu');
   addExcl('La diffusion payante (budget publicitaire payé directement aux plateformes)');
   addCond('Livraison : fichiers MP4 haute définition en 9:16 et 16:9, par lien de téléchargement.');
   addCond('Délai compté à partir de la validation du storyboard et du paiement prévu.');
   addCond('Les images générées par intelligence artificielle sont signalées par une mention sur les vidéos.');
   addCond('Le client fournit logo, textes et accès nécessaires, et valide le storyboard avant génération.');
   if(!has(intent,/musique/))addQ('Musique : un style ou un titre précis, ou je propose une musique sous licence ?');
   addQ('Où seront diffusées les vidéos (site, Instagram, TikTok, écran sur place) ?');
   if(has(intent,/lieu reel|vrai lieu|notre salle|notre etablissement|logo reel/))
    addQ('Lieu / logo réel : ai-je l’accord écrit du lieu et du titulaire du logo pour les montrer ?');
  }
  services.forEach(function(id){
   if(id==='videoai')return;
   var c=CLASSIC[id];if(!c)return;
   var b=input.priceFor?input.priceFor(c.catalogueId,c.label):null;
   if(!b){addQ('Prix absent du Catalogue pour « '+c.label+' » : à fixer avant envoi.');}
   lines.push(line(c.label,b&&b.description||'',1,c.month?'mois':'forfait',
    b?Number(b.price):null,'catalogue',{qpId:c.catalogueId}));
   if(id==='video')addExcl(EXCL_VIDEO);
   if(id==='flyer1'||id==='flyer2')addExcl(EXCL_PRINT);
   if(id==='social')addExcl(EXCL_ADS);
  });

  /* Negations: what the client said NOT to do never becomes a line. */
  if(has(intent,/sans paroles|sans voix|pas de voix|aucune voix|sans dialogue/)){
   addExcl('La voix off et les dialogues (vidéos sans paroles, textes à l’écran)');
   lines=lines.filter(function(l){return !/voix off/i.test(l.l);});
  }
  if(has(intent,/pas de tournage|sans tournage|aucun tournage/))
   addExcl('Tout tournage sur place');
  if(has(intent,/sans musique|pas de musique/)){
   addExcl('La musique (vidéos livrées sans musique)');
   lines=lines.filter(function(l){return !/^musique/i.test(l.l);});
  }
  if(has(intent,/sans sous titres|pas de sous titres/))
   addExcl('Les sous-titres');
  else if(wantsAi&&!has(intent,/sous titres/))
   addQ('Sous-titres / textes à l’écran : indispensables pour une lecture sans le son ?');

  /* Legal flags. */
  if(has(intent,/\balcool\b|\bbiere\b|\bvin\b|\bcocktail|\bspiritueux\b|\bbar a\b/)){
   addCond('Communication sur l’alcool : mentions et limites de la loi Évin respectées ; aucune incitation à la consommation.');
   addQ('Alcool visible à l’écran : confirmer ce qui peut être montré (loi Évin).');
  }
  facts.filter(function(f){return f.kind==='rights';}).forEach(function(f){
   addQ('Droits à régler avant production : '+f.value+'.');});
  if(!has(intent,/delai|date|echeance|pour le|avant le/))
   addQ('Quelle date de livraison visez-vous, et est-elle ferme ?');
  if(!intent.trim())
   addQ('Que veut exactement le client ? (texte libre à compléter)');

  var billing=input.billing||{};
  if(billing.warning)
   addQ('Facturation : le devis doit-il être au nom de « '+billing.org+
    ' » ou de « '+billing.person+' » ? À choisir avant l’envoi.');

  var name=factValue(facts,'name')||input.projectTitle||'';
  var title=wantsAi?('Vidéos IA'+(name?' — '+name:''))
   :(name?'Prestation — '+name:'Nouvelle prestation');
  var summaryParts=[];
  if(name)summaryParts.push('Projet concerné : '+name+'.');
  var promise=factValue(facts,'promise');
  if(promise)summaryParts.push('En bref : '+promise);
  var feats=facts.filter(function(f){return f.kind==='feature';})
   .map(function(f){return f.value;}).slice(0,4);
  if(feats.length)summaryParts.push('Points clés : '+feats.join(' ; ')+'.');
  if(intent.trim())summaryParts.push('Demande du client : '+intent.trim().slice(0,600));

  return {title:title,summary:summaryParts.join('\n'),lines:lines,
   exclusions:excl,conditions:conditions,questions:questions,
   billingWarning:!!billing.warning,shape:shape,pricingMode:mode,
   delay:wantsAi?'À partir de la validation du storyboard':'',
   fix:wantsAi?'Deux séries de corrections avant le fichier final ; aucune après sa remise'
    :'Gratuites pendant 1 mois après la livraison'};
 }

 function totals(lines){
  var once=0,month=0,toFix=0;
  (lines||[]).forEach(function(l){
   if(l.h)return;
   if(l.p==null){toFix++;return;}
   if(l.u==='mois')month+=Number(l.p)*Number(l.q||1);
   else once+=Number(l.p)*Number(l.q||1);});
  var r=function(n){return Math.round(n*100)/100;};
  return {once:r(once),month:r(month),toFix:toFix};
 }

 return {compose:compose,totals:totals,aiVideoShape:aiVideoShape,
  CLASSIC:CLASSIC,plain:plain};
});
