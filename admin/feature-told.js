/* DZOFT · « Client informé » per feature (15 Dec 2026). One rule for every place the owner writes to a client:
   a sent message that names a feature as in the summary (« • Nom : … ») records that the client was told its current
   status (told = {s, d}). Used by the project page (feature-progress.js) and by the Messages screen (admin/index.html),
   where the message may concern any of the client's projects. Planned features are never counted. Nothing is sent here. */
(function(global){
'use strict';
function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function mentions(body,t){t=String(t||'');return !!t&&(body.indexOf('• '+t+' :')>=0||body.indexOf('• '+t+':')>=0||body.indexOf('• '+t+' :')>=0);}
/* Returns a new list (never changes the one given) and whether anything changed. */
function apply(items,body,day){
 body=String(body||'');var changed=false;
 var out=(Array.isArray(items)?items:[]).map(function(x){
  var y=Object.assign({},x);
  if(body&&y.s!=='planned'&&mentions(body,y.t)){y.told={s:y.s,d:day||today()};changed=true;}
  return y;});
 return {items:out,changed:changed};
}
/* Messages screen: re-read the client's projects that have a saved feature list, then save only those that changed. */
function markForClient(sb,clientId,body){
 if(!sb||!clientId||!String(body||'').trim())return Promise.resolve(0);
 return sb.select('quotes','select=id,feature_progress&client_id=eq.'+encodeURIComponent(clientId)+'&feature_progress=not.is.null&deleted_at=is.null')
  .then(function(rows){
   var jobs=(rows||[]).map(function(q){
    var fp=q.feature_progress||{},r=apply(fp.items,body);
    if(!r.changed)return null;
    return sb.update('quotes',q.id,{feature_progress:Object.assign({},fp,{items:r.items})});
   }).filter(Boolean);
   return Promise.all(jobs).then(function(){return jobs.length;});
  });
}
global.DzoftFeatureTold={apply:apply,mentions:mentions,markForClient:markForClient};
})(window);
