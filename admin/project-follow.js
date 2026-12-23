/* DZOFT project page, stage 3 (14 Dec 2026, owner's mock-up): one list for everything to follow on a project.
   Steps and validations (quotes.steps), private tasks (work-items.js) and client requests / extras
   (owner_list_change_requests, read by project-summary.js) are shown together, with status filters.
   Read-only: this list never saves anything. Each line only opens the place where that item is really handled,
   so every rule (signature before an extra, nothing sent without a button) stays where it already is. */
(function(){
'use strict';
var pane=document.getElementById('project-panel-work');
if(!pane)return;
var en=function(){return document.documentElement.lang==='en';};
var tr=function(fr,english){return en()?english:fr;};
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var day=function(v){if(!v)return '';var d=new Date(String(v).length===10?v+'T12:00:00':v);return Number.isNaN(d.getTime())?'':d.toLocaleDateString(en()?'en-GB':'fr-FR',{day:'numeric',month:'short'});};
var LABELS={client:['Retour client','Waiting for client','amber'],doing:['En cours','In progress','blue'],todo:['À faire','To do','grey'],done:['Terminé','Done','green']};
var ORDER={client:0,doing:1,todo:2,done:3};
var CLOSED=['withdrawn','rejected','declined','cancelled'];
var filter='all',opened=null,adding=false,tasksAsked=false;

var box=document.createElement('section');
box.id='pf-follow';box.className='pf-follow';
var heading=pane.querySelector('.project-panel-heading');
if(heading)heading.insertAdjacentElement('afterend',box);else pane.prepend(box);

function quote(){return (window.DzoftProjectData&&window.DzoftProjectData.Q)||null;}
function rows(){
 var q=quote(),out=[];if(!q)return out;
 var steps=Array.isArray(q.steps)?q.steps:[],first=-1;
 steps.forEach(function(s,i){if(first<0&&s&&!s.done&&String(s.t||'').trim())first=i;});
 steps.forEach(function(s,i){
  if(!s||!String(s.t||'').trim())return;
  var status=s.done?'done':s.ask?'client':i===first?'doing':'todo';
  out.push({id:'step-'+i,title:en()&&window.dzoftLabel?window.dzoftLabel(s.t):s.t,raw:true,status:status,
   kind:s.ask&&!s.done?tr('Validation','Approval'):tr('Étape','Step'),
   sub:s.done?(s.d?tr('Terminée le ','Completed on ')+day(s.d):''):s.ask?tr('En attente de la validation du client','Waiting for the client’s approval'):'',
   note:s.done?tr('Étape visible par le client, terminée.','Step visible to the client, completed.'):
    s.ask?tr('Le client doit valider cette étape depuis son espace.','The client must approve this step from their space.'):
    tr('Étape visible par le client. Cochez-la quand elle est faite.','Step visible to the client. Tick it when it is done.'),
   go:{type:'step',title:s.t,key:s.k}});
 });
 var tasks=window.DzoftWorkItems&&window.DzoftWorkItems.list?window.DzoftWorkItems.list():[];
 tasks.forEach(function(x){
  var status=x.status==='done'?'done':x.status==='todo'?'todo':'doing';
  out.push({id:'task-'+x.id,title:x.title,raw:true,status:status,kind:tr('Travail','Task'),
   sub:x.published_at?tr('Publié au client','Shared with the client'):x.status==='review'?tr('À vérifier','To verify'):tr('Privé','Private'),
   note:tr('Tâche privée : le client ne la voit pas tant que vous ne la publiez pas.','Private task: the client cannot see it until you publish it.'),
   go:{type:'task'}});
 });
 var changes=window.DzoftProjectSummary&&window.DzoftProjectSummary.changes?window.DzoftProjectSummary.changes():[];
 changes.forEach(function(r){
  if(!r||CLOSED.indexOf(r.status)>=0)return;
  var status,sub;
  if(r.status==='requested'){status='todo';sub=tr('À chiffrer','To price');}
  else if(r.status==='proposed'&&r.sent_at){status='client';sub=tr('Chez le client, à signer','With the client, to sign');}
  else if(r.status==='proposed'){status='todo';sub=tr('Brouillon à relire et à envoyer','Draft to review and send');}
  else if(r.status==='approved'){status='todo';sub=tr('Signé, à réaliser','Signed, to do');}
  else if(r.status==='in_progress'){status='doing';sub=tr('Signé, en cours','Signed, in progress');}
  else if(r.status==='completed'){status='done';sub=tr('Signé, réalisé','Signed, done');}
  else return;
  out.push({id:'change-'+r.id,title:(r.proposal_number?r.proposal_number+' · ':'')+(r.title||tr('Demande','Request')),raw:true,status:status,
   kind:tr('Demande / supplément','Request / extra'),sub:sub,
   note:tr('Tout ce qui s’ajoute au devis signé se gère dans Paiements : prix, envoi, signature du client, puis facture.','Anything added to the signed quote is handled in Payments: price, sending, client signature, then invoice.'),
   go:{type:'change'}});
 });
 return out.sort(function(a,b){return ORDER[a.status]-ORDER[b.status];});
}
function pill(status){var l=LABELS[status];return '<em class="ps-pill '+l[2]+'">'+tr(l[0],l[1])+'</em>';}
function render(){
 var q=quote();
 if(!q||!q.accepted_at){box.hidden=true;box.innerHTML='';return;}
 box.hidden=false;
 // Private tasks are read only when their fold is opened: ask for them once, the first time this list is shown.
 if(!tasksAsked&&!pane.hidden&&window.DzoftWorkItems&&window.DzoftWorkItems.refresh){tasksAsked=true;window.DzoftWorkItems.refresh();}
 var all=rows(),list=all.filter(function(r){return filter==='all'||r.status===filter;});
 var next=window.DzoftProjectSummary&&window.DzoftProjectSummary.next?window.DzoftProjectSummary.next():null;
 var h='';
 if(next)h+='<div class="ps-next"><div><span class="ps-over">'+tr('À suivre','To follow')+'</span><strong'+(next.raw?' data-no-translate':'')+'>'+esc(next.title)+'</strong>'+(next.sub?'<small>'+esc(next.sub)+'</small>':'')+'</div>'+
  (next.go&&next.go!=='work'?'<button type="button" class="btn line" data-ps-go="'+next.go+'">'+esc(next.button)+'</button>':'')+'</div>';
 h+='<div class="ps-card pf-card"><header><div><h3>'+tr('Suivis du projet','Project follow-ups')+'</h3><p class="pf-sub">'+tr('Étapes, validations, tâches et demandes du client au même endroit.','Steps, approvals, tasks and client requests in one place.')+'</p></div>'+
  '<button type="button" class="btn sm main" data-pf-add aria-expanded="'+adding+'">'+tr('＋ Ajouter un suivi','＋ Add a follow-up')+'</button></header>';
 if(adding)h+='<div class="pf-add"><b>'+tr('Que voulez-vous ajouter ?','What do you want to add?')+'</b><div class="pf-add-choices">'+
  '<button type="button" class="btn sm line" data-pf-new="step">'+tr('Une étape visible par le client','A step the client can see')+'</button>'+
  '<button type="button" class="btn sm line" data-pf-new="task">'+tr('Une tâche privée','A private task')+'</button>'+
  '<button type="button" class="btn sm line" data-pf-new="change">'+tr('Un supplément ou une demande du client','An extra or a client request')+'</button>'+
  '<button type="button" class="btn sm ghost" data-pf-add>'+tr('Annuler','Cancel')+'</button></div>'+
  '<small>'+tr('Ce choix ouvre seulement le bon formulaire : rien n’est créé ni envoyé ici.','This choice only opens the right form: nothing is created or sent here.')+'</small></div>';
 h+='<div class="pf-filters" role="group" aria-label="'+tr('Filtrer les suivis','Filter follow-ups')+'">'+
  [['all',tr('Tout','All')],['todo',tr('À faire','To do')],['doing',tr('En cours','In progress')],['client',tr('Retour client','Waiting for client')],['done',tr('Terminé','Done')]].map(function(f){
   var n=f[0]==='all'?all.length:all.filter(function(r){return r.status===f[0];}).length;
   return '<button type="button" data-pf-filter="'+f[0]+'" aria-pressed="'+(filter===f[0])+'">'+f[1]+' <span>'+n+'</span></button>';}).join('')+'</div>';
 h+=list.length?list.map(function(r){
  var on=opened===r.id;
  return '<div class="pf-row" data-pf-row="'+esc(r.id)+'" role="button" tabindex="0" aria-expanded="'+on+'"><div><strong data-no-translate>'+esc(r.title)+'</strong><small>'+esc(r.kind)+(r.sub?' · '+esc(r.sub):'')+'</small></div>'+
   '<span class="pf-right">'+pill(r.status)+'<i aria-hidden="true">'+(on?'▾':'›')+'</i></span></div>'+
   (on?'<div class="pf-detail"><p>'+esc(r.note)+'</p><button type="button" class="btn sm line" data-pf-open="'+esc(r.id)+'">'+
    (r.go.type==='change'?tr('Ouvrir dans Paiements','Open in Payments'):r.go.type==='task'?tr('Ouvrir la tâche','Open the task'):r.go.key==='deposit'?tr('Voir les paiements','See payments'):tr('Ouvrir l’étape','Open the step'))+'</button></div>':'');
 }).join(''):'<p class="ps-note pf-empty">'+tr('Aucun suivi dans cette catégorie.','No follow-up in this category.')+'</p>';
 h+='<footer><small>'+list.length+tr(list.length>1?' suivis affichés':' suivi affiché',list.length>1?' follow-ups shown':' follow-up shown')+'</small></footer></div>';
 box.innerHTML=h;
}
function reveal(node){
 if(!node)return;
 for(var x=node;x&&x!==document.body;x=x.parentElement){if(x.tagName==='DETAILS')x.open=true;}
 node.scrollIntoView({behavior:'smooth',block:'center'});
}
function openItem(id){
 var r=rows().filter(function(x){return x.id===id;})[0];if(!r)return;
 var W=window.DzoftProjectWorkspace;
 if(r.go.type==='change'){if(W)W.open('billing');if(W&&W.money)W.money('extras');setTimeout(function(){reveal(document.getElementById('c-changes'));},150);return;}
 if(r.go.type==='task'){reveal(document.getElementById('jr-tasks-slot'));return;}
 if(r.go.key==='deposit'){if(W)W.open('billing');if(W&&W.money)W.money('invoices');return;}
 var inputs=document.querySelectorAll('#steps .st input.t'),hit=null;
 [].forEach.call(inputs,function(i){if(!hit&&i.value===r.go.title)hit=i;});
 reveal(hit?hit.closest('.st'):document.getElementById('c-steps'));
 if(hit)setTimeout(function(){hit.focus({preventScroll:true});},350);
}
function addNew(kind){
 adding=false;render();
 if(kind==='change'){if(window.DzoftProjectWorkspace)window.DzoftProjectWorkspace.newExtra();return;}
 if(kind==='task'){var slot=document.getElementById('jr-tasks-slot');reveal(slot);var input=slot&&slot.querySelector('.jr-task-new input');if(input)setTimeout(function(){input.focus({preventScroll:true});},350);return;}
 // The step editor is folded by default: add the step, then open the editor on the new line.
 var add=document.getElementById('st-add');if(add)add.click();
 var last=document.querySelectorAll('#steps .st');last=last[last.length-1];
 reveal(last||document.getElementById('steps')||document.getElementById('c-steps'));
 var field=last&&last.querySelector('input.t');if(field)setTimeout(function(){field.focus({preventScroll:true});},350);
}
box.addEventListener('click',function(e){
 var t=e.target;
 var f=t.closest('[data-pf-filter]');if(f){filter=f.dataset.pfFilter;opened=null;render();var again=box.querySelector('[data-pf-filter="'+filter+'"]');if(again)again.focus();return;}
 if(t.closest('[data-pf-add]')){adding=!adding;render();return;}
 var n=t.closest('[data-pf-new]');if(n){addNew(n.dataset.pfNew);return;}
 var o=t.closest('[data-pf-open]');if(o){openItem(o.dataset.pfOpen);return;}
 var row=t.closest('[data-pf-row]');if(row){opened=opened===row.dataset.pfRow?null:row.dataset.pfRow;render();var back=box.querySelector('[data-pf-row="'+(row.dataset.pfRow)+'"]');if(back)back.focus();}
});
box.addEventListener('keydown',function(e){
 if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-pf-row]')){e.preventDefault();e.target.click();}
});
['dzoft:work-items','dzoft:project-summary','dzoft:locale-change'].forEach(function(name){document.addEventListener(name,render);});
// Steps are edited in place on this page: draw the list again whenever this tab is shown.
if(typeof MutationObserver==='function')new MutationObserver(function(){if(!pane.hidden)render();}).observe(pane,{attributes:true,attributeFilter:['hidden']});
window.DzoftProjectFollow={render:render,rows:rows};
render();
})();
