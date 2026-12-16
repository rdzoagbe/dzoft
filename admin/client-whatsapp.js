/* DZOFT project page · « Prévenir aussi par WhatsApp » (16 Dec 2026, Roland's request).
   After « Publier et notifier » (an update) or a recorded payment with the client e-mail, the e-mail leaves on its own as
   before; this bar then offers the same news on WhatsApp, already written in the client's language, with the link to their
   project page and the number of the client record. It opens WhatsApp only: Roland presses Send there. Nothing is sent from
   here, nothing is recorded except a number typed when the record has none (kept on the record, never overwritten). */
(function(global){
'use strict';
var PORTAL='https://rdzoagbe.github.io/dzoft/espace/';
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
function digits(v){
 var p=String(v||'').replace(/[\s().-]/g,'');
 if(/^0[67]\d{8}$/.test(p))p='33'+p.slice(1);
 p=p.replace(/^00/,'').replace(/^\+/,'');
 return /^[1-9]\d{7,14}$/.test(p)?p:'';
}
function phoneOf(c){
 if(!c)return '';
 var own=String(c.phone||'').trim();if(own)return own;
 var contact=String(c.contact||'').trim();return contact.indexOf('@')<0&&digits(contact)?contact:'';
}
function first(name){return String(name||'').trim().split(/\s+/)[0]||'';}
/* The link opens the client's own project page: by account (after sign-in), else by the client's private link. */
function linkFor(c,q){
 if(c&&c.user_id)return PORTAL+'?projet='+encodeURIComponent(q.id);
 if(c&&c.portal_token)return PORTAL+'#'+c.portal_token;
 return PORTAL;
}
function money(n,en){return Number(n).toLocaleString(en?'en-GB':'fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';}
/* Texts: short, in the client's language, never a promise the records do not support. */
function message(kind,c,q,detail){
 var en=c&&c.lang==='en',name=first(c&&c.nom),num=q&&q.numero||'',link=linkFor(c,q);
 if(kind==='payment'){
  var amount=detail&&Number(detail.amount)>0?money(detail.amount,en):'';
  return en?'Hello'+(name?' '+name:'')+', I have received your payment'+(amount?' of '+amount:'')+' for project '+num+'. Thank you! Your receipt is in your client area:\n'+link+'\nRoland — DZOFT'
   :'Bonjour'+(name?' '+name:'')+', j’ai bien reçu votre paiement'+(amount?' de '+amount:'')+' pour le projet '+num+'. Merci ! Votre reçu est dans votre espace client :\n'+link+'\nRoland — DZOFT';
 }
 return en?'Hello'+(name?' '+name:'')+', there is a new update on your project '+num+'. You can see it here:\n'+link+'\nRoland — DZOFT'
  :'Bonjour'+(name?' '+name:'')+', il y a du nouveau sur votre projet '+num+'. Vous pouvez le voir ici :\n'+link+'\nRoland — DZOFT';
}
function remember(d,typed){
 var c=d&&d.C;typed=String(typed||'').trim();
 if(!c||String(c.phone||'').trim()||!digits(typed)||!d.sb)return;
 d.sb.update('clients',c.id,{phone:typed}).then(function(){c.phone=typed;},function(){});
}
function offer(kind,detail){
 var d=global.DzoftProjectData||{},c=d.C,q=d.Q;if(!c||!q)return null;
 var old=document.getElementById('client-wa-bar');if(old)old.remove();
 var en=document.documentElement.lang==='en',tr=function(fr,e){return en?e:fr;};
 var bar=document.createElement('section');bar.id='client-wa-bar';bar.className='client-wa-bar';bar.setAttribute('role','region');
 bar.setAttribute('aria-label',tr('Prévenir aussi par WhatsApp','Also tell them on WhatsApp'));bar.setAttribute('data-no-translate','');
 var number=phoneOf(c);
 bar.innerHTML='<p class="client-wa-title"><b>'+esc(kind==='payment'?tr('Paiement enregistré.','Payment recorded.'):tr('Avancée publiée.','Update published.'))+'</b> '+
   esc(tr('L’e-mail part tout seul. Prévenir aussi '+(c.nom||'le client')+' par WhatsApp ?','The email goes out on its own. Also tell '+(c.nom||'the client')+' on WhatsApp?'))+'</p>'+
  '<label class="client-wa-field">'+esc(tr('Numéro WhatsApp','WhatsApp number'))+'<input type="tel" data-wa-phone value="'+esc(number)+'" placeholder="+33 6 12 34 56 78"></label>'+
  '<label class="client-wa-field">'+esc(tr('Message (modifiable)','Message (you can edit it)'))+'<textarea data-wa-text rows="5"></textarea></label>'+
  '<p class="client-wa-actions"><button type="button" class="btn main" data-wa-go>'+esc(tr('Ouvrir dans WhatsApp','Open in WhatsApp'))+'</button>'+
  '<button type="button" class="btn line" data-wa-later>'+esc(tr('Plus tard','Later'))+'</button></p>'+
  '<p class="client-wa-note" data-wa-out role="status">'+esc(tr('WhatsApp n’envoie rien avant que vous appuyiez sur Envoyer.','WhatsApp sends nothing until you press Send.'))+'</p>';
 bar.querySelector('[data-wa-text]').value=message(kind,c,q,detail);
 bar.querySelector('[data-wa-later]').onclick=function(){bar.remove();};
 bar.querySelector('[data-wa-go]').onclick=function(){
  var typed=bar.querySelector('[data-wa-phone]').value,n=digits(typed),text=bar.querySelector('[data-wa-text]').value.trim(),out=bar.querySelector('[data-wa-out]');
  if(!n||!text){out.textContent=tr('Vérifiez le numéro (avec l’indicatif, ex. +33) et le message.','Check the number (with the country code, e.g. +33) and the message.');return;}
  // A private link gives access to the client area: same check as elsewhere before it leaves.
  if(!c.user_id&&c.portal_token&&text.indexOf(c.portal_token)>=0&&!global.confirm(tr('Ce message contient le lien privé de l’espace du client. Avez-vous vérifié que ce numéro est bien le sien ?','This message contains the client’s private link. Have you checked that this number is really theirs?')))return;
  var w=global.open('https://wa.me/'+n+'?text='+encodeURIComponent(text),'_blank');if(w)w.opener=null;
  remember(d,typed);
  out.textContent=tr('WhatsApp ouvert : relisez puis appuyez sur Envoyer.','WhatsApp opened: review, then press Send.');
 };
 document.body.appendChild(bar);
 var input=bar.querySelector(number?'[data-wa-go]':'[data-wa-phone]');try{input.focus({preventScroll:true});}catch(e){}
 return bar;
}
document.addEventListener('dzoft:client-notified',function(e){var x=e&&e.detail||{};offer(x.kind==='payment'?'payment':'update',x);});
global.DzoftClientWhatsApp={offer:offer,message:message,linkFor:linkFor,phoneOf:phoneOf,digits:digits};
})(window);
