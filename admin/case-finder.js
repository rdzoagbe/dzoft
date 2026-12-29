/* DZOFT — global admin search (Phase 1 safety, 29 Dec 2026).
   Searches ONLY what the owner session already loaded (window.DzoftAdminSearch.data(),
   RLS-filtered by loadAll): clients, devis, projets, demandes, documents (invoices on
   the loaded quotes) and messages. No new request is made, nothing is searched before
   sign-in, and a result OPENS the record (editor / suivi / client fiche / demande
   expanded / conversation) instead of scrolling to a row.
   Two doors, same results: the dossiers search box and Cmd/Ctrl-K from anywhere in
   the admin. Escape closes, arrows + Enter pick. FR/EN labels follow the page. */
(function(root,factory){
 'use strict';
 var api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftGlobalSearch=api;
 if(typeof document!=='undefined')api.attach();
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 var LABELS={
  client:['Client','Client'],quote:['Devis','Quote'],project:['Projet','Project'],
  lead:['Demande','Request'],document:['Document','Document'],message:['Message','Message']};
 function norm(s){
  return String(s==null?'':s).toLowerCase().normalize('NFD')
   .replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
 }
 function matches(haystack,tokens){
  var h=norm(haystack);
  return tokens.every(function(t){return h.indexOf(t)>=0;});
 }
 function snippet(text,term){
  var s=String(text||'').replace(/\s+/g,' ').trim();
  if(s.length<=110)return s;
  var i=norm(s).indexOf(norm(term).split(' ')[0]);
  var start=i>40?i-40:0;
  return (start?'…':'')+s.slice(start,start+110)+'…';
 }
 /* Pure search over already-loaded owner data. Deleted rows never appear;
    an accepted quote is the project (one result, not devis + projet). */
 function search(data,term,en,limit){
  var tokens=norm(term).split(' ').filter(Boolean);
  if(!data||!tokens.length||norm(term).length<2)return [];
  var clients={},out=[];
  (data.clients||[]).forEach(function(c){if(c&&c.id)clients[c.id]=c;});
  var clientName=function(id){var c=clients[id];return c?(c.nom||'')+(c.entreprise?' · '+c.entreprise:''):'';};
  var push=function(kind,id,title,desc,extra){
   var r={kind:kind,id:id,title:title||(en?'Unnamed':'Sans nom'),desc:desc||'',
    label:(LABELS[kind]||LABELS.client)[en?1:0]};
   if(extra)Object.keys(extra).forEach(function(k){r[k]=extra[k];});
   out.push(r);
  };
  (data.clients||[]).forEach(function(c){
   if(!c||c.deleted_at)return;
   if(matches([c.nom,c.entreprise,c.contact,c.email,c.phone,c.adresse].join(' '),tokens))
    push('client',c.id,c.nom,[c.entreprise,c.contact||c.email].filter(Boolean).join(' · '));
  });
  (data.quotes||[]).forEach(function(q){
   if(!q||q.deleted_at)return;
   var who=clientName(q.client_id);
   var steps=(q.steps||[]).map(function(s){return s&&s.t;}).join(' ');
   if(matches([q.numero,q.status,who,steps].join(' '),tokens)){
    if(q.accepted_at)push('project',q.id,(q.numero||'')+(who?' · '+who:''),en?'Accepted quote · project follow-up':'Devis accepté · suivi du projet',{quoteId:q.id});
    else push('quote',q.id,(q.numero||'')+(who?' · '+who:''),q.status||'',{quoteId:q.id});
   }
   (q.invoices||[]).forEach(function(inv){
    if(!inv)return;
    var num=inv.num||inv.n||inv.numero||'';
    if(!num&&!inv.label)return;
    if(matches([num,inv.label,q.numero,who,en?'invoice document':'facture document'].join(' '),tokens))
     push('document',q.id+':'+num,(num||inv.label)+(who?' · '+who:''),
      (en?'Invoice · quote ':'Facture · devis ')+(q.numero||''),{quoteId:q.id});
   });
  });
  (data.leads||[]).forEach(function(l){
   if(!l||l.deleted_at)return;
   if(matches([l.prenom,l.activite,l.projet,l.message,l.contact,l.email,l.phone,l.status].join(' '),tokens))
    push('lead',l.id,l.prenom,[l.activite,l.projet,l.status].filter(Boolean).join(' · '));
  });
  (data.messages||[]).forEach(function(m){
   if(!m||!m.client_id)return;
   var who=clientName(m.client_id);
   if(matches([m.body,who].join(' '),tokens))
    push('message',m.id,who||(en?'Client':'Client'),snippet(m.body,term),{clientId:m.client_id});
  });
  var order={client:0,quote:1,project:2,lead:3,document:4,message:5};
  out.sort(function(a,b){return order[a.kind]-order[b.kind];});
  return out.slice(0,limit||24);
 }
 var closeImpl=null;
 /* Lock hook (Codex P2): the Cmd-K dialog lives on <body>, OUTSIDE #app, so
    hiding #app alone left private results on screen. Whoever locks the owner
    session calls this; attach() also watches #app[hidden] itself. */
 function closeAndClear(){if(closeImpl)closeImpl();}
 function attach(){
  var app=document.getElementById('app');
  var cases=document.getElementById('v-dossiers');
  var field=document.getElementById('dossier-search');
  if(!app)return;
  var en=function(){return document.documentElement.lang==='en';};
  var tr=function(fr,english){return en()?english:fr;};
  var bridge=function(){return window.DzoftAdminSearch||null;};
  function openResult(r){
   var b=bridge();
   if(r.kind==='client'&&b)b.openClient(r.id);
   else if(r.kind==='lead'&&b)b.openLead(r.id);
   else if(r.kind==='message'&&b)b.openThread(r.clientId);
   else if(r.kind==='project')location.href='suivi.html?q='+encodeURIComponent(r.quoteId);
   else if(r.kind==='document')location.href='suivi.html?q='+encodeURIComponent(r.quoteId)+'#billing';
   else if(r.kind==='quote')location.href='devis.html?q='+encodeURIComponent(r.quoteId);
  }
  function resultButton(r){
   var b=document.createElement('button');b.type='button';b.className='dzoft-case-result';
   b.setAttribute('role','option');
   var kind=document.createElement('span');kind.className='dzoft-case-kind';kind.textContent=r.label;
   var content=document.createElement('span');content.className='dzoft-case-result-copy';
   var title=document.createElement('strong');title.textContent=r.title;
   var description=document.createElement('small');description.textContent=r.desc;
   content.append(title,description);
   var arrow=document.createElement('span');arrow.textContent='›';arrow.className='dzoft-case-arrow';
   arrow.setAttribute('aria-hidden','true');
   b.append(kind,content,arrow);
   b.addEventListener('click',function(){var d=document.getElementById('dzoft-global-search');if(d&&d.open&&d.close)d.close();openResult(r);});
   return b;
  }
  function fill(box,term){
   var b=bridge(),data=b?b.data():null;
   var found=search(data,term,en());
   box.replaceChildren();
   if(norm(term).length<2)return found;
   if(!data){
    var wait=document.createElement('p');wait.className='dzoft-case-empty';
    wait.textContent=tr('Chargement de vos dossiers…','Loading your cases…');
    box.appendChild(wait);return found;
   }
   if(!found.length){
    var empty=document.createElement('p');empty.className='dzoft-case-empty';
    empty.textContent=tr('Aucun résultat. Essayez un nom, un numéro de devis ou de facture, ou un mot d’un message.',
     'No match. Try a name, a quote or invoice number, or a word from a message.');
    box.appendChild(empty);return found;
   }
   found.forEach(function(r){box.appendChild(resultButton(r));});
   return found;
  }
  var panelEl=null,panelResults=null;
  /* ---- door 1: the dossiers search box (existing) ---- */
  if(cases&&field){
   var panel=document.createElement('section');
   panel.className='dzoft-case-finder';panel.id='dzoft-case-finder';panel.hidden=true;
   panel.setAttribute('role','region');
   var heading=document.createElement('div');heading.className='dzoft-case-finder-heading';
   var label=document.createElement('strong');label.id='dzoft-case-finder-count';
   var clear=document.createElement('button');clear.className='btn sm line';clear.type='button';
   heading.append(label,clear);
   var results=document.createElement('div');results.className='dzoft-case-results';
   results.setAttribute('role','listbox');
   panel.append(heading,results);panelEl=panel;panelResults=results;
   var headingElement=cases.querySelector('.simplified-heading');
   if(headingElement)headingElement.insertAdjacentElement('afterend',panel);
   else cases.insertBefore(panel,cases.firstChild);
   var render=function(){
    var term=field.value.trim(),isSearch=norm(term).length>=2;
    panel.hidden=!isSearch;
    panel.setAttribute('aria-label',tr('Résultats de recherche','Search results'));
    clear.textContent=tr('Effacer','Clear');
    clear.setAttribute('aria-label',tr('Effacer la recherche','Clear the search'));
    if(!isSearch){results.replaceChildren();return;}
    var found=fill(results,term);
    label.textContent=tr(found.length+' résultat'+(found.length>1?'s':'')+' (clients, devis, projets, demandes, documents, messages)',
     found.length+' result'+(found.length===1?'':'s')+' (clients, quotes, projects, requests, documents, messages)');
   };
   field.setAttribute('autocomplete','off');
   field.setAttribute('aria-controls',panel.id);
   clear.addEventListener('click',function(){
    field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));field.focus();});
   field.addEventListener('input',render);
   field.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&field.value){e.preventDefault();clear.click();}
    if(e.key==='Enter'&&!panel.hidden){
     var first=results.querySelector('button');if(first){e.preventDefault();first.click();}
    }
    if(e.key==='ArrowDown'&&!panel.hidden){
     var first2=results.querySelector('button');if(first2){e.preventDefault();first2.focus();}
    }
   });
   window.addEventListener('dzoft:data-refreshed',function(){window.setTimeout(render,0);});
   document.addEventListener('dzoft:locale-change',render);
   render();
  }
  /* ---- door 2: Cmd/Ctrl-K anywhere in the admin ---- */
  var dlg=document.createElement('dialog');
  dlg.id='dzoft-global-search';dlg.setAttribute('aria-label','Recherche globale');
  dlg.style.cssText='border:1px solid #dbe4ee;border-radius:16px;padding:18px;width:min(560px,92vw);max-height:80vh';
  var title=document.createElement('h2');title.style.cssText='font-size:17px;margin:0 0 10px';
  var input=document.createElement('input');input.type='search';input.id='dzoft-global-search-input';
  input.style.cssText='width:100%;padding:11px 12px;border:1px solid #dbe4ee;border-radius:10px;font:inherit';
  input.setAttribute('autocomplete','off');
  var hint=document.createElement('p');
  hint.style.cssText='font-size:12.5px;color:#60728c;margin:8px 0';
  var box=document.createElement('div');box.className='dzoft-case-results';
  box.setAttribute('role','listbox');box.style.cssText='overflow:auto;max-height:52vh';
  var closeBtn=document.createElement('button');closeBtn.type='button';closeBtn.className='btn sm line';
  closeBtn.style.cssText='margin-top:10px';
  dlg.append(title,input,hint,box,closeBtn);
  document.body.appendChild(dlg);
  var lastFocus=null;
  function openDialog(){
   if(app.hidden)return; /* never before sign-in */
   lastFocus=document.activeElement;
   title.textContent=tr('Rechercher partout','Search everything');
   input.placeholder=tr('Client, devis, projet, demande, facture, message…',
    'Client, quote, project, request, invoice, message…');
   input.setAttribute('aria-label',title.textContent);
   hint.textContent=tr('↑ ↓ pour choisir · Entrée pour ouvrir · Échap pour fermer',
    '↑ ↓ to choose · Enter to open · Esc to close');
   closeBtn.textContent=tr('Fermer','Close');
   if(typeof dlg.showModal==='function'&&!dlg.open)dlg.showModal();else dlg.setAttribute('open','');
   input.focus();input.select();
   fill(box,input.value);
  }
  function closeDialog(){
   if(dlg.close&&dlg.open)dlg.close();else dlg.removeAttribute('open');
   if(lastFocus&&lastFocus.focus)lastFocus.focus();
  }
  /* Session locked/hidden: close the dialog AND wipe every search surface
     (dialog input + results, dossiers box + panel). No focus restore: the
     element that had focus is inside the now-hidden #app. */
  closeImpl=function(){
   if(dlg.close&&dlg.open)dlg.close();else dlg.removeAttribute('open');
   input.value='';box.replaceChildren();lastFocus=null;
   if(field)field.value='';
   if(panelResults)panelResults.replaceChildren();
   if(panelEl)panelEl.hidden=true;
  };
  if(typeof MutationObserver!=='undefined')
   new MutationObserver(function(){if(app.hidden)closeImpl();})
    .observe(app,{attributes:true,attributeFilter:['hidden']});
  closeBtn.addEventListener('click',closeDialog);
  input.addEventListener('input',function(){fill(box,input.value);});
  dlg.addEventListener('keydown',function(e){
   var items=[].slice.call(box.querySelectorAll('button'));
   var i=items.indexOf(document.activeElement);
   if(e.key==='Escape'){e.preventDefault();closeDialog();}
   else if(e.key==='ArrowDown'){e.preventDefault();(items[i+1]||items[0]||input).focus();}
   else if(e.key==='ArrowUp'){e.preventDefault();(i>0?items[i-1]:input).focus();}
   else if(e.key==='Enter'&&document.activeElement===input&&items[0]){e.preventDefault();items[0].click();}
  });
  dlg.addEventListener('click',function(e){if(e.target===dlg)closeDialog();});
  document.addEventListener('keydown',function(e){
   if((e.metaKey||e.ctrlKey)&&String(e.key).toLowerCase()==='k'){
    e.preventDefault();openDialog();
   }
  });
  /* The dashboard « Rechercher un dossier » button focuses search instead of
     only navigating (audit: it did not focus anything). */
  var findBtn=document.getElementById('sd-find');
  if(findBtn)findBtn.addEventListener('click',function(){
   window.setTimeout(function(){if(field)field.focus();},60);
  });
 }
 return {search:search,norm:norm,attach:attach,closeAndClear:closeAndClear};
});
