/* DZOFT admin · « Préparer depuis un projet existant » (Marketing page, 23 Dec 2026, Roland's request).
   One short form: a signed project (finished ones too) and what the client wants. It creates ONE private draft quote with
   the client's details, a summary of the project and the Catalogue prices, linked to the project (source_quote_id).
   - The original quote, its invoices and its payments are only read, never written.
   - Nothing is sent: the draft is not shared; the message to the client is copied or opened, Roland presses Send.
   - The video direction is private: kept in quotes.video_direction only when the owner presses « Enregistrer la direction »,
     never in the quote's own data, so it cannot reach the quote, a PDF or the client area.
     It is written from fixed phrases only: no text typed by or about the client is ever copied into it.
   31 Dec 2026: optional project analysis (assets/project-context.js + assets/quote-composer.js) —
   owner-triggered public GitHub scan, site homepage, brand kit and history become ticked facts,
   then a composed draft (AI-video family at « prix à fixer », never an invented price) with
   exclusions, conditions in the quote notes, questions and a billing-entity warning.
   Provenance + questions live in the private brief_snapshot, never in the client data. */
(function(global){
'use strict';
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var isEn=function(){return document.documentElement.lang==='en';};
var tr=function(fr,en){return isEn()?en:fr;};
var plain=function(s){return String(s==null?'':s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();};
var money=function(n){return (Math.round(n*100)/100).toLocaleString(isEn()?'en-GB':'fr-FR',{style:'currency',currency:'EUR'});};
var round=function(n){return Math.round(n*100)/100;};
/* What can be asked for; « label » is the name of the Catalogue item that gives the price. */
/* Stable catalogue ids (29 Dec 2026): renaming a Catalogue label no longer breaks this flow;
   the versioned catalogue (assets/pricing-catalogue.js) is the price fallback. */
var C=global.DzoftPricingCatalogue||null;
var SERVICES=[
 {id:'video',catalogueId:'video.anim',label:'Vidéo de présentation',en:'Presentation video'},
 {id:'flyer1',catalogueId:'mkt.print.flyer-recto',label:'Flyer recto',en:'One-sided flyer',group:'flyer'},
 {id:'flyer2',catalogueId:'mkt.print.flyer-recto-verso',label:'Flyer recto verso',en:'Two-sided flyer',group:'flyer'},
 {id:'plan',catalogueId:'mkt.strategie.plan',label:'Plan marketing',en:'Marketing plan'},
 {id:'social',catalogueId:'mkt.social.gestion',label:'Gestion des réseaux sociaux',en:'Social media management',month:true},
 {id:'videoai',label:'Vidéos IA',en:'AI videos',priceToFix:true}
];
/* Inside a video (23 Dec 2026, Roland: « I need to be able to choose the options »): the parts of the base price and the
   options of the Catalogue, each with its own box. Only what is ticked goes into the quote. The parts are those of the quote
   editor; they are offered one by one only while they add up to the Catalogue price, else the video is one line. */
var PARTS=[
 {id:'script',l:'Script',s:'Écrit avec vous et validé avant la production',p:60,en:'Script'},
 {id:'edit',l:'Animation et montage',s:'Textes, photos et écrans, à vos couleurs, avec votre logo',p:150,en:'Animation and editing'},
 {id:'music',l:'Musique libre de droits et deux séries de corrections',s:'Corrections demandées avant le fichier final',p:40,en:'Royalty-free music and two rounds of corrections'}
];
var OPTIONS=[
 {id:'vertical',catalogueId:'video.vertical',label:'Version verticale (Instagram, TikTok, Stories)',en:'Vertical version (Instagram, TikTok, Stories)'},
 {id:'english',catalogueId:'video.english',label:'Version anglaise',en:'English version'},
 {id:'voice',catalogueId:'video.voice',label:'Voix off',en:'Voice-over'},
 {id:'subs',catalogueId:'video.subs',label:'Sous-titres',en:'Subtitles'},
 {id:'s30',catalogueId:'video.len30',label:'Vidéo animée jusqu’à 30 secondes',en:'Animated video up to 30 seconds',group:'len',seconds:30},
 {id:'s45',catalogueId:'video.len45',label:'Vidéo animée jusqu’à 45 secondes',en:'Animated video up to 45 seconds',group:'len',seconds:45},
 {id:'s60',catalogueId:'video.len60',label:'Vidéo animée jusqu’à 60 secondes',en:'Animated video up to 60 seconds',group:'len',seconds:60},
 {id:'s75',catalogueId:'video.len75',label:'Vidéo animée jusqu’à 1 minute 15',en:'Animated video up to 1 minute 15',group:'len',seconds:75},
 {id:'s90',catalogueId:'video.len90',label:'Vidéo animée jusqu’à 1 minute 30',en:'Animated video up to 1 minute 30',group:'len',seconds:90}
];
/* Same sentences as the quote editor (admin/devis.html): tests/marketing-prepare.test.cjs keeps them equal. */
var FIX='Gratuites pendant 1 mois après la livraison',VIDEO_FIX='Deux séries de corrections avant le fichier final ; aucune après sa remise';
var EXCL={video:'Toute modification après la remise du fichier final (nouveau devis)',print:'L’impression des flyers et les frais d’envoi',ads:'Le budget publicitaire (payé directement aux plateformes)'};
function payment(total){return total>0&&total<500?{pct:'100',pay:'Virement bancaire ; paiement intégral avant le démarrage'}:{pct:'50',pay:'Virement bancaire ; 50 % avant le démarrage, solde à la livraison'};}
var MONTHLY_PAY='Virement bancaire ; mensuel uniquement, premier mois à la commande. Gestion des réseaux sociaux : facturée chaque mois, engagement minimum 3 mois, ensuite résiliable chaque mois';
var SOCIAL_DESC='Pack défini : 8 posts + 4 stories + 1 reel par mois + rapport mensuel. Engagement minimum 3 mois, ensuite résiliable chaque mois. Budget publicitaire non compris.';

/* ---- the project ---- */
function signed(q){return q&&(q.accepted_data||q.data)||{};}
function headings(q){return (signed(q).lines||[]).filter(function(l){return l&&l.h&&l.l;}).map(function(l){return String(l.l).trim();});}
function title(q){var h=headings(q)[0];if(h)return h;var l=(signed(q).lines||[]).filter(function(x){return x&&x.l;})[0];return l?String(l.l).trim():'';}
function finished(q){var s=Array.isArray(q.steps)?q.steps:[];return s.length>0&&s.every(function(x){return x&&x.done;});}
function dateFr(v){var d=new Date(v);return isNaN(d)?'':d.toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});}
/* First paragraph of the project text, when it is a sentence (not a form line « Budget : … »), without contact details. */
function brief(text){
 var p=String(text||'').split(/\n/).map(function(x){return x.trim();}).filter(function(x){return x&&!/^[^:.]{2,45}\s:\s/.test(x);})[0]||'';
 p=p.replace(/\S+@\S+/g,'').replace(/\+?\d[\d\s().-]{7,}\d/g,'').replace(/https?:\S+/g,'').replace(/\s+/g,' ').trim();
 return p.length>220?p.slice(0,217).replace(/\s+\S*$/,'')+'…':p;
}
/* The summary the client will read in the quote (always in French, editable before the draft is created). */
function summary(q){
 var d=signed(q),t=title(q),parts=(d.lines||[]).filter(function(l){return l&&!l.h&&!l.o&&l.l;}).map(function(l){return String(l.l).trim();}).slice(0,6);
 var b=brief(d.f&&d.f.desc);
 return ['Projet concerné : '+(t?t+' ':'')+'(devis '+(q.numero||'—')+(q.accepted_at?', signé le '+dateFr(q.accepted_at):'')+').',
  b?'En bref : '+b:'',parts.length?'Déjà réalisé ou prévu dans ce projet : '+parts.join(' ; ')+'.':''].filter(Boolean).join('\n');
}

/* ---- the draft ---- */
function find(blocks,label,catalogueId){
 var rows=(blocks||[]).filter(function(b){return b&&b.price!==''&&b.price!=null&&Number(b.price)>=0;});
 var byId=catalogueId&&rows.filter(function(b){return b.id===catalogueId;})[0];
 if(byId)return byId;
 var n=plain(label),byLabel=rows.filter(function(b){return plain(b.label)===n;})[0];
 if(byLabel)return byLabel;
 var item=C&&catalogueId&&C.byId(catalogueId);
 return item?{id:item.id,label:item.fr,price:item.price,unit:item.unit,description:item.desc||''}:null;
}
function chosen(ids){return SERVICES.filter(function(s){return ids.indexOf(s.id)>=0;});}
function hasParts(blocks){var b=find(blocks,'Vidéo de présentation','video.anim');return !!b&&Number(b.price)===PARTS.reduce(function(n,x){return n+x.p;},0);}
function videoLines(blocks,pick){
 var parts=pick&&pick.parts||PARTS.map(function(x){return x.id;}),options=pick&&pick.options||[],out;
 /* Duration ladder (2 Jan 2027): a ticked duration is the TOTAL price of the video, replacing the 15-second parts. */
 var lenOpt=OPTIONS.filter(function(x){return x.group==='len'&&options.indexOf(x.id)>=0;})[0];
 if(lenOpt){
  var lb=find(blocks,lenOpt.label,lenOpt.catalogueId);if(!lb)throw new Error(tr('Prix absent du Catalogue : ','Price missing from the Catalogue: ')+lenOpt.label);
  out=[{h:1,l:'Vidéo de présentation',s:'Vidéo animée, un format au choix, fichier MP4 en haute définition.',qpBase:'video'},
       {l:lenOpt.label,s:String(lb.description||''),q:1,u:'forfait',p:Number(lb.price),o:false}];
 }else if(hasParts(blocks)){
  out=[{h:1,l:'Vidéo de présentation',s:'Vidéo animée jusqu’à 15 secondes, un format au choix, fichier MP4 en haute définition.',qpBase:'video'}];
  PARTS.forEach(function(x){if(parts.indexOf(x.id)>=0)out.push({l:x.l,s:x.s,q:1,u:'forfait',p:x.p,o:false});});
 }else out=lines(['video'],blocks,null,true);
 OPTIONS.forEach(function(x){
  if(x.group==='len'||options.indexOf(x.id)<0)return;
  var b=find(blocks,x.label,x.catalogueId);if(!b)throw new Error(tr('Prix absent du Catalogue : ','Price missing from the Catalogue: ')+x.label);
  out.push({l:x.label,s:String(b.description||''),q:1,u:'forfait',p:Number(b.price),o:false});
 });
 return out.length===1&&out[0].h?[]:out; // nothing ticked inside the video: no empty title
}
function lines(ids,blocks,pick,whole){
 ids=ids.filter(function(x){return x!=='videoai';});
 if(!whole&&ids.indexOf('video')>=0)return videoLines(blocks,pick).concat(lines(ids.filter(function(x){return x!=='video';}),blocks,null,true));
 return chosen(ids).map(function(s){
  var b=find(blocks,s.label,s.catalogueId);if(!b)throw new Error(tr('Prix absent du Catalogue : ','Price missing from the Catalogue: ')+s.label);
  var l={l:s.label,s:s.id==='social'?SOCIAL_DESC:String(b.description||''),q:1,u:s.month?'mois':'forfait',p:Number(b.price),o:false,qpId:s.catalogueId};
  if(s.id==='video')l.qpBase='video'; // the quote calculator then knows the base video is already there
  return l;
 });
}
function totals(ls){var once=0,month=0;ls.forEach(function(l){if(l.h)return;if(l.u==='mois')month+=l.p*l.q;else once+=l.p*l.q;});return {once:round(once),month:round(month)};}
function nextNumber(rows,year){
 var max=0;(rows||[]).forEach(function(q){var m=/^D-(\d{4})-(\d+)$/.exec(q.numero||'');if(m&&+m[1]===year)max=Math.max(max,+m[2]);});
 return 'D-'+year+'-'+String(max+1).padStart(3,'0');
}
function iso(d){return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);}
function draft(o){
 var q=o.project,c=o.client||{},old=signed(q).f||{},comp=o.composed||null;
 var ls=comp?comp.lines.map(function(l){return l.h?{h:1,l:l.l,s:l.s||''}:
   Object.assign({l:l.l,s:l.s||'',q:l.q==null||isNaN(Number(l.q))?1:Number(l.q),u:l.u||'forfait',p:Number(l.p)||0,o:false},
    l.qpId?{qpId:l.qpId}:{});}):
  lines(o.services,o.blocks,{parts:o.parts,options:o.options});
 var t=totals(ls),now=o.now||new Date(),end=new Date(now);end.setDate(end.getDate()+30);
 var mail=c.email||(String(c.contact||'').indexOf('@')>0?c.contact:''),tel=c.phone||(String(c.contact||'').indexOf('@')<0?c.contact:'');
 var contact=[mail,tel].map(function(x){return String(x||'').trim();}).filter(Boolean).join(' · ')||old.ccontact||'';
 var has=function(id){return o.services.indexOf(id)>=0;},onlyMonthly=!t.once&&t.month>0,pay=payment(t.once);
 var excl=[];if(has('video'))excl.push(EXCL.video);if(has('flyer1')||has('flyer2'))excl.push(EXCL.print);if(has('social'))excl.push(EXCL.ads);
 if(comp)excl=comp.exclusions.slice();
 var f={num:o.number,date:iso(now),valid:iso(end),myaddr:old.myaddr||'',cname:c.nom||old.cname||'',corg:c.entreprise||old.corg||'',caddr:c.adresse||old.caddr||'',ccontact:contact,
  desc:String(o.summary||'').trim(),excl:excl.join('\n'),
  fix:comp?comp.fix:(has('video')||has('videoai')?VIDEO_FIX:FIX),novat:true,
  notes:comp?comp.conditions.join('\n'):'',delay:comp?comp.delay||'':'',
  depauto:!onlyMonthly,deppct:onlyMonthly?'0':pay.pct,pay:onlyMonthly?MONTHLY_PAY:(t.month>0?pay.pay+' ; Gestion des réseaux sociaux : facturée chaque mois, engagement minimum 3 mois, ensuite résiliable chaque mois':pay.pay)};
 var out={numero:o.number,client_id:q.client_id||null,lead_id:null,source_quote_id:q.id,total:t.once,data:{f:f,lines:ls,host:[],acc:[]}};
 if(o.snapshot)out.brief_snapshot=o.snapshot;
 return out;
}
function servicesOf(q){
 var ls=(signed(q).lines||[]).filter(function(l){return l&&l.l;}).map(function(l){return plain(l.l);}),has=function(re){return ls.some(function(x){return re.test(x);});};
 var out=[];if(has(/^video|^animation et montage$/))out.push('video');if(has(/^flyer recto verso/))out.push('flyer2');else if(has(/^flyer/))out.push('flyer1');
 if(has(/^plan marketing/))out.push('plan');if(has(/reseaux sociaux/))out.push('social');
 if(has(/videos ia|generation ia|storyboard/))out.push('videoai');return out;
}

