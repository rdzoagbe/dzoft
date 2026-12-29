/* DZOFT one project page (17 Nov 2026): the summary that used to live on « Dossier client » (projet.html),
   now inside the project page (suivi.html).
   - Vue d'ensemble: client card, money tiles, scope (included services, accepted extras, pending proposals).
   - Documents: official documents as PDF (signed quote and terms, signed extra work, invoices, payment receipts).
   Read-only: figures come from the server (project_tracking, owner_list_change_requests); nothing is written here.
   suivi.html calls DzoftProjectSummary.update() after each load, so the summary follows every change. */
(function(){
'use strict';
var en=function(){return document.documentElement.lang==='en';};
var tr=function(fr,english){return en()?english:fr;};
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var num=function(v){var n=Number(v);return v!==null&&v!==undefined&&v!==''&&Number.isFinite(n)?Math.round(n*100)/100:null;};
// Default step names are shown in English in the English admin; a name Roland typed himself stays as it is.
var label=function(t){return en()&&window.dzoftLabel?window.dzoftLabel(t):t;};
var money=function(v){return v===null||v===undefined?'—':new Intl.NumberFormat(en()?'en-GB':'fr-FR',{style:'currency',currency:'EUR'}).format(v);};
var day=function(v){if(!v)return '—';var d=new Date(String(v).length===10?v+'T12:00:00':v);return Number.isNaN(d.getTime())?'—':d.toLocaleDateString(en()?'en-GB':'fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'});};
var ACCEPTED=['approved','in_progress','completed'];
var state={sb:null,quote:null,client:null,tracking:null,changes:null,token:0};

function approved(){return (state.changes||[]).filter(function(r){return ACCEPTED.indexOf(r.status)>=0&&r.decided_at&&num(r.extra_price)!==null;});}
function pending(){return (state.changes||[]).filter(function(r){return r.status==='requested'||r.status==='proposed';});}
function scope(){
 var q=state.quote,d=q.accepted_data||q.data||{},lines=Array.isArray(d.lines)?d.lines:[];
 return lines.filter(function(x){return x&&!x.h&&!x.o&&String(x.l||'').trim()&&x.u!=='mois'&&x.u!=='month';}).slice(0,12).map(function(x){return x.l;});
}
function tile(label,value,tone,sub){return '<div class="ps-tile'+(tone?' '+tone:'')+'"><span>'+label+'</span><strong>'+value+'</strong>'+(sub?'<small>'+sub+'</small>':'')+'</div>';}

function row(label,value,tone,sub){return '<button type="button" class="ps-row ps-row-go'+(tone?' '+tone:'')+'" data-ps-go="billing" data-ps-part="invoices" aria-label="'+esc(label)+' : '+tr('voir les paiements','see payments')+'"><span>'+label+(sub?'<small>'+sub+'</small>':'')+'</span><strong>'+value+'</strong></button>';}
/* Steps as the client sees them: done, the one in progress (first not done), then to do. Three lines at most here. */
function stepRows(){
 var all=(Array.isArray(state.quote.steps)?state.quote.steps:[]).filter(function(x){return x&&String(x.t||'').trim();});
 var done=all.filter(function(x){return x.done;}).length,first=-1;
 all.forEach(function(x,i){if(first<0&&!x.done)first=i;});
 var rows=all.map(function(x,i){return {t:x.t,tone:x.done?'green':i===first?'blue':'grey',label:x.done?tr('Terminé','Done'):i===first?tr('En cours','In progress'):tr('À faire','To do')};});
 var from=first<0?Math.max(0,rows.length-3):Math.max(0,Math.min(first-1,rows.length-3));
 return {rows:rows.slice(from,from+3),done:done,total:all.length};
}
function legacyPaid(x){return !('care' in x)&&x.paid===true&&!receipts().some(function(r){return r.invoice_id===x.id;});}
function openInvoices(){
 return (Array.isArray(state.quote.invoices)?state.quote.invoices:[]).filter(function(x){
  if(!x||!(Number(x.amt)>0))return false;
  // Same rule as the server (project_tracking « legacy »): an older invoice marked paid, with no payment row
  // of its own, is already counted as received. Never ask to chase it.
  if(legacyPaid(x))return false;
  return paidFor(x.id)+creditFor(x.id)<Number(x.amt)-0.005;
 });
}
/* One thing to do next, in this order: an unpaid invoice, an extra waiting for the client, an extra to send,
   a client request to price, then the next step. It only points to the right tab: nothing is sent from here. */
function nextAction(){
 var ch=state.changes||[],inv=state.tracking?openInvoices():[];
 // A payment recorded without its invoice (21 Dec 2026, Roland saw « Paiement attendu » on a fully paid project): the money
 // is in, the invoice just does not know it yet. Never offer a reminder then; the thing to do is to attach it.
 // A payment the client reported stays first: it is still to verify on the bank account.
 var loose=receipts().filter(function(r){return r&&!r.invoice_id&&Number(r.amount)>0;});
 if(inv.length&&loose.length&&!inv.some(function(x){return x.payment_reported_at;})){var r0=loose[0];
  return {title:tr('Paiement à associer à sa facture','Payment to attach to its invoice'),sub:money(Number(r0.amount))+tr(' reçu le ',' received on ')+day(r0.received_on||r0.created_at)+tr(' : associez-le à ',': attach it to ')+(inv[0].num||tr('sa facture','its invoice'))+tr('. Aucune relance à faire.','. No reminder to send.'),go:'billing',part:'invoices',button:tr('Associer le paiement','Attach the payment')};}
 if(inv.length){var x=inv[0],left=Math.round((Number(x.amt)-paidFor(x.id)-creditFor(x.id))*100)/100;
  // The client says it is paid: no reminder is offered for that invoice (same rule as the Payments tab and the server);
  // the thing to do is to check the bank account and record the payment.
  if(x.payment_reported_at)return {title:tr('Paiement annoncé par le client, à vérifier','Payment reported by the client, to verify'),sub:(x.num?x.num+' · ':'')+money(left)+tr(' : vérifiez votre compte, puis enregistrez le paiement.',': check your account, then record the payment.'),go:'billing',button:tr('Vérifier le paiement','Verify the payment')};
  return {title:tr('Paiement attendu','Payment expected'),sub:(x.num?x.num+' · ':'')+money(left)+tr(' à régler',' to pay'),go:'billing',part:'invoices',button:tr('Préparer une relance','Prepare a reminder')};}
 var sent=ch.filter(function(r){return r.status==='proposed'&&r.sent_at;})[0];
 if(sent)return {title:tr('Supplément en attente de signature','Extra waiting for signature'),sub:tr('Chez le client depuis le ','With the client since ')+day(sent.sent_at),go:'billing',part:'extras',button:tr('Voir le supplément','See the extra')};
 var draft=ch.filter(function(r){return r.status==='proposed'&&!r.sent_at;})[0];
 if(draft)return {title:tr('Supplément à relire et à envoyer','Extra to review and send'),sub:tr('Brouillon : le client ne le voit pas encore.','Draft: the client cannot see it yet.'),go:'billing',part:'extras',button:tr('Ouvrir le brouillon','Open the draft')};
 var asked=ch.filter(function(r){return r.status==='requested';})[0];
 if(asked)return {title:tr('Demande du client à chiffrer','Client request to price'),sub:asked.title||'',go:'billing',part:'extras',button:tr('Voir la demande','See the request'),raw:false};
 var st=(Array.isArray(state.quote.steps)?state.quote.steps:[]).filter(function(x){return x&&!x.done&&String(x.t||'').trim();})[0];
 // The deposit step is handled in Paiements (its controls are moved there), every other step in Travaux et demandes.
 if(st&&st.k==='deposit')return {title:label(st.t),sub:tr('Prochaine étape du projet.','Next step of the project.'),go:'billing',button:tr('Voir les paiements','See payments'),raw:true};
 if(st)return {title:label(st.t),sub:tr('Prochaine étape du projet.','Next step of the project.'),go:'work',button:tr('Ouvrir les travaux','Open the work'),raw:true};
 return {title:tr('Tout est à jour','Everything is up to date'),sub:tr('Aucune action en attente sur ce projet.','Nothing is waiting on this project.')};
}
/* Latest three entries: what was published to the client (shared) and the private journal. */
function latest(){
 var out=[],up=state.tracking&&Array.isArray(state.tracking.updates)?state.tracking.updates:[];
 up.forEach(function(u){if(u&&u.summary)out.push({t:u.summary,d:String(u.created_at||'').slice(0,10),shared:true});});
 (Array.isArray(state.quote.journal)?state.quote.journal:[]).forEach(function(j){if(j&&j.t)out.push({t:j.t,d:String(j.d||'').slice(0,10),shared:false});});
 return out.sort(function(a,b){return b.d.localeCompare(a.d);}).slice(0,3);
}
/* Still to receive = signed contract + signed extras − verified payments (never below 0). The server's own « remaining »
   counts an extra only once it is invoiced, so a signed extra not yet invoiced would be missing from it. */
function due(){
 var t=state.tracking,q=state.quote;if(!t||!state.changes||num(q.accepted_total)===null||num(t.received)===null)return null;
 var extras=approved().reduce(function(n,r){return n+Math.round(num(r.extra_price)*100);},0);
 // Credit notes that reduce what the client owes (« le client doit moins ») come off too.
 return Math.max(0,Math.round(num(q.accepted_total)*100)+extras-Math.round((num(t.credits)||0)*100)-Math.round(num(t.received)*100))/100;
}
function renderSummary(){
 var box=document.getElementById('ps-summary');if(!box||!state.quote)return;
 var q=state.quote,c=state.client||{},t=state.tracking;
 var extras=state.changes?approved().reduce(function(n,r){return n+Math.round(num(r.extra_price)*100);},0)/100:null;
 var proposed=pending().filter(function(r){return r.status==='proposed';}).reduce(function(n,r){return n+(num(r.extra_price)||0);},0);
 var initials=String(c.nom||'?').trim().split(/\s+/).slice(0,2).map(function(x){return x.charAt(0);}).join('').toUpperCase();
 var h='<div class="ps-client"><span class="ps-avatar" aria-hidden="true">'+esc(initials)+'</span><div><strong data-no-translate>'+esc(c.nom||tr('Client non relié','No client linked'))+'</strong>'+
  '<small data-no-translate>'+esc([c.entreprise,c.email,c.tel].filter(Boolean).join(' · '))+'</small></div>'+
  (q.accepted_at?'<span class="ps-badge">'+tr('Signé le ','Signed on ')+day(q.accepted_at)+'</span>':'<span class="ps-badge wait">'+tr('Devis non signé','Quote not signed')+'</span>')+'</div>';
 if(q.accepted_at){
  var act=nextAction(),st=stepRows(),agreed=num(q.accepted_total)===null||extras===null?null:Math.round((num(q.accepted_total)+extras)*100)/100;
  // Simpler overview (14 Dec 2026, owner's mock-up): what to do next, then work, payments and the latest updates.
  h+='<div class="ps-next"><div><span class="ps-over">'+tr('Prochaine action','Next action')+'</span><strong'+(act.raw?' data-no-translate':'')+'>'+esc(act.title)+'</strong>'+(act.sub?'<small>'+esc(act.sub)+'</small>':'')+'</div>'+
   (act.go?'<button type="button" class="btn line" data-ps-go="'+act.go+'"'+(act.part?' data-ps-part="'+act.part+'"':'')+'>'+esc(act.button)+'</button>':'')+'</div>';
  h+='<div class="ps-grid"><section class="ps-card"><header><h3>'+tr('Travaux et demandes','Work and requests')+'</h3><button type="button" class="btn sm line" data-ps-go="work">'+tr('Tout voir','See all')+'</button></header>'+
   (st.rows.length?st.rows.map(function(r){return '<div class="ps-line"><span data-no-translate>'+esc(label(r.t))+'</span><em class="ps-pill '+r.tone+'">'+esc(r.label)+'</em></div>';}).join(''):'<p class="ps-note">'+tr('Aucune étape pour le moment.','No step yet.')+'</p>')+
   (st.total?'<footer><small>'+st.done+tr(' étapes terminées sur ',' steps completed out of ')+st.total+'</small><div class="ps-meter"><span style="width:'+Math.round(st.done*100/st.total)+'%"></span></div></footer>':'')+'</section>'+
   '<div class="ps-side"><section class="ps-card"><header><h3>'+tr('Paiements','Payments')+'</h3></header>'+
   row(tr('Montant convenu','Agreed amount'),money(agreed),'',extras?tr('dont suppléments signés : ','including signed extras: ')+money(extras):'')+
   (proposed?row(tr('Suppléments proposés, non signés','Extras proposed, not signed'),'+ '+money(proposed),'muted',''):'')+
   row(tr('Reçu et confirmé','Received and confirmed'),t?money(num(t.received)):'—','green','')+
   row(tr('Reste à recevoir','Still to receive'),money(due()),'orange','')+
   '<footer><button type="button" class="btn sm line" data-ps-go="billing" data-ps-part="invoices">'+tr('Voir les paiements','See payments')+'</button></footer></section>'+
   '<section class="ps-card"><header><h3>'+tr('Dernières mises à jour','Latest updates')+'</h3></header>'+
   (function(){var u=latest();return u.length?u.map(function(x){return '<div class="ps-line"><span data-no-translate>'+esc(x.t)+'</span><em class="ps-pill '+(x.shared?'blue':'grey')+'">'+(x.shared?tr('Partagé','Shared'):tr('Privé','Private'))+'</em></div>';}).join(''):'<p class="ps-note">'+tr('Rien pour le moment.','Nothing yet.')+'</p>';})()+
   '</section></div></div>'+
   (!t||!state.changes?'<p class="ps-note">'+tr('Certains chiffres sont indisponibles : actualisez la page.','Some figures are unavailable: reload the page.')+'</p>':'');
  var items=scope(),acc=approved(),wait=pending();
  // One way into an extra on this page: « ＋ Ajouter un supplément » in the actions at the top.
  h+='<div class="ps-scope"><div class="ps-scope-head"><h3>'+tr('Périmètre du projet','Project scope')+'</h3></div>'+
   '<h4>'+tr('Prestations du devis signé','Services in the signed quote')+'</h4>'+
   (items.length?'<ul class="ps-lines" data-no-translate>'+items.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul>':'<p class="ps-note">'+tr('Voir le détail dans le devis signé.','See the signed quote for details.')+'</p>')+
   (acc.length?'<h4>'+tr('Suppléments signés','Signed extra work')+'</h4><ul class="ps-lines">'+acc.map(function(r){return '<li><span data-no-translate>'+esc(r.title||'')+'</span> · <strong>'+money(num(r.extra_price))+'</strong></li>';}).join('')+'</ul>':'')+
   (wait.length?'<h4>'+tr('En attente de l’accord du client','Awaiting the client’s approval')+'</h4><ul class="ps-lines ps-wait">'+wait.map(function(r){return '<li><span data-no-translate>'+esc(r.title||'')+'</span> · '+(num(r.extra_price)===null?tr('à chiffrer','to price'):money(num(r.extra_price)))+'</li>';}).join('')+'</ul>':'')+
   '</div>';
 }
 box.innerHTML=h;
}

/* Official documents: the same documents as in the client's space, drawn from the records (assets/dzoft-documents.js). */
function entry(title,sub,action){return '<article class="ps-doc"><span class="ps-doc-icon" aria-hidden="true">▢</span><div><strong data-no-translate>'+esc(title)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>'+(action||'')+'</article>';}
function pdf(kind,id){return '<button type="button" class="btn sm line" data-ps-doc="'+kind+'"'+(id?' data-id="'+esc(id)+'"':'')+'>PDF</button>';}
function receipts(){return (state.tracking&&Array.isArray(state.tracking.receipts))?state.tracking.receipts:[];}
function credits(){return (state.tracking&&Array.isArray(state.tracking.credit_notes))?state.tracking.credit_notes:[];}
function creditFor(invoiceId){return credits().filter(function(c){return c.invoice_id===invoiceId;}).reduce(function(n,c){return n+Number(c.amount||0);},0);}
function paidFor(invoiceId){return receipts().filter(function(r){return r.invoice_id===invoiceId;}).reduce(function(n,r){return n+Number(r.amount||0);},0);}
function renderDocuments(){
 var box=document.getElementById('ps-docs');if(!box||!state.quote)return;
 var q=state.quote;
 if(!q.accepted_at){box.innerHTML='<p class="ps-note">'+tr('Les documents officiels apparaîtront ici après la signature du devis.','Official documents will appear here once the quote is signed.')+'</p>';return;}
 var f=((q.accepted_data||q.data||{}).f)||{},cgv=q.accepted_terms==='v2026-10'?'../cgv-2026-10.html':q.accepted_terms==='v2026-11'?'../cgv-2026-11.html':q.accepted_terms==='v2026-12'?'../cgv-2026-12.html':'../cgv.html',h='';
 h+='<h3 class="ps-doc-group">'+tr('Contrat','Contract')+'</h3><div class="ps-doc-list">'+
  entry(tr('Devis signé n° ','Signed quote no. ')+(f.num||q.numero||''),tr('Signé le ','Signed on ')+day(q.accepted_at)+(q.accepted_name?' · '+q.accepted_name:''),pdf('quote'))+
  entry(tr('Conditions générales acceptées','Accepted terms of sale'),q.accepted_terms?tr('Version ','Version ')+String(q.accepted_terms).replace(/^v/,''):'','<a class="btn sm line" href="'+cgv+'" target="_blank" rel="noopener">'+tr('Voir','View')+' ↗</a>')+'</div>';
 var ch=approved();
 if(ch.length)h+='<h3 class="ps-doc-group">'+tr('Compléments signés','Signed extra work')+'</h3><div class="ps-doc-list">'+ch.map(function(r){return entry((r.proposal_number?r.proposal_number+' · ':'')+(r.title||''),money(num(r.extra_price))+' · '+tr('signé le ','signed on ')+day(r.decided_at),pdf('change',r.id));}).join('')+'</div>';
 var inv=(Array.isArray(q.invoices)?q.invoices:[]).filter(function(x){return x&&(x.num||x.n);});
 h+='<h3 class="ps-doc-group">'+tr('Factures','Invoices')+'</h3>'+(inv.length?'<div class="ps-doc-list">'+inv.map(function(x){
  // « Réglée » comes from the payments recorded on the server, never from the invoice's own flag.
  var got=paidFor(x.id),cr=creditFor(x.id),settled=Number(x.amt)>0&&got+cr>=Number(x.amt)-0.005;
  return entry((x.num?x.num+' · ':'')+(x.n?label(x.n):tr('Facture','Invoice')),money(num(x.amt))+' · '+(cr>=Number(x.amt)-0.005&&Number(x.amt)>0?tr('annulée par avoir','cancelled by credit note'):settled?tr('réglée','paid'):(got>0?tr('reçu ','received ')+money(got):tr('à régler','to pay'))+(cr>0?' · '+tr('avoir ','credit note ')+money(cr):'')),
   x.file?'<button type="button" class="btn sm line" data-ps-file="'+esc(x.file)+'">PDF</button>':'<small class="ps-note">'+tr('PDF pas encore archivé','PDF not archived yet')+'</small>');
 }).join('')+'</div>':'<p class="ps-note">'+tr('Aucune facture pour le moment.','No invoice yet.')+'</p>');
 // Credit notes (« avoirs », 18 Nov 2026): each cites its invoice; PDF drawn from the recorded credit note.
 var cn=credits();
 if(cn.length)h+='<h3 class="ps-doc-group">'+tr('Avoirs','Credit notes')+'</h3><div class="ps-doc-list">'+cn.map(function(c){return entry(c.number+' · '+tr('facture ','invoice ')+c.invoice_number,'−'+money(num(c.amount))+' · '+day(c.issued_on)+' · '+c.reason,pdf('credit',c.number));}).join('')+'</div>';
 var rc=receipts().slice().sort(function(a,b){return String(a.received_on).localeCompare(String(b.received_on));});
 h+='<h3 class="ps-doc-group">'+tr('Paiements reçus','Payments received')+'</h3>'+(rc.length?'<div class="ps-doc-list">'+rc.map(function(r){return entry(money(num(r.amount)),tr('Reçu le ','Received on ')+day(r.received_on),pdf('receipt',r.id));}).join('')+'</div>':'<p class="ps-note">'+tr('Aucun paiement enregistré.','No payment recorded.')+'</p>');
 box.innerHTML=h;
}
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('[data-ps-doc],[data-ps-file]');if(!b||!state.quote)return;
 if(b.dataset.psFile){var w=window.open('about:blank','_blank');state.sb.files.link(b.dataset.psFile,true).then(function(u){if(w)w.location=u;},function(){if(w)w.close();});return;}
 var D=window.DzoftDocuments;if(!D)return;
 var q=state.quote,f=((q.accepted_data||q.data||{}).f)||{},n=f.num||q.numero||'';
 try{
  if(b.dataset.psDoc==='quote')D.download(D.signedQuote(q),'Devis-signe-'+n);
  else if(b.dataset.psDoc==='change'){var r=approved().filter(function(x){return x.id===b.dataset.id;})[0];if(r)D.download(D.signedChange(r,q),'Complement-signe-'+(r.proposal_number||n));}
  else if(b.dataset.psDoc==='credit'){var cs=credits(),c1=cs.filter(function(x){return x.number===b.dataset.id;})[0];if(c1)D.download(D.creditNote(c1,q,cs),'Avoir-'+c1.number);}
  else if(b.dataset.psDoc==='receipt'){var all=receipts(),rc=all.filter(function(x){return x.id===b.dataset.id;})[0];if(rc)D.download(D.paymentReceipt(rc,q,all),'Recu-paiement-'+rc.received_on+'-'+n);}
 }catch(err){alert(tr('Le document n’a pas pu être créé : ','The document could not be created: ')+(err&&err.message||''));}
});

document.addEventListener('click',function(e){
 var g=e.target.closest&&e.target.closest('[data-ps-go]');if(!g)return;
 var tab=document.getElementById('project-tab-'+g.dataset.psGo);if(tab){tab.click();tab.scrollIntoView({block:'nearest'});}
 // In Paiements, show the block the button is about (invoices or extra work), whatever chip was chosen before.
 var W=window.DzoftProjectWorkspace;if(g.dataset.psPart&&W&&W.money)W.money(g.dataset.psPart);
});
function render(){renderSummary();renderDocuments();document.dispatchEvent(new CustomEvent('dzoft:project-summary'));}
/* The extra-work widget (Argent) redraws itself after creating, repricing or withdrawing a proposal. Mark the summary
   stale then, and fetch again when Vue d'ensemble or Documents is shown (not on every keystroke in the calculator). */
var stale=false;
function watchChanges(){
 var w=document.getElementById('dzoft-owner-changes');if(!w||w._psWatched||typeof MutationObserver!=='function')return;
 w._psWatched=true;new MutationObserver(function(){stale=true;}).observe(w,{childList:true,subtree:true});
}
function refreshIfStale(){watchChanges();if(stale&&window.DzoftProjectData){stale=false;update(window.DzoftProjectData);}else render();}
function update(input){
 state.sb=input.sb;state.quote=input.Q;state.client=input.C;render();
 if(!input.Q||!input.Q.accepted_at){state.tracking=null;state.changes=[];render();return;}
 var token=++state.token,quoteId=input.QID;
 Promise.all([
  Promise.resolve(input.sb.rpc('project_tracking',{p_quote:quoteId},true)).catch(function(){return null;}),
  Promise.resolve(input.sb.rpc('owner_list_change_requests',{p_quote:quoteId},true)).catch(function(){return null;})
 ]).then(function(x){
  if(token!==state.token)return;
  state.tracking=x[0]&&typeof x[0]==='object'?x[0]:null;state.changes=Array.isArray(x[1])?x[1]:null;render();
 });
}
document.addEventListener('dzoft:locale-change',render);
window.DzoftProjectSummary={update:update,render:render,refreshIfStale:refreshIfStale,
 /* Read-only views for the single list of follow-ups (project-follow.js). */
 changes:function(){return (state.changes||[]).slice();},
 /* Unpaid invoices by the recorded payments (same rule as the next action), for the message draft. */
 openInvoices:function(){return state.quote&&state.tracking?openInvoices().map(function(x){return {id:x.id,num:x.num||'',left:Math.round((Number(x.amt)-paidFor(x.id)-creditFor(x.id))*100)/100,reported:!!x.payment_reported_at};}):[];},
 next:function(){return state.quote&&state.quote.accepted_at?nextAction():null;}};
if(window.DzoftProjectData)update(window.DzoftProjectData);
})();
