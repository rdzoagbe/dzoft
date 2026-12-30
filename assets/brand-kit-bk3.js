/* DZOFT Brand Kit BK3 (29 Dec 2026, approved design): templates prefilled
   from the kit, prompt-to-draft, and the YourLoyalty bridge proposal.
   Pure logic only — no network, no writes, nothing is ever applied or sent
   without the owner's explicit confirmation in the UI. Prices come from the
   single pricing catalogue / brief analyser when they are loaded; this module
   never invents a price of its own. */
(function(root,factory){
 'use strict';
 var catalogue=null,analyser=null,phase3=null,rights=null;
 if(typeof module==='object'&&module.exports){
  try{catalogue=require('./pricing-catalogue.js');}catch(e){}
  try{analyser=require('./brief-analyser.js');}catch(e){}
  try{phase3=require('./phase3-shell.js');}catch(e){}
  try{rights=require('./brand-kit-bk4.js');}catch(e){}
 }
 var api=factory(catalogue,analyser,phase3,rights);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftBrandKitBk3=api;
})(typeof window!=='undefined'?window:null,function(Cat,Analyser,P,Rights){
 'use strict';
 function deps(){
  var g=typeof window!=='undefined'?window:null;
  return {cat:Cat||(g&&g.DzoftPricingCatalogue)||null,
   analyser:Analyser||(g&&g.DzoftBriefAnalyser)||null,
   phase3:P||(g&&g.DzoftPhase3)||null,rights:Rights||(g&&g.DzoftBrandKitBk4)||null};
 }
 function fold(s){return String(s==null?'':s).toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9%]+/g,' ').trim();}
 function hex(v){return /^#[0-9a-f]{6}$/i.test(String(v||''))?String(v).toLowerCase():'';}
 function luminance(h){
  h=hex(h);if(!h)return null;
  var c=[1,3,5].map(function(i){var v=parseInt(h.slice(i,i+2),16)/255;
   return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});
  return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2];
 }
 function contrast(a,b){
  var x=luminance(a),y=luminance(b);
  if(x==null||y==null)return null;
  var hi=Math.max(x,y),lo=Math.min(x,y);
  return Math.round(((hi+0.05)/(lo+0.05))*100)/100;
 }
 function readableOn(bg){
  var w=contrast(bg,'#ffffff'),b=contrast(bg,'#111111'),k=contrast(bg,'#000000');
  if(w==null)return {ink:'#111111',ratio:null,ok:false};
  /* Keep the soft white / near-black ink where either is readable; only
     when both miss 4.5:1 (e.g. #777777) fall back to pure black. */
  if(w>=4.5||b>=4.5)
   return w>=b?{ink:'#ffffff',ratio:w,ok:w>=4.5}:{ink:'#111111',ratio:b,ok:b>=4.5};
  return {ink:'#000000',ratio:k,ok:k>=4.5};
 }
 function normaliseKit(kit,client){
  var p=deps().phase3;
  if(p&&p.normaliseKit)return p.normaliseKit(kit,client);
  kit=kit||{};client=client||{};
  return {identity:Object.assign({displayName:client.entreprise||client.nom||''},kit.identity||{}),
   colours:kit.colours||{},fonts:kit.fonts||[],socials:kit.socials||{},texts:kit.texts||{}};
 }
 function currentAssets(assets,kind){
  /* BK4: templates only use assets whose rights allow marketing use
     (explicit internal-only / expired / photo without consent excluded). */
  var r=deps().rights;
  if(r&&r.usableAssets)return r.usableAssets(assets,kind);
  return (assets||[]).filter(function(a){return a&&a.kind===kind&&!a.archived_at;});
 }
 function pickLogo(assets,background){
  var logos=currentAssets(assets,'logo');
  if(!logos.length)return null;
  var darkBg=luminance(background)!=null&&luminance(background)<0.35;
  var order=darkBg?['blanc','principal','mono','icone']:['principal','mono','icone','blanc'];
  for(var i=0;i<order.length;i++){
   var hit=logos.filter(function(a){return (a.variant||'principal')===order[i];})[0];
   if(hit)return hit;
  }
  return logos[0];
 }
 function socialList(kit){
  var labels={instagram:'Instagram',tiktok:'TikTok',facebook:'Facebook',google:'Google',linkedin:'LinkedIn'};
  return Object.keys(labels).filter(function(k){return kit.socials&&kit.socials[k];})
   .map(function(k){return {key:k,label:labels[k],url:String(kit.socials[k]).slice(0,300)};});
 }
 function qrTarget(kit){
  var id=kit.identity||{};
  return id.bookingUrl||id.website||(kit.socials&&kit.socials.google)||
   (kit.socials&&kit.socials.instagram)||'';
 }

 /* ---------- templates: flyer / post / story / card ---------- */
 var TEMPLATES=[
  {id:'flyer-recto',fr:'Flyer recto',en:'One-sided flyer',format:'A5 · 148 × 210 mm',
   catalogueId:'mkt.print.flyer-recto',print:true,
   zones:['logo','headline','offer','services','contact','qr','legal']},
  {id:'flyer-recto-verso',fr:'Flyer recto-verso',en:'Two-sided flyer',format:'A5 · 148 × 210 mm · 2 faces',
   catalogueId:'mkt.print.flyer-recto-verso',print:true,
   zones:['logo','headline','offer','services','contact','qr','legal','verso']},
  {id:'post',fr:'Post réseaux sociaux',en:'Social post',format:'1080 × 1080 px',
   catalogueId:'mkt.social.pack-posts',print:false,
   zones:['logo','headline','offer','contact','socials']},
  {id:'story',fr:'Story verticale',en:'Vertical story',format:'1080 × 1920 px',
   catalogueId:'mkt.social.pack-posts',print:false,
   zones:['logo','headline','offer','contact','socials']},
  {id:'carte-visite',fr:'Carte de visite',en:'Business card',format:'85 × 55 mm',
   catalogueId:'mkt.print.carte-visite',print:true,
   zones:['logo','name','baseline','contact','qr']}
 ];
 function templateById(id){
  return TEMPLATES.filter(function(t){return t.id===id;})[0]||TEMPLATES[0];
 }
 function offerFromPrompt(prompt){
  /* Boundary before the number: « 100% bio » is 100%, never its last two
     digits; a longer digit run is not an offer at all. */
  var m=String(prompt||'').match(/(?:^|[^\d])(-?\s?\d{1,3}\s?%)/);
  return m?m[1].replace(/\s+/g,''):'';
 }
 function headlineFromPrompt(prompt,kit){
  var text=String(prompt||'').trim();
  var offer=offerFromPrompt(text);
  if(offer)return offer+' '+(/rentree|rentrée/i.test(text)?'rentrée':'');
  return (kit.identity&&kit.identity.baseline)||'';
 }
 /* A template draft is fields + questions, never a finished file: the kit
    prefills everything it knows, and only what it does not know is asked. */
 function templateDraft(templateId,kit,client,assets,prompt){
  var t=templateById(templateId);
  kit=normaliseKit(kit,client);assets=assets||[];
  var id=kit.identity||{},colours=kit.colours||{};
  var background=hex(colours.background)||'#ffffff';
  var primary=hex(colours.primary)||'#4361ee';
  var accent=hex(colours.accent)||primary;
  var logo=pickLogo(assets,primary);
  var photo=currentAssets(assets,'photo')[0]||null;
  var read=readableOn(primary);
  var fields={
   template:t.id,format:t.format,catalogueId:t.catalogueId,
   businessName:id.displayName||(client&&(client.entreprise||client.nom))||'',
   legalName:id.legalName||'',baseline:id.baseline||'',
   headline:headlineFromPrompt(prompt,kit).trim(),
   offer:offerFromPrompt(prompt),
   description:id.descriptionFr||id.descriptionEn||'',
   services:id.services||'',tone:id.tone||'',
   phone:id.phone||id.whatsapp||'',email:id.email||'',
   address:id.address||'',openingHours:id.openingHours||'',
   website:id.website||'',bookingUrl:id.bookingUrl||'',
   qrTarget:qrTarget(kit),socials:socialList(kit),
   legalLine:id.legalLine||'',
   colours:{primary:primary,secondary:hex(colours.secondary)||'',
    accent:accent,background:background,inkOnPrimary:read.ink},
   contrast:{primaryRatio:read.ratio,primaryOk:read.ok,
    accentOnBackground:contrast(accent,background)},
   fonts:(kit.fonts||[]).map(function(f){return f.name;}).filter(Boolean),
   logo:logo?{variant:logo.variant||'principal',path:logo.storage_path||logo.path||'',
    version:logo.version||1,assetId:logo.id||''}:null,
   photo:photo?{path:photo.storage_path||photo.path||'',version:photo.version||1,
    assetId:photo.id||''}:null,
   zones:t.zones.slice()
  };
  var questions=[];
  if(!fields.headline)questions.push('Quel est le message principal (offre, événement, date) ?');
  if(!fields.logo&&!(assets||[]).some(function(a){return a&&a.kind==='logo'&&!a.archived_at;}))questions.push('Aucun logo dans le kit : le client peut-il le fournir, ou faut-il le créer ?');
  if(!hex(colours.primary))questions.push('Quelles couleurs de marque utiliser ?');
  if(t.print&&!fields.phone&&!fields.website)
   questions.push('Quel contact doit figurer sur le flyer (téléphone, site, QR) ?');
  if(t.print&&!fields.legalLine)
   questions.push('Quelle mention légale / « Ne pas jeter sur la voie publique » faut-il imprimer ?');
  if(!t.print&&!fields.socials.length)
   questions.push('Sur quel compte le visuel sera-t-il publié ?');
  if(t.id.indexOf('flyer')===0)
   questions.push('Quel format imprimé et combien d’exemplaires (impression exclue du prix) ?');
  var rmod=deps().rights;
  if(rmod&&rmod.rightsQuestions)questions=questions.concat(rmod.rightsQuestions(assets));
  fields.questions=questions.filter(function(q,i){return questions.indexOf(q)===i;});
  fields.ready=questions.length===0;
  return fields;
 }

 /* ---------- prompt-to-draft ---------- */
 function detectTemplate(prompt){
  var n=' '+fold(prompt)+' ';
  if(/\bstory\b|\bstories\b/.test(n))return 'story';
  if(/\bposts?\b|publications? instagram|visuels? instagram/.test(n))return 'post';
  if(/cartes? de visite|business cards?/.test(n))return 'carte-visite';
  if(/recto verso|double sided|two sided/.test(n))return 'flyer-recto-verso';
  if(/\bflyers?\b|\btracts?\b|prospectus|leaflets?/.test(n))return 'flyer-recto';
  return null;
 }
 function kitAnswers(kit,assets){
  kit=normaliseKit(kit);
  return {
   logo:currentAssets(assets,'logo').length>0,
   colours:!!hex((kit.colours||{}).primary),
   contact:!!((kit.identity||{}).phone||(kit.identity||{}).website),
   socials:Object.keys(kit.socials||{}).length>0,
   name:!!(kit.identity||{}).displayName
  };
 }
 /* Questions the kit already answers are dropped — that is the whole point:
    Oheneba writes the request, the kit supplies the rest. */
 function filterQuestions(questions,kit,assets){
  var a=kitAnswers(kit,assets);
  var hasPhoto=currentAssets(assets,'photo').length>0; /* usable only (BK4) */
  var id=(normaliseKit(kit).identity)||{};
  var hasText=!!(id.descriptionFr||id.services||id.baseline);
  var out=[];
  (questions||[]).forEach(function(q){
   var n=fold(q);
   /* Compound questions: keep the parts the kit does not answer. */
   if(/quelles plateformes/.test(n)){
    out.push(a.socials?'Qui fournit photos/vidéos, et qui valide les publications ?':q);
    return;
   }
   if(/textes logo et photos/.test(n)){
    var parts=[];
    if(!hasText)parts.push('Textes');
    if(!a.logo)parts.push('logo');
    if(!hasPhoto)parts.push('photos');
    if(!parts.length)return;
    out.push(parts.join(', ')+' : déjà prêts ?'+(a.logo?' (logo du kit ✓)':''));
    return;
   }
   if(a.logo&&/logo.*(pret|fourni|fournir)/.test(n))return;
   if(a.colours&&/couleurs.*(aimez|utiliser|marque)/.test(n))return;
   if(a.contact&&/quel contact|telephone.*figurer/.test(n))return;
   if(a.socials&&/quel compte/.test(n))return;
   out.push(q);
  });
  return out;
 }
 function catalogueLine(id,overrides){
  var cat=deps().cat,item=cat&&cat.byId(id);
  if(!item)return null;
  var o=overrides&&overrides[id];
  var price=cat.priceOf?cat.priceOf(id,overrides):item.price;
  return {id:item.id,label:(o&&o.label)||item.fr,desc:item.desc||'',qty:1,price:price,
   low:o&&o.price!=null?price:item.low,high:o&&o.price!=null?price:item.high,
   unit:(o&&o.unit)||item.unit,include:true,surDevis:!!item.surDevis};
 }
 /* EN wording for the questions this module (or its filters) generates;
    catalogue/analyser questions go through the analyser's own dictionary. */
 var QUESTION_EN={
  'Quel est le message principal (offre, événement, date) ?':'What is the main message (offer, event, date)?',
  'Aucun logo dans le kit : le client peut-il le fournir, ou faut-il le créer ?':'No logo in the kit: can the client supply it, or should it be created?',
  'Quelles couleurs de marque utiliser ?':'Which brand colours should be used?',
  'Quel contact doit figurer sur le flyer (téléphone, site, QR) ?':'Which contact should appear on the flyer (phone, website, QR)?',
  'Quelle mention légale / « Ne pas jeter sur la voie publique » faut-il imprimer ?':'Which legal line / “do not litter” notice should be printed?',
  'Sur quel compte le visuel sera-t-il publié ?':'On which account will the visual be published?',
  'Quel format imprimé et combien d’exemplaires (impression exclue du prix) ?':'Which print format and how many copies (printing excluded from the price)?',
  'Qui fournit photos/vidéos, et qui valide les publications ?':'Who supplies photos/videos, and who approves posts?',
  'Textes, logo et photos : déjà prêts ?':'Text, logo and photos: already ready?',
  'Textes, photos : déjà prêts ? (logo du kit ✓)':'Text, photos: already ready? (kit logo ✓)',
  'Textes, logo : déjà prêts ?':'Text, logo: already ready?',
  'logo, photos : déjà prêts ?':'Logo, photos: already ready?',
  'Textes : déjà prêts ? (logo du kit ✓)':'Text: already ready? (kit logo ✓)',
  'photos : déjà prêts ? (logo du kit ✓)':'Photos: already ready? (kit logo ✓)',
  'logo : déjà prêts ?':'Logo: already ready?'
 };
 function questionEn(q){
  var d=deps();
  if(d.analyser&&d.analyser.questionEn){
   var t=d.analyser.questionEn(q);
   if(t&&t!==q)return t;
  }
  if(QUESTION_EN[q])return QUESTION_EN[q];
  var r=deps().rights;
  if(r&&r.rightsQuestionEn&&/non utilisé|Droits d’utilisation/.test(q))
   return r.rightsQuestionEn(q);
  return q;
 }
 function composePrompt(prompt,kit,client,assets,opts){
  opts=opts||{};
  kit=normaliseKit(kit,client);assets=assets||[];
  var text=String(prompt||'').trim();
  var templateId=opts.templateId||detectTemplate(text);
  var template=templateId?templateDraft(templateId,kit,client,assets,text):null;
  var d=deps(),analysis=null,lines=[],questions=[],exclusions=[],totals=null;
  if(d.analyser&&text){
   analysis=d.analyser.analyse(text,{overrides:opts.overrides||null});
   lines=(analysis.lines||[]).filter(function(l){return l.include||l.surDevis;});
   questions=analysis.questions||[];
   exclusions=analysis.exclusions||[];
   totals=analysis.totals||null;
  }
  /* The chosen/detected template must be represented in the priced lines
     (« story et affiche » prices both), unless the brief excluded it
     (« pas de flyer ») or a pack already absorbs it. A conflicting flyer
     variant priced by the analyser (« flyer promo » with recto-verso
     picked) is replaced, unrelated services stay. opts.ensureTemplate
     false means the picker merely shows its default: no line is forced. */
  var ensure=template&&opts.ensureTemplate!==false;
  if(ensure){
   var flyerIds=['mkt.print.flyer-recto','mkt.print.flyer-recto-verso'];
   var templateExcluded=analysis&&(analysis.excluded||[]).some(function(x){
    return x.id===template.catalogueId||
     (flyerIds.indexOf(template.catalogueId)>=0&&flyerIds.indexOf(x.id)>=0);});
   if(!templateExcluded){
    if(flyerIds.indexOf(template.catalogueId)>=0)
     lines=lines.filter(function(l){
      return flyerIds.every(function(id){
       return id===template.catalogueId||(l.id!==id&&l.id.indexOf(id+'.part')!==0);});});
    var represented=lines.some(function(l){
     return l.include&&(l.id===template.catalogueId||
      l.id.indexOf(template.catalogueId+'.part')===0);});
    var absorbed=lines.some(function(l){
     var it=l.include&&d.cat&&d.cat.byId(l.id);
     return it&&it.absorbs&&it.absorbs.indexOf(template.catalogueId)>=0;});
    if(!represented&&!absorbed){
     var line=catalogueLine(template.catalogueId,opts.overrides||null);
     if(line){lines=[line].concat(lines);
      var item=d.cat&&d.cat.byId(template.catalogueId);
      if(item){questions=questions.concat(item.questions||[]);
       exclusions=exclusions.concat(item.excl||[]);}}
    }
   }
  }
  /* Totals always follow the final lines (fallback/replacement included). */
  if(d.analyser&&d.analyser.totalsFor)totals=d.analyser.totalsFor(lines);
  if(template)questions=questions.concat(template.questions);
  questions=filterQuestions(
   questions.filter(function(q,i){return questions.indexOf(q)===i;}),kit,assets).slice(0,8);
  exclusions=exclusions.filter(function(x,i){return exclusions.indexOf(x)===i;});
  if(!totals){
   var once=0,monthly=0;
   lines.filter(function(l){return l.include;}).forEach(function(l){
    if(l.unit==='mois')monthly+=(l.price||0)*(l.qty||1);
    else once+=(l.price||0)*(l.qty||1);});
   totals={once:once,monthly:monthly,low:once,high:once};
  }
  var pre=deps().phase3&&deps().phase3.prefillFromKit
   ?deps().phase3.prefillFromKit(kit,client,assets):null;
  var brief=[
   text,
   pre&&pre.briefContext?'Kit de marque : '+pre.briefContext:'',
   template?'Gabarit : '+template.template+' ('+template.format+')':'',
   template&&template.headline?'Message principal : '+template.headline:'',
   template&&template.qrTarget?'QR / lien : '+template.qrTarget:''
  ].filter(Boolean).join('\n');
  return {prompt:text,template:template,brief:brief,lines:lines,
   questions:questions,questionsEn:questions.map(questionEn),
   exclusions:exclusions,totals:totals,
   confidence:analysis?analysis.confidence:(template?70:35),
   excluded:analysis?analysis.excluded:[],unmatched:analysis?analysis.unmatched:[],
   kitContext:pre?pre.briefContext:'',needsConfirmation:true};
 }

 /* ---------- YourLoyalty bridge proposal (human confirms, always) ---------- */
 function shopBrand(shop){
  shop=shop||{};
  return {
   id:shop.id||'',name:String(shop.name||'').slice(0,120),
   ownerEmail:String(shop.owner_email||shop.ownerEmail||'').slice(0,200),
   slug:String(shop.slug||'').slice(0,60),
   ink:hex(shop.brand_ink||shop.brandInk||shop.ink),
   accent:hex(shop.brand_accent||shop.brandAccent||shop.accent),
   logoUrl:/^https:\/\/[^\s"'<>]+$/i.test(String(shop.logo_url||shop.logoUrl||''))
    ?String(shop.logo_url||shop.logoUrl):'',
   address:String(shop.address_line||shop.address||'').slice(0,200),
   openingHours:String(shop.opening_hours||shop.openingHours||'').slice(0,300)
  };
 }
 function bridgeProposal(kit,client,assets,shop){
  kit=normaliseKit(kit,client);assets=assets||[];
  var s=shopBrand(shop),id=kit.identity||{},colours=kit.colours||{};
  var logo=pickLogo(assets,colours.primary||'#ffffff');
  var fields=[];
  function field(key,label,kitValue,shopValue){
   kitValue=String(kitValue||'');shopValue=String(shopValue||'');
   if(!kitValue&&!shopValue)return;
   fields.push({key:key,label:label,kitValue:kitValue,shopValue:shopValue,
    state:!kitValue?'shop-only':!shopValue?'kit-only':
     fold(kitValue)===fold(shopValue)?'same':'different',
    /* Default direction is a suggestion only; the UI requires a tick and
       an explicit confirm before anything changes on either side. */
    suggested:!kitValue?'to-kit':!shopValue?'to-shop':
     fold(kitValue)===fold(shopValue)?'none':'choose'});
  }
  field('displayName','Nom affiché',id.displayName,s.name);
  field('primary','Couleur principale',hex(colours.primary),s.accent);
  field('ink','Couleur texte / encre',hex(colours.secondary),s.ink);
  field('address','Adresse',id.address,s.address);
  field('openingHours','Horaires',id.openingHours,s.openingHours);
  field('email','E-mail du gérant',id.email,s.ownerEmail);
  var logoField={key:'logo',label:'Logo',
   kitValue:logo?(logo.variant||'principal')+' v'+(logo.version||1):'',
   shopValue:s.logoUrl?'Logo YourLoyalty':'',
   state:!logo&&s.logoUrl?'shop-only':logo&&!s.logoUrl?'kit-only':
    logo&&s.logoUrl?'different':'none',
   suggested:!logo&&s.logoUrl?'to-kit':logo&&!s.logoUrl?'to-shop':'choose',
   shopLogoUrl:s.logoUrl,kitLogoPath:logo?logo.storage_path||logo.path||'':''};
  if(logoField.state!=='none')fields.push(logoField);
  var ink=s.ink||hex(colours.secondary),accent=s.accent||hex(colours.primary);
  return {shop:s,fields:fields,needsConfirmation:true,autoApply:false,
   contrast:{inkOnAccent:contrast(ink,accent),
    accentReadable:readableOn(accent)},
   toKit:fields.filter(function(f){return f.suggested==='to-kit';}).map(function(f){return f.key;}),
   toShop:fields.filter(function(f){return f.suggested==='to-shop';}).map(function(f){return f.key;}),
   conflicts:fields.filter(function(f){return f.state==='different';}).map(function(f){return f.key;})};
 }
 /* Apply only the fields the owner ticked, only into the DZOFT kit. The
    YourLoyalty side is never written from here: to-shop selections become a
    payload the owner reviews in the shop's own settings. */
 function applyBridgeToKit(kit,client,proposal,selectedKeys){
  var out=normaliseKit(JSON.parse(JSON.stringify(kit||{})),client);
  var selected=selectedKeys||[];
  var applied=[];
  (proposal&&proposal.fields||[]).forEach(function(f){
   if(selected.indexOf(f.key)<0||!f.shopValue)return;
   if(f.key==='displayName')out.identity.displayName=f.shopValue;
   else if(f.key==='primary')out.colours.primary=f.shopValue;
   else if(f.key==='ink')out.colours.secondary=f.shopValue;
   else if(f.key==='address')out.identity.address=f.shopValue;
   else if(f.key==='openingHours')out.identity.openingHours=f.shopValue;
   else if(f.key==='email')out.identity.email=f.shopValue;
   else return;
   applied.push(f.key);
  });
  return {kit:out,applied:applied,
   provenance:{source:'yourloyalty',shopId:proposal&&proposal.shop?proposal.shop.id:'',
    shopName:proposal&&proposal.shop?proposal.shop.name:'',fields:applied,
    date:new Date().toISOString()}};
 }
 function shopPayload(kit,client,assets,proposal,selectedKeys){
  kit=normaliseKit(kit,client);
  var selected=selectedKeys||[],payload={};
  (proposal&&proposal.fields||[]).forEach(function(f){
   if(selected.indexOf(f.key)<0)return;
   if(f.key==='displayName')payload.name=kit.identity.displayName||'';
   if(f.key==='primary')payload.brand_accent=hex(kit.colours.primary);
   if(f.key==='ink')payload.brand_ink=hex(kit.colours.secondary);
   if(f.key==='address')payload.address_line=kit.identity.address||'';
   if(f.key==='openingHours')payload.opening_hours=kit.identity.openingHours||'';
   if(f.key==='logo'){
    var logo=pickLogo(assets,kit.colours.primary||'#ffffff');
    payload.logo_path=logo?logo.storage_path||logo.path||'':'';
    payload.logo_note='Copier le logo du kit vers la carte YourLoyalty (aperçu à valider dans le commerce).';
   }
  });
  return payload;
 }
 function useRecord(templateId,draft){
  return {kind:'template',template:templateId||(draft&&draft.template)||'',
   label:'Gabarit '+(templateId||(draft&&draft.template)||''),
   date:new Date().toISOString(),
   assetId:draft&&draft.logo?draft.logo.assetId||'':''};
 }

 return {TEMPLATES:TEMPLATES,templateById:templateById,templateDraft:templateDraft,
  detectTemplate:detectTemplate,composePrompt:composePrompt,
  filterQuestions:filterQuestions,kitAnswers:kitAnswers,
  bridgeProposal:bridgeProposal,applyBridgeToKit:applyBridgeToKit,
  shopPayload:shopPayload,shopBrand:shopBrand,useRecord:useRecord,
  contrast:contrast,readableOn:readableOn,pickLogo:pickLogo,fold:fold,
  questionEn:questionEn};
});