/* ---- the private video direction: fixed phrases only ---- */
var KIND=[[/application mobile/,'une application mobile','a mobile app'],[/application web|pwa/,'une application web installable','an installable web app'],
 [/site/,'un site web','a website'],[/page/,'une page de présentation','a one-page website'],[/video/,'un produit déjà présenté en vidéo','a product already shown in a video'],[/application/,'une application','an app']];
var THEMES=[
 [/qr code|qrcode/,'on scanne un QR code et tout s’ouvre','someone scans a QR code and everything opens'],
 [/faire connaissance|rencontre|connecter les personnes|connecter des personnes/,'des personnes au même endroit font connaissance','people in the same place get to know each other'],
 [/message|discut|parler|conversation|chat/,'deux personnes échangent un premier message','two people exchange a first message'],
 [/festival|boite de nuit|soiree|evenement|salle de reception|concert/,'un lieu animé, le soir','a lively place in the evening'],
 [/restaurant|menu|plat/,'une table accueillante et un plat qui arrive','a welcoming table and a dish arriving'],
 [/boulang|patiss|pain/,'des produits qui sortent du four','products coming out of the oven'],
 [/coiff|beaute|salon|ongle/,'un avant et un après, en douceur','a gentle before and after'],
 [/plomb|artisan|depannage|travaux|electric/,'un problème réglé rapidement chez quelqu’un','a problem solved quickly at someone’s home'],
 [/rendez vous|reservation|reserver|creneau|agenda/,'on choisit un créneau en deux gestes','a time slot is chosen in two taps'],
 [/commande|boutique|panier|livraison/,'on commande depuis son téléphone','an order is placed from a phone'],
 [/fidelite|recompense/,'une carte de fidélité se remplit et offre une récompense','a loyalty card fills up and gives a reward'],
 [/professionnel/,'un professionnel se fait connaître','a professional gets noticed'],
 [/compte|inscription|connexion/,'on crée son compte en quelques secondes','an account is created in seconds'],
 [/photo|galerie|portfolio/,'de belles images défilent','beautiful images go by'],
 [/notification|alerte/,'une notification arrive au bon moment','a notification arrives at the right time']];
