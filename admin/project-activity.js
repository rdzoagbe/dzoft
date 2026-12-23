/* DZOFT project page · « Fil du projet » (15 Dec 2026, step 1 of docs/activity-feed-plan.md).
   One timeline, newest first, in « Travaux et demandes », built from what the page has already loaded:
   project events (with whether the client was e-mailed), messages, payments received and the private journal.
   Owner only and read-only: it never saves, never sends, and is never shown in the client area. */
(function(){
'use strict';
var pane=document.getElementById('project-panel-work');
if(!pane)return;
var en=function(){return document.documentElement.lang==='en';};
var tr=function(fr,english){return en()?english:fr;};
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var money=function(v){var n=Number(v);return Number.isFinite(n)?n.toLocaleString(en()?'en-GB':'fr-FR',{style:'currency',currency:'EUR'}):'';};
var stamp=function(v){if(!v)return 0;var t=new Date(String(v).length===10?v+'T12:00:00':v).getTime();return Number.isNaN(t)?0:t;};
var dayKey=function(t){var d=new Date(t);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();};
var dayLabel=function(t){var d=new Date(t),today=new Date(),y=new Date(Date.now()-864e5);
 if(d.toDateString()===today.toDateString())return tr('Aujourd’hui','Today');
 if(d.toDateString()===y.toDateString())return tr('Hier','Yesterday');
 return d.toLocaleDateString(en()?'en-GB':'fr-FR',{weekday:'long',day:'numeric',month:'long',year:d.getFullYear()===today.getFullYear()?undefined:'numeric'});};
var hour=function(t,dateOnly){return dateOnly?'':new Date(t).toLocaleTimeString(en()?'en-GB':'fr-FR',{hour:'2-digit',minute:'2-digit'});};

// Kinds: label, filter group, colour.
var KIND={
 client:['Client','Client','client','amber'],
 message:['Message','Message','client','blue'],
 money:['Argent','Money','money','green'],
 work:['Travail','Work','work','blue'],
 quote:['Devis','Quote','money','grey'],
 github:['GitHub','GitHub','work','grey'],
 feature:['Fonction','Feature','work','blue'],
 journal:['Journal privé','Private journal','private','grey']
};
// The event names the server really writes (project_events.event_type check in supabase/schema.sql).
var EVENT_KIND={quote_published:'quote',quote_accepted:'client',step_validation_requested:'work',step_progress:'work',
 client_step_validated:'client',invoice_shared:'money',client_file_uploaded:'client',review_submitted:'client',payment_reported:'client',
 progress_digest:'work',payment_received:'money',payment_reopened:'money',change_proposed:'money',change_signed:'client',
 feature_validation_requested:'work',client_feature_validated:'client',contract_withdrawn:'client'};
var METHODS={transfer:['virement','bank transfer'],card:['carte','card'],cash:['espèces','cash'],other:['autre','other']};
var JOURNAL={fait:['Fait','Done'],demande:['Demande du client','Client request'],'décision':['Décision','Decision'],attente:['En attente','Waiting']};
var FILTERS=[['all','Tout','All'],['client','Client','Client'],['money','Argent','Money'],['work','Travail','Work'],['private','Journal privé','Private journal']];
var filter='all',more=false,PAGE=20;

var box=document.createElement('section');
box.id='pa-feed';box.className='ps-card pa-feed';box.setAttribute('aria-labelledby','pa-title');
function mount(){
 if(box.isConnected)return;
 // Below « Avancement par fonction » when it is there, else below « Suivis du projet ».
 var follow=document.getElementById('fp-card')||document.getElementById('pf-follow');
 if(follow)follow.insertAdjacentElement('afterend',box);
 else{var heading=pane.querySelector('.project-panel-heading');if(heading)heading.insertAdjacentElement('afterend',box);else pane.prepend(box);}
}
function data(){return window.DzoftProjectData||{};}

function items(){
 var d=data(),q=d.Q,out=[];if(!q)return out;
 var events=Array.isArray(d.events)?d.events:[],outbox=Array.isArray(d.outbox)?d.outbox:[],msgs=Array.isArray(d.msgs)?d.msgs:[];
 var trk=d.TRK||{},receipts=Array.isArray(trk.receipts)?trk.receipts:[];
 var name=(d.C&&d.C.nom)||tr('Client','Client');
 var mailed=function(ev){return outbox.some(function(j){return j.event_id===ev.id&&j.recipient_role!=='owner'&&j.status==='sent';});};
 var withEvent={},messageMailed={};
 events.forEach(function(ev){
  // Messages come from the messages table (complete history); their events only say whether the client was e-mailed.
  if(ev.event_type==='client_message'||ev.event_type==='owner_message'){if(ev.message_id&&mailed(ev))messageMailed[ev.message_id]=true;return;}
  var t=stamp(ev.created_at);if(!t)return;
  // A payment event is keyed « receipt:<id> »: the receipt it announces is not listed a second time.
  if(/^receipt:/.test(ev.event_key||''))withEvent[ev.event_key.slice(8)]=true;
  out.push({t:t,kind:EVENT_KIND[ev.event_type]||'work',text:ev.summary||ev.event_type,
   note:mailed(ev)?tr('Client informé par e-mail','Client e-mailed'):''});
 });
 msgs.forEach(function(m){
  // Messages are loaded for the whole client: keep this project's and those not tied to any project.
  if(m.quote_id&&q.id&&m.quote_id!==q.id)return;
  var t=stamp(m.created_at);if(!t)return;
  var body=String(m.body||'').replace(/\s+/g,' ').trim();
  out.push({t:t,kind:'message',raw:true,who:m.author==='client'?name:tr('Vous','You'),text:body.length>160?body.slice(0,157)+'…':body,
   note:messageMailed[m.id]?tr('Client informé par e-mail','Client e-mailed'):''});
 });
 // Payments with no event of their own (recorded before payment events existed).
 receipts.forEach(function(r){
  var t=stamp(r.received_on);if(!t||(r.id&&withEvent[r.id]))return;
  out.push({t:t,dateOnly:true,kind:'money',text:tr('Paiement reçu : ','Payment received: ')+money(r.amount)+(r.method?' · '+(METHODS[r.method]?tr(METHODS[r.method][0],METHODS[r.method][1]):r.method):'')});
 });
 (Array.isArray(q.journal)?q.journal:[]).forEach(function(j){
  if(!j||!String(j.t||'').trim())return;var t=stamp(j.d);if(!t)return;
  var k=JOURNAL[j.k]||JOURNAL.fait;
  out.push({t:t,dateOnly:true,kind:'journal',raw:true,label:tr('Journal · '+k[0],'Journal · '+k[1]),text:String(j.t)});
 });
 // Payment reminders (15 Dec 2026): e-mail sent or WhatsApp prepared, from notifications.ref « payment:<quote>:<invoice>:<channel> ».
 var invs=Array.isArray(q.invoices)?q.invoices:[];
 (Array.isArray(d.sent)?d.sent:[]).forEach(function(n){
  // Invoice sent by e-mail with its PDF (23 Dec 2026): « invoice:<quote>:<invoice>:email ».
  if(n&&n.kind==='invoice_email'){var ip=String(n.ref||'').split(':'),it=stamp(n.created_at);if(ip[0]!=='invoice'||ip[1]!==q.id||!it)return;
   var sentInv=invs.filter(function(x){return x&&x.id===ip[2];})[0];
   out.push({t:it,kind:'money',label:tr('Facture','Invoice'),text:tr('Facture envoyée par e-mail avec son PDF','Invoice sent by email with its PDF')+(sentInv?' · '+(sentInv.num||sentInv.n||''):'')});return;}
  if(!n||(n.kind!=='payment_email'&&n.kind!=='payment_whatsapp'))return;
  var parts=String(n.ref||'').split(':');if(parts[0]!=='payment'||parts[1]!==q.id)return;
  var t=stamp(n.created_at);if(!t)return;
  var inv=invs.filter(function(x){return x&&x.id===parts[2];})[0],num=inv?(inv.num||inv.n||''):'';
  out.push({t:t,kind:'money',label:tr('Relance','Reminder'),text:(n.kind==='payment_email'?tr('Relance de paiement envoyée par e-mail','Payment reminder sent by email'):tr('Relance de paiement préparée dans WhatsApp','Payment reminder prepared in WhatsApp'))+(num?' · '+num:'')});
 });
 // Feature status changes (feature-progress.js, private): one line per change.
 var FP=window.DzoftFeatureProgress,fp=q.feature_progress&&Array.isArray(q.feature_progress.items)?q.feature_progress.items:[];
 fp.forEach(function(f){(Array.isArray(f&&f.h)?f.h:[]).forEach(function(c){
  var t=stamp(c&&c.d);if(!t)return;
  if(c&&c.by==='client')return; // the client's own approval is already listed from its event
  out.push({t:t,dateOnly:true,kind:'feature',raw:true,text:String(f.t||'')+' → '+(FP?FP.label(c.s):c.s)});
 });});
 // GitHub days (read by admin/github-journal.js from the address saved on the project): counts and fixed categories only,
 // never a commit text.
 var gh=window.DzoftGithubJournal;
 if(gh&&typeof gh.days==='function')(gh.days()||[]).forEach(function(day){
  var t=stamp(day&&day.date),n=Number(day&&day.total)||0;if(!t||!n)return;
  var names=Object.keys(day.groups||{}).sort(function(x,y){return day.groups[y]-day.groups[x];}).map(function(c){return gh.label(c);});
  out.push({t:t,dateOnly:true,kind:'github',text:n+' '+tr(n>1?'modifications':'modification',n>1?'changes':'change')+(names.length?' · '+names.join(', '):'')});
 });
 return out.sort(function(a,b){return b.t-a.t;});
}

function render(){
 mount();
 var all=items(),list=all.filter(function(x){return filter==='all'||KIND[x.kind][2]===filter;});
 var shown=more?list:list.slice(0,PAGE),h='<header><div><h3 id="pa-title">'+tr('Fil du projet','Project timeline')+'</h3><p class="pf-sub">'+
  tr('Tout ce qui s’est passé, du plus récent au plus ancien. Visible par vous seul.','Everything that happened, newest first. Only you can see it.')+'</p></div></header>';
 h+='<div class="pf-filters" role="group" aria-label="'+tr('Filtrer le fil','Filter the timeline')+'">'+FILTERS.map(function(f){
  var n=f[0]==='all'?all.length:all.filter(function(x){return KIND[x.kind][2]===f[0];}).length;
  return '<button type="button" data-pa-filter="'+f[0]+'" aria-pressed="'+(filter===f[0])+'">'+tr(f[1],f[2])+' <span>'+n+'</span></button>';}).join('')+'</div>';
 if(!list.length)h+='<p class="pa-empty">'+(all.length?tr('Rien dans ce filtre.','Nothing in this filter.'):tr('Les prochains devis, messages, paiements et notes du journal apparaîtront ici.','Quotes, messages, payments and journal notes will appear here.'))+'</p>';
 else{
  var last='';h+='<ol class="pa-list">';
  shown.forEach(function(x){
   var k=KIND[x.kind],key=dayKey(x.t);
   if(key!==last){h+='<li class="pa-day">'+esc(dayLabel(x.t))+'</li>';last=key;}
   h+='<li class="pa-item"><span class="pa-tag pa-'+k[3]+'">'+esc(x.label||tr(k[0],k[1]))+'</span><div class="pa-text">'+
    (x.who?'<b data-no-translate>'+esc(x.who)+'</b> · ':'')+'<span'+(x.raw?' data-no-translate':'')+'>'+esc(x.text)+'</span>'+
    (x.note?'<small class="pa-note">'+esc(x.note)+'</small>':'')+'</div><time>'+esc(hour(x.t,x.dateOnly))+'</time></li>';
  });
  h+='</ol>';
  if(list.length>PAGE)h+='<button type="button" class="btn sm line pa-more" data-pa-more>'+(more?tr('Afficher moins','Show less'):tr('Afficher les '+(list.length-PAGE)+' plus anciens','Show '+(list.length-PAGE)+' older'))+'</button>';
 }
 box.innerHTML=h;
}
box.addEventListener('click',function(e){
 var f=e.target.closest('[data-pa-filter]');if(f){filter=f.dataset.paFilter;more=false;render();var b=box.querySelector('[data-pa-filter="'+filter+'"]');if(b)b.focus();return;}
 if(e.target.closest('[data-pa-more]')){more=!more;render();}
});
['dzoft:project-summary','dzoft:locale-change','dzoft:project-data','dzoft:github-days'].forEach(function(n){document.addEventListener(n,render);});
if(typeof MutationObserver==='function')new MutationObserver(function(){if(!pane.hidden)render();}).observe(pane,{attributes:true,attributeFilter:['hidden']});
window.DzoftProjectActivity={render:render,items:items};
render();
})();
