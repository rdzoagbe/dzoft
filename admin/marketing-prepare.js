/* DZOFT admin · « Préparer depuis un projet existant » (Marketing page, 23 Dec 2026, Roland's request).
   One short form: a signed project (finished ones too) and what the client wants. It creates ONE private draft quote with
   the client's details, a summary of the project and the Catalogue prices, linked to the project (source_quote_id).
   - The original quote, its invoices and its payments are only read, never written.
   - Nothing is sent: the draft is not shared; the message to the client is copied or opened, Roland presses Send.
   - The video direction is private: kept in quotes.video_direction only when the owner presses « Enregistrer la direction »,
     never in the quote's own data, so it cannot reach the quote, a PDF or the client area.
     It is written from fixed phrases only: no text typed by or about the client is ever copied into it. */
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
 {id:'social',catalogueId:'mkt.social.gestion',label:'Gestion des réseaux sociaux',en:'Social media management',month:true}
];
/* Inside a video (23 Dec 2026, Roland: « I need to be able to choose the options »): the parts of the base price and the
   options of the Catalogue, each with its own box. Only what is ticked goes into the quote. The parts are those of the quote
   editor; they are offered one by one only while they add up to the Catalogue price, else the video is one line. */
var PARTS=[
 {id:'script',l:'Script',s:'Écrit avec vous et validé avant la production',p:100,en:'Script'},
 {id:'edit',l:'Animation et montage',s:'Textes, photos et écrans, à vos couleurs, avec votre logo',p:300,en:'Animation and editing'},
 {id:'music',l:'Musique libre de droits et deux séries de corrections',s:'Corrections demandées avant le fichier final',p:50,en:'Royalty-free music and two rounds of corrections'}
];
var OPTIONS=[
 {id:'vertical',catalogueId:'video.vertical',label:'Version verticale (Instagram, TikTok, Stories)',en:'Vertical version (Instagram, TikTok, Stories)'},
 {id:'english',catalogueId:'video.english',label:'Version anglaise',en:'English version'},
 {id:'voice',catalogueId:'video.voice',label:'Voix off',en:'Voice-over'},
 {id:'subs',catalogueId:'video.subs',label:'Sous-titres',en:'Subtitles'},
 {id:'s60',catalogueId:'video.len60',label:'Durée jusqu’à 60 secondes (vidéo animée)',en:'Up to 60 seconds instead of 30',group:'len'},
 {id:'s90',catalogueId:'video.len90',label:'Durée jusqu’à 90 secondes (vidéo animée)',en:'Up to 90 seconds instead of 30',group:'len'}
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
 var parts=pick&&pick.parts||PARTS.map(function(x){return x.id;}),options=pick&&pick.options||[],long=options.indexOf('s60')>=0||options.indexOf('s90')>=0,out;
 if(hasParts(blocks)){
  out=[{h:1,l:'Vidéo de présentation',s:'Vidéo animée'+(long?'':' jusqu’à 30 secondes')+', format horizontal (16:9), fichier MP4 en haute définition.',qpBase:'video'}];
  PARTS.forEach(function(x){if(parts.indexOf(x.id)>=0)out.push({l:x.l,s:x.s,q:1,u:'forfait',p:x.p,o:false});});
 }else out=lines(['video'],blocks,null,true);
 OPTIONS.forEach(function(x){
  if(options.indexOf(x.id)<0)return;
  var b=find(blocks,x.label,x.catalogueId);if(!b)throw new Error(tr('Prix absent du Catalogue : ','Price missing from the Catalogue: ')+x.label);
  out.push({l:x.label,s:String(b.description||''),q:1,u:'forfait',p:Number(b.price),o:false});
 });
 return out.length===1&&out[0].h?[]:out; // nothing ticked inside the video: no empty title
}
function lines(ids,blocks,pick,whole){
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
 var q=o.project,c=o.client||{},old=signed(q).f||{},ls=lines(o.services,o.blocks,{parts:o.parts,options:o.options}),t=totals(ls),now=o.now||new Date(),end=new Date(now);end.setDate(end.getDate()+30);
 var mail=c.email||(String(c.contact||'').indexOf('@')>0?c.contact:''),tel=c.phone||(String(c.contact||'').indexOf('@')<0?c.contact:'');
 var contact=[mail,tel].map(function(x){return String(x||'').trim();}).filter(Boolean).join(' · ')||old.ccontact||'';
 var has=function(id){return o.services.indexOf(id)>=0;},onlyMonthly=!t.once&&t.month>0,pay=payment(t.once);
 var excl=[];if(has('video'))excl.push(EXCL.video);if(has('flyer1')||has('flyer2'))excl.push(EXCL.print);if(has('social'))excl.push(EXCL.ads);
 var f={num:o.number,date:iso(now),valid:iso(end),myaddr:old.myaddr||'',cname:c.nom||old.cname||'',corg:c.entreprise||old.corg||'',caddr:c.adresse||old.caddr||'',ccontact:contact,
  desc:String(o.summary||'').trim(),excl:excl.join('\n'),fix:has('video')?VIDEO_FIX:FIX,novat:true,
  depauto:!onlyMonthly,deppct:onlyMonthly?'0':pay.pct,pay:onlyMonthly?MONTHLY_PAY:(t.month>0?pay.pay+' ; Gestion des réseaux sociaux : facturée chaque mois, engagement minimum 3 mois, ensuite résiliable chaque mois':pay.pay)};
 return {numero:o.number,client_id:q.client_id||null,lead_id:null,source_quote_id:q.id,total:t.once,data:{f:f,lines:ls,host:[],acc:[]}};
}
function servicesOf(q){
 var ls=(signed(q).lines||[]).filter(function(l){return l&&l.l;}).map(function(l){return plain(l.l);}),has=function(re){return ls.some(function(x){return re.test(x);});};
 var out=[];if(has(/^video|^animation et montage$/))out.push('video');if(has(/^flyer recto verso/))out.push('flyer2');else if(has(/^flyer/))out.push('flyer1');
 if(has(/^plan marketing/))out.push('plan');if(has(/reseaux sociaux/))out.push('social');return out;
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
 var t=((quote&&signed(quote).lines)||[]).map(function(l){return plain(l&&l.l);}).join(' | ');
 return {seconds:/90 secondes/.test(t)?90:/60 secondes/.test(t)?60:30,vertical:/version verticale/.test(t)};
}
function videoDirection(q,en,facts){
 facts=facts||{seconds:30,vertical:false};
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
 var ids=o.services.map(function(x){return /^flyer/.test(x)?'flyer':x;}).filter(function(x,n,a){return a.indexOf(x)===n;});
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
 dlg=document.createElement('dialog');dlg.id='mkp-dialog';dlg.className='sd-pick pf-dialog';dlg.setAttribute('aria-labelledby','mkp-title');dlg.setAttribute('data-no-translate','');
 document.body.appendChild(dlg);
 dlg.addEventListener('click',function(ev){if(ev.target.closest('.sd-pick-actions [value="cancel"],.sd-pick-actions a')&&!mayLeave())return ev.preventDefault();var b=ev.target.closest('[data-mkp]');if(b)act(b.dataset.mkp,b);});
 dlg.addEventListener('cancel',function(ev){if(!mayLeave())ev.preventDefault();});
 dlg.addEventListener('change',function(ev){
  if(ev.target.id==='mkp-project'){var q=project();$('#mkp-summary').value=q?summary(q):'';}
  var s=ev.target.dataset&&ev.target.dataset.service;
  if(s&&ev.target.checked&&/^flyer/.test(s))dlg.querySelectorAll('[data-service^="flyer"]').forEach(function(x){if(x!==ev.target)x.checked=false;});
  var o=ev.target.dataset&&ev.target.dataset.option;
  if(o&&ev.target.checked&&/^s\d/.test(o))dlg.querySelectorAll('[data-option^="s6"],[data-option^="s9"]').forEach(function(x){if(x!==ev.target)x.checked=false;});
  if(S.mode==='form'){var v=$('#mkp-video');if(v)v.hidden=picked().indexOf('video')<0;refresh();}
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
 var ids=picked(),q=project(),text=tr('Choisissez au moins une prestation.','Choose at least one service.'),ls=ids.length?lines(ids,S.blocks,inside()):[];
 if(ls.length){
  var t=totals(ls),pay=payment(t.once);
  text=[t.once?tr('Total : ','Total: ')+money(t.once)+' · '+(pay.pct==='100'?tr('payé en totalité avant de commencer','paid in full before you start'):money(t.once/2)+tr(' avant de commencer, le reste à la livraison',' before you start, the rest on delivery')):'',
   t.month?money(t.month)+tr(' par mois, facturé chaque mois',' a month, invoiced every month'):''].filter(Boolean).join(' + ');
 }
 $('#mkp-total').textContent=text;$('[data-mkp="create"]').disabled=busy||!ls.length||!q;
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
    var b=find(S.blocks,s.label,s.catalogueId);return '<label><input type="checkbox" data-service="'+s.id+'"'+(b?'':' disabled')+'><span>'+esc(tr(s.label,s.en))+'</span><b>'+esc(b?money(b.price)+(s.month?tr(' / mois',' / month'):''):tr('prix absent du Catalogue','price missing from the Catalogue'))+'</b></label>'+(s.id==='video'&&b?videoBox():'');}).join('')+'</fieldset>'+
  '<label for="mkp-summary">'+esc(tr('Résumé du projet (le client le lira dans le devis)','Project summary (the client will read it in the quote, in French)'))+'</label><textarea id="mkp-summary" rows="5" maxlength="1500"></textarea>'+
  '<p id="mkp-total" class="mkp-total" role="status"></p>'+
  '<div class="sd-pick-actions"><button type="submit" value="cancel" class="btn line" formnovalidate>'+esc(tr('Annuler','Cancel'))+'</button><button type="button" class="btn main" data-mkp="create">'+esc(tr('Créer le brouillon','Create the draft'))+'</button></div>'+
  '<p class="pf-out" data-mkp-out role="status"></p></form>';
 if(S.projects.length)$('#mkp-summary').value=summary(S.projects[0]);
 else say(tr('Aucun projet signé pour le moment.','No signed project yet.'));
 refresh();show();
}
/* After the draft (or later, from the list): the private direction and the message to the client.
   The direction is saved only on its own button; the message never is. */
