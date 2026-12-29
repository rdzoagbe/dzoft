/* DZOFT Brand Kit BK3 UI (29 Dec 2026): templates + prompt-to-draft +
   YourLoyalty bridge proposal, inside Dossier › Marque & assets.
   Nothing is created, sent or applied silently: composing only previews,
   copying is explicit, and the bridge needs ticked fields + a confirm
   button before the kit changes. The shop side is never written here. */
(function(global){
'use strict';
var B=global.DzoftBrandKitBk3;
if(!B)return;
var state={clientId:'',templateId:'flyer-recto',templateExplicit:false,prompt:'',
 draft:null,msg:'',bridgeSelected:{},bridgeMsg:''};
/* Owner-edited Catalogue prices (settings.price_blocks), loaded once and
   merged exactly as the quote calculator does, so both agree. */
var priceOverrides=null,pricePromise=null;
function loadPrices(force){
 if(priceOverrides&&!force)return Promise.resolve(priceOverrides);
 if(pricePromise&&!force)return pricePromise;
 var cat=global.DzoftPricingCatalogue,sb=global.RDsb;
 if(!cat||!sb||!sb.select)return Promise.resolve(null);
 pricePromise=sb.select('settings','select=price_blocks&id=eq.1').then(function(rows){
  priceOverrides=cat.mergeOverrides(rows&&rows[0]&&rows[0].price_blocks||[]).overrides;
  return priceOverrides;
 },function(){pricePromise=null;return priceOverrides;});
 return pricePromise;
}
var FIELD_EN={displayName:'Display name',primary:'Primary colour',
 ink:'Text / ink colour',address:'Address',openingHours:'Opening hours',
 email:'Manager e-mail',logo:'Logo'};
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){
 return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function copyText(text,done){
 if(global.navigator&&global.navigator.clipboard&&global.navigator.clipboard.writeText)
  return global.navigator.clipboard.writeText(text).then(done,function(){done(false);});
 done(false);return Promise.resolve();
}
function render(host,ctx){
 if(!host||!ctx||!ctx.client)return;
 var en=ctx.en,tr=ctx.tr,eur=ctx.eur;
 if(state.clientId!==ctx.client.id)
  state={clientId:ctx.client.id,templateId:'flyer-recto',templateExplicit:false,
   prompt:'',draft:null,msg:'',bridgeSelected:{},bridgeMsg:''};
 loadPrices();
 var freshKit=function(){return typeof ctx.kit==='function'?ctx.kit():ctx.kit;};
 var proposal=ctx.shop?B.bridgeProposal(freshKit(),ctx.client,ctx.assets,ctx.shop):null;
 var draft=state.draft;
 var preview='';
 if(draft){
  var t=draft.template;
  preview='<div class="dz-bk3-result" aria-live="polite">'+
   (t?'<div class="dz-bk3-preview" style="--bk3-primary:'+esc(t.colours.primary)+
     ';--bk3-ink:'+esc(t.colours.inkOnPrimary)+';--bk3-bg:'+esc(t.colours.background)+'">'+
     '<small>'+esc(t.format)+' · '+esc(t.template)+'</small>'+
     '<b>'+esc(t.businessName||tr('Nom du commerce','Business name'))+'</b>'+
     (t.headline?'<span class="dz-bk3-headline">'+esc(t.headline)+'</span>':'')+
     (t.baseline?'<span>'+esc(t.baseline)+'</span>':'')+
     '<small>'+esc([t.phone,t.website,t.address].filter(Boolean).join(' · '))+'</small>'+
     (t.logo?'<small>'+esc(tr('Logo du kit : ','Kit logo: ')+t.logo.variant+' v'+t.logo.version)+'</small>'
       :'<small class="dz-error">'+esc(tr('Aucun logo dans le kit','No logo in the kit'))+'</small>')+
     (t.qrTarget?'<small>QR : '+esc(t.qrTarget)+'</small>':'')+
     (t.legalLine?'<small>'+esc(t.legalLine)+'</small>':'')+'</div>':'')+
   '<h4>'+esc(tr('Lignes du devis (Catalogue)','Quote lines (Catalogue)'))+'</h4>'+
   (draft.lines.length?'<ul class="dz-rows">'+draft.lines.map(function(l){
     return '<li class="dz-row"><div><b>'+esc(l.label)+'</b><small>'+
      esc(l.surDevis?tr('Sur devis — à chiffrer manuellement','Custom quote — price manually')
        :(l.unit==='mois'?tr('Mensuel séparé','Separate monthly'):tr('Forfait','One-off')))+
      '</small></div><b>'+(l.surDevis?'—':eur(l.price*(l.qty||1)))+'</b></li>';}).join('')+'</ul>'
    :'<p class="dz-empty">'+esc(tr('Aucune ligne chiffrée : précisez le livrable.','No priced line: specify the deliverable.'))+'</p>')+
   '<p class="dz-note"><b>'+esc(tr('Total fixe à relire : ','Fixed total to review: '))+
    eur(draft.totals.once)+'</b>'+
    (draft.totals.monthly?' · '+eur(draft.totals.monthly)+'/'+esc(tr('mois','month')):'')+
    ' · '+esc(tr('confiance interne ','internal confidence '))+draft.confidence+'%</p>'+
   (draft.questions.length?'<h4>'+esc(tr('Questions restantes (le kit ne répond pas)','Remaining questions (the kit does not answer)'))+'</h4><ul>'+
     (en()&&draft.questionsEn?draft.questionsEn:draft.questions).map(function(q){return '<li>'+esc(q)+'</li>';}).join('')+'</ul>'
    :'<p class="dz-note">'+esc(tr('Aucune question : le kit répond à tout.','No questions: the kit answers everything.'))+'</p>')+
   (draft.exclusions.length?'<p class="dz-note">'+esc(tr('Non compris : ','Not included: '))+
     esc(draft.exclusions.join(' · '))+'</p>':'')+
   '<label class="dz-field dz-wide"><span>'+esc(tr('Brief composé (à copier dans le devis)','Composed brief (copy into the quote)'))+'</span>'+
   '<textarea id="dz-bk3-brief" rows="6" readonly>'+esc(draft.brief)+'</textarea></label>'+
   '<div class="dz-actions"><button type="button" class="btn sm main" id="dz-bk3-copy">'+
    esc(tr('Copier le brief','Copy the brief'))+'</button>'+
    '<a class="btn sm line" href="devis.html?brief=1&new=1&client='+
    encodeURIComponent(ctx.client.id)+'">'+
    esc(tr('Ouvrir le calculateur de devis','Open the quote calculator'))+'</a>'+
    '<button type="button" class="btn sm line" id="dz-bk3-discard">'+
    esc(tr('Annuler le brouillon','Discard draft'))+'</button></div></div>';
 }
 var bridge='';
 if(proposal){
  bridge='<h3>'+esc(tr('Pont YourLoyalty — proposition à confirmer','YourLoyalty bridge — proposal to confirm'))+'</h3>'+
   '<p class="dz-note">'+esc(tr(
    'Commerce relié : ','Linked shop: ')+proposal.shop.name+'. '+
    tr('Rien n’est appliqué automatiquement. Cochez les champs à reprendre dans le kit, puis confirmez. Le commerce YourLoyalty n’est jamais modifié depuis ici.',
       'Nothing is applied automatically. Tick the fields to bring into the kit, then confirm. The YourLoyalty shop is never changed from here.'))+'</p>'+
   (proposal.fields.length?'<ul class="dz-rows">'+proposal.fields.map(function(f){
     var swatch=function(v){return /^#[0-9a-f]{6}$/i.test(v)
       ?'<span class="dz-swatch" style="background:'+esc(v)+'"></span> ':'';};
     return '<li class="dz-row dz-gh-row"><label class="dz-gh-check">'+
      '<input type="checkbox" data-bk3-bridge="'+esc(f.key)+'"'+
      (state.bridgeSelected[f.key]?' checked':'')+
      (!f.shopValue?' disabled':'')+'>'+
      '<span><b>'+esc(en()?(FIELD_EN[f.key]||f.label):f.label)+'</b><small>'+esc(tr('Kit : ','Kit: '))+
      swatch(f.kitValue)+esc(f.kitValue||'—')+' · YourLoyalty : '+
      swatch(f.shopValue)+esc(f.shopValue||'—')+
      (f.state==='different'?' · '+esc(tr('différent : à vous de choisir','different: your choice')):'')+
      '</small></span></label></li>';}).join('')+'</ul>'
    :'<p class="dz-empty">'+esc(tr('Aucune donnée de marque côté commerce pour le moment.','No shop brand data yet.'))+'</p>')+
   '<div class="dz-actions"><button type="button" class="btn sm main" id="dz-bk3-bridge-apply">'+
    esc(tr('Confirmer et appliquer au kit','Confirm and apply to the kit'))+'</button>'+
    '<span role="status" aria-live="polite">'+esc(state.bridgeMsg)+'</span></div>';
 }else{
  bridge='<h3>'+esc(tr('Pont YourLoyalty','YourLoyalty bridge'))+'</h3><p class="dz-note">'+
   esc(tr('Aucun commerce YourLoyalty relié à ce client : le pont proposera logo et couleurs dès qu’un commerce sera relié par e-mail/entreprise.',
          'No YourLoyalty shop linked to this client yet: the bridge will propose logo and colours once a shop is linked by email/company.'))+'</p>';
 }
 host.innerHTML='<div class="dz-bk3" data-no-translate>'+
  '<h3>'+esc(tr('Gabarits & demande en une phrase','Templates & one-sentence request'))+'</h3>'+
  '<p class="dz-note">'+esc(tr(
   'Choisissez un gabarit ou écrivez seulement la demande (« flyer -20% rentrée recto verso ») : le kit pré-remplit logo, couleurs, contacts et QR, le Catalogue chiffre, et seules les questions sans réponse restent.',
   'Pick a template or write only the request (“flyer -20% back-to-school, two-sided”): the kit prefills logo, colours, contacts and QR, the Catalogue prices it, and only unanswered questions remain.'))+'</p>'+
  '<div class="dz-upload"><label class="dz-field"><span>'+esc(tr('Gabarit','Template'))+'</span>'+
   '<select id="dz-bk3-template">'+B.TEMPLATES.map(function(t){
     return '<option value="'+esc(t.id)+'"'+(state.templateId===t.id?' selected':'')+'>'+
      esc(en()?t.en:t.fr)+' · '+esc(t.format)+'</option>';}).join('')+'</select></label></div>'+
  '<label class="dz-field dz-wide"><span>'+esc(tr('Votre demande','Your request'))+'</span>'+
   '<textarea id="dz-bk3-prompt" rows="3" maxlength="2000" placeholder="'+
   esc(tr('flyer -20% rentrée recto verso','flyer -20% back-to-school, two-sided'))+'">'+
   esc(state.prompt)+'</textarea></label>'+
  '<div class="dz-actions"><button type="button" class="btn main" id="dz-bk3-compose">'+
   esc(tr('Composer le brouillon','Compose the draft'))+'</button>'+
   '<span role="status" aria-live="polite">'+esc(state.msg)+'</span></div>'+
  preview+bridge+'</div>';
 var tpl=host.querySelector('#dz-bk3-template');
 if(tpl)tpl.onchange=function(){state.templateId=tpl.value;state.templateExplicit=true;};
 var prompt=host.querySelector('#dz-bk3-prompt');
 if(prompt)prompt.addEventListener('input',function(){state.prompt=prompt.value;});
 var compose=host.querySelector('#dz-bk3-compose');
 if(compose)compose.onclick=function(){
  state.prompt=prompt?prompt.value.trim():'';
  if(!state.prompt){
   state.msg=tr('Écrivez d’abord la demande.','Write the request first.');
   render(host,ctx);return;
  }
  /* An explicit picker choice wins over detection; without one, detection
     wins and the untouched default never forces its line into the draft. */
  var detected=B.detectTemplate(state.prompt);
  var chosen=state.templateExplicit?state.templateId:(detected||state.templateId);
  compose.disabled=true;
  loadPrices(true).then(function(overrides){
   if(state.clientId!==ctx.client.id)return;
   state.draft=B.composePrompt(state.prompt,freshKit(),ctx.client,ctx.assets,
    {templateId:chosen,ensureTemplate:state.templateExplicit||!!detected,
     overrides:overrides});
   state.msg=tr('Brouillon composé — rien n’est créé ni envoyé.','Draft composed — nothing created or sent.');
   if(ctx.onRecordUse&&state.draft.template)
    ctx.onRecordUse(B.useRecord(state.draft.template.template,state.draft.template));
   render(host,ctx);
  });
 };
 var copy=host.querySelector('#dz-bk3-copy');
 if(copy)copy.onclick=function(){
  var brief=host.querySelector('#dz-bk3-brief');
  copyText(brief?brief.value:'',function(ok){
   state.msg=ok!==false?tr('Brief copié ✓','Brief copied ✓')
    :tr('Copie impossible : sélectionnez le texte manuellement.','Copy failed: select the text manually.');
   render(host,ctx);});
 };
 var discard=host.querySelector('#dz-bk3-discard');
 if(discard)discard.onclick=function(){state.draft=null;state.msg='';render(host,ctx);};
 host.querySelectorAll('[data-bk3-bridge]').forEach(function(box){
  box.onchange=function(){
   if(box.checked)state.bridgeSelected[box.dataset.bk3Bridge]=1;
   else delete state.bridgeSelected[box.dataset.bk3Bridge];};
 });
 var apply=host.querySelector('#dz-bk3-bridge-apply');
 if(apply)apply.onclick=function(){
  proposal=B.bridgeProposal(freshKit(),ctx.client,ctx.assets,ctx.shop);
  /* Only rows YourLoyalty can actually supply count as an import. */
  var importable={};
  proposal.fields.forEach(function(f){if(f.shopValue)importable[f.key]=1;});
  var selected=Object.keys(state.bridgeSelected).filter(function(k){return importable[k];});
  if(!selected.length){
   state.bridgeMsg=tr('Cochez au moins un champ à appliquer.','Tick at least one field to apply.');
   render(host,ctx);return;
  }
  var result=B.applyBridgeToKit(freshKit(),ctx.client,proposal,selected);
  var logoField=proposal.fields.filter(function(f){return f.key==='logo';})[0];
  var wantLogo=selected.indexOf('logo')>=0&&logoField&&logoField.shopLogoUrl&&ctx.onImportLogo;
  var savedKitId=null,fieldsSaved=false;
  /* Always save the current kit first — logo-only included — so the import
     attaches to a real kit instead of device-only metadata. */
  var chain=Promise.resolve();
  if(ctx.onSaveKit)
   chain=chain.then(function(){return ctx.onSaveKit(result.kit,result.provenance);})
    .then(function(r){fieldsSaved=true;savedKitId=r&&r.kitId||null;});
  if(wantLogo)
   chain=chain.then(function(){
    return ctx.onImportLogo(logoField.shopLogoUrl,proposal.shop,savedKitId);});
  apply.disabled=true;
  chain.then(function(){
   state.bridgeSelected={};
   var fields=result.applied.concat(wantLogo?['logo']:[]);
   if(ctx.onBridgeConfirmed&&fields.length)
    ctx.onBridgeConfirmed(Object.assign({},result.provenance,{fields:fields}));
   state.bridgeMsg=tr('Appliqué au kit ✓ (commerce inchangé)','Applied to the kit ✓ (shop unchanged)');
   if(ctx.onApplied)ctx.onApplied();
   else render(host,ctx);
  },function(err){
   var why=(err&&err.message)||err;
   if(fieldsSaved&&wantLogo){
    /* Fields committed, logo did not: say exactly that, keep the logo
       ticked for a retry, and refresh the form to what really changed. */
    state.bridgeSelected={logo:1};
    if(ctx.onBridgeConfirmed&&result.applied.length)
     ctx.onBridgeConfirmed(result.provenance);
    state.bridgeMsg=tr('Champs appliqués au kit ✓, mais logo non importé : ',
     'Fields applied to the kit ✓, but the logo was not imported: ')+why;
    if(ctx.onApplied)ctx.onApplied();
    else render(host,ctx);
   }else{
    state.bridgeMsg=tr('Échec : ','Failed: ')+why;
    render(host,ctx);
   }
  });
 };
}
global.DzoftBrandKitBk3Ui={render:render};
})(window);
