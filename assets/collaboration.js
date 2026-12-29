/* DZOFT Phase 4 — collaboration (29 Dec 2026, approved plan).
   Pure logic only: roles/capabilities, invite validation, assignment
   filtering for « Aujourd'hui », comment/activity validation, step-up
   rules and the feature flag. No network, no DOM writes: the pages and
   (later) SQL RLS own enforcement. This module mirrors the SQL model in
   supabase/migrations/20261229200000_collaboration.sql — if one changes,
   change the other and tests/collaboration.test.cjs.

   Safety stance: the flag is OFF by default and nothing in this module
   grants access. Until the migration is applied and existing RLS/RPCs are
   migrated capability-by-capability, a second person still has NO access:
   the UI behind the flag is a preview that writes nothing server-side. */
(function(root,factory){
 'use strict';
 var api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftCollab=api;
})(typeof window!=='undefined'?window:null,function(){
 'use strict';

 /* ---------- feature flag: off unless explicitly switched on ----------
    Enable per device: ?collab=1 (remembered) or localStorage
    dzoft-collab=1. ?collab=0 switches it off again. */
 function flagEnabled(search,stored){
  var m=String(search||'').match(/[?&]collab=([01])/);
  if(m)return m[1]==='1';
  return stored==='1';
 }

 /* ---------- roles & capabilities ----------
    owner  : everything, incl. team, finance, backup, legal texts.
    pm     : project manager — day-to-day client work, quotes, projects,
             messages, assignment, comments. No team/finance-admin/backup.
    viewer : read + comment only (e.g. accountant read, trainee, client
             team observer). Never sends, never edits money.
    Scope: 'all' (every dossier) or 'assigned' (only dossiers/projects
    the member is assigned to). Owner is always 'all'. */
 var ROLES=['owner','pm','viewer'];
 var CAPS={
  owner:['*'],
  pm:['dossier.read','dossier.edit','quote.read','quote.edit','quote.send',
      'project.read','project.edit','message.read','message.send',
      'document.read','document.upload','brand.read','brand.edit',
      'comment.write','assign','activity.read','finance.read'],
  viewer:['dossier.read','quote.read','project.read','message.read',
          'document.read','brand.read','comment.write','activity.read']
 };
 /* Sensitive actions always need a fresh step-up (re-auth), even for the
    owner — daily sign-in stays code-free, this is per-action. */
 var STEP_UP=['team.invite','team.role','team.revoke','finance.record',
  'finance.correct','backup.export','backup.restore','legal.edit',
  'catalogue.price','account.delete'];
 function isRole(r){return ROLES.indexOf(r)>=0;}
 function can(member,action,ctx){
  if(!member||!isRole(member.role)||member.status==='revoked')return false;
  if(member.status&&member.status!=='active')return false;
  var caps=CAPS[member.role]||[];
  if(caps.indexOf('*')<0&&caps.indexOf(action)<0)return false;
  ctx=ctx||{};
  if(member.role!=='owner'&&member.scope==='assigned'&&ctx.assignedToMe!==true
     &&action!=='comment.write')return false;
  return true;
 }
 function needsStepUp(action){return STEP_UP.indexOf(action)>=0;}
 /* Step-up is fresh for 10 minutes after re-authentication. */
 function stepUpFresh(stepUpAt,now){
  if(!stepUpAt)return false;
  var age=(now?new Date(now):new Date())-new Date(stepUpAt);
  return age>=0&&age<=10*60*1000;
 }
 function canSensitive(member,action,ctx,stepUpAt,now){
  return can(member,action,ctx)&&(!needsStepUp(action)||stepUpFresh(stepUpAt,now));
 }

 /* ---------- invites ----------
    Invite by e-mail, role+scope chosen up front, 7-day expiry, single
    use, revocable. The token itself is only ever stored hashed (SQL);
    here we validate shape only. Accepting requires signing in with the
    invited e-mail (magic link) — an invite never creates a password. */
 var INVITE_DAYS=7;
 function emailOk(v){return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v||'').trim());}
 function validateInvite(input){
  input=input||{};
  var errors=[];
  if(!emailOk(input.email))errors.push('email');
  if(!isRole(input.role)||input.role==='owner')errors.push('role');
  if(input.scope&&['all','assigned'].indexOf(input.scope)<0)errors.push('scope');
  return {ok:!errors.length,errors:errors,
   invite:errors.length?null:{
    email:String(input.email).trim().toLowerCase(),role:input.role,
    scope:input.scope||(input.role==='viewer'?'assigned':'all'),
    expiresInDays:INVITE_DAYS}};
 }
 function inviteState(invite,now){
  if(!invite)return 'missing';
  if(invite.revoked_at)return 'revoked';
  if(invite.accepted_at)return 'accepted';
  var exp=invite.expires_at?new Date(invite.expires_at):null;
  if(exp&&exp<=(now?new Date(now):new Date()))return 'expired';
  return 'pending';
 }

 /* ---------- assignment + Aujourd'hui ----------
    An item is "mine" when assigned to me, "unassigned" when nobody owns
    it. Default queue for a pm/viewer: mine + unassigned (so nothing
    falls between two people); owner default: all. */
 function assignmentOf(item){return (item&&(item.assignee_id||item.assigneeId))||null;}
 function filterQueue(items,meId,mode){
  items=items||[];
  if(mode==='all')return items.slice();
  if(mode==='mine')return items.filter(function(i){return assignmentOf(i)===meId;});
  if(mode==='unassigned')return items.filter(function(i){return !assignmentOf(i);});
  /* 'mine+unassigned' default */
  return items.filter(function(i){var a=assignmentOf(i);return !a||a===meId;});
 }
 function queueCounts(items,meId){
  var c={all:(items||[]).length,mine:0,unassigned:0,others:0};
  (items||[]).forEach(function(i){var a=assignmentOf(i);
   if(!a)c.unassigned++;else if(a===meId)c.mine++;else c.others++;});
  return c;
 }

 /* ---------- comments & activity ----------
    Comments: internal (team only) or client-visible. Internal is the
    default; client-visible must be chosen explicitly, every time.
    Activity: append-only, actor-stamped, visibility mirrors the comment
    rule. Bodies are plain text, capped, never HTML. */
 var VISIBILITIES=['internal','client'];
 function validateComment(input){
  input=input||{};
  var body=String(input.body||'').trim();
  var errors=[];
  if(!body)errors.push('body');
  if(body.length>4000)errors.push('too-long');
  if(input.visibility&&VISIBILITIES.indexOf(input.visibility)<0)errors.push('visibility');
  if(!input.subjectType||!input.subjectId)errors.push('subject');
  return {ok:!errors.length,errors:errors,comment:errors.length?null:{
   subjectType:input.subjectType,subjectId:input.subjectId,body:body,
   visibility:input.visibility||'internal'}};
 }
 var ACTIVITY_KINDS=['assigned','unassigned','commented','status','sent',
  'accepted','payment','document','invite','role','step-up'];
 function activityLine(ev,lang){
  if(!ev)return '';
  var who=ev.actor_name||ev.actorName||'';
  var what={assigned:['a assigné','assigned'],unassigned:['a désassigné','unassigned'],
   commented:['a commenté','commented'],status:['a changé le statut','changed the status'],
   sent:['a envoyé','sent'],accepted:['a accepté','accepted'],
   payment:['a enregistré un paiement','recorded a payment'],
   document:['a ajouté un document','added a document'],
   invite:['a invité un membre','invited a member'],
   role:['a changé un rôle','changed a role'],
   'step-up':['a confirmé son identité','confirmed their identity']}[ev.kind];
  if(!what)return who;
  return (who?who+' ':'')+(lang==='en'?what[1]:what[0])+(ev.detail?' · '+ev.detail:'');
 }

 return {flagEnabled:flagEnabled,ROLES:ROLES,CAPS:CAPS,STEP_UP:STEP_UP,
  isRole:isRole,can:can,needsStepUp:needsStepUp,stepUpFresh:stepUpFresh,
  canSensitive:canSensitive,INVITE_DAYS:INVITE_DAYS,emailOk:emailOk,
  validateInvite:validateInvite,inviteState:inviteState,
  filterQueue:filterQueue,queueCounts:queueCounts,
  validateComment:validateComment,ACTIVITY_KINDS:ACTIVITY_KINDS,
  activityLine:activityLine};
});