function help(quote,source,ids,created){
 S.mode='help';var c=clientOf(quote)||clientOf(source)||{};S.help={client:c,quote:quote,base:''};
 var video=ids.indexOf('video')>=0;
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
  var box=$('#mkp-prompt');box.value=quote.video_direction||videoDirection(source,isEn(),videoFacts(quote));S.help.base=box.value;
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
var FIELDS='select=id,numero,client_id,status,shared,sent_at,accepted_at,deleted_at,steps,data,accepted_data,source_quote_id,video_direction';
function create(){
 if(busy)return;var q=project(),ids=picked(),text=$('#mkp-summary').value,sb=S.sb,pick=inside();if(!q||!ids.length)return;
 busy=true;refresh();say(tr('Création du brouillon…','Creating the draft…'));
 // Numbers include quotes in the bin, so a restored quote never shares its number.
 sb.select('quotes','select=id,numero,accepted_at,deleted_at').then(function(rows){
  var still=(rows||[]).filter(function(x){return x.id===q.id;})[0];
  if(!still||still.deleted_at||!still.accepted_at)throw new Error(tr('ce projet n’est plus disponible.','this project is no longer available.'));
  return sb.insert('quotes',draft({project:q,client:clientOf(q),services:ids,parts:pick.parts,options:pick.options,blocks:S.blocks,summary:text,number:nextNumber(rows,new Date().getFullYear())}));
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
