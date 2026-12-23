/* DZOFT admin · « Devis liés » (23 Dec 2026, Roland's request).
   A quote prepared from an existing project keeps quotes.source_quote_id. The link is shown on both sides (quote editor and
   project page): the new quote names its project, the project lists the quotes made from it. Read only, owner only. */
(function(global){
'use strict';
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var tr=function(fr,en){return document.documentElement.lang==='en'?en:fr;};
function state(q){return q.accepted_at?tr('signé','signed'):q.sent_at||q.shared||q.status==='envoyé'?tr('envoyé','sent'):tr('brouillon','draft');}
function href(q){return (q.accepted_at?'suivi.html?q=':'devis.html?q=')+encodeURIComponent(q.id);}
function link(q){return '<a href="'+href(q)+'">'+esc(q.numero||'—')+'</a> ('+esc(state(q))+')';}
/* rows: every quote that is not in the bin. Returns '' when nothing is linked. */
function html(q,rows){
 var from=q.source_quote_id&&rows.filter(function(x){return x.id===q.source_quote_id;})[0];
 var made=rows.filter(function(x){return x.source_quote_id&&x.source_quote_id===q.id;});
 var out=[];
 if(from)out.push(tr('Préparé depuis le projet ','Prepared from project ')+link(from));
 if(made.length)out.push(tr('Devis préparés depuis ce projet : ','Quotes prepared from this project: ')+made.map(link).join(', '));
 return out.join(' · ');
}
function show(el,q,sb){
 if(!el||!q||!q.id)return Promise.resolve();
 return sb.select('quotes','select=id,numero,status,shared,sent_at,accepted_at,source_quote_id&deleted_at=is.null').then(function(rows){
  var h=html(q,rows||[]);el.innerHTML=h?'🔗 '+h:'';el.hidden=!h;
 }).catch(function(){el.hidden=true;});
}
global.DzoftLinkedQuotes={html:html,show:show};
})(window);
