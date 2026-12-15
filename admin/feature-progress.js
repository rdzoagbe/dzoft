/* DZOFT project page · « Avancement par fonction » (15 Dec 2026, step 2 of docs/activity-feed-plan.md).
   Each feature of a signed project follows Prévu → En cours → Construit → Testé → Validé par le client.
   The list starts from the signed quote lines and is saved, private, in quotes.feature_progress at the first change.
   Rules: publishing code never validates anything; only the owner sets « Validé par le client », after the client's
   written approval, and he confirms it. Nothing here is sent: « Préparer un résumé pour le client » only ticks the
   features in the Messages draft box (message-draft.js), and the message leaves with « Envoyer la réponse ». */
(function(){
'use strict';
var pane=document.getElementById('project-panel-work');
if(!pane)return;
var en=function(){return document.documentElement.lang==='en';};
var tr=function(fr,english){return en()?english:fr;};
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var STATUS=[['planned','Prévu','Planned'],['working','En cours','In progress'],['built','Construit','Built'],['tested','Testé','Tested'],['validated','Validé par le client','Approved by the client']];
var ORDER=STATUS.map(function(s){return s[0];});
var MAX=40,HISTORY=12;
var today=function(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
var label=function(s){var x=STATUS.filter(function(r){return r[0]===s;})[0]||STATUS[0];return tr(x[1],x[2]);};
var day=function(d){if(!/^\d{4}-\d\d-\d\d$/.test(d||''))return '';var t=new Date(d+'T12:00:00');return t.toLocaleDateString(en()?'en-GB':'fr-FR',{day:'numeric',month:'short'});};
var clean=function(t){return String(t==null?'':t).replace(/\s+/g,' ').trim().slice(0,120);};

var box=document.createElement('section');
box.id='fp-card';box.className='ps-card fp-card';box.setAttribute('aria-labelledby','fp-title');
var saving=false;
function mount(){
 if(box.isConnected)return;
 var follow=document.getElementById('pf-follow');
 if(follow)follow.insertAdjacentElement('afterend',box);
 else{var heading=pane.querySelector('.project-panel-heading');if(heading)heading.insertAdjacentElement('afterend',box);else pane.prepend(box);}
}
function data(){return window.DzoftProjectData||{};}
function saved(){var q=data().Q,fp=q&&q.feature_progress;return fp&&Array.isArray(fp.items)?fp.items:null;}
/* Before the first save, the list is read from the signed quote: one feature per line, all « Prévu ». */
function fromQuote(){
 var q=data().Q||{},d=q.accepted_data||{},lines=Array.isArray(d.lines)?d.lines:[],seen={},out=[];
 lines.forEach(function(l){var t=clean(l&&l.l);if(!t||seen[t.toLowerCase()]||out.length>=MAX)return;seen[t.toLowerCase()]=1;
  out.push({id:'f'+(out.length+1),t:t,s:'planned',src:'quote'});});
 return out;
}
function list(){return saved()||fromQuote();}
function nextId(items){var n=0;items.forEach(function(x){var m=/^f(\d+)$/.exec(x.id||'');if(m)n=Math.max(n,+m[1]);});return 'f'+(n+1);}

function save(items){
 var d=data();if(!d.sb||!d.QID||!d.Q)return Promise.reject(new Error('no project'));
 var value={items:items.slice(0,MAX)};
 saving=true;render();
 return d.sb.update('quotes',d.QID,{feature_progress:value}).then(function(){
  var cur=data();if(cur.Q)cur.Q.feature_progress=value;saving=false; // the page may have reloaded its project meanwhile
  document.dispatchEvent(new CustomEvent('dzoft:project-data')); // the « Fil du projet » shows the change
  render();
 },function(err){saving=false;render();alert(tr('Enregistrement impossible. Rien n’a été changé.','Could not save. Nothing was changed.'));throw err;});
}
function setStatus(id,s){
 var items=list().map(function(x){return Object.assign({},x);}),it=items.filter(function(x){return x.id===id;})[0];
 if(!it||it.s===s||ORDER.indexOf(s)<0)return render();
 if(s==='validated'&&!confirm(tr('Le client a-t-il validé « '+it.t+' » par écrit (message, e-mail) ?\n\nPublier du code ne vaut jamais validation.',
   'Did the client approve “'+it.t+'” in writing (message, e-mail)?\n\nPublishing code never counts as approval.')))return render();
 if(it.s==='validated'&&!confirm(tr('Retirer la validation du client pour « '+it.t+' » ?','Remove the client’s approval for “'+it.t+'”?')))return render();
 it.s=s;it.d=today();it.h=(Array.isArray(it.h)?it.h:[]).concat([{s:s,d:it.d}]).slice(-HISTORY);
 // Back to work before the client approved: the request is withdrawn, the client no longer sees it.
 if(s!=='tested'&&s!=='validated'&&it.askAt){delete it.askAt;}
 save(items).catch(function(){});
}

/* What the client knows (15 Dec 2026): an approval request (e-mail + client area) or a message that mentions the feature
   (« told », recorded when « Envoyer la réponse » sends it). */
function clientLine(x){
 if(x.s==='validated'&&x.vby)return '<small class="fp-client fp-ok-text">'+esc(tr('Validé par ','Approved by '))+'<span data-no-translate>'+esc(x.vby)+'</span>'+
  esc((x.vat?tr(' le ',' on ')+day(String(x.vat).slice(0,10)):'')+tr(' dans son espace client',' in the client area'))+'</small>';
 if(x.s==='planned')return '';
 var c=[];
 if(x.askAt&&(x.s==='tested'||x.s==='validated'))c.push({d:String(x.askAt).slice(0,10),how:tr('demande de validation','approval request')});
 if(x.told&&x.told.s===x.s&&x.told.d)c.push({d:x.told.d,how:tr('message','message')});
 c.sort(function(a,b){return a.d<b.d?1:-1;});
 var waiting=x.askAt&&x.s==='tested'?' · '+tr('en attente du client','waiting for the client'):'';
 if(!c.length)return '<small class="fp-client fp-todo">'+esc(tr('Statut actuel pas encore annoncé au client','Current status not yet shared with the client'))+'</small>';
 return '<small class="fp-client">'+esc(tr('Client informé le ','Client informed on ')+day(c[0].d)+' ('+c[0].how+')'+waiting)+'</small>';
}
function askFor(id){
 var items=list().map(function(x){return Object.assign({},x);}),it=items.filter(function(x){return x.id===id;})[0];
 if(!it||it.s!=='tested')return;
 if(!confirm(tr('Demander au client de valider « '+it.t+' » ?\n\nIl reçoit un e-mail et la voit dans son espace client, où il la valide avec son nom.',
   'Ask the client to approve “'+it.t+'”?\n\nThey get an email and see it in their client area, where they approve it with their name.')))return;
 it.askAt=new Date().toISOString();
 save(items).catch(function(){});
}
// A message sent from this page that mentions a feature (« • Nom : … », as in the summary) counts as « client informed ».
document.addEventListener('dzoft:message-sent',function(e){
 var body=String(e&&e.detail&&e.detail.body||'');if(!body||!saved())return;
 var changed=false,items=list().map(function(x){
  var y=Object.assign({},x);
  if(y.s!=='planned'&&(body.indexOf('• '+y.t+' :')>=0||body.indexOf('• '+y.t+':')>=0)){y.told={s:y.s,d:today()};changed=true;}
  return y;});
 if(changed)save(items).catch(function(){});
});

function render(){
 mount();
 var q=data().Q;
 if(!q||!q.accepted_at){box.hidden=true;box.innerHTML='';return;}
 box.hidden=false;
 var items=list(),fromQ=!saved(),done=items.filter(function(x){return x.s==='validated';}).length;
 var h='<header><div><h3 id="fp-title">'+tr('Avancement par fonction','Progress by feature')+'</h3><p class="pf-sub">'+
  tr('Prévu → En cours → Construit → Testé → Validé par le client. Publier du code ne vaut jamais validation. Visible par vous seul.',
     'Planned → In progress → Built → Tested → Approved by the client. Publishing code never counts as approval. Only you can see it.')+'</p></div>'+
  (items.length?'<p class="fp-count">'+done+' / '+items.length+' '+tr('validées','approved')+'</p>':'')+'</header>';
 if(fromQ&&items.length)h+='<p class="fp-hint">'+tr('Liste reprise des lignes du devis signé. Elle est enregistrée à la première modification.','List taken from the signed quote lines. It is saved at the first change.')+'</p>';
 if(!items.length)h+='<p class="fp-hint">'+tr('Aucune fonction pour l’instant. Ajoutez la première ci-dessous.','No feature yet. Add the first one below.')+'</p>';
 else{
  h+='<ul class="fp-list">'+items.map(function(x){
   var at=ORDER.indexOf(x.s);
   return '<li class="fp-row" data-fp="'+esc(x.id)+'"><div class="fp-main"><b data-no-translate>'+esc(x.t)+'</b>'+
    '<span class="fp-bar" aria-hidden="true">'+ORDER.map(function(s,i){return '<i class="'+(i<=at?'on':'')+(s==='validated'&&at===4?' fp-ok':'')+'"></i>';}).join('')+'</span>'+
    '<small>'+esc(label(x.s))+(x.d?' · '+esc(day(x.d)):'')+'</small>'+clientLine(x)+
    (x.s==='tested'?'<button type="button" class="btn sm line fp-ask" data-fp-ask="'+esc(x.id)+'"'+(saving?' disabled':'')+'>'+
      (x.askAt?tr('Redemander la validation au client','Ask the client again'):tr('Demander la validation au client','Ask the client to approve'))+'</button>':'')+'</div>'+
    '<div class="fp-tools"><label class="fp-sr" for="fp-s-'+esc(x.id)+'">'+tr('Statut de ','Status of ')+esc(x.t)+'</label>'+
    '<select id="fp-s-'+esc(x.id)+'" data-fp-status="'+esc(x.id)+'"'+(saving?' disabled':'')+'>'+
     STATUS.map(function(s){return '<option value="'+s[0]+'"'+(s[0]===x.s?' selected':'')+'>'+esc(tr(s[1],s[2]))+'</option>';}).join('')+'</select>'+
    '<button type="button" class="btn sm ghost" data-fp-rename="'+esc(x.id)+'"'+(saving?' disabled':'')+'>'+tr('Renommer','Rename')+'</button>'+
    '<button type="button" class="btn sm ghost" data-fp-remove="'+esc(x.id)+'"'+(saving?' disabled':'')+' aria-label="'+tr('Retirer ','Remove ')+esc(x.t)+'">×</button></div></li>';
  }).join('')+'</ul>';
 }
 h+='<form class="fp-add" data-fp-add><label class="fp-sr" for="fp-new">'+tr('Nouvelle fonction','New feature')+'</label>'+
  '<input id="fp-new" maxlength="120" autocomplete="off" placeholder="'+tr('Ajouter une fonction, ex. : Paiement en ligne','Add a feature, e.g. Online payment')+'"'+(items.length>=MAX||saving?' disabled':'')+'>'+
  '<button class="btn sm line" type="submit"'+(items.length>=MAX||saving?' disabled':'')+'>'+tr('Ajouter','Add')+'</button></form>';
 if(items.some(function(x){return x.s!=='planned';}))
  h+='<div class="fp-actions"><button type="button" class="btn sm line" data-fp-summary>'+tr('Préparer un résumé pour le client','Prepare a summary for the client')+'</button>'+
   '<small>'+tr('Ouvre Messages avec les fonctions cochées : vous relisez, puis « Envoyer la réponse ».','Opens Messages with the features ticked: read it, then “Envoyer la réponse”.')+'</small></div>';
 var focused=document.activeElement&&box.contains(document.activeElement)?document.activeElement.id:'';
 box.innerHTML=h;
 if(focused){var f=document.getElementById(focused);if(f)f.focus();}
}
box.addEventListener('change',function(e){var id=e.target&&e.target.dataset&&e.target.dataset.fpStatus;if(id)setStatus(id,e.target.value);});
box.addEventListener('submit',function(e){
 if(!e.target.closest('[data-fp-add]'))return;e.preventDefault();
 var input=document.getElementById('fp-new'),t=clean(input&&input.value);if(!t)return;
 var items=list().map(function(x){return Object.assign({},x);});
 if(items.some(function(x){return x.t.toLowerCase()===t.toLowerCase();})){alert(tr('Cette fonction est déjà dans la liste.','This feature is already in the list.'));return;}
 if(items.length>=MAX)return;
 items.push({id:nextId(items),t:t,s:'planned',d:today(),src:'owner'});
 save(items).then(function(){var i=document.getElementById('fp-new');if(i)i.focus();}).catch(function(){});
});
box.addEventListener('click',function(e){
 var a=e.target.closest('[data-fp-ask]');if(a){askFor(a.dataset.fpAsk);return;}
 var b=e.target.closest('[data-fp-rename]');
 if(b){var items=list().map(function(x){return Object.assign({},x);}),it=items.filter(function(x){return x.id===b.dataset.fpRename;})[0];if(!it)return;
  var t=clean(prompt(tr('Nouveau nom de la fonction :','New name of the feature:'),it.t));if(!t||t===it.t)return;it.t=t;save(items).catch(function(){});return;}
 b=e.target.closest('[data-fp-remove]');
 if(b){var all=list(),x=all.filter(function(i){return i.id===b.dataset.fpRemove;})[0];if(!x)return;
  if(!confirm(tr('Retirer « '+x.t+' » de la liste ? Son historique disparaît aussi.','Remove “'+x.t+'” from the list? Its history goes too.')))return;
  save(all.filter(function(i){return i.id!==x.id;})).catch(function(){});return;}
 if(e.target.closest('[data-fp-summary]')){
  var W=window.DzoftProjectWorkspace,M=window.DzoftMessageDraft;
  if(W&&W.open)W.open('messages');
  if(M&&M.pick)M.pick('feat');
  var reply=document.getElementById('reply');if(reply)reply.scrollIntoView({block:'center'});
 }
});
['dzoft:project-data','dzoft:locale-change'].forEach(function(n){document.addEventListener(n,render);});
window.DzoftFeatureProgress={render:render,list:list,label:label,STATUS:STATUS};
render();
})();