/* Length and formats sold in the quote, read from its own lines. */
function videoFacts(quote){
 var t=((quote&&signed(quote).lines)||[]).map(function(l){return plain(((l&&l.l)||'')+' '+((l&&l.s)||''));}).join(' | ');
 return {seconds:/1 minute 30|90 secondes/.test(t)?90:/1 minute 15|75 secondes/.test(t)?75:/60 secondes/.test(t)?60:/45 secondes/.test(t)?45:/30 secondes/.test(t)?30:15,vertical:/version verticale/.test(t)};
}
function videoDirection(q,en,facts){
 facts=facts||{seconds:15,vertical:false};
 var d=signed(q),text=plain([].concat((d.lines||[]).map(function(l){return (l&&l.l||'')+' '+(l&&l.s||'');}),d.f&&d.f.desc||'').join(' ')),heads=plain(headings(q).join(' ')||title(q)),i=en?2:1;
 var kind=KIND.filter(function(k){return k[0].test(heads);})[0]||KIND.filter(function(k){return k[0].test(text);})[0];
 var themes=THEMES.filter(function(t){return t[0].test(text);}).slice(0,4).map(function(t){return t[i];});
 if(!themes.length)themes=[en?'the main action of the product, on a phone screen':'l’action principale du produit, sur un écran de téléphone'];
 var scenes=themes.map(function(t,n){return (n+3)+'. '+t.charAt(0).toUpperCase()+t.slice(1)+'.';});
 var last=themes.length+3;
 return (en?[
  'Create a '+facts.seconds+'-second animated motion-graphics video, 16:9, 1920×1080'+(facts.vertical?', plus a second layout in 9:16, 1080×1920':'')+', presenting '+(kind?kind[2]:'a digital product')+'.',
  'Goal: make people want to try it. One idea per scene, smooth movement, warm and modern.','',
  'Scenes:','1. The everyday situation, before the product: a small frustration anyone recognises.','2. The product appears on a phone: the mood brightens.'].concat(scenes,[
  last+'. Closing: empty space for the logo, the slogan and where to find it.','',
  'Style: flat shapes, brand colours [add the colours], short on-screen captions readable without sound.',
  'Leave empty areas for the captions, the real screens and the logo: they are added in the edit.',
  'No real person, no real name, no address, no real user data: invented content only on the screens.',
  'No alcohol, no tobacco, no shisha, no other brand. No price, no figure, no promise of results. No generated text.']):[
  'Crée une vidéo animée (motion design) de '+facts.seconds+' secondes, format 16:9, 1920×1080'+(facts.vertical?', avec une seconde mise en page en 9:16, 1080×1920':'')+', qui présente '+(kind?kind[1]:'un produit numérique')+'.',
  'Objectif : donner envie de l’essayer. Une idée par scène, mouvements fluides, ton chaleureux et moderne.','',
  'Scènes :','1. La situation de tous les jours, avant le produit : une petite gêne que chacun reconnaît.','2. Le produit apparaît sur un téléphone : l’ambiance s’éclaire.'].concat(scenes,[
  last+'. Fin : un espace vide pour le logo, le slogan et l’endroit où le trouver.','',
  'Style : formes simples, couleurs de la marque [ajouter les couleurs], textes courts à l’écran, lisibles sans le son.',
  'Laisse des zones vides pour les textes, les vrais écrans et le logo : ils sont ajoutés au montage.',
  'Aucune personne réelle, aucun vrai nom, aucune adresse, aucune donnée d’utilisateur : contenu inventé sur les écrans.',
  'Pas d’alcool, pas de tabac, pas de chicha, aucune autre marque. Aucun prix, aucun chiffre, aucune promesse de résultat. Aucun texte généré.'])).join('\n');
}

/* ---- the message asking for the client's ideas (in the client's language; Roland sends it himself) ---- */
var ASK={
 video:[['À qui s’adresse la vidéo, et quel est le message principal ?','L’ambiance que vous imaginez, et un exemple que vous aimez si vous en avez un ?','Où sera-t-elle diffusée (site, Instagram, TikTok, écran) ?'],
  ['Who is the video for, and what is the main message?','The mood you have in mind, and an example you like if you have one?','Where will it be shown (website, Instagram, TikTok, a screen)?']],
 flyer:[['Où le flyer sera-t-il distribué, et à qui ?','Les informations indispensables (offre, dates, adresse, contact) ?'],['Where will the flyer be handed out, and to whom?','The information it must show (offer, dates, address, contact)?']],
 plan:[['Votre objectif pour les prochains mois, et le public à toucher ?'],['Your goal for the coming months, and the audience to reach?']],
 social:[['Quels réseaux, à quel rythme, et qu’aimez-vous publier ?'],['Which networks, how often, and what do you like to post?']]};
