/* DZOFT admin · assistant (2 Jan 2027, Roland's request: type a request, it reads the projects and helps decide what to do).
   The page only shows: the server function « admin-assistant » checks the owner, reads the records, hides the names and asks
   Claude. It can change nothing, and neither can this page: no write, no message, no quote is made from an answer.
   Switched off until Roland told his clients and created the account (docs/admin-assistant.md): the page then says so and shows one invented
   example. Questions and answers stay in this page's memory and are gone when it closes. */
(function(global){
'use strict';
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var adminEn=function(){return document.documentElement.lang==='en';};
var tr=function(fr,en){return adminEn()?en:fr;};
var ui={state:'idle',limit:null,busy:false,error:'',draft:'',thread:[],wait:null,files:[],pending:0};
var MAX_FILES=3,MAX_FILE=3*1024*1024,FILE_TYPES=['image/png','image/jpeg','image/webp','image/gif','application/pdf','text/plain'];
/* The answer is text: escaped first, then titles, lists and bold only. Never a link or an image from the text. */
function format(text){
 var out=[],item=null;
 var inline=function(s){return esc(s).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');};
 String(text||'').split(/\r?\n/).forEach(function(line){
  var li=/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line),h=/^#{1,4}\s+(.*)$/.exec(line);
  if(li){if(!item){item=[];out.push(item);}item.push('<li>'+inline(li[1])+'</li>');return;}
  item=null;
  if(h)out.push('<h4>'+inline(h[1].replace(/\*\*/g,''))+'</h4>');else if(line.trim())out.push('<p>'+inline(line.trim())+'</p>');
 });
 return out.map(function(x){return Array.isArray(x)?'<ul>'+x.join('')+'</ul>':x;}).join('');
}
function problem(code){
 var P={switched_off:['L’assistant est éteint. Rien n’a été envoyé.','The assistant is switched off. Nothing was sent.'],
  daily_limit:['Limite de questions atteinte pour aujourd’hui. Réessayez demain.','Today’s limit of questions is reached. Try again tomorrow.'],
  bad_question:['Écrivez une question de 3 à 4 000 caractères.','Write a question of 3 to 4,000 characters.'],
  too_slow:['La réponse a pris trop de temps. Posez une question plus précise.','The answer took too long. Ask a more precise question.'],
  refused:['L’assistant n’a pas voulu répondre à cette question. Reformulez-la.','The assistant declined to answer this question. Rephrase it.'],
  key_refused:['La clé du compte Anthropic est refusée ou son crédit est épuisé. À vérifier dans votre compte Anthropic.','The Anthropic account key is refused or has no credit left. Check your Anthropic account.'],
  busy:['Le service est très demandé. Réessayez dans une minute.','The service is very busy. Try again in a minute.'],
  forbidden:['Accès réservé au propriétaire. Reconnectez-vous.','Owner only. Sign in again.']};
 var p=P[code]||['Pas de réponse pour le moment. Réessayez ; votre question est gardée.','No answer for now. Try again; your question is kept.'];
 return tr(p[0],p[1]);
}
function code(err){var m=String(err&&err.message||'');return /^[a-z_]+$/.test(m)?m:err&&(err.status===401||err.status===403)?'forbidden':'unavailable';}
/* The prices Roland sees in the Catalogue: his own price when he set one, else the catalogue's. */
function prices(blocks){
 var C=global.DzoftPricingCatalogue;if(!C)return [];
 var m=C.mergeOverrides(blocks||[]),on=function(x){return {name:x.fr,price:C.priceOf(x.id,m.overrides),
  per:(m.overrides[x.id]||x).unit==='mois'?'month':'once',proposed:!!x.proposed&&!(m.overrides[x.id]&&m.overrides[x.id].price!=null)};};
 return C.ITEMS.filter(function(x){return !x.surDevis;}).map(on).concat(m.custom.map(function(b){
  var n=b.price==null||String(b.price).trim()===''?NaN:Number(String(b.price).replace(',','.'));
  return {name:String(b.label),price:n,per:b.unit==='mois'?'month':'once',proposed:false};
 }).filter(function(p){return Number.isFinite(p.price);}));
}
var EXAMPLE={q:['Le client demande la réservation en ligne. Comment faire ?','The client asks for online booking. How should I handle it?'],
 a:['## Ce qu’il demande\nQue ses clients réservent un créneau depuis le site.\n\n## Est-ce compris ?\n**Non.** Le devis signé liste « Réalisation de 3 à 5 pages » et un formulaire de contact, pas de réservation.\n\n## À demander d’abord\n- Combien de prestations et quelles durées ?\n- Un agenda existe-t-il déjà ?\n\n## Prix\nPrise de rendez-vous en ligne : prix de votre Catalogue.',
  '## What they ask\nFor their customers to book a slot from the site.\n\n## Is it included?\n**No.** The signed quote lists “Réalisation de 3 à 5 pages” and a contact form, no booking.\n\n## Ask first\n- How many services, and how long is each?\n- Do they already use a calendar?\n\n## Price\nOnline booking: the price in your Catalogue.']};
function draftOf(a){var m=/##\s*(?:Brouillon[^\n]*|Draft[^\n]*)\n([\s\S]*?)(?=\n##\s|$)/i.exec(String(a||''));return m?m[1].trim().replace(/^>\s?/gm,''):'';}
function turn(q,a,extra,files){var thumbs=(files||[]).map(function(f){return f.type.indexOf('image/')===0?'<img class="as-thumb" alt="'+esc(f.name)+'" src="'+f.url+'">':'<span class="as-filechip">'+esc(f.name)+'</span>';}).join('');
 return '<article class="as-turn"><div class="as-q"><span class="sr-only">'+esc(tr('Votre question : ','Your question: '))+'</span>'+esc(q)+(thumbs?'<div class="as-thumbs">'+thumbs+'</div>':'')+'</div><div class="as-a">'+format(a)+'</div>'+(extra||'')+'</article>';}
function sources(t,i){
 return '<div class="as-foot">'
  +t.sources.map(function(s){return '<a class="btn sm line" href="suivi.html?q='+encodeURIComponent(s.id)+'">📌 '+esc(tr('Projet : ','Project: ')+(s.number||'—'))+'</a>';}).join('')
  +(draftOf(t.a)?'<button type="button" class="btn sm main" data-as="copydraft" data-i="'+i+'">'+esc(tr('Copier le brouillon','Copy the draft'))+'</button>':'')
  +'<button type="button" class="btn sm line" data-as="copy" data-i="'+i+'">'+esc(tr('Copier la réponse','Copy the answer'))+'</button>'
  +(t.cut?'<p class="as-note">'+esc(tr('Réponse coupée : demandez la suite.','Answer cut short: ask for the rest.'))+'</p>':'')+'</div>';
}
function body(){
 var off=ui.state!=='on',h='<header class="as-head"><h2 id="as-title">'+esc(tr('Assistant','Assistant'))+'</h2><p>'
  +esc(tr('Écrivez la demande d’un client. L’assistant lit le projet et vos tarifs, puis vous propose comment la traiter.','Type a client’s request. The assistant reads the project and your prices, then suggests how to handle it.'))+'</p></header>';
 if(ui.state==='idle'||ui.state==='checking')return h+'<p class="as-note" role="status">'+esc(tr('Vérification…','Checking…'))+'</p>';
 if(off)return h+'<div class="as-off" role="status"><strong>'+esc(tr('L’assistant est éteint','The assistant is switched off'))+'</strong><p>'
  +esc(tr('Aucune donnée n’est envoyée. Il sera allumé une fois vos clients prévenus et votre compte Anthropic créé.','No data is sent. It will be switched on once your clients are told and your Anthropic account exists.'))+'</p></div>'
  +'<h3 class="as-sub">'+esc(tr('Exemple inventé','Invented example'))+'</h3>'+turn(tr(EXAMPLE.q[0],EXAMPLE.q[1]),tr(EXAMPLE.a[0],EXAMPLE.a[1]));
 return h+'<div class="as-thread" aria-live="polite">'+ui.thread.map(function(t,i){return turn(t.q,t.a,sources(t,i),t.files);}).join('')
  +(ui.busy?'<p class="as-note">'+esc(tr('L’assistant lit vos données… cela peut prendre une minute ou deux.','The assistant is reading your records… this can take a minute or two.'))+'</p>':'')+'</div>'
  +(ui.error?'<p class="as-error" role="alert">'+esc(ui.error)+'</p>':'')
  +'<form class="as-form" data-as-form><label for="as-q">'+esc(ui.thread.length?tr('Votre question suivante','Your next question'):tr('Votre demande','Your request'))+'</label>'
  +'<textarea id="as-q" rows="4" maxlength="4000"'+(ui.busy?' disabled':'')+' placeholder="'+esc(tr('Collez la demande du client, joignez son image… Entrée pour envoyer, Maj+Entrée pour une nouvelle ligne.','Paste the client request, attach their image… Enter to send, Shift+Enter for a new line.'))+'">'+esc(ui.draft)+'</textarea>'
  +(ui.files.length?'<div class="as-pending">'+ui.files.map(function(f,i){return '<span class="as-filechip">'+(f.type.indexOf('image/')===0?'<img class="as-thumb sm" alt="" src="'+f.url+'">':'')+esc(f.name)+'<button type="button" data-as="rmfile" data-i="'+i+'" aria-label="'+esc(tr('Retirer','Remove'))+'">×</button></span>';}).join('')+'</div>':'')
  +'<div class="as-actions"><label class="btn line as-attach">📎 '+esc(tr('Joindre image / fichier','Attach image / file'))+'<input type="file" id="as-file" accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain" multiple hidden'+(ui.busy?' disabled':'')+'></label>'
  +'<button type="submit" class="btn main"'+(ui.busy?' disabled':'')+'>'+esc(tr('Demander','Ask'))+'</button>'
  +(ui.thread.length?'<button type="button" class="btn line" data-as="clear"'+(ui.busy?' disabled':'')+'>'+esc(tr('Effacer et recommencer','Clear and start again'))+'</button>':'')+'</div>'
  +'<p class="as-note">'+esc(tr('Il peut se tromper : vérifiez avant d’utiliser une réponse. Les noms et coordonnées connus sont masqués avant l’envoi à Anthropic ; une image jointe part telle quelle, vérifiez ce qu’elle montre.'+(ui.limit?' '+ui.limit+' questions par jour au plus.':''),
   'It can be wrong: check before using an answer. Known names and contact details are hidden before anything is sent to Anthropic; an attached image goes as-is, check what it shows.'+(ui.limit?' '+ui.limit+' questions a day at most.':'')))+'</p></form>';
}
function draw(){var box=document.getElementById('as-page');if(box)box.innerHTML=body();}
function keep(){var t=document.getElementById('as-q');if(t)ui.draft=t.value;}
function check(){
 ui.state='checking';draw();
 global.RDsb.fn('admin-assistant',{action:'status'}).then(function(r){ui.state=r&&r.on===true?'on':'off';ui.limit=r&&r.limit||null;},function(){ui.state='off';}).then(draw);
}
function ask(question){
 if(ui.busy||ui.state!=='on')return;
 question=String(question||'').trim();ui.draft=question;
 if(question.length<3&&!ui.files.length){ui.error=problem('bad_question');draw();return;}
 if(question.length<3)question=tr('Regarde le fichier joint et aide-moi à traiter cette demande.','Look at the attached file and help me handle this request.');
 var sentFiles=ui.files.slice();
 ui.busy=true;ui.error='';draw();
 return Promise.resolve(global.RDsb.select('settings','select=price_blocks&id=eq.1')).then(function(rows){
  return global.RDsb.fn('admin-assistant',{action:'ask',question:question,files:sentFiles.map(function(f){return {name:f.name,type:f.type,data:f.data};}),prices:prices(rows&&rows[0]&&rows[0].price_blocks),
   history:ui.thread.slice(-3).map(function(t){return {q:t.q+((t.files&&t.files.length)?' [fichiers joints: '+t.files.map(function(f){return f.name;}).join(', ')+']':''),a:t.a};})});
 }).then(function(r){
  if(!r||!r.answer)throw new Error('unavailable');
  ui.thread.push({q:question,a:String(r.answer),cut:!!r.cut,files:sentFiles,sources:(Array.isArray(r.sources)?r.sources:[]).filter(function(s){return s&&/^[0-9a-f-]{36}$/i.test(s.id);})});ui.draft='';ui.files=[];
 }).catch(function(err){var c=code(err);if(c==='switched_off')ui.state='off';ui.error=problem(c);})
 .then(function(){ui.busy=false;draw();var t=document.getElementById('as-q');if(t&&here())t.focus({preventScroll:true});});
}
function here(){return /^#\/?assistant$/.test(location.hash);}
function open(){if(here()&&ui.state==='idle'&&global.RDsb&&global.RDsb.session())check();else if(here())draw();}
function addFiles(list){
 Array.prototype.slice.call(list||[]).forEach(function(f){
  if(ui.files.length+ui.pending>=MAX_FILES){ui.error=tr('3 fichiers maximum.','3 files at most.');return;}
  if(FILE_TYPES.indexOf(f.type)<0){ui.error=tr('Format non accepté : image, PDF ou texte.','Unsupported format: image, PDF or text.');return;}
  if(f.size>MAX_FILE){ui.error=tr('Fichier trop lourd (3 Mo max) : ','File too large (3 MB max): ')+f.name;return;}
  ui.pending++;var r=new FileReader();r.onload=function(){ui.pending--;var url=String(r.result);ui.files.push({name:f.name||'image',type:f.type,data:url.split(',')[1]||'',url:url});ui.error='';keep();draw();};r.onerror=function(){ui.pending--;};r.readAsDataURL(f);
 });
}
function attach(){
 var box=document.getElementById('as-page');if(!box||!global.RDsb)return;
 box.addEventListener('submit',function(e){if(!e.target.matches('[data-as-form]'))return;e.preventDefault();ask(document.getElementById('as-q').value);});
 box.addEventListener('input',keep);
 box.addEventListener('change',function(e){if(e.target.id==='as-file'){keep();addFiles(e.target.files);}});
 box.addEventListener('paste',function(e){var items=(e.clipboardData||{}).files;if(items&&items.length){e.preventDefault();keep();addFiles(items);}});
 box.addEventListener('dragover',function(e){e.preventDefault();});
 box.addEventListener('drop',function(e){e.preventDefault();keep();addFiles((e.dataTransfer||{}).files);});
 box.addEventListener('keydown',function(e){
  if(e.target.id==='as-q'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(e.target.value);}
 });
 box.addEventListener('click',function(e){
  var b=e.target.closest('[data-as]');if(!b)return;
  if(b.dataset.as==='clear'){ui.thread=[];ui.error='';ui.draft='';ui.files=[];draw();}
  if(b.dataset.as==='rmfile'){keep();ui.files.splice(Number(b.dataset.i),1);draw();}
  if(b.dataset.as==='copydraft'){var d=ui.thread[Number(b.dataset.i)];if(d&&navigator.clipboard)navigator.clipboard.writeText(draftOf(d.a)).then(function(){b.textContent=tr('Brouillon copié','Draft copied');});}
  if(b.dataset.as==='copy'){var t=ui.thread[Number(b.dataset.i)];if(t&&navigator.clipboard)navigator.clipboard.writeText(t.a).then(function(){b.textContent=tr('Copié','Copied');},function(){b.textContent=tr('Copie impossible','Could not copy');});}
 });
 global.addEventListener('hashchange',open);
 document.addEventListener('dzoft:locale-change',function(){if(here()){keep();draw();}});
 open();
}
global.DzoftAssistant={format:format,prices:prices,problem:problem,code:code,body:body,ask:ask,ui:ui,draftOf:draftOf,addFiles:addFiles};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',attach);else attach();
})(window);
