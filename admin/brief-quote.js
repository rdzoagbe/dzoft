/* DZOFT admin · « Calculer depuis un brief » (29 Dec 2026, Phase B).
   Paste the client's words → deterministic analysis (assets/brief-analyser.js, prices from
   assets/pricing-catalogue.js) → editable step lines with evidence, excluded/unmatched text kept
   visible, missing-info questions to copy, internal range + confidence vs the fixed client total,
   monthly always separate, deposit on the one-off only. A review modal is mandatory before the
   lines join the quote; sending stays on the existing reviewed send path (e-mail / WhatsApp /
   client space) — this panel never sends or saves anything by itself. Cancel/Back discard only
   the panel's unsaved edits (release gate #59). */
(function(global){
'use strict';
var C=global.DzoftPricingCatalogue,A=global.DzoftBriefAnalyser;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function isEn(){return document.documentElement.lang==='en';}
function tr(fr,en){return isEn()?en:fr;}
function eur(n){return (Math.round(Number(n||0)*100)/100).toLocaleString(isEn()?'en-GB':'fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:0});}

function attach(root,options){
 if(!root||!C||!A||!options)return null;
 var result=null,lines=[],dirty=false,blocks=[],overrides=null,lang='fr';
 root.innerHTML=
  '<div class="bq-top"><div><p class="bq-eyebrow">DZOFT · '+esc(tr('NOUVEAU DEVIS','NEW QUOTE'))+'</p>'+
  '<h2>'+esc(tr('Calculer depuis un brief','Calculate from a brief'))+'</h2>'+
  '<p>'+esc(tr('Collez la demande du client : les exigences sont détectées avec leurs citations, décomposées en étapes et chiffrées depuis le Catalogue. Vous relisez et ajustez tout avant de créer le devis.',
               'Paste the client’s request: requirements are detected with their evidence quotes, broken into steps and priced from the Catalogue. You review and adjust everything before the quote is created.'))+'</p></div>'+
  '<button class="bq-close" type="button" data-bq-close aria-label="'+esc(tr('Fermer sans rien changer','Close without changing anything'))+'">×</button></div>'+
  '<div class="bq-grid"><div class="bq-input">'+
  '<label for="bq-brief">'+esc(tr('Texte du client','Client’s text'))+'</label>'+
  '<textarea id="bq-brief" rows="9" maxlength="8000" placeholder="'+esc(tr('Bonjour, je veux une application mobile…','Hello, I want a mobile app…'))+'"></textarea>'+
  '<label for="bq-lang">'+esc(tr('Langue des questions au client','Language of the questions to the client'))+'</label>'+
  '<select id="bq-lang"><option value="fr">Français</option><option value="en">English</option></select>'+
  '<div class="bq-actions"><button class="bq-primary" type="button" data-bq-calc>'+esc(tr('Calculer le devis →','Calculate the quote →'))+'</button>'+
  '<button class="bq-secondary" type="button" data-bq-cancel>'+esc(tr('Annuler','Cancel'))+'</button></div>'+
  '<p class="bq-note">'+esc(tr('Analyse déterministe, sans IA : aucun prix inventé, les fourchettes restent internes, le mensuel est toujours séparé de l’acompte.',
                              'Deterministic analysis, no AI: no invented price, ranges stay internal, monthly is always separate from the deposit.'))+'</p>'+
  '<p class="bq-error" data-bq-error role="alert" hidden></p></div>'+
  '<div class="bq-result" data-bq-result aria-live="polite"><p class="bq-muted">'+
  esc(tr('Collez un brief puis cliquez « Calculer le devis ».','Paste a brief, then click “Calculate the quote”.'))+'</p></div></div>'+
  '<dialog class="bq-review" data-bq-review aria-labelledby="bq-review-title">'+
  '<h2 id="bq-review-title">'+esc(tr('Relire avant de créer le devis','Review before creating the quote'))+'</h2>'+
  '<div data-bq-review-body></div>'+
  '<div class="bq-actions"><button class="bq-secondary" type="button" data-bq-review-back>'+esc(tr('Retour à la révision','Back to review'))+'</button>'+
  '<button class="bq-primary" type="button" data-bq-review-confirm>'+esc(tr('Je confirme, créer le devis','I confirm, create the quote'))+'</button></div>'+
  '<p class="bq-note">'+esc(tr('Rien n’est envoyé au client ici : l’envoi passe ensuite par le chemin habituel, après votre relecture du devis.',
                              'Nothing is sent to the client here: sending then uses the usual path, after you review the quote.'))+'</p></dialog>';
 var $=function(s){return root.querySelector(s);};
 function error(msg){var e=$('[data-bq-error]');e.textContent=msg||'';e.hidden=!msg;}
 function totals(){return A.totalsFor(lines);}
 function lineHtml(l,i){
  var range=l.surDevis?tr('Sur devis : aucun prix automatique','Priced on request: no automatic price')
   :(l.low===l.high?tr('Prix catalogue fixe','Fixed catalogue price')
     :tr('Fourchette interne : ','Internal range: ')+eur(l.low)+' – '+eur(l.high));
  return '<div class="bq-line'+(l.include?'':' bq-off')+'" data-bq-line="'+i+'">'+
   '<div class="bq-line-top"><input class="bq-label" type="text" value="'+esc(l.label)+'" aria-label="'+esc(tr('Libellé','Label'))+'">'+
   (l.tag?'<span class="bq-tag">'+esc(l.tag)+'</span>':'')+
   '<button class="bq-remove" type="button" data-bq-remove aria-label="'+esc(tr('Retirer la ligne','Remove line'))+'">×</button></div>'+
   (l.desc?'<p class="bq-desc">'+esc(l.desc)+'</p>':'')+
   (l.evidence?'<blockquote>« '+esc(l.evidence)+' »</blockquote>':'')+
   (l.steps&&l.steps.length?'<p class="bq-steps">'+esc(l.steps.map(function(s){return Array.isArray(s)?s[0]:s;}).join(' → '))+'</p>':'')+
   '<div class="bq-controls"><label>'+esc(tr('Quantité','Qty'))+'<input class="bq-qty" type="number" min="0" step="1" value="'+esc(l.qty)+'"></label>'+
   '<label>'+esc(tr('Prix unitaire (€)','Unit price (€)'))+(l.unit==='mois'?esc(tr(' / mois',' / month')):'')+
   '<input class="bq-price" type="number" min="0" step="10" value="'+esc(l.price)+'"></label>'+
   '<span class="bq-range">'+esc(range)+'</span>'+
   '<button class="bq-toggle" type="button" data-bq-toggle aria-pressed="'+!!l.include+'">'+
   esc(l.include?tr('✓ Incluse','✓ Included'):tr('Exclue','Excluded'))+'</button>'+
   '<strong class="bq-line-total">'+eur(l.qty*l.price)+(l.unit==='mois'?esc(tr(' / mois',' / month')):'')+'</strong></div></div>';
 }
 function render(){
  var box=$('[data-bq-result]');
  if(!result){box.innerHTML='<p class="bq-muted">'+esc(tr('Collez un brief puis cliquez « Calculer le devis ».','Paste a brief, then click “Calculate the quote”.'))+'</p>';return;}
  var t=totals(),once=lines.filter(function(l){return l.unit!=='mois';}),monthly=lines.filter(function(l){return l.unit==='mois';});
  var idx=function(l){return lines.indexOf(l);};
  box.innerHTML=
   '<p class="bq-type"><b>'+esc(result.type)+'</b> · '+esc(tr('confiance','confidence'))+' '+result.confidence+' %'+
   (result.vague?' · <span class="bq-warn">'+esc(tr('brief vague : prix au milieu des fourchettes, questions d’abord','vague brief: mid-range prices, questions first'))+'</span>':'')+'</p>'+
   '<h3>'+esc(tr('Travail ponctuel','One-off work'))+'</h3><div class="bq-lines">'+once.map(function(l){return lineHtml(l,idx(l));}).join('')+'</div>'+
   '<div class="bq-actions"><button class="bq-secondary" type="button" data-bq-add-free>'+esc(tr('＋ Ligne libre','＋ Free line'))+'</button>'+
   '<select data-bq-catalogue aria-label="'+esc(tr('Ajouter depuis le Catalogue','Add from the Catalogue'))+'"><option value="">'+
   esc(tr('Ajouter depuis le Catalogue…','Add from the Catalogue…'))+'</option>'+
   blocks.filter(function(b){return !lines.some(function(l){return l.id===b.id&&l.include;});})
    .map(function(b){return '<option value="'+esc(b.id)+'">'+esc(b.label)+' · '+eur(b.price)+(b.unit==='mois'?esc(tr(' / mois',' / month')):'')+'</option>';}).join('')+
   '</select></div>'+
   '<h3>'+esc(tr('Mensuel (séparé du total)','Monthly (separate from the total)'))+'</h3><div class="bq-lines">'+
   (monthly.length?monthly.map(function(l){return lineHtml(l,idx(l));}).join(''):'<p class="bq-muted">'+esc(tr('Aucun mensuel.','No monthly item.'))+'</p>')+'</div>'+
   (result.excluded.length?'<h3>'+esc(tr('Exclu ou reporté par le brief','Excluded or deferred by the brief'))+'</h3>'+
    result.excluded.map(function(x){return '<p class="bq-excluded"><b>'+esc(x.label)+'</b> — '+esc(x.reason)+'<br><i>« '+esc(x.evidence)+' »</i></p>';}).join(''):'')+
   '<h3>'+esc(tr('Informations manquantes','Missing information'))+'</h3><ol class="bq-questions">'+
   result.questions.map(function(q){return '<li>'+esc(q)+'</li>';}).join('')+'</ol>'+
   '<div class="bq-actions"><button class="bq-secondary" type="button" data-bq-copy-questions>'+
   esc(tr('Copier les questions pour le client','Copy the questions for the client'))+'</button></div>'+
   (result.unmatched.length?'<h3>'+esc(tr('Texte non chiffré','Unpriced text'))+'</h3>'+
    result.unmatched.map(function(u){return '<p class="bq-unmatched">« '+esc(u.text)+' »<br><small>'+esc(u.reason)+'</small></p>';}).join(''):'')+
   '<div class="bq-summary"><div><span>'+esc(tr('Fourchette interne','Internal range'))+'</span><b>'+eur(t.low)+' – '+eur(t.high)+'</b></div>'+
   '<div><span>'+esc(tr('Total client (fixe)','Client total (fixed)'))+'</span><b class="bq-total">'+eur(t.once)+'</b></div>'+
   '<div><span>'+esc(tr('Acompte à la signature','Deposit on signature'))+'</span><b>'+eur(t.deposit)+'</b></div>'+
   '<div><span>'+esc(tr('Solde à la livraison','Balance on delivery'))+'</span><b>'+eur(t.balance)+'</b></div>'+
   '<div><span>'+esc(tr('Mensuel (hors total et hors acompte)','Monthly (outside total and deposit)'))+'</span><b>'+
   (t.monthly?eur(t.monthly)+esc(tr(' / mois',' / month')):esc(tr('Aucun','None')))+'</b></div>'+
   '<p class="bq-note">'+esc(A.paymentTerms(t,{en:isEn(),social:lines.some(function(l){return l.id==='mkt.social.gestion'&&l.include;})}))+'</p></div>'+
   '<div class="bq-actions"><button class="bq-secondary" type="button" data-bq-cancel>'+esc(tr('Annuler sans rien changer','Cancel without changing anything'))+'</button>'+
   '<button class="bq-primary" type="button" data-bq-review-open>'+esc(tr('Relire et créer le devis →','Review and create the quote →'))+'</button></div>';
 }
 function calculate(){
  var text=$('#bq-brief').value.trim();
  if(!text){error(tr('Collez d’abord le texte du client.','Paste the client’s text first.'));return;}
  error('');lang=$('#bq-lang').value;
  result=A.analyse(text,{overrides:overrides});
  lines=result.lines.map(function(l){return Object.assign({},l);});
  dirty=true;render();
 }
 function close(force){
  if(!force&&dirty&&!global.confirm(tr('Fermer le calculateur ? Le brief et vos ajustements non appliqués seront perdus, le devis ne change pas.',
   'Close the calculator? The brief and your unapplied edits will be lost; the quote does not change.')))return false;
  root.hidden=true;dirty=false;result=null;lines=[];
  if(options.onClose)options.onClose();
  return true;
 }
 function openReview(){
  var t=totals(),included=lines.filter(function(l){return l.include&&(!l.surDevis||Number(l.price)>0);});
  var surDevis=lines.filter(function(l){return l.surDevis&&!(l.include&&Number(l.price)>0);});
  $('[data-bq-review-body]').innerHTML='<ul class="bq-checks">'+
   '<li>'+included.length+' '+esc(tr('ligne(s) incluse(s), total client fixe : ','included line(s), fixed client total: '))+eur(t.once)+
   (t.monthly?esc(tr(', plus ',' , plus '))+eur(t.monthly)+esc(tr(' / mois en mensuel séparé.', ' / month as separate monthly.')):esc(tr(', sans mensuel.',', no monthly.')))+'</li>'+
   '<li>'+esc(A.paymentTerms(t,{en:isEn(),social:lines.some(function(l){return l.id==='mkt.social.gestion'&&l.include;})}))+'</li>'+
   '<li>'+esc(tr('Fourchette interne ','Internal range '))+eur(t.low)+' – '+eur(t.high)+
   esc(tr(' et confiance ',' and confidence '))+result.confidence+esc(tr(' % : internes, jamais montrées au client.','%: internal, never shown to the client.'))+'</li>'+
   (surDevis.length?'<li class="bq-warn">'+surDevis.length+' '+esc(tr('prestation(s) sur devis, sans prix automatique : à chiffrer à la main dans le devis.','priced-on-request item(s), no automatic price: price them by hand in the quote.'))+'</li>':'')+
   (result.questions.length?'<li>'+result.questions.length+' '+esc(tr('question(s) restent ouvertes : vous pouvez les copier avant de créer le devis.','question(s) remain open: you can copy them before creating the quote.'))+'</li>':'')+
   '</ul>';
  var d=$('[data-bq-review]');
  if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
 }
 root.addEventListener('click',function(ev){
  var b=ev.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-bq-close')||b.hasAttribute('data-bq-cancel')){close(false);return;}
  if(b.hasAttribute('data-bq-calc')){calculate();return;}
  var row=b.closest('[data-bq-line]');
  if(b.hasAttribute('data-bq-toggle')&&row){var l=lines[+row.dataset.bqLine];l.include=!l.include;dirty=true;render();return;}
  if(b.hasAttribute('data-bq-remove')&&row){lines.splice(+row.dataset.bqLine,1);dirty=true;render();return;}
  if(b.hasAttribute('data-bq-add-free')){
   lines.push({id:'free-'+Date.now(),label:tr('Ligne libre — à décrire','Free line — to describe'),desc:'',qty:1,price:0,
    low:0,high:0,unit:'forfait',include:true,evidence:'',confidence:'high',steps:[],family:'free',tag:tr('Manuel','Manual')});
   dirty=true;render();return;
  }
  if(b.hasAttribute('data-bq-copy-questions')){
   var text=A.questionsText(result,lang,options.clientName&&options.clientName());
   var done=function(){error(tr('Questions copiées : collez-les dans votre message au client.','Questions copied: paste them into your message to the client.'));};
   if(global.navigator.clipboard&&global.navigator.clipboard.writeText)
    global.navigator.clipboard.writeText(text).then(done,function(){error(text);});
   else error(text);
   return;
  }
  if(b.hasAttribute('data-bq-review-open')){openReview();return;}
  if(b.hasAttribute('data-bq-review-back')){var d=$('[data-bq-review]');if(d.close)d.close();else d.removeAttribute('open');return;}
  if(b.hasAttribute('data-bq-review-confirm')){
   var dlg=$('[data-bq-review]');
   try{
    var applied=options.apply({brief:$('#bq-brief').value.trim(),lines:lines.filter(function(l){return l.include;}),
     exclusions:result.exclusions,questions:result.questions,totals:totals(),type:result.type});
    if(applied===false)return;
    if(dlg.close)dlg.close();else dlg.removeAttribute('open');
    dirty=false;close(true);
   }catch(e){error(e&&e.message||tr('Création impossible : vérifiez le devis.','Could not create: check the quote.'));}
  }
 });
 root.addEventListener('input',function(ev){
  var row=ev.target.closest&&ev.target.closest('[data-bq-line]');if(!row)return;
  var l=lines[+row.dataset.bqLine];if(!l)return;dirty=true;
  if(ev.target.classList.contains('bq-label'))l.label=ev.target.value;
  if(ev.target.classList.contains('bq-qty'))l.qty=Math.max(0,parseFloat(ev.target.value)||0);
  if(ev.target.classList.contains('bq-price'))l.price=Math.max(0,parseFloat(ev.target.value)||0);
  var total=row.querySelector('.bq-line-total');
  if(total)total.textContent=eur(l.qty*l.price)+(l.unit==='mois'?tr(' / mois',' / month'):'');
  /* Live totals without losing focus: only the summary figures are rewritten. */
  var t=totals(),sum=root.querySelector('.bq-summary');
  if(sum){var bs=sum.querySelectorAll('b');
   if(bs[0])bs[0].textContent=eur(t.low)+' – '+eur(t.high);
   if(bs[1])bs[1].textContent=eur(t.once);
   if(bs[2])bs[2].textContent=eur(t.deposit);
   if(bs[3])bs[3].textContent=eur(t.balance);
   if(bs[4])bs[4].textContent=t.monthly?eur(t.monthly)+tr(' / mois',' / month'):tr('Aucun','None');}
 });
 root.addEventListener('change',function(ev){
  var sel=ev.target.closest&&ev.target.closest('[data-bq-catalogue]');
  if(!sel||!sel.value)return;
  var item=C.byId(sel.value),block=blocks.filter(function(x){return x.id===sel.value;})[0];
  if(item&&!lines.some(function(l){return l.id===item.id&&l.include;})){
   lines.push({id:item.id,label:block?block.label:item.fr,desc:item.desc||'',qty:1,
    price:block?block.price:item.price,low:item.low,high:item.high,unit:item.unit,include:true,
    evidence:'',confidence:'high',steps:item.steps||[],family:item.family,tag:'Catalogue'});
   dirty=true;render();
  }
  sel.value='';
 });
 function open(){
  if(options.isLocked&&options.isLocked()){error(tr('Devis signé ou en chargement : modification interdite.','Signed or loading quote: editing is not allowed.'));return false;}
  root.hidden=false;
  var brief=options.initialBrief&&options.initialBrief();
  if(brief&&!$('#bq-brief').value)$('#bq-brief').value=brief;
  blocks=C.seedBlocks();
  if(options.loadCatalog){
   Promise.resolve().then(options.loadCatalog).then(function(rows){
    var merged=C.mergeOverrides(rows||[]);overrides=merged.overrides;
    blocks=C.seedBlocks().map(function(row){
     var o=overrides[row.id];
     if(o){if(o.price!=null)row.price=o.price;row.label=o.label||row.label;row.unit=o.unit||row.unit;}
     return row;
    });
    if(result)render();
   }).catch(function(){/* catalogue seed still works without the database */});
  }
  root.scrollIntoView({behavior:'smooth',block:'start'});
  $('#bq-brief').focus();
  return true;
 }
 return {open:open,close:function(){return close(false);},calculate:calculate};
}
global.DzoftBriefQuote={attach:attach};
})(window);