function message(o){
 var en=o.lang==='en',name=String(o.name||'').trim().split(/\s+/)[0]||'',i=en?1:0,qs=[];
 var ids=o.services.map(function(x){return /^flyer/.test(x)?'flyer':x==='videoai'?'video':x;}).filter(function(x,n,a){return a.indexOf(x)===n;});
 var what={video:['une vidéo de présentation','a presentation video'],flyer:['un flyer','a flyer'],plan:['un plan marketing','a marketing plan'],social:['la gestion de vos réseaux sociaux','the management of your social media']};
 ids.forEach(function(x){qs=qs.concat((ASK[x]||[[],[]])[i]);});
 var names=ids.map(function(x){return what[x][i];}),list=names.length>1?names.slice(0,-1).join(', ')+(en?' and ':' et ')+names[names.length-1]:names[0];
 return en?'Hello'+(name?' '+name:'')+',\n\nI am preparing '+list+' for your project. Before I finalise the quote, I would like to hear your ideas:\n\n'+qs.map(function(x){return '• '+x;}).join('\n')+
   '\n\nJust reply to this message, even in a few words. I will then send you the quote; work starts after your signature and the planned payment.\n\nKind regards,\nRoland — DZOFT':
  'Bonjour'+(name?' '+name:'')+',\n\nJe prépare '+list+' pour votre projet. Avant de finaliser le devis, j’aimerais connaître vos idées :\n\n'+qs.map(function(x){return '• '+x;}).join('\n')+
   '\n\nRépondez simplement à ce message, même en quelques mots. Je vous envoie ensuite le devis ; le travail commence après votre signature et le paiement prévu.\n\nBien cordialement,\nRoland — DZOFT';
}

