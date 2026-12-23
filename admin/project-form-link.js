/* DZOFT dashboard · « Envoyer le formulaire de projet » (17 Dec 2026, Roland's request).
   Someone wants a project: Roland sends them the site's project form (devis.html, or en/quote.html in English) so they
   describe it before he prepares the quote. The window works like the invoice send window: type the e-mail and/or the
   phone, read the message, then « Ouvrir dans WhatsApp » or « Préparer l’e-mail » (Hotmail). Roland presses Send there.
   The link pre-fills what he already knows; those details sit after the « # », so they never reach a server.
   Nothing is recorded here: the request arrives in « Demandes » only when the person sends the form. */
(function(global){
'use strict';
var SITE='https://dzoft.com/';
var TYPES=[['','Le client choisira','The client will choose'],['page','Page de présentation','One-page website'],['vitrine','Site vitrine','Showcase website'],
 ['pwa','Application web installable','Installable web app'],['mobile','Application mobile','Mobile app'],['video','Vidéo de présentation','Presentation video'],['marketing','Marketing','Marketing'],['conseil','Je ne sais pas encore','Not sure yet']];
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var adminEn=function(){return document.documentElement.lang==='en';};
var tr=function(fr,en){return adminEn()?en:fr;};
function digits(v){
 if(global.DzoftClientWhatsApp)return global.DzoftClientWhatsApp.digits(v);
 var p=String(v||'').replace(/[\s().-]/g,'');if(/^0[67]\d{8}$/.test(p))p='33'+p.slice(1);p=p.replace(/^00/,'').replace(/^\+/,'');
 return /^[1-9]\d{7,14}$/.test(p)?p:'';
}
function validEmail(v){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v||'').trim());}
function first(v){return String(v||'').trim().split(/\s+/)[0]||'';}
/* The link: right language page, and only the details that are filled and valid. */
function link(o){
 // Kept short and readable in the message: « @ » stays as is, the phone loses its spaces.
 var p=[],add=function(k,v){if(v)p.push(k+'='+encodeURIComponent(v).replace(/%40/g,'@'));};
 add('prenom',first(o.prenom).slice(0,80));
 if(o.type&&TYPES.some(function(t){return t[0]===o.type;}))add('type',o.type);
 if(validEmail(o.email))add('email',String(o.email).trim());
 if(digits(o.tel))add('tel',String(o.tel).replace(/[\s().-]/g,''));
 return SITE+(o.lang==='en'?'en/quote.html':'devis.html')+(p.length?'#'+p.join('&'):'');
}
/* The message is in the person's language (not the admin's), short, and promises nothing but a reply with a quote. */
function message(o){
 var name=first(o.prenom),url=link(o);
 return o.lang==='en'?
  'Hello'+(name?' '+name:'')+',\nThank you for your interest! To prepare your quote, please describe your project with this short form (a few minutes, no commitment):\n'+url+'\nI will get back to you quickly with a detailed quote.\nRoland — DZOFT':
  'Bonjour'+(name?' '+name:'')+',\nMerci pour votre intérêt ! Pour préparer votre devis, décrivez-moi votre projet avec ce formulaire (quelques minutes, sans engagement) :\n'+url+'\nJe vous réponds rapidement avec un devis détaillé.\nRoland — DZOFT';
}
function subject(o){return o.lang==='en'?'Your project with DZOFT: a short form':'Votre projet avec DZOFT : formulaire à remplir';}
// Same mailbox as every « Mon e-mail » button: Roland's Hotmail (Outlook.com), never the computer's default app.
function openHotmail(to,subj,body){
 var url='https://outlook.live.com/mail/0/deeplink/compose?to='+encodeURIComponent(to)+'&subject='+encodeURIComponent(subj)+'&body='+encodeURIComponent(body);
 var w=global.open(url,'_blank');if(w)w.opener=null;else location.href=url;
}
var dlg=null,edited=false;
function values(){
 var f=function(k){return dlg.querySelector('[data-pf="'+k+'"]').value;};
 return {prenom:f('prenom'),lang:f('lang'),type:f('type'),email:f('email'),tel:f('tel')};
}
function refresh(){if(!edited)dlg.querySelector('[data-pf="text"]').value=message(values());}
function say(t){dlg.querySelector('[data-pf-out]').textContent=t;}
function build(){
 dlg=document.createElement('dialog');dlg.id='pf-dialog';dlg.className='sd-pick pf-dialog';dlg.setAttribute('aria-labelledby','pf-title');dlg.setAttribute('data-no-translate','');
 document.body.appendChild(dlg);
}
function render(){
 var opt=function(t){return '<option value="'+esc(t[0])+'">'+esc(tr(t[1],t[2]))+'</option>';};
 dlg.innerHTML='<form method="dialog" novalidate>'+
  '<h2 id="pf-title">'+esc(tr('Envoyer le formulaire de projet','Send the project form'))+'</h2>'+
  '<p class="pf-help">'+esc(tr('La personne décrit son projet sur le site ; sa demande arrive dans « Demandes », puis vous préparez le devis. Rien n’est enregistré ici.','They describe their project on the site; the request arrives in “Requests”, then you prepare the quote. Nothing is saved here.'))+'</p>'+
  '<div class="pf-grid">'+
   '<label>'+esc(tr('Prénom','First name'))+'<input data-pf="prenom" autocomplete="off" maxlength="80"></label>'+
   '<label>'+esc(tr('Langue du message','Message language'))+'<select data-pf="lang"><option value="fr">Français</option><option value="en">English</option></select></label>'+
   '<label class="pf-wide">'+esc(tr('Type de projet (facultatif)','Project type (optional)'))+'<select data-pf="type">'+TYPES.map(opt).join('')+'</select></label>'+
   '<label>'+esc(tr('E-mail','Email'))+'<input data-pf="email" type="email" autocomplete="off" maxlength="200" placeholder="nom@exemple.fr"></label>'+
   '<label>'+esc(tr('Téléphone (WhatsApp)','Phone (WhatsApp)'))+'<input data-pf="tel" type="tel" inputmode="tel" autocomplete="off" maxlength="40" placeholder="+33 6 12 34 56 78"></label>'+
   '<label class="pf-wide">'+esc(tr('Message (modifiable)','Message (you can edit it)'))+'<textarea data-pf="text" rows="7"></textarea></label>'+
  '</div>'+
  '<div class="pf-actions">'+
   '<button type="button" class="btn main" data-pf-go="wa">'+esc(tr('Ouvrir dans WhatsApp','Open in WhatsApp'))+'</button>'+
   '<button type="button" class="btn main" data-pf-go="mail">'+esc(tr('Préparer l’e-mail','Prepare the email'))+'</button>'+
   '<button type="button" class="btn line" data-pf-go="copy">'+esc(tr('Copier le lien','Copy the link'))+'</button>'+
   '<button type="submit" value="cancel" class="btn line" formnovalidate>'+esc(tr('Fermer','Close'))+'</button>'+
  '</div>'+
  '<p class="pf-out" data-pf-out role="status">'+esc(tr('WhatsApp et Hotmail n’envoient rien avant que vous appuyiez sur Envoyer.','WhatsApp and Hotmail send nothing until you press Send.'))+'</p>'+
 '</form>';
 ['prenom','lang','type','email','tel'].forEach(function(k){var el=dlg.querySelector('[data-pf="'+k+'"]');el.addEventListener('input',refresh);el.addEventListener('change',refresh);});
 dlg.querySelector('[data-pf="text"]').addEventListener('input',function(){edited=true;});
 dlg.querySelector('.pf-actions').addEventListener('click',function(ev){var b=ev.target.closest('[data-pf-go]');if(b)go(b.dataset.pfGo);});
}
function go(kind){
 var o=values(),text=dlg.querySelector('[data-pf="text"]').value.trim();
 if(kind==='copy'){
  var url=link(o),done=function(){say(tr('Lien copié.','Link copied.'));};
  if(global.navigator.clipboard&&global.navigator.clipboard.writeText)global.navigator.clipboard.writeText(url).then(done,function(){say(url);});else say(url);
  return;
 }
 if(!text){say(tr('Le message est vide.','The message is empty.'));return;}
 if(kind==='wa'){
  var n=digits(o.tel);
  if(!n){say(tr('Vérifiez le numéro (avec l’indicatif, ex. +33).','Check the number (with the country code, e.g. +33).'));dlg.querySelector('[data-pf="tel"]').focus();return;}
  var w=global.open('https://wa.me/'+n+'?text='+encodeURIComponent(text),'_blank');if(w)w.opener=null;
  say(tr('WhatsApp ouvert : relisez puis appuyez sur Envoyer.','WhatsApp opened: review, then press Send.'));return;
 }
 if(!validEmail(o.email)){say(tr('Vérifiez l’adresse e-mail.','Check the email address.'));dlg.querySelector('[data-pf="email"]').focus();return;}
 openHotmail(String(o.email).trim(),subject(o),text);
 say(tr('Hotmail ouvert : relisez puis appuyez sur Envoyer.','Hotmail opened: review, then press Send.'));
}
function open(prefill){
 if(!dlg)build();
 edited=false;render();
 prefill=prefill||{};
 ['prenom','email','tel'].forEach(function(k){if(prefill[k])dlg.querySelector('[data-pf="'+k+'"]').value=prefill[k];});
 refresh();
 if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');
 try{dlg.querySelector('[data-pf="prenom"]').focus();}catch(e){}
 return dlg;
}
document.addEventListener('click',function(ev){var b=ev.target.closest('#sd-project-form');if(b)open();});
function label(){var b=document.getElementById('sd-project-form');if(b)b.textContent=tr('Envoyer le formulaire de projet','Send the project form');}
label();document.addEventListener('dzoft:locale-change',label);
global.DzoftProjectFormLink={digits:digits,validEmail:validEmail,openHotmail:openHotmail,open:open,link:link,message:message,subject:subject};
})(window);
