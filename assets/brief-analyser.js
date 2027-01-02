/* DZOFT brief analyser (29 Dec 2026, Phase B): paste the client's words, get priced step lines.
   Deterministic only — no AI, no invented price: every figure comes from assets/pricing-catalogue.js
   (owner overrides from settings.price_blocks matched by stable id). Synonyms FR+EN, a negation /
   deferral guard (« pas de paiement », « pas pour le lancement », « j'ai déjà un logo »), evidence
   quotes, unmatched text kept visible, missing-info questions, pack absorption and strict dedupe.
   The owner reviews and edits everything; nothing here sends or saves anything. */
(function(root,factory){
 'use strict';
 var catalogue=null;
 if(typeof module==='object'&&module.exports){try{catalogue=require('./pricing-catalogue.js');}catch(e){}}
 if(!catalogue&&root)catalogue=root.DzoftPricingCatalogue;
 var api=factory(catalogue);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftBriefAnalyser=api;
})(typeof window!=='undefined'?window:null,function(C){
 'use strict';
 function normalize(s){return C.normalize(s);}
 function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
 function sentences(text){
  return String(text||'').replace(/\s+/g,' ').split(/(?<=[.!?;])\s+|\n+/).map(function(s){return s.trim();}).filter(Boolean);
 }
 /* Negation / deferral / already-have guard, looked at inside the same sentence as the match. */
 var NEG_BEFORE=/\b(pas de|pas d|sans|aucun|aucune|non|jamais|no|not|without|never)\b[^,;]{0,40}$/;
 var DEFER=/\b(pas pour le lancement|pas tout de suite|plus tard|un jour|dans un second temps|not for the launch|not yet|later|one day|maybe later)\b/;
 var HAVE=/\b(j ai deja|nous avons deja|on a deja|deja un|deja une|deja fourni|deja fournie|deja fournis|existe deja|already have|already has|already provided|we have the|nous avons le|nous avons la)\b/;
 function matchState(clauseNorm,matchIndex,matchLength){
  var before=clauseNorm.slice(0,matchIndex);
  if(DEFER.test(clauseNorm))return 'deferred';
  /* « déjà fourni » only covers the item it sits next to (« Logo déjà
     fourni » in a composed kit brief), never the flyer asked for in the
     same pasted text; « j'ai déjà un logo » sits just before its item. */
  var haveRe=new RegExp(HAVE.source,'g'),have;
  while((have=haveRe.exec(clauseNorm))){
   var haveEnd=have.index+have[0].length;
   if((have.index<=matchIndex&&matchIndex-haveEnd<=12)||
      (have.index>=matchIndex&&have.index-(matchIndex+(matchLength||0))<=4))
    return 'provided';
  }
  if(NEG_BEFORE.test(before))return 'negated';
  return 'wanted';
 }
 function clauses(sentence){
  /* Clause boundaries are read on the raw sentence: normalize() drops commas. */
  return sentence.split(/[,;]|\b(?:mais|but)\b/i).map(function(c){return c.trim();}).filter(Boolean);
 }
 function findMatches(text){
  var found={};
  sentences(text).forEach(function(sentence){
   clauses(sentence).forEach(function(clause){
    var norm=' '+normalize(clause)+' ';
    C.ITEMS.forEach(function(item){
     (item.words||[]).forEach(function(word){
      var w=normalize(word.replace(/\*$/,''));
      if(w.length<3)return;
      var stem=/\*$/.test(word),needle=' '+w+(stem?'':' '),at=norm.indexOf(needle);
      if(at<0)return;
      var state=matchState(norm,at,w.length);
      var prev=found[item.id];
      if(!prev||(prev.state!=='wanted'&&state==='wanted'))
       found[item.id]={item:item,evidence:sentence.replace(/\s+/g,' ').slice(0,240),state:state};
     });
    });
   });
  });
  return found;
 }
 function lineFrom(item,opts){
  opts=opts||{};
  var price=opts.price!=null?opts.price:C.priceOf(item.id,opts.overrides);
  return {id:opts.id||item.id,label:opts.label||item.fr,desc:opts.desc!=null?opts.desc:(item.desc||''),
   qty:opts.qty||1,price:price,low:opts.low!=null?opts.low:item.low,high:opts.high!=null?opts.high:item.high,
   unit:item.unit,include:opts.include!==false,evidence:opts.evidence||'',confidence:opts.confidence||'high',
   steps:item.steps||[],surDevis:!!item.surDevis,proposed:!!item.proposed,family:item.family,
   absorbedBy:opts.absorbedBy||null,tag:opts.tag||''};
 }
 function partLines(item,evidence,overrides){
  var parts=item.parts||[],sum=parts.reduce(function(n,p){return n+p[2];},0);
  var effective=C.priceOf(item.id,overrides);
  var scale=sum&&effective!=null?effective/sum:1,allocated=0;
  return parts.map(function(p,i){
   var price=i===parts.length-1?Math.round((effective-allocated)*100)/100:Math.round(p[2]*scale*100)/100;
   allocated+=price;
   return {id:item.id+'.part'+(i+1),label:p[0],desc:p[1],qty:1,price:price,low:price,high:price,
    unit:'forfait',include:true,evidence:evidence||'',confidence:'high',steps:[],family:item.family,
    surDevis:false,proposed:false,absorbedBy:null,tag:item.fr};
  });
 }
 /* Strict dedupe: one line per id (quantities merged), flyer recto XOR recto-verso,
    pack components absorbed (kept visible, never billed), monthly kept apart. */
 function dedupe(lines){
  var byId={},out=[];
  lines.forEach(function(l){
   if(byId[l.id]){byId[l.id].qty=Math.max(byId[l.id].qty,l.qty);return;} /* same id twice = one prestation, never double-billed */
   byId[l.id]=l;out.push(l);
  });
  var flyer1=byId['mkt.print.flyer-recto'],flyer2=byId['mkt.print.flyer-recto-verso'];
  if(flyer1&&flyer2&&flyer1.include&&flyer2.include){
   flyer1.include=false;flyer1.absorbedBy='mkt.print.flyer-recto-verso';flyer1.tag='Remplacé par le recto-verso';
  }
  out.forEach(function(l){
   var item=C.byId(l.id);
   if(!item||!item.absorbs||!l.include)return;
   item.absorbs.forEach(function(cid){
    var c=byId[cid];
    if(c&&c.include){c.include=false;c.absorbedBy=l.id;c.tag='Absorbé par le pack';}
    /* absorbed preset parts of a component (flyer/plan parts) go with it */
    out.forEach(function(p){
     if(p.id.indexOf(cid+'.part')===0&&p.include){p.include=false;p.absorbedBy=l.id;p.tag='Absorbé par le pack';}
    });
   });
  });
  return out;
 }
 function totalsFor(lines){
  var once=0,low=0,high=0,monthly=0;
  (lines||[]).forEach(function(l){
   if(!l.include||(l.surDevis&&!(Number(l.price)>0)))return;
   var q=Number(l.qty)||0;
   if(l.unit==='mois'){monthly+=q*(Number(l.price)||0);return;}
   once+=q*(Number(l.price)||0);low+=q*(Number(l.low!=null?l.low:l.price)||0);high+=q*(Number(l.high!=null?l.high:l.price)||0);
  });
  once=Math.round(once*100)/100;monthly=Math.round(monthly*100)/100;
  /* Deposit on the one-off only; monthly is never in it. Monthly-only: no deposit. */
  var deposit=once<=0?0:(once<500?once:Math.round(once*50)/100);
  return {once:once,low:Math.round(low),high:Math.round(high),monthly:monthly,
   deposit:deposit,balance:Math.round((once-deposit)*100)/100};
 }
 function paymentTerms(t,opts){
  opts=opts||{};var en=!!opts.en,social=!!opts.social;
  var monthlySentence=social
   ?(en?'Social media management: invoiced every month, 3-month minimum commitment, then cancellable monthly.'
        :'Gestion des réseaux sociaux : facturée chaque mois, engagement minimum 3 mois, ensuite résiliable chaque mois.')
   :(en?'Maintenance: invoiced every month, no commitment.':'Maintenance : facturée chaque mois, sans engagement.');
  if(t.once<=0&&t.monthly>0)return en?'Monthly only: first month on order. '+monthlySentence
                                     :'Mensuel uniquement : premier mois à la commande. '+monthlySentence;
  var base=t.once<500
   ?(en?'Payment in full before work starts.':'Virement bancaire ; paiement intégral avant le démarrage')
   :(en?'50% before work starts, the balance on delivery.':'Virement bancaire ; 50 % avant le démarrage, solde à la livraison');
  return t.monthly>0?base+(en?' ':' ; ')+monthlySentence:base;
 }
 function durationSeconds(text){
  var norm=normalize(text),m=norm.match(/(\d{1,2})\s*(?:minutes|minute|min)\s*(\d{1,2})\s*(?:secondes|seconds|sec|s)?\b/);
  if(m)return parseInt(m[1],10)*60+parseInt(m[2],10);
  m=String(text||'').match(/(\d{1,2})\s*:\s*([0-5]\d)\b/); /* 1:30 */
  if(m)return parseInt(m[1],10)*60+parseInt(m[2],10);
  m=norm.match(/(\d{1,3})\s*(secondes|seconds|sec|s)\b/);
  if(m)return parseInt(m[1],10);
  m=norm.match(/(\d{1,2})\s*(minutes|minute|min)\b/);
  return m?parseInt(m[1],10)*60:null;
 }
 function analyse(text,opts){
  opts=opts||{};
  var overrides=opts.overrides||null;
  var found=findMatches(text),norm=' '+normalize(text)+' ';
  var wanted={},excluded=[];
  Object.keys(found).forEach(function(id){
   var f=found[id];
   if(f.state==='wanted')wanted[id]=f;
   else excluded.push({id:id,label:f.item.fr,state:f.state,evidence:f.evidence,
    reason:f.state==='deferred'?'Reporté par le brief (« pas pour le lancement » / plus tard) : non chiffré, à proposer en phase 2.'
      :f.state==='provided'?'Déjà fourni par le client : rien à chiffrer.'
      :'Exclu par le brief (négation) : jamais facturé.'});
  });
  var has=function(id){return !!wanted[id];};
  var lines=[],questions=[],excl=[],types=[];
  function addQuestions(item){(item.questions||[]).forEach(function(q){if(questions.indexOf(q)<0)questions.push(q);});}
  function addExcl(item){(item.excl||[]).forEach(function(x){if(excl.indexOf(x)<0)excl.push(x);});}
  function push(item,extra){
   extra=extra||{};extra.evidence=extra.evidence||(wanted[item.id]&&wanted[item.id].evidence)||'';
   extra.overrides=overrides;
   var l=lineFrom(item,extra);lines.push(l);addQuestions(item);addExcl(item);return l;
  }
  function pushParts(item){
   partLines(item,wanted[item.id]&&wanted[item.id].evidence,overrides).forEach(function(l){lines.push(l);});
   addQuestions(item);addExcl(item);
  }
  /* ---- project bases ---- */
  var isMobile=has('base.mobile')||/\b(application|app)\b/.test(norm)&&/\b(android|iphone|ios)\b/.test(norm);
  var isPwa=has('base.pwa'),isSite=has('base.site'),isPage=has('base.page');
  if(isMobile){types.push('Application mobile — Android + iOS');pushParts(C.byId('base.mobile'));}
  else if(isPwa){types.push('Application web installable (PWA)');pushParts(C.byId('base.pwa'));}
  else if(isSite){types.push('Site vitrine');pushParts(C.byId('base.site'));}
  else if(isPage){types.push('Page de présentation');pushParts(C.byId('base.page'));}
  var isApp=isMobile||isPwa;
  /* ---- app / site options, routed by context ---- */
  if(has('opt.accounts'))push(C.byId('opt.accounts'));
  if(has('app.booking')||has('opt.booking'))
   push(C.byId(isApp?'app.booking':'opt.booking'),{evidence:(wanted['app.booking']||wanted['opt.booking']).evidence});
  if(has('app.reminders')||has('opt.notif'))
   push(C.byId(isApp?'app.reminders':'opt.notif'),{evidence:(wanted['app.reminders']||wanted['opt.notif']).evidence});
  if(has('opt.inapp')||has('opt.pay'))
   push(C.byId(isMobile?'opt.inapp':'opt.pay'),{evidence:(wanted['opt.inapp']||wanted['opt.pay']).evidence});
  ['opt.admin','opt.offline','opt.device','opt.lang','opt.pages','opt.edit'].forEach(function(id){
   if(has(id))push(C.byId(id));
  });
  if(has('opt.content')&&!has('mkt.contenu.textes'))push(C.byId('opt.content'));
  /* ---- video: 3D XOR animated for one deliverable ---- */
  var seconds=durationSeconds(text);
  var is3d=has('video.3d'),isEditing=has('video.editing'),isTournage=has('video.tournage'),
   /* A bare duration only infers animation when no explicit style was asked. */
   isAnim=has('video.anim')||(!isEditing&&!isTournage&&(has('video.len30')||has('video.len45')||has('video.len60')||has('video.len75')||has('video.len90')));
  if(is3d){
   types.push('Vidéo 3D de présentation'+(seconds?' — '+seconds+' s':''));
   var item=C.byId('video.3d'),tranches=seconds&&seconds>30?Math.ceil((seconds-30)/30):0;
   item.steps.forEach(function(s,i){
    var extra=i===2?tranches*item.tranche.price:0;
    lines.push({id:'video.3d.step'+(i+1),label:s[0],desc:s[1],qty:1,price:s[2]+extra,
     low:s[2]+(i===2?tranches*item.tranche.low:0),high:s[2]+(i===2?tranches*item.tranche.high:0),
     unit:'forfait',include:true,evidence:wanted['video.3d'].evidence,confidence:'medium',
     steps:[],family:'video',surDevis:false,proposed:true,absorbedBy:null,tag:'Modèle 3D approuvé'});
   });
   /* Internal range follows the approved model, not the step allocation. */
   var stepLines=lines.filter(function(l){return l.id.indexOf('video.3d.step')===0;});
   var lowSum=stepLines.reduce(function(n,l){return n+l.low;},0),highSum=stepLines.reduce(function(n,l){return n+l.high;},0);
   var wantLow=item.low+tranches*item.tranche.low,wantHigh=item.high+tranches*item.tranche.high;
   stepLines[2].low+=wantLow-lowSum;stepLines[2].high+=wantHigh-highSum;
   addQuestions(item);addExcl(item);
   if(!seconds)questions.push('Quelle durée exacte pour la vidéo 3D (30, 45, 60 secondes…) ?');
   if(wanted['video.anim'])excluded.push({id:'video.anim',label:'Vidéo animée',state:'negated',
    evidence:wanted['video.anim'].evidence,reason:'Un seul style par vidéo : la 3D est retenue, l’animée n’est pas facturée en plus.'});
  }else if(isAnim){
   types.push('Vidéo animée de présentation'+(seconds?' — '+seconds+' s':''));
   /* Duration ladder (2 Jan 2027): the tier price is the TOTAL for the video, never an add-on. */
   var ev=(wanted['video.anim']||wanted['video.len30']||wanted['video.len45']||wanted['video.len60']||wanted['video.len75']||wanted['video.len90']||{}).evidence||'';
   if(!seconds||seconds<=15)pushParts(C.byId('video.anim'));
   else if(seconds<=30)push(C.byId('video.len30'),{evidence:ev});
   else if(seconds<=45)push(C.byId('video.len45'),{evidence:ev});
   else if(seconds<=60)push(C.byId('video.len60'),{evidence:ev});
   else if(seconds<=75)push(C.byId('video.len75'),{evidence:ev});
   else{
    push(C.byId('video.len90'),{evidence:ev});
    if(seconds>90){
     lines.push(lineFrom(C.byId('video.anim'),{id:'video.long',label:'Durée au-delà de 1 minute 30 — sur devis',
      price:0,low:0,high:0,evidence:ev,confidence:'low'}));
     lines[lines.length-1].surDevis=true;
     questions.push('Durée au-delà de 1 minute 30 : quel est le contenu exact, minute par minute ?');
    }
   }
   if(!seconds)questions.push('Quelle durée pour la vidéo (15, 30, 45, 60 secondes, 1 minute 15 ou 1 minute 30) ?');
  }else if(isEditing){types.push('Montage vidéo');push(C.byId('video.editing'));}
  if(isTournage){types.push('Tournage personnes réelles');push(C.byId('video.tournage'));}
  ['video.voice','video.subs','video.vertical','video.english','video.square','video.thumbnail','video.cutdown']
   .forEach(function(id){if(has(id))push(C.byId(id));});
  /* ---- marketing V1 ---- */
  var mktIds=['mkt.strategie.plan','mkt.strategie.audit','mkt.identite.logo','mkt.identite.charte',
   'mkt.identite.templates','mkt.identite.refonte','mkt.print.affiche','mkt.print.carte-visite',
   'mkt.print.menu','mkt.print.brochure','mkt.print.plv','mkt.print.adaptation',
   'mkt.social.pack-posts','mkt.social.reel','mkt.social.calendrier','mkt.social.profils',
   'mkt.seo.google-business','mkt.seo.avis','mkt.fidelite.setup','mkt.fidelite.campagne'];
  var flyerQty=1,flyerMatch=norm.match(/(\d+)\s+flyers?\s+(differents|different|différents)/);
  if(flyerMatch)flyerQty=parseInt(flyerMatch[1],10);
  if(has('mkt.print.flyer-recto-verso')||has('mkt.print.flyer-recto')){
   var flyer=C.byId(has('mkt.print.flyer-recto-verso')?'mkt.print.flyer-recto-verso':'mkt.print.flyer-recto');
   if(flyerQty>1)push(flyer,{qty:flyerQty});
   else pushParts(flyer);
   if(/\b\d{3,}\s*(flyers|exemplaires)\b/.test(norm))
    questions.push('Quantité imprimée : l’impression est exclue (fichier prêt à imprimer fourni) — faut-il estimer le coût imprimeur séparément ?');
  }
  mktIds.forEach(function(id){
   if(!has(id))return;
   var item=C.byId(id);
   if(item.parts)pushParts(item);else push(item);
  });
  if(has('mkt.contenu.textes')&&!has('opt.content'))push(C.byId('mkt.contenu.textes'));
  if(has('mkt.social.gestion'))push(C.byId('mkt.social.gestion'));
  /* Packs: proposed when at least three components are wanted (launch pack also on
     logo + flyer + Google), absorbing them — never pack + components together. */
  var wantedIds=Object.keys(wanted);
  ['mkt.pack.lancement','mkt.pack.identite','mkt.pack.print','mkt.pack.social-start','mkt.pack.video','mkt.pack.fidelite','mkt.pack.mensuel']
   .forEach(function(packId){
    var pack=C.byId(packId);
    var present=pack.absorbs.filter(function(cid){return wantedIds.indexOf(cid)>=0;});
    var launchCore=packId==='mkt.pack.lancement'&&has('mkt.identite.logo')&&has('mkt.seo.google-business')&&
     (has('mkt.print.flyer-recto-verso')||has('mkt.print.flyer-recto'));
    if(present.length>=3||launchCore||has(packId)){
     if(!lines.some(function(l){return l.id===packId;}))push(pack,{tag:'Pack — composants absorbés',confidence:'medium'});
    }
   });
  /* ---- sur devis: flagged, never auto-priced ---- */
  Object.keys(wanted).forEach(function(id){
   var item=wanted[id].item;
   if(!item.surDevis)return;
   var l=push(item,{price:0,low:0,high:0,include:false,confidence:'low',tag:'Sur devis — à chiffrer manuellement'});
   l.surDevis=true;addExcl(item);
  });
  /* ---- monthly care for a project base (separate, excludable) ---- */
  if(isMobile||isPwa)push(C.byId('care.app'),{evidence:'',confidence:'medium',tag:'Mensuel séparé'});
  else if(isSite||isPage)push(C.byId('care.site'),{evidence:'',confidence:'medium',include:false,tag:'Option mensuelle'});
  /* ---- options on the whole job: source files +30 %, print management +15 % ---- */
  if(/\b(fichiers sources|sources editables|source files|editable sources)\b/.test(norm)){
   var base=totalsFor(lines).once;
   lines.push({id:'opt.source-files',label:'Fichiers sources éditables (option +30 %)',
    desc:'Sources éditables ; les fichiers finaux sont toujours inclus.',qty:1,
    price:Math.round(base*C.OPTIONS.sourceFilesPct/100),low:0,high:0,unit:'forfait',include:true,
    evidence:'',confidence:'medium',steps:[],family:'option',surDevis:false,proposed:false,absorbedBy:null,tag:'Option +30 %'});
   lines[lines.length-1].low=lines[lines.length-1].high=lines[lines.length-1].price;
  }
  if(/\b(gestion impression|gerer l impression|print management|handle the printing)\b/.test(norm)){
   questions.push('Gestion impression (+15 %) : quel est le coût d’impression estimé chez l’imprimeur ?');
  }
  lines=dedupe(lines);
  /* ---- unmatched text: nothing silently dropped ---- */
  var matchedSentences={};
  Object.keys(found).forEach(function(id){matchedSentences[found[id].evidence]=true;});
  var unmatched=sentences(text).filter(function(s){
   return s.length>25&&!matchedSentences[s.replace(/\s+/g,' ').slice(0,240)]&&
    !/^(bonjour|hello|hi)\b/i.test(s);
  }).map(function(s){return {text:s.slice(0,240),reason:'Non reconnu : à chiffrer manuellement ou à exclure explicitement.'};});
  if(/\b(avant la rentree|le mois prochain|bientot|rapidement|urgent|next month|soon|asap)\b/.test(norm)&&
     !questions.some(function(q){return /date|échéance|délai/i.test(q);}))
   questions.push('Quelle est la date exacte visée, et est-elle ferme ?');
  if(!lines.filter(function(l){return l.include;}).length)
   questions.unshift('Le brief est vague : quel est le livrable principal (site, application, vidéo, marketing) ?');
  if(lines.some(function(l){return l.include&&/^mkt\./.test(l.id);})&&types.indexOf('Marketing')<0)types.push('Marketing');
  var vague=!lines.some(function(l){return l.include;});
  var confidence=vague?35:Math.max(45,Math.min(90,
   85-excluded.length*3-unmatched.length*4-(seconds||!is3d&&!isAnim?0:10)-
   lines.filter(function(l){return l.surDevis;}).length*8));
  var totals=totalsFor(lines);
  return {types:types,type:types.join(' + ')||'À préciser',lines:lines,excluded:excluded,
   unmatched:unmatched,questions:questions.slice(0,8),questionsEn:questions.slice(0,8).map(function(q){return QUESTION_EN[q]||q;}),exclusions:excl,confidence:confidence,
   vague:vague,totals:totals,seconds:seconds,
   payment:paymentTerms(totals,{social:lines.some(function(l){return l.id==='mkt.social.gestion'&&l.include;})})};
 }
 var QUESTION_EN={
  "Quels textes, horaires et tarifs doivent figurer sur la page ?":"What text, opening hours and prices should appear on the page?",
  "Combien de pages, et les textes/photos sont-ils déjà prêts ?":"How many pages, and are the text/photos already ready?",
  "Avez-vous déjà un nom de domaine et un hébergement ?":"Do you already have a domain name and hosting?",
  "Qui utilisera l’application, et pour faire quoi en priorité ?":"Who will use the app, and for what first?",
  "Android, iPhone, ou les deux ?":"Android, iPhone, or both?",
  "Quelle date de lancement visez-vous, et est-elle ferme ?":"What launch date are you aiming for, and is it firm?",
  "Un seul agenda, ou un agenda par personne ?":"One calendar, or one per person?",
  "Un seul agenda pour l’activité, ou un agenda par employé ?":"One calendar for the business, or one per employee?",
  "Quelles sont les règles d’annulation ?":"What are the cancellation rules?",
  "Quels textes et photos fournissez-vous, et lesquels faut-il produire ?":"Which text and photos will you supply, and which need producing?",
  "Que vendez-vous en ligne, et la livraison est-elle prévue ?":"What will you sell online, and is delivery planned?",
  "Connexion par e-mail, téléphone, ou boutons Apple / Google ?":"Sign-in by e-mail, phone, or Apple / Google buttons?",
  "Quelles notifications, et à quel moment ?":"Which notifications, and when?",
  "Combien de temps avant le rendez-vous le rappel doit-il partir ?":"How long before the appointment should the reminder go out?",
  "Qui d’autre doit avoir accès à la gestion ?":"Who else needs management access?",
  "Le montant est-il fixe ou un pourcentage ? Que se passe-t-il en cas d’annulation ?":"Is the amount fixed or a percentage? What happens on cancellation?",
  "Quelle durée, et où la vidéo sera-t-elle diffusée ?":"What length, and where will the video be shown?",
  "Textes, logo et photos : déjà prêts ?":"Text, logo and photos: already ready?",
  "Combien d’images ou de rushes, et quelle durée finale ?":"How many images or rushes, and what final length?",
  "Pouvez-vous fournir photos, plans ou dimensions du produit ?":"Can you supply product photos, plans or dimensions?",
  "Quel niveau de réalisme attendez-vous ?":"What level of realism do you expect?",
  "La durée est-elle ferme, et qui valide le script ?":"Is the length firm, and who approves the script?",
  "Où aura lieu le tournage, et qui sera filmé (autorisations d’image) ?":"Where will filming take place, and who will be filmed (image releases)?",
  "Voix femme ou homme, quel ton ? Le texte est-il déjà écrit ?":"Female or male voice, what tone? Is the script already written?",
  "Quel est l’objectif principal, et pour quelle échéance ?":"What is the main goal, and by when?",
  "Le nom exact est-il définitif ? Quelles couleurs aimez-vous ou détestez-vous ?":"Is the exact name final? Which colours do you like or dislike?",
  "Quel format, combien d’exemplaires imprimés, et qui distribue ?":"What format, how many printed copies, and who distributes them?",
  "Combien de plats ou produits, et les photos sont-elles prêtes ?":"How many dishes or products, and are the photos ready?",
  "Quelles plateformes, qui fournit photos/vidéos, et qui valide les publications ?":"Which platforms, who supplies photos/videos, and who approves posts?",
  "Les comptes existent-ils déjà, et avez-vous les accès ?":"Do the accounts already exist, and do you have access?",
  "Adresse et horaires définitifs ? La fiche existe-t-elle déjà ?":"Final address and hours? Does the listing already exist?",
  "Quelle récompense fidélité (ex. 8 achats = 1 produit offert) ?":"What loyalty reward (e.g. 8 purchases = 1 free product)?",
  'Quelle durée exacte pour la vidéo 3D (30, 45, 60 secondes…) ?':'What exact length for the 3D video (30, 45, 60 seconds…)?',
  'Durée au-delà de 90 secondes : quel est le contenu exact, minute par minute ?':'Length beyond 90 seconds: what is the exact content, minute by minute?',
  'Quelle durée pour la vidéo (30, 60, 90 secondes) ?':'What length for the video (30, 60, 90 seconds)?',
  'Quantité imprimée : l’impression est exclue (fichier prêt à imprimer fourni) — faut-il estimer le coût imprimeur séparément ?':'Printed quantity: printing is excluded (print-ready file supplied) — should the printer cost be estimated separately?',
  'Gestion impression (+15 %) : quel est le coût d’impression estimé chez l’imprimeur ?':'Print management (+15%): what is the estimated printer cost?',
  'Quelle est la date exacte visée, et est-elle ferme ?':'What is the exact target date, and is it firm?',
  'Le brief est vague : quel est le livrable principal (site, application, vidéo, marketing) ?':'The brief is vague: what is the main deliverable (website, app, video, marketing)?'};
 function questionsText(result,lang,client){
  var en=lang==='en';
  var qs=en?(result.questionsEn&&result.questionsEn.length?result.questionsEn:result.questions.map(function(q){return QUESTION_EN[q]||q;})):result.questions;
  var head=en?'Hello'+(client?' '+client:'')+',\n\nTo prepare an accurate quote, I need a few details:\n\n'
             :'Bonjour'+(client?' '+client:'')+',\n\nPour vous préparer un devis précis, j’aurais besoin de quelques précisions :\n\n';
  return head+qs.map(function(q,i){return (i+1)+'. '+q;}).join('\n')+
   (en?'\n\nThank you,\nRoland — DZOFT':'\n\nMerci d’avance,\nRoland — DZOFT');
 }
 function questionEn(q){return QUESTION_EN[q]||q;}
 return {analyse:analyse,analyze:analyse,totalsFor:totalsFor,dedupe:dedupe,
  paymentTerms:paymentTerms,questionsText:questionsText,findMatches:findMatches,esc:esc,
  questionEn:questionEn};
});
