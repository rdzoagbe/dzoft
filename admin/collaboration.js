/* DZOFT Phase 4 — collaboration preview UI (29 Dec 2026, approved plan).
   Behind a feature flag, OFF by default (?collab=1 to preview on this
   device, ?collab=0 to switch off). Preview only: it validates invites,
   assignment filtering and comments with assets/collaboration.js and
   keeps them on this device, clearly labelled. It sends no e-mail,
   creates no account and writes nothing to the database — real access
   opens only after the migration + per-surface RLS swap
   (docs/phase4-collaboration.md). */
(function(global){
'use strict';
var C=global.DzoftCollab;
if(!C)return;
var stored=null;
try{stored=global.localStorage.getItem('dzoft-collab');}catch(e){}
if(!C.flagEnabled(global.location.search,stored)){
 /* Remember an explicit ?collab=0, then stay completely inert. */
 if(/[?&]collab=0/.test(global.location.search)){
  try{global.localStorage.removeItem('dzoft-collab');}catch(e){}
 }
 return;
}
try{global.localStorage.setItem('dzoft-collab','1');}catch(e){}

var en=function(){return document.documentElement.lang==='en';};
var tr=function(fr,english){return en()?english:fr;};
var esc=function(v){return String(v==null?'':v).replace(/[&<>"]/g,function(c){
 return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
var KEY='dzoft-collab-preview';
function load(){try{return JSON.parse(global.localStorage.getItem(KEY))||{};}catch(e){return{};}}
function save(s){try{global.localStorage.setItem(KEY,JSON.stringify(s));}catch(e){}}
var state=load();state.invites=state.invites||[];state.comments=state.comments||[];
state.queueMode=state.queueMode||'mine+unassigned';
/* In-progress comment, kept across dossier re-renders (async docs/brand
   loads replace the dossier DOM) so typing is never lost. */
var draft=state.draft||null;

var ROLE_LABEL={owner:['Propriétaire','Owner'],pm:['Chef de projet','Project manager'],
 viewer:['Lecture seule','Viewer']};
function roleLabel(r){var l=ROLE_LABEL[r]||[r,r];return tr(l[0],l[1]);}

function previewNote(){
 return '<p class="dz-note" role="status">'+esc(tr(
  'Aperçu Phase 4 sur cet appareil : rien n’est envoyé ni enregistré dans la base. L’accès réel d’une deuxième personne s’ouvrira après la migration et le passage des droits, écran par écran.',
  'Phase 4 preview on this device: nothing is sent or saved to the database. Real access for a second person opens after the migration and the per-screen rights swap.'))+'</p>';
}

/* ---------- team card (dashboard, under Aujourd'hui) ---------- */
function renderTeam(){
 var dash=document.getElementById('v-dash');
 if(!dash||document.getElementById('dz-collab-team'))return;
 var host=document.createElement('section');
 host.id='dz-collab-team';host.className='dz-today';
 host.setAttribute('data-no-translate','');
 host.setAttribute('aria-labelledby','dz-collab-title');
 var today=document.getElementById('dz-today');
 if(today&&today.parentNode)today.parentNode.insertBefore(host,today.nextSibling);
 else dash.appendChild(host);
 drawTeam(host);
}
function drawTeam(host){
 var invites=state.invites.map(function(i,idx){
  var st=C.inviteState(i);
  return '<li class="dz-row"><div><b>'+esc(i.email)+'</b><small>'+
   esc(roleLabel(i.role))+' · '+esc(i.scope==='assigned'
     ?tr('dossiers assignés seulement','assigned dossiers only')
     :tr('tous les dossiers','all dossiers'))+' · '+
   esc(st==='pending'?tr('en attente','pending'):st)+'</small></div>'+
   (st==='pending'?'<button type="button" class="btn sm line" data-collab-revoke="'+idx+'">'+
     esc(tr('Révoquer','Revoke'))+'</button>':'')+'</li>';
 }).join('');
 host.innerHTML='<div class="dz-today-head"><div><h2 id="dz-collab-title">'+
  esc(tr('Équipe','Team'))+'</h2><p>'+esc(tr(
   'Invitez une personne par e-mail : elle se connecte avec son lien, sans mot de passe partagé. Rôle et périmètre sont choisis avant l’envoi.',
   'Invite a person by e-mail: they sign in with their own link, no shared password. Role and scope are chosen before sending.'))+
  '</p></div></div>'+previewNote()+
  '<ul class="dz-rows"><li class="dz-row"><div><b>'+esc(tr('Vous','You'))+'</b><small>'+
  esc(roleLabel('owner'))+' · '+esc(tr('tous les dossiers','all dossiers'))+'</small></div></li>'+
  invites+'</ul>'+
  '<form id="dz-collab-invite"><div class="dz-grid">'+
  '<label class="dz-field"><span>'+esc(tr('E-mail de la personne','Person’s e-mail'))+'</span>'+
  '<input type="email" id="dz-collab-email" autocomplete="email" required></label>'+
  '<label class="dz-field"><span>'+esc(tr('Rôle','Role'))+'</span><select id="dz-collab-role">'+
  '<option value="pm">'+esc(roleLabel('pm'))+'</option>'+
  '<option value="viewer">'+esc(roleLabel('viewer'))+'</option></select></label>'+
  '<label class="dz-field"><span>'+esc(tr('Périmètre','Scope'))+'</span><select id="dz-collab-scope">'+
  '<option value="all">'+esc(tr('Tous les dossiers','All dossiers'))+'</option>'+
  '<option value="assigned">'+esc(tr('Dossiers assignés seulement','Assigned dossiers only'))+'</option>'+
  '</select></label></div>'+
  '<p class="dz-note">'+esc(tr(
   'Actions sensibles (équipe, argent, sauvegarde, tarifs) : confirmation d’identité fraîche demandée à chaque fois. La connexion quotidienne reste sans code.',
   'Sensitive actions (team, money, backup, prices): a fresh identity confirmation is asked each time. Daily sign-in stays code-free.'))+'</p>'+
  '<div class="dz-actions"><button type="submit" class="btn sm">'+
  esc(tr('Préparer l’invitation','Prepare the invite'))+'</button>'+
  '<button type="reset" class="btn sm line">'+esc(tr('Annuler','Cancel'))+'</button>'+
  '<span id="dz-collab-msg" role="status" aria-live="polite"></span></div></form>';
 host.querySelector('#dz-collab-invite').addEventListener('submit',function(ev){
  ev.preventDefault();
  var r=C.validateInvite({email:host.querySelector('#dz-collab-email').value,
   role:host.querySelector('#dz-collab-role').value,
   scope:host.querySelector('#dz-collab-scope').value});
  var msg=host.querySelector('#dz-collab-msg');
  if(!r.ok){msg.textContent=tr('Vérifiez l’e-mail et le rôle.','Check the e-mail and role.');return;}
  var exp=new Date(Date.now()+r.invite.expiresInDays*864e5).toISOString();
  state.invites.push({email:r.invite.email,role:r.invite.role,scope:r.invite.scope,
   expires_at:exp});save(state);drawTeam(host);
 });
 host.querySelectorAll('[data-collab-revoke]').forEach(function(b){
  b.addEventListener('click',function(){
   var i=state.invites[Number(b.getAttribute('data-collab-revoke'))];
   if(i){i.revoked_at=new Date().toISOString();save(state);drawTeam(host);}
  });
 });
}

/* ---------- queue filter on Aujourd'hui ---------- */
/* The dossier renderer consults this hook, so the selected mode really
   narrows the displayed rows (preview items carry no assignee yet, so
   they count as unassigned: « Mine » is honestly empty, not everything). */
global.DzoftCollabQueueFilter=function(items){
 return C.filterQueue(items,state.meId||'me',state.queueMode);
};
function applyQueue(){
 if(global.DzoftDossier&&global.DzoftDossier.renderToday)
  global.DzoftDossier.renderToday();
 renderQueueFilter();
}
function renderQueueFilter(){
 var today=document.getElementById('dz-today');
 if(!today||document.getElementById('dz-collab-queue'))return;
 var bar=document.createElement('div');
 bar.id='dz-collab-queue';bar.className='dz-actions';
 bar.setAttribute('data-no-translate','');
 [['mine+unassigned','À moi + non assigné','Mine + unassigned'],
  ['mine','À moi','Mine'],['unassigned','Non assigné','Unassigned'],
  ['all','Tout','All']].forEach(function(m){
  var b=document.createElement('button');
  b.type='button';b.className='btn sm'+(state.queueMode===m[0]?'':' line');
  b.textContent=tr(m[1],m[2]);
  b.setAttribute('aria-pressed',state.queueMode===m[0]?'true':'false');
  b.addEventListener('click',function(){
   state.queueMode=m[0];save(state);
   applyQueue(); /* re-renders Aujourd'hui rows + this bar, pressed state included */
  });
  bar.appendChild(b);
 });
 today.appendChild(bar);
}

/* ---------- dossier: assignment + comments preview ---------- */
function renderDossierCollab(){
 var m=global.location.hash.match(/^#\/dossier\/([0-9a-zA-Z-]{6,})/);
 var panel=document.querySelector('#v-dossier .dz-panel');
 if(!m||!panel||document.getElementById('dz-collab-dossier'))return;
 var clientId=m[1];
 var box=document.createElement('section');
 box.id='dz-collab-dossier';box.setAttribute('data-no-translate','');
 var mine=state.comments.filter(function(c){return c.subjectId===clientId;});
 box.innerHTML='<h3>'+esc(tr('Équipe & commentaires','Team & comments'))+'</h3>'+previewNote()+
  '<p class="dz-note">'+esc(tr('Responsable de la prochaine action : vous (aperçu).',
   'Owner of the next action: you (preview).'))+'</p>'+
  (mine.length?'<ul class="dz-rows">'+mine.map(function(c){
    return '<li class="dz-row"><div><b>'+esc(c.body)+'</b><small>'+
     esc(c.visibility==='client'?tr('visible par le client','client-visible')
       :tr('interne, jamais montré au client','internal, never shown to the client'))+
     '</small></div></li>';}).join('')+'</ul>'
   :'<p class="dz-empty">'+esc(tr('Aucun commentaire pour le moment.','No comment yet.'))+'</p>')+
  '<form id="dz-collab-comment"><label class="dz-field dz-wide"><span>'+
  esc(tr('Commentaire','Comment'))+'</span>'+
  '<textarea id="dz-collab-body" rows="2" maxlength="4000">'+
  esc(draft&&draft.subjectId===clientId?draft.body:'')+'</textarea></label>'+
  '<label class="dz-field"><span>'+esc(tr('Visibilité','Visibility'))+'</span>'+
  '<select id="dz-collab-vis"><option value="internal"'+
  (draft&&draft.subjectId===clientId&&draft.visibility==='internal'?' selected':'')+'>'+
  esc(tr('Interne (équipe seulement)','Internal (team only)'))+'</option>'+
  '<option value="client"'+
  (draft&&draft.subjectId===clientId&&draft.visibility==='client'?' selected':'')+'>'+
  esc(tr('Visible par le client','Client-visible'))+'</option>'+
  '</select></label><div class="dz-actions">'+
  '<button type="submit" class="btn sm">'+esc(tr('Ajouter','Add'))+'</button>'+
  '<button type="reset" class="btn sm line">'+esc(tr('Annuler','Cancel'))+'</button>'+
  '<span id="dz-collab-cmsg" role="status" aria-live="polite"></span></div></form>';
 panel.appendChild(box);
 var captureDraft=function(){
  draft={subjectId:clientId,body:box.querySelector('#dz-collab-body').value,
   visibility:box.querySelector('#dz-collab-vis').value};
  state.draft=draft;save(state);
 };
 box.querySelector('#dz-collab-body').addEventListener('input',captureDraft);
 box.querySelector('#dz-collab-vis').addEventListener('change',captureDraft);
 box.querySelector('#dz-collab-comment').addEventListener('reset',function(){
  draft=null;delete state.draft;save(state);
 });
 box.querySelector('#dz-collab-comment').addEventListener('submit',function(ev){
  ev.preventDefault();
  var r=C.validateComment({subjectType:'client',subjectId:clientId,
   body:box.querySelector('#dz-collab-body').value,
   visibility:box.querySelector('#dz-collab-vis').value});
  if(!r.ok){box.querySelector('#dz-collab-cmsg').textContent=
   tr('Écrivez un commentaire.','Write a comment.');return;}
  state.comments.push(r.comment);
  draft=null;delete state.draft;save(state);
  box.remove();renderDossierCollab();
 });
}

function refresh(){renderTeam();applyQueue();renderDossierCollab();}
global.addEventListener('hashchange',function(){setTimeout(refresh,0);});
global.addEventListener('dzoft:data-refreshed',function(){setTimeout(refresh,0);});
/* Async dossier renders (loadDocs, brand-kit load/save) replace the
   dossier DOM without hashchange/data events: restore controls, with
   the in-progress draft, after every render. */
global.addEventListener('dzoft:dossier-rendered',function(){renderDossierCollab();});
document.addEventListener('dzoft:locale-change',function(){
 var t=document.getElementById('dz-collab-team');if(t)t.remove();
 var q=document.getElementById('dz-collab-queue');if(q)q.remove();
 var d=document.getElementById('dz-collab-dossier');if(d)d.remove();
 refresh();
});
global.DzoftCollabUI={refresh:refresh};
refresh();
})(window);
