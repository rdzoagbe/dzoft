/* DZOFT project page, stage 4 (14 Dec 2026, owner's mock-up): « Informations à inclure » above the reply box.
   The owner ticks what the message is about (an unpaid invoice, a step to approve, an extra to sign, a shared
   document) and « Préparer le brouillon » writes the text in the reply box, in the client's language.
   Nothing is sent here: the message leaves only with the existing « Envoyer la réponse » button.
   The draft never states a payment as received and never says the client approved anything. */
(function(){
'use strict';
var card=document.getElementById('c-msg'),reply=document.getElementById('reply');
if(!card||!reply)return;
var en=function(){return document.documentElement.lang==='en';};
var tr=function(fr,english){return en()?english:fr;};
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var box=document.createElement('fieldset');
box.id='md-box';box.className='md-box';
reply.insertAdjacentElement('beforebegin',box);
var picked={};

function data(){return window.DzoftProjectData||{};}
function clientEnglish(){var c=data().C;return !!(c&&c.lang==='en');}
function money(v,english){return new Intl.NumberFormat(english?'en-GB':'fr-FR',{style:'currency',currency:'EUR'}).format(Number(v)||0);}
// What each status means for the client, in plain words (« Prévu » is not announced).
var FEATURE={working:['en cours de réalisation.','in progress.'],
 built:['réalisé, en cours de vérification de notre côté.','built, being checked on our side.'],
 tested:['réalisé et vérifié de notre côté. Dites-nous si cela vous convient.','built and checked on our side. Let us know if it suits you.'],
 validated:['validé par vous, merci.','approved by you, thank you.']};
/* What can be mentioned, from the project's own records. Each item carries its sentence in French and in English. */
function items(){
 var d=data(),q=d.Q,out=[];if(!q||!q.accepted_at)return out;
 var S=window.DzoftProjectSummary;
 (S&&S.openInvoices?S.openInvoices():[]).forEach(function(x){
  if(x.reported)return; // the client says it is paid: nothing to ask for until the account is checked
  out.push({id:'inv-'+x.id,label:tr('Facture ','Invoice ')+(x.num||'')+' · '+money(x.left,en())+tr(' à régler',' to pay'),
   fr:'La facture '+(x.num||'')+' de '+money(x.left,false)+' est à régler. Vous la retrouvez dans votre espace client, onglet Paiements.',
   en:'Invoice '+(x.num||'')+' for '+money(x.left,true)+' is due. You will find it in your client space, under Payments.'});
 });
 (Array.isArray(q.steps)?q.steps:[]).forEach(function(s,i){
  if(!s||s.done||!s.ask||!String(s.t||'').trim())return;
  out.push({id:'step-'+i,label:tr('Étape à valider : ','Step to approve: ')+s.t,
   fr:'L’étape « '+s.t+' » attend votre validation dans votre espace client.',
   en:'The step “'+s.t+'” is waiting for your approval in your client space.'});
 });
 (S&&S.changes?S.changes():[]).forEach(function(r){
  if(!r||r.status!=='proposed'||!r.sent_at)return; // a draft the client cannot see is never mentioned
  var price=r.extra_price==null?'':' ('+money(r.extra_price,false)+')',priceEn=r.extra_price==null?'':' ('+money(r.extra_price,true)+')';
  out.push({id:'chg-'+r.id,label:tr('Supplément à signer : ','Extra to sign: ')+(r.proposal_number||r.title||''),
   fr:'Le supplément '+(r.proposal_number||'')+price+' attend votre signature dans votre espace client. Rien n’est commencé sans votre accord.',
   en:'The extra '+(r.proposal_number||'')+priceEn+' is waiting for your signature in your client space. Nothing starts without your agreement.'});
 });
 // Progress by feature (feature-progress.js): plain words, never « approved » unless the owner recorded the client's written approval.
 var fp=q.feature_progress&&Array.isArray(q.feature_progress.items)?q.feature_progress.items:[];
 fp.forEach(function(f){
  if(!f||!String(f.t||'').trim()||!FEATURE[f.s])return;
  var w=FEATURE[f.s];
  out.push({id:'feat-'+f.id,feature:true,label:tr('Fonction : ','Feature: ')+f.t+' · '+(window.DzoftFeatureProgress?window.DzoftFeatureProgress.label(f.s):f.s),
   fr:'• '+f.t+' : '+w[0],en:'• '+f.t+': '+w[1]});
 });
 (Array.isArray(q.docs)?q.docs:[]).slice(0,6).forEach(function(doc,i){
  // Same rule as the client space (okDocs): a document without an https:// link is not shown to the client, so never announce it.
  if(!doc||!String(doc.n||'').trim()||!/^https:\/\//i.test(String(doc.u||'').trim()))return;
  out.push({id:'doc-'+i,label:tr('Document : ','Document: ')+doc.n,
   fr:'Le document « '+doc.n+' » est disponible dans votre espace client, onglet Documents.',
   en:'The document “'+doc.n+'” is available in your client space, under Documents.'});
 });
 return out;
}
function compose(list){
 var c=data().C||{},name=String(c.nom||'').trim().split(/\s+/)[0]||'',english=clientEnglish();
 var lines=[(english?'Hello':'Bonjour')+(name?' '+name:'')+',',''];
 // The features go together, under one sentence, before the other information.
 var feats=list.filter(function(x){return x.feature;}),others=list.filter(function(x){return !x.feature;});
 if(feats.length){lines.push(english?'Here is where your project stands:':'Voici où en est votre projet :');
  feats.forEach(function(x){lines.push(english?x.en:x.fr);});lines.push('');}
 others.forEach(function(x){lines.push(english?x.en:x.fr);lines.push('');});
 lines.push(english?'Kind regards,':'Bien cordialement,','Roland · DZOFT');
 return lines.join('\n').slice(0,2000);
}
function render(){
 var list=items(),q=data().Q;
 if(!q||!q.accepted_at){box.hidden=true;box.innerHTML='';return;}
 box.hidden=false;
 var h='<legend>'+tr('Informations à inclure','Information to include')+'</legend>';
 if(!list.length)h+='<p class="md-note">'+tr('Rien à signaler pour le moment : pas de facture à régler, d’étape à valider, de supplément à signer ni de document partagé. Écrivez librement ci-dessous.','Nothing to mention for now: no invoice to pay, step to approve, extra to sign or shared document. Write freely below.')+'</p>';
 else h+='<div class="md-list">'+list.map(function(x){return '<label class="md-item"><input type="checkbox" data-md="'+esc(x.id)+'"'+(picked[x.id]?' checked':'')+'><span data-no-translate>'+esc(x.label)+'</span></label>';}).join('')+'</div>'+
  '<div class="md-actions"><button type="button" class="btn sm line" data-md-prepare>'+tr('Préparer le brouillon','Prepare the draft')+'</button>'+
  '<button type="button" class="btn sm ghost" data-md-clear>'+tr('Effacer le brouillon','Clear the draft')+'</button></div>'+
  '<p class="md-note">'+(clientEnglish()?tr('Le client lit en anglais : le brouillon sera écrit en anglais. ','The client reads in English: the draft will be in English. '):'')+
   tr('Le brouillon s’écrit dans la zone ci-dessous. Relisez-le : rien ne part avant « Envoyer la réponse ».','The draft is written in the box below. Read it again: nothing is sent before “Envoyer la réponse”.')+'</p>';
 box.innerHTML=h;
}
box.addEventListener('change',function(e){var id=e.target&&e.target.dataset&&e.target.dataset.md;if(id)picked[id]=e.target.checked;});
box.addEventListener('click',function(e){
 if(e.target.closest('[data-md-clear]')){
  if(reply.value.trim()&&!confirm(tr('Effacer le texte écrit dans la réponse ?','Clear the text written in the reply?')))return;
  reply.value='';picked={};render();reply.focus();return;
 }
 if(!e.target.closest('[data-md-prepare]'))return;
 var chosen=items().filter(function(x){return picked[x.id];});
 if(!chosen.length){alert(tr('Cochez d’abord au moins une information à inclure.','First tick at least one piece of information to include.'));return;}
 if(reply.value.trim()&&!confirm(tr('Remplacer le texte déjà écrit par ce brouillon ?','Replace the text already written with this draft?')))return;
 reply.value=compose(chosen);reply.focus();
});
['dzoft:project-summary','dzoft:locale-change','dzoft:project-data'].forEach(function(name){document.addEventListener(name,render);});
window.DzoftMessageDraft={render:render,items:items,compose:compose,
 /* Other places (a « prepare a reminder » button) can pre-tick a kind of item: 'inv', 'step', 'chg', 'doc' or 'feat'. */
 pick:function(kind){picked={};items().forEach(function(x){if(x.id.indexOf(kind+'-')===0)picked[x.id]=true;});render();}};
render();
})();
