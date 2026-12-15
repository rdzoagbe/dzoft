/* Owner-only, read-only weekly review. Never publishes, sends email, or copies
 * raw GitHub information. Uses only private work-item status and fixed categories. */
(function(){
"use strict";
var q=new URLSearchParams(location.search).get("q");
var root=document.getElementById("jr-weekly-slot");
var sb=window.RDsb;
if(!q || !root || !sb || !sb.session())return;
// Shown only for a project with a GitHub address (quotes.github_repo); the server applies the same rule.
function hasRepo(){var d=window.DzoftProjectData;return !!(d&&d.Q&&d.Q.id===q&&d.Q.github_repo);}
var loaded=false,loading=false;
var label={
 administration:"Administration",qr:"Venue QR codes",evenements:"Venues and events",
 profils:"Profiles and registration",securite:"Security and access",
 messagerie:"Messages and notifications",interface:"Interface and displays",
 donnees:"Data and configuration",tests:"Testing and fixes",
 livraison:"Deployments",fonctionnalites:"Features",other:"General maintenance"
};
function node(type,cls,txt){var e=document.createElement(type);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;}
function safeDay(value){return typeof value==="string" && /^\d{4}-\d{2}-\d{2}/.test(value)?value.slice(0,10):"";}
function monday(){
 var now=new Date();
 var offset=(now.getDay()+6)%7;
 now.setHours(12,0,0,0);now.setDate(now.getDate()-offset);
 return [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
}
function summary(items){
 var start=monday();
 var rows=(Array.isArray(items)?items:[]).filter(function(v){return v&&safeDay(v.source_date)>=start&&
  Object.prototype.hasOwnProperty.call(label,v.source_group);});
 var counts={review:0,working:0,todo:0,done:0,published:0},categories={},days={};
 rows.forEach(function(v){
  if(Object.prototype.hasOwnProperty.call(counts,v.status))counts[v.status]++;
  if(v.published_at)counts.published++;
  categories[v.source_group]=(categories[v.source_group]||0)+1;
  days[safeDay(v.source_date)]=true;
 });
 var names=Object.keys(categories).sort().map(function(c){return label[c];});
 var text="Project – internal weekly progress review\nWeek starting "+start+
  "\nDays with development activity: "+Object.keys(days).length+
  "\nAreas worked on: "+(names.join(", ")||"No recent activity")+
  "\nAlready shared with client: "+counts.published+
  "\n\nInternal draft only. Development activity does not prove delivery or testing. What was done is written in the project journal.";
 return {start:start,counts:counts,names:names,total:rows.length,days:Object.keys(days).length,text:text};
}
function load(){
 if(!hasRepo()){root.replaceChildren();return;}
 if(loading)return;loading=true;
 root.replaceChildren(node("p","muted","Loading private weekly review…"));
 Promise.all([
  sb.rpc("list_project_work_items",{p_quote:q},true),
  sb.rpc("project_sync_overview",{},true)
 ]).then(function(pair){draw(summary(pair[0]),pair[1]||{});loaded=true;})
 .catch(function(){
  root.replaceChildren(node("p","jr-task-message error",
   "Weekly review is unavailable. Existing project notes remain safe."));
  var retry=node("button","btn sm line","Retry");retry.type="button";retry.onclick=load;root.append(retry);
 }).finally(function(){loading=false;});
}
function draw(report,state){
 root.replaceChildren();
 var section=node("section","jr-weekly-review");
 var head=node("div","jr-weekly-head");
 var title=node("div");title.append(node("h3","","This week's project review"));
 title.append(node("p","muted","Private summary based on tracked development activity; nothing is sent automatically."));
 head.append(title,node("span","jr-weekly-chip","INTERNAL ONLY"));section.append(head);
 var when=state&&state.last_success_at?new Date(state.last_success_at).toLocaleString("en-GB",
  {day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"Not yet confirmed";
 var now=Date.now(),recent=state&&state.last_success_at&&
  now-new Date(state.last_success_at).getTime()<4*3600000;
 var health=node("p","jr-weekly-health"+(recent?" good":""),
  "Background sync: "+(state&&state.backend_enabled===true?"enabled":"not confirmed")+
  " · Last successful run: "+when);
 section.append(health);
 var stats=node("div","jr-weekly-stats");
 [
  [String(report.days),"Days with activity"],
  [String(report.names.length),"Areas worked on"],
  [String(report.counts.published),"Shared with client"]
 ].forEach(function(v){
  var cell=node("div","jr-weekly-stat");
  cell.append(node("strong","",v[0]),node("span","",v[1]));stats.append(cell);
 });
 section.append(stats);
 var category=node("p","jr-work-help","Areas this week: "+(report.names.join(" · ")||"No recent categories"));
 section.append(category);
 var info=node("p","jr-work-help","A view of where the work went this week. It asks nothing of you: what was done is in the journal above, and the client is told only what you choose to publish.");
 section.append(info);
 var actions=node("div","jr-weekly-actions");
 var copy=node("button","btn sm line","Copy private review");copy.type="button";
 copy.onclick=function(){
  if(!navigator.clipboard||typeof navigator.clipboard.writeText!=="function"){
   copy.textContent="Clipboard unavailable";return;
  }
  navigator.clipboard.writeText(report.text).then(function(){copy.textContent="Copied";},
   function(){copy.textContent="Unable to copy";});
 };
 var reload=node("button","btn sm ghost","Refresh summary");reload.type="button";reload.onclick=load;
 actions.append(copy,reload);section.append(actions);
 root.append(section);
}
window.DzoftWeeklyReview={summary:summary,refresh:load};
var fold=root.closest("details");
if(fold){
 fold.addEventListener("toggle",function(){if(fold.open)load();});
 if(fold.open)load();
}else load();
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible"&&fold&&fold.open)load();});
document.addEventListener("dzoft:project-data",function(){if(!fold||fold.open)load();});
})();
