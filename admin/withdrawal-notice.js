/* DZOFT admin · online withdrawal received (23 Dec 2026). Code de la consommation, L221-21, D221-5 and L221-24.
   A red notice on the project page says what the client withdrew from and the last day to refund. The owner marks it as
   handled once the refund is made; nothing else is written (no quote, invoice or payment changes here). */
(function(global){
'use strict';
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var tr=function(fr,en){return document.documentElement.lang==='en'?en:fr;};
/* Refund: 14 days at most after the owner is informed (L221-24). */
function refundBy(w){return new Date(new Date(w.declared_at).getTime()+14*864e5);}
function day(d){return new Date(d).toLocaleDateString(tr('fr-FR','en-GB'),{timeZone:'Europe/Paris',day:'numeric',month:'long',year:'numeric'});}
function time(d){return new Date(d).toLocaleTimeString(tr('fr-FR','en-GB'),{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'});}
function html(rows){
 return rows.map(function(w){
  var head=tr('Rétractation reçue : ','Withdrawal received: ')+esc(w.contract_ref),when=tr('Déclarée par ','Declared by ')+esc(w.name)+tr(' le ',' on ')+day(w.declared_at)+tr(' à ',' at ')+time(w.declared_at)+'. ';
  if(w.handled_at)return '<div class="wn done"><b>'+head+'</b> · '+when+tr('Traitée le ','Handled on ')+day(w.handled_at)+'.</div>';
  return '<div class="wn"><b>'+head+'</b><p>'+when+tr('Arrêtez le travail prévu et remboursez les sommes versées au plus tard le <b>','Stop the planned work and refund the sums paid by <b>')+day(refundBy(w))+'</b>'+
   (w.early_start?tr('. Le client avait demandé un démarrage immédiat : le travail déjà réalisé reste dû, en proportion du prix total.','. The client had asked for an immediate start: the work already done remains payable, in proportion to the total price.'):'.')+
   '</p><button type="button" class="btn line" data-wn="'+esc(w.id)+'">'+tr('Marquer comme traitée','Mark as handled')+'</button></div>';
 }).join('');
}
function show(el,quoteId,sb){
 if(!el||!quoteId)return Promise.resolve();
 return sb.select('contract_withdrawals','select=*&quote_id=eq.'+encodeURIComponent(quoteId)+'&order=declared_at.desc').then(function(rows){
  rows=rows||[];el.innerHTML=html(rows);el.hidden=!rows.length;
  el.onclick=function(e){
   var b=e.target.closest('[data-wn]');if(!b)return;
   if(!global.confirm(tr('Le remboursement est fait, ou il n’y avait rien à rembourser ?','Is the refund done, or was there nothing to refund?')))return;
   b.disabled=true;
   sb.update('contract_withdrawals',b.dataset.wn,{handled_at:new Date().toISOString()}).then(function(){return show(el,quoteId,sb);},function(){b.disabled=false;b.textContent=tr('Non enregistré : réessayer','Not saved: try again');});
  };
 }).catch(function(){el.hidden=true;});
}
global.DzoftWithdrawals={html:html,show:show,refundBy:refundBy};
})(window);