/* ---- the window ---- */
var dlg=null,S=null,busy=false,promptSaving=false;
var $=function(s){return dlg.querySelector(s);};
function build(){
 styleOnce();
 dlg=document.createElement('dialog');dlg.id='mkp-dialog';dlg.className='sd-pick pf-dialog';dlg.setAttribute('aria-labelledby','mkp-title');dlg.setAttribute('data-no-translate','');
 document.body.appendChild(dlg);
 dlg.addEventListener('click',function(ev){if(ev.target.closest('.sd-pick-actions [value="cancel"],.sd-pick-actions a')&&!mayLeave())return ev.preventDefault();var b=ev.target.closest('[data-mkp]');if(b)act(b.dataset.mkp,b);});
 dlg.addEventListener('cancel',function(ev){if(!mayLeave())ev.preventDefault();});
 dlg.addEventListener('change',function(ev){
  if(ev.target.id==='mkp-project'){var q=project();S.analysis=null;S.summaryTouched=false;
   $('#mkp-summary').value=q?summary(q):'';var r=$('#mkp-repo');if(r)r.value=q&&q.github_repo||'';
   var ab=$('#mkp-analysis');if(ab)ab.innerHTML='';
   var st=$('#mkp-site');if(st)st.value='';}
  if(ev.target.dataset&&ev.target.dataset.fact!==undefined&&S.analysis)recompose(true);
  if(ev.target.id==='mkp-mode'&&S.analysis){S.analysis.mode=ev.target.value;recompose(true);}
  var s=ev.target.dataset&&ev.target.dataset.service;
  if(s&&ev.target.checked&&/^flyer/.test(s))dlg.querySelectorAll('[data-service^="flyer"]').forEach(function(x){if(x!==ev.target)x.checked=false;});
  var o=ev.target.dataset&&ev.target.dataset.option;
  if(o&&ev.target.checked&&/^s\d/.test(o))dlg.querySelectorAll('[data-option^="s6"],[data-option^="s9"]').forEach(function(x){if(x!==ev.target)x.checked=false;});
  if(S.mode==='form'){var v=$('#mkp-video');if(v)v.hidden=picked().indexOf('video')<0;
   var d=ev.target.dataset||{};
   if(S.analysis&&(d.service!==undefined||d.part!==undefined||d.option!==undefined)){
    try{recompose(true);}catch(e){say(e.message);} }
   else refresh();}
 });
 dlg.addEventListener('input',function(ev){
  if(ev.target.id==='mkp-summary')S.summaryTouched=true;
  if(S.mode==='form'&&ev.target.dataset&&(ev.target.dataset.linePrice!==undefined||
     ev.target.dataset.lineQty!==undefined))refresh();
  if(ev.target.id==='mkp-allow-unpriced')refresh();
 });
}
function show(){if(!dlg.open){if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');}dlg.scrollTop=0;}
function project(){var id=$('#mkp-project').value;return S.projects.filter(function(q){return q.id===id;})[0]||null;}
function picked(){return Array.prototype.map.call(dlg.querySelectorAll('[data-service]:checked'),function(x){return x.dataset.service;});}
function ticked(k){return Array.prototype.map.call(dlg.querySelectorAll('[data-'+k+']:checked'),function(x){return x.dataset[k];});}
function inside(){return {parts:ticked('part'),options:ticked('option')};}
function clientOf(q){return S.clients.filter(function(c){return c.id===q.client_id;})[0]||null;}
function say(t){var o=$('[data-mkp-out]');if(o)o.textContent=t||'';}
function refresh(){
 var ids=picked(),q=project(),text=tr('Choisissez au moins une prestation.','Choose at least one service.');
 var comp=S.analysis&&S.analysis.composed?composedNow():null;
 var ls=comp?comp.lines:(ids.length?lines(ids,S.blocks,inside()):[]);
 var toFix=ls.filter(function(l){return !l.h&&l.p==null;}).length;
 if(ls.length){
  var t=totals(ls.map(function(l){return l.h||l.p!=null?l:Object.assign({},l,{p:0});})),pay=payment(t.once);
  text=[t.once?tr('Total : ','Total: ')+money(t.once)+' · '+(pay.pct==='100'?tr('payé en totalité avant de commencer','paid in full before you start'):money(t.once/2)+tr(' avant de commencer, le reste à la livraison',' before you start, the rest on delivery')):'',
   t.month?money(t.month)+tr(' par mois, facturé chaque mois',' a month, invoiced every month'):'',
   toFix?toFix+tr(' prix à fixer',' price(s) to set'):''].filter(Boolean).join(' + ');
 }
 if(ids.indexOf('videoai')>=0&&!comp)
  text=tr('Vidéos IA : cliquez « Analyser le projet » pour générer les lignes (prix à fixer).',
   'AI videos: click “Analyse the project” to generate the lines (prices to set).');
 var allow=$('#mkp-allow-unpriced');
 $('#mkp-total').textContent=text;
 $('[data-mkp="create"]').disabled=busy||!ls.length||!q||
  (ids.indexOf('videoai')>=0&&!comp)||(toFix>0&&!(allow&&allow.checked));
 var ab=$('[data-mkp="analyse"]');if(ab)ab.disabled=busy||!q;
}
/* Shown under « Vidéo » once it is ticked. The parts of the base price start ticked; no option ever does. */
function videoBox(){
 var row=function(kind,x,label,price,on){return '<label><input type="checkbox" data-'+kind+'="'+x.id+'"'+(on?' checked':'')+'><span>'+esc(tr(label,x.en))+'</span><b>'+esc((kind==='option'?'+ ':'')+money(price))+'</b></label>';};
 var opts=OPTIONS.map(function(x){var b=find(S.blocks,x.label,x.catalogueId);return b?row('option',x,x.label,b.price,false):'';}).join('');
 return '<div class="mkp-video" id="mkp-video" hidden>'+
  (hasParts(S.blocks)?'<p>'+esc(tr('Dans la vidéo : décochez ce que vous ne voulez pas','In the video: untick what you do not want'))+'</p>'+PARTS.map(function(x){return row('part',x,x.l,x.p,true);}).join(''):'')+
  (opts?'<p>'+esc(tr('Options : cochez celles que le client veut','Options: tick the ones the client wants'))+'</p>'+opts:'')+'</div>';
}
function form(){
 S.mode='form';
 dlg.innerHTML='<form method="dialog" novalidate><h2 id="mkp-title">'+esc(tr('Préparer depuis un projet existant','Prepare from an existing project'))+'</h2>'+
  '<p class="pf-help">'+esc(tr('Crée un devis en brouillon, visible par vous seul. Le projet d’origine ne change pas et rien n’est envoyé.','Creates a draft quote only you can see. The original project does not change and nothing is sent.'))+'</p>'+
  '<label for="mkp-project">'+esc(tr('Projet du client','Client’s project'))+'</label><select id="mkp-project">'+S.projects.map(function(q){
    var c=clientOf(q)||{};return '<option value="'+esc(q.id)+'">'+esc([q.numero+(finished(q)?tr(' (terminé)',' (finished)'):''),c.nom||tr('Sans client','No client'),title(q)].filter(Boolean).join(' · '))+'</option>';}).join('')+'</select>'+
  '<fieldset class="mkp-services"><legend>'+esc(tr('Ce que veut le client','What the client wants'))+'</legend>'+SERVICES.map(function(s){
    var b=s.priceToFix?null:find(S.blocks,s.label,s.catalogueId);
    return '<label><input type="checkbox" data-service="'+s.id+'"'+(b||s.priceToFix?'':' disabled')+'><span>'+esc(tr(s.label,s.en))+'</span><b>'+esc(s.priceToFix?tr('prix à fixer','price to set'):b?money(b.price)+(s.month?tr(' / mois',' / month'):''):tr('prix absent du Catalogue','price missing from the Catalogue'))+'</b></label>'+(s.id==='video'&&b?videoBox():'');}).join('')+'</fieldset>'+
  '<label for="mkp-intent">'+esc(tr('Ce que le client demande, avec ses mots (optionnel)','What the client asks, in their words (optional)'))+'</label><textarea id="mkp-intent" rows="3" maxlength="1200" placeholder="'+esc(tr('Ex. : deux vidéos IA, une histoire et le lieu connecté avec QR code, sans paroles…','E.g. two AI videos, a story and the connected venue with QR code, no dialogue…'))+'"></textarea>'+
  '<fieldset class="mkp-sources"><legend>'+esc(tr('Sources à analyser (rien n’est lu sans votre clic)','Sources to analyse (nothing is read without your click)'))+'</legend>'+
  [['github','Dépôt GitHub public','Public GitHub repository'],['site','Site en ligne (page d’accueil)','Live site (homepage)'],['brand','Marque & assets','Brand & assets'],['history','Historique DZOFT','DZOFT history']].map(function(x){
   return '<label><input type="checkbox" data-source="'+x[0]+'" checked><span>'+esc(tr(x[1],x[2]))+'</span></label>';}).join('')+
  '<label for="mkp-repo">'+esc(tr('Dépôt GitHub (propriétaire/dépôt, public seulement)','GitHub repository (owner/repo, public only)'))+'</label><input type="text" id="mkp-repo" autocomplete="off" placeholder="proprietaire/depot">'+
  '<label for="mkp-site">'+esc(tr('Site du client (https)','Client website (https)'))+'</label><input type="text" id="mkp-site" autocomplete="off" placeholder="https://…">'+
  '<div class="pf-actions"><button type="button" class="btn line" data-mkp="analyse">'+esc(tr('Analyser le projet','Analyse the project'))+'</button></div>'+
  '<div id="mkp-analysis"></div></fieldset>'+
  '<label for="mkp-summary">'+esc(tr('Résumé du projet (le client le lira dans le devis)','Project summary (the client will read it in the quote, in French)'))+'</label><textarea id="mkp-summary" rows="5" maxlength="1500"></textarea>'+
  '<p id="mkp-total" class="mkp-total" role="status"></p>'+
  '<div class="sd-pick-actions"><button type="submit" value="cancel" class="btn line" formnovalidate>'+esc(tr('Annuler','Cancel'))+'</button><button type="button" class="btn main" data-mkp="create">'+esc(tr('Créer le brouillon','Create the draft'))+'</button></div>'+
  '<p class="pf-out" data-mkp-out role="status"></p></form>';
 S.analysis=null;S.summaryTouched=false;
 if(S.projects.length){$('#mkp-summary').value=summary(S.projects[0]);
  $('#mkp-repo').value=S.projects[0].github_repo||'';}
 else say(tr('Aucun projet signé pour le moment.','No signed project yet.'));
 refresh();show();
}
/* ---- project analysis: sources -> ticked facts -> composed draft ---- */
function styleOnce(){
 if(document.getElementById('mkp-style'))return;
 var st=document.createElement('style');st.id='mkp-style';
 st.textContent='#mkp-dialog{max-width:min(760px,94vw)}'+
  'body.dzoft-admin #mkp-dialog input[type=text],body.dzoft-admin #mkp-dialog input[type=number],body.dzoft-admin #mkp-dialog select,body.dzoft-admin #mkp-dialog textarea{font-size:16px;max-width:100%;box-sizing:border-box}'+
  '.mkp-sources label,.mkp-facts label{display:flex;gap:8px;align-items:flex-start;margin:6px 0}'+
  '.mkp-chip{display:inline-block;border:1px solid currentColor;border-radius:999px;padding:0 8px;font-size:12px;opacity:.75}'+
  '.mkp-line{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}'+
  '.mkp-line .mkp-lname{flex:1 1 220px}.mkp-line input{width:96px}'+
  '.mkp-warn{background:#fff3d6;color:#8a5a00;border-radius:8px;padding:8px 10px;margin:8px 0}'+
  '.mkp-src{font-size:13px;opacity:.85;margin:2px 0}';
 document.head.appendChild(st);
}
function sourceToggles(){
 var on={};dlg.querySelectorAll('[data-source]').forEach(function(x){on[x.dataset.source]=x.checked;});
 return on;
}
function editedLines(){
 if(!S.analysis||!S.analysis.composed)return null;
 return S.analysis.composed.lines.map(function(l,i){
  if(l.h)return l;
  var q=dlg.querySelector('[data-line-qty="'+i+'"]'),p=dlg.querySelector('[data-line-price="'+i+'"]');
  var price=p&&p.value!==''?Number(p.value):(l.p==null?null:Number(l.p));
  return Object.assign({},l,{q:q&&q.value!==''&&isFinite(Number(q.value))?Number(q.value):l.q,p:price,priceToFix:price==null});
 });
}
function composedNow(){
 if(!S.analysis||!S.analysis.composed)return null;
 var c=S.analysis.composed,ex=$('#mkp-excl'),cd=$('#mkp-conditions');
 return Object.assign({},c,{lines:editedLines(),
  exclusions:ex?ex.value.split('\n').map(function(x){return x.trim();}).filter(Boolean):c.exclusions,
  conditions:cd?cd.value.split('\n').map(function(x){return x.trim();}).filter(Boolean):c.conditions});
}
function renderAnalysis(){
 var A=S.analysis,box=$('#mkp-analysis');if(!box||!A)return;
 var c=A.composed;
 box.innerHTML=
  A.sources.map(function(s){return '<p class="mkp-src">'+esc(s.label)+' : '+esc(s.note)+'</p>';}).join('')+
  (A.billing.warning?'<p class="mkp-warn" role="alert">'+esc(tr(
   'Facturation à choisir avant l’envoi : « '+A.billing.org+' » ou « '+A.billing.person+' » ? Le brouillon peut être créé.',
   'Billing entity to choose before sending: “'+A.billing.org+'” or “'+A.billing.person+'”? The draft can still be created.'))+'</p>':'')+
  '<fieldset class="mkp-facts"><legend>'+esc(tr('Faits retenus (décochez ce qui ne doit pas entrer dans le devis)','Facts kept (untick anything that must not enter the quote)'))+'</legend>'+
  (A.facts.length?A.facts.map(function(f){
   var on=(A.tickedFacts||A.facts).some(function(x){return x.id===f.id;});
   return '<label><input type="checkbox" data-fact="'+esc(f.id)+'"'+(on?' checked':'')+'><span><b>'+esc(f.label)+' :</b> '+esc(f.value)+' <span class="mkp-chip" title="'+esc(f.detail||'')+'">'+esc(f.source)+'</span></span></label>';}).join('')
   :'<p>'+esc(tr('Aucun fait trouvé : le brouillon partira de votre texte seul.','No fact found: the draft will start from your text alone.'))+'</p>')+'</fieldset>'+
  (picked().indexOf('videoai')>=0?'<label for="mkp-mode">'+esc(tr('Prix des vidéos IA','AI video pricing'))+'</label><select id="mkp-mode">'+
   '<option value="lines"'+(A.mode==='lines'?' selected':'')+'>'+esc(tr('Ligne par ligne (prix à fixer)','Line by line (prices to set)'))+'</option>'+
   '<option value="time"'+(A.mode==='time'?' selected':'')+'>'+esc(tr('Au temps passé (jours, prix à fixer)','By time (days, price to set)'))+'</option></select>':'')+
  '<h3>'+esc(c.title)+'</h3>'+
  c.lines.map(function(l,i){
   if(l.h)return '<p><b>'+esc(l.l)+'</b>'+(l.s?' — '+esc(l.s):'')+'</p>';
   return '<div class="mkp-line"><span class="mkp-lname">'+esc(l.l)+' <span class="mkp-chip">'+esc(l.source||'')+'</span>'+
    (l.s?'<br><small>'+esc(l.s)+'</small>':'')+'</span>'+
    '<label>'+esc(tr('Qté','Qty'))+' <input type="number" min="0" step="0.5" data-line-qty="'+i+'" value="'+esc(l.q)+'"></label><span>'+esc(l.u)+'</span>'+
    '<label>'+esc(tr('Prix €','Price €'))+' <input type="number" min="0" step="1" data-line-price="'+i+'" value="'+(l.p==null?'':esc(l.p))+'" placeholder="'+esc(tr('à fixer','to set'))+'"></label></div>';}).join('')+
  '<label for="mkp-excl">'+esc(tr('Ce devis ne comprend pas (une ligne par élément)','This quote does not include (one per line)'))+'</label>'+
  '<textarea id="mkp-excl" rows="4">'+esc(c.exclusions.join('\n'))+'</textarea>'+
  '<label for="mkp-conditions">'+esc(tr('Conditions (notes du devis, lues par le client)','Conditions (quote notes, read by the client)'))+'</label>'+
  '<textarea id="mkp-conditions" rows="4">'+esc(c.conditions.join('\n'))+'</textarea>'+
  (c.questions.length?'<p><b>'+esc(tr('Questions avant prix final / envoi :','Questions before final price / sending:'))+'</b></p><ul>'+
   c.questions.map(function(q){return '<li>'+esc(q)+'</li>';}).join('')+'</ul>':'')+
  '<label><input type="checkbox" id="mkp-allow-unpriced"> '+esc(tr('Créer quand même avec des prix à fixer (0 €, à compléter avant envoi)','Create anyway with prices to set (0 €, complete before sending)'))+'</label>';
 refresh();
}
function recompose(keepPrices){
 var A=S.analysis;if(!A)return;
 var tickedIds=Array.prototype.map.call(dlg.querySelectorAll('[data-fact]:checked'),
  function(x){return x.dataset.fact;});
 var facts=tickedIds.length||dlg.querySelector('[data-fact]')?
  A.facts.filter(function(f){return tickedIds.indexOf(f.id)>=0;}):A.facts;
 A.tickedFacts=facts;
 var old={};if(keepPrices)(editedLines()||[]).forEach(function(l){if(!l.h&&l.p!=null)old[l.l]=l.p;});
 A.composed=global.DzoftQuoteComposer.compose({
  intent:$('#mkp-intent').value,services:picked(),facts:facts,billing:A.billing,
  pricingMode:A.mode,projectTitle:title(project()),
  priceFor:function(id,label){var b=find(S.blocks,label,id);
   return b?{price:b.price,description:b.description,unit:b.unit}:null;}});
 if(picked().indexOf('video')>=0){
  var detailed=videoLines(S.blocks,inside()).map(function(l){
   return Object.assign({},l,{source:'catalogue',priceToFix:false});});
  var out=[],done=false;
  A.composed.lines.forEach(function(l){
   if(l.qpId==='video.anim'){if(!done){out=out.concat(detailed);done=true;}}
   else out.push(l);});
  if(!done)out=detailed.concat(out);
  A.composed.lines=out;}
 A.composed.lines.forEach(function(l){if(!l.h&&l.p==null&&old[l.l]!=null){l.p=old[l.l];l.priceToFix=false;}});
 if(!S.summaryTouched)$('#mkp-summary').value=A.composed.summary;
 renderAnalysis();
}
function analyse(){
 var q=project();if(!q||busy)return;
 var PC=global.DzoftProjectContext,QC=global.DzoftQuoteComposer;
 if(!PC||!QC)return say(tr('Analyse indisponible sur cette page.','Analysis unavailable on this page.'));
 if(!picked().length)return say(tr('Choisissez au moins une prestation, puis analysez.','Choose at least one service, then analyse.'));
 busy=true;refresh();say(tr('Analyse du projet…','Analysing the project…'));
 var on=sourceToggles(),client=clientOf(q),notes={},kit=null,assets=[];
 var brandP=Promise.resolve();
 if(on.brand&&global.DzoftBrandKitStore&&client)
  brandP=global.DzoftBrandKitStore.loadOwner(client).then(function(r){
   kit=r.kit;assets=r.assets||[];
   var site=$('#mkp-site');
   if(site&&!site.value&&kit&&kit.identity&&kit.identity.website)site.value=kit.identity.website;
  }).catch(function(){notes.brand=tr('Kit de marque illisible pour le moment.','Brand kit unreadable for now.');});
 brandP.then(function(){
  var repo=$('#mkp-repo').value.trim(),siteUrl=$('#mkp-site').value.trim();
  var ghP=Promise.resolve({scan:null,themes:[]}),siteP=Promise.resolve(null);
  if(on.github&&repo&&global.DzoftBrandKitGithub){
   ghP=global.DzoftBrandKitGithub.scanRepo(repo,global.fetch.bind(global))
    .then(function(scan){
     return PC.fetchCommitThemes(scan.repo,global.fetch.bind(global))
      .then(function(themes){return {scan:scan,themes:themes};},
       function(){return {scan:scan,themes:[]};});
    }).catch(function(e){
     notes.github=(e&&(isEn()&&e.en?e.en:e.message))||tr('Dépôt illisible (public seulement).','Repository unreadable (public only).');
     return {scan:null,themes:[]};});
  }else if(on.github)notes.github=tr('Aucun dépôt renseigné.','No repository given.');
  if(on.site&&siteUrl){
   siteP=PC.fetchSiteFacts(siteUrl,global.fetch.bind(global))
    .then(function(r){return r.facts;}).catch(function(e){
     notes.site=tr('Site non lu depuis le navigateur (CORS ou adresse) : ','Site not read from the browser (CORS or address): ')+
      ((e&&e.message)||'');return null;});
  }else if(on.site)notes.site=tr('Aucun site renseigné.','No website given.');
  return Promise.all([ghP,siteP]).then(function(r){
   var hist=(signed(q).lines||[]).filter(function(l){return l&&!l.h&&l.l;})
    .map(function(l){return String(l.l).trim();});
   var ctx=PC.assemble({sources:on,githubScan:r[0].scan,commitThemes:r[0].themes,
    siteFacts:r[1],kit:kit,assets:assets,project:q,client:client,
    title:title(q),historyLines:hist,notes:notes});
   S.analysis={facts:ctx.facts,sources:ctx.sources,billing:ctx.billing,
    mode:'lines',composed:null,tickedFacts:ctx.facts,
    colours:ctx.facts.filter(function(f){return f.kind==='colour';})
     .map(function(f){return f.value;})};
   S.summaryTouched=false;busy=false;
   recompose(false);
   say(tr('Analyse terminée : relisez les faits, les lignes et les prix. Rien n’est créé ni envoyé.',
    'Analysis done: review the facts, lines and prices. Nothing is created or sent.'));
  });
 }).catch(function(e){busy=false;refresh();
  say(tr('Analyse impossible : ','Analysis failed: ')+((e&&e.message)||tr('erreur','error')));});
}
/* After the draft (or later, from the list): the private direction and the message to the client.
   The direction is saved only on its own button; the message never is. */
function help(quote,source,ids,created){
 S.mode='help';var c=clientOf(quote)||clientOf(source)||{};S.help={client:c,quote:quote,base:''};
 var video=ids.indexOf('video')>=0||ids.indexOf('videoai')>=0;
 dlg.innerHTML='<form method="dialog" novalidate><h2 id="mkp-title">'+esc(created?tr('Brouillon ','Draft ')+quote.numero+tr(' créé',' created'):tr('Idées et message · ','Ideas and message · ')+quote.numero)+'</h2>'+
  '<p class="pf-help">'+esc((created?tr('Lié au projet ','Linked to project ')+source.numero+'. ':'')+tr('Rien n’a été envoyé au client.','Nothing has been sent to the client.'))+'</p>'+
  '<label for="mkp-message">'+esc(tr('1. Message au client : demandez ses idées','1. Message to the client: ask for their ideas'))+'</label><textarea id="mkp-message" rows="9"></textarea>'+
  '<div class="pf-actions"><button type="button" class="btn line" data-mkp="copy-message">'+esc(tr('Copier le message','Copy the message'))+'</button>'+
   '<button type="button" class="btn line" data-mkp="wa">'+esc(tr('Ouvrir dans WhatsApp','Open in WhatsApp'))+'</button><button type="button" class="btn line" data-mkp="mail">'+esc(tr('Préparer l’e-mail','Prepare the email'))+'</button></div>'+
  (video?'<div class="mkp-private"><label for="mkp-prompt">'+esc(tr('2. Direction de la vidéo · privé','2. Video direction · private'))+'</label><p>'+esc(tr('Pour vous seul : jamais dans le devis, le PDF ou l’espace client. Écrivez-y vos idées et celles du client, puis enregistrez.','For you only: never in the quote, the PDF or the client area. Add your ideas and the client’s, then save.'))+'</p>'+
   '<textarea id="mkp-prompt" rows="11" maxlength="8000"></textarea><div class="pf-actions"><button type="button" class="btn main" data-mkp="save-prompt">'+esc(tr('Enregistrer la direction','Save the direction'))+'</button><button type="button" class="btn line" data-mkp="copy-prompt">'+esc(tr('Copier la direction','Copy the direction'))+'</button></div><p class="mkp-saved" id="mkp-saved" role="status"></p></div>':'')+
  '<p class="pf-out" data-mkp-out role="status"></p>'+
  '<div class="sd-pick-actions"><button type="submit" value="cancel" class="btn line" formnovalidate>'+esc(tr('Fermer','Close'))+'</button><a class="btn main" href="'+(quote.accepted_at?'suivi':'devis')+'.html?q='+encodeURIComponent(quote.id)+'">'+esc(tr('Relire le devis','Review the quote'))+'</a></div></form>';
 $('#mkp-message').value=message({lang:c.lang,name:c.nom,services:ids});
 if(video){
  var box=$('#mkp-prompt');box.value=quote.video_direction||videoDirection(source,isEn(),videoFacts(quote));
  if(!quote.video_direction&&S.analysis&&S.analysis.colours&&S.analysis.colours.length)
   box.value=box.value.replace('[ajouter les couleurs]',S.analysis.colours.join(', '))
    .replace('[add the colours]',S.analysis.colours.join(', '));
  S.help.base=box.value;
  saved(quote.video_direction?tr('Votre version enregistrée.','Your saved version.'):tr('Proposition automatique, pas encore enregistrée.','Automatic suggestion, not saved yet.'));
  box.addEventListener('input',function(){saved(unsaved()?tr('Modifications non enregistrées.','Changes not saved.'):'');});
 }
 show();
}
function saved(t){var o=$('#mkp-saved');if(o)o.textContent=t;}
function unsaved(){var box=S&&S.mode==='help'&&$('#mkp-prompt');return !!box&&box.value!==S.help.base;}
/* True when the window may close: nothing typed is lost without a question. */
function mayLeave(){if(busy||promptSaving){say(tr('Enregistrement en cours : attendez le résultat avant de fermer.','Saving in progress: wait for the result before closing.'));return false;}
 return !unsaved()||global.confirm(tr('La direction a des modifications non enregistrées. Fermer sans les garder ?','The direction has changes that are not saved. Close without keeping them?'));}
function savePrompt(){
 var H=S.help,box=$('#mkp-prompt'),b=$('[data-mkp="save-prompt"]'),text=box.value,keep=text.trim()?text:null;
 promptSaving=true;b.disabled=true;saved(tr('Enregistrement…','Saving…'));
 S.sb.update('quotes',H.quote.id,{video_direction:keep}).then(function(row){
  if(!row)throw new Error(tr('devis introuvable.','quote not found.'));
  H.base=text;H.quote.video_direction=keep;if(S.help!==H)return;
  saved(unsaved()?tr('Modifications non enregistrées.','Changes not saved.'):keep?tr('Direction enregistrée. Vous la retrouverez dans Marketing, avec « Idées et message ».','Direction saved. Find it again in Marketing, under “Ideas and message”.'):tr('Direction effacée : la proposition automatique reviendra à la prochaine ouverture.','Direction cleared: the automatic suggestion will come back next time.'));
 }).catch(function(e){if(S.help===H)saved(tr('Non enregistrée : ','Not saved: ')+(e&&e.message||tr('erreur','error')));}).then(function(){promptSaving=false;b.disabled=false;});
}
function copy(id,ok){
 var el=$(id),done=function(){say(ok);},byHand=function(){el.focus();el.select();say(tr('Texte sélectionné : copiez-le avec Ctrl + C.','Text selected: copy it with Ctrl + C.'));};
 if(global.navigator.clipboard&&global.navigator.clipboard.writeText)global.navigator.clipboard.writeText(el.value).then(done,byHand);else byHand();
}
function act(kind){
 var F=global.DzoftProjectFormLink||{};
 if(kind==='copy-message')return copy('#mkp-message',tr('Message copié.','Message copied.'));
 if(kind==='copy-prompt')return copy('#mkp-prompt',tr('Direction copiée.','Direction copied.'));
 if(kind==='save-prompt')return savePrompt();
 if(kind==='create')return create();
 if(kind==='analyse')return analyse();
 var c=S.help&&S.help.client||{},text=$('#mkp-message').value.trim();
 if(!text)return say(tr('Le message est vide.','The message is empty.'));
 if(kind==='wa'){
  var n=F.digits(c.phone||(String(c.contact||'').indexOf('@')<0?c.contact:''));
  if(!n)return say(tr('Pas de numéro sur la fiche du client : copiez le message.','No number on the client record: copy the message.'));
  var w=global.open('https://wa.me/'+n+'?text='+encodeURIComponent(text),'_blank');if(w)w.opener=null;
  return say(tr('WhatsApp ouvert : relisez puis appuyez sur Envoyer.','WhatsApp opened: review, then press Send.'));
 }
 if(kind==='mail'){
  var to=c.email||(String(c.contact||'').indexOf('@')>0?c.contact:'');
  if(!F.validEmail(to))return say(tr('Pas d’e-mail sur la fiche du client : copiez le message.','No email on the client record: copy the message.'));
  F.openHotmail(String(to).trim(),c.lang==='en'?'Your ideas for your project':'Vos idées pour votre projet',text);
  return say(tr('Hotmail ouvert : relisez puis appuyez sur Envoyer.','Hotmail opened: review, then press Send.'));
 }
}
var FIELDS='select=id,numero,client_id,status,shared,sent_at,accepted_at,deleted_at,steps,data,accepted_data,source_quote_id,video_direction,github_repo';
function insertDraft(sb,payload){
 return sb.insert('quotes',payload).catch(function(e){
  /* brief_snapshot column not there yet: the draft still matters more. */
  if(payload.brief_snapshot&&/brief_snapshot|PGRST204|42703/i.test(String(e&&e.message||e))){
   var bare=Object.assign({},payload);delete bare.brief_snapshot;
   return sb.insert('quotes',bare);}
  throw e;});
}
function create(){
 if(busy)return;var q=project(),ids=picked(),text=$('#mkp-summary').value,sb=S.sb,pick=inside();if(!q||!ids.length)return;
 var comp=S.analysis&&S.analysis.composed?composedNow():null;
 var snapshot=comp?{version:1,kind:'prepare-from-project',
  analysedAt:new Date().toISOString(),intent:$('#mkp-intent').value,
  services:ids,pricingMode:S.analysis.mode,sources:S.analysis.sources,
  facts:S.analysis.tickedFacts,questions:comp.questions,
  billing:S.analysis.billing,
  lines:comp.lines.map(function(l){return {label:l.l,source:l.source||'',priceToFix:!!l.priceToFix};})}:null;
 busy=true;refresh();say(tr('Création du brouillon…','Creating the draft…'));
 // Numbers include quotes in the bin, so a restored quote never shares its number.
 sb.select('quotes','select=id,numero,accepted_at,deleted_at').then(function(rows){
  var still=(rows||[]).filter(function(x){return x.id===q.id;})[0];
  if(!still||still.deleted_at||!still.accepted_at)throw new Error(tr('ce projet n’est plus disponible.','this project is no longer available.'));
  return insertDraft(sb,draft({project:q,client:clientOf(q),services:ids,parts:pick.parts,options:pick.options,blocks:S.blocks,summary:text,composed:comp,snapshot:snapshot,number:nextNumber(rows,new Date().getFullYear())}));
 }).then(function(made){
  busy=false;document.dispatchEvent(new CustomEvent('dzoft:quote-prepared',{detail:{id:made.id}}));
  help(made,q,ids,true);
 }).catch(function(e){busy=false;refresh();say(tr('Brouillon non créé : ','Draft not created: ')+(e&&e.message||tr('erreur','error')));});
}
function load(sb){
 return Promise.all([sb.select('quotes',FIELDS+'&deleted_at=is.null&order=created_at.desc'),sb.select('clients','select=*'),sb.select('settings','select=price_blocks&id=eq.1')]).then(function(r){
  var b=r[2]&&r[2][0]&&r[2][0].price_blocks,all=(r[0]||[]).filter(function(q){return !q.deleted_at;});
  S={sb:sb,all:all,projects:all.filter(function(q){return q.accepted_at;}),clients:r[1]||[],blocks:Array.isArray(b)?b:[]};
 });
}
function open(sb){if(!dlg)build();busy=false;return load(sb).then(form);}
function openHelp(sb,id){
 if(!dlg)build();return load(sb).then(function(){
  var q=S.all.filter(function(x){return x.id===id;})[0],src=q&&S.all.filter(function(x){return x.id===q.source_quote_id;})[0];
  if(!q||!src)throw new Error(tr('Projet d’origine introuvable.','Original project not found.'));
  help(q,src,servicesOf(q),false);
 });
}
global.DzoftMarketingPrepare={open:open,openHelp:openHelp,draft:draft,summary:summary,videoDirection:videoDirection,videoFacts:videoFacts,parts:PARTS,message:message,servicesOf:servicesOf,nextNumber:nextNumber,payment:payment,finished:finished};
})(window);
