/* DZOFT project page · « Livrables » (17 Dec 2026, Roland's request), in the Documents tab.
   A finished file for the client, e.g. a presentation video: a preview (with a visible « APERÇU » mark, made by Roland)
   that the client watches at once, and the final file, downloadable in the client area only once the chosen invoice is
   paid (checked again by the Edge function deliverable-link). Files go under u/livrables/<project>/ in the private
   bucket, which no client can read; quotes.deliverables holds the list. 50 MB at most per file.
   Flyers too (21 Dec 2026, Roland's request): MP4 for a video; PDF, PNG or JPEG for a flyer (preview as an image marked
   « APERÇU », final file in PDF). The database refuses any other extension. */
(function(){
'use strict';
var busy=false,MAX=52428800,TYPES={'video/mp4':'mp4','application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'},box=document.createElement('section');
box.id='c-deliverables';box.className='card';box.setAttribute('data-no-translate','');
var en=function(){return document.documentElement.lang==='en';},tr=function(fr,e){return en()?e:fr;};
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
function data(){return window.DzoftProjectData||{};}
function list(){var q=data().Q;return q&&Array.isArray(q.deliverables)?q.deliverables:[];}
function invoices(){var q=data().Q;return (q&&q.invoices||[]).filter(function(x){return x&&x.id&&x.num;});}
function settled(inv){
 if(!inv)return false;if(inv.paid===true)return true;
 var trk=data().TRK||{},got=(trk.receipts||[]).filter(function(r){return r.invoice_id===inv.id;}).reduce(function(n,r){return n+Number(r.amount||0);},0);
 return Number(inv.amt)>0&&got>=Number(inv.amt);
}
function mount(){
 if(box.isConnected)return true;
 var anchor=document.getElementById('c-docs');if(!anchor||!anchor.parentNode)return false;
 anchor.parentNode.insertBefore(box,anchor);return true;
}
function render(){
 var d=data();if(!d.Q||!d.Q.accepted_at){box.hidden=true;return;}
 if(!mount())return;box.hidden=false;
 var items=list(),invs=invoices();
 box.innerHTML='<h2>'+esc(tr('Livrables (vidéos, flyers)','Deliverables (videos, flyers)'))+'</h2>'+
  '<p class="muted" style="margin-bottom:10px">'+esc(tr('Le client voit l’aperçu tout de suite dans son espace ; le fichier final se télécharge seulement après le règlement de la facture choisie. Vidéo : MP4. Flyer : aperçu en image (PNG ou JPG) marqué « APERÇU », fichier final en PDF. 50 Mo au plus par fichier.','The client sees the preview at once in their area; the final file downloads only once the chosen invoice is paid. Video: MP4. Flyer: preview as an image (PNG or JPG) marked « APERÇU », final file as a PDF. 50 MB at most per file.'))+'</p>'+
  (items.length?'<ul class="dv-admin">'+items.map(function(x){
   var inv=invs.filter(function(i){return i.id===x.inv;})[0],open=!x.inv||settled(inv);
   return '<li data-dv="'+esc(x.id)+'"><b>'+esc(x.t)+'</b><span class="muted"> · '+esc(tr('aperçu ','preview '))+(x.preview?'✓':'—')+' · '+esc(tr('final ','final '))+(x.final?'✓':'—')+' · '+
    esc(x.inv?tr('après la facture n° ','after invoice ')+(inv?inv.num:'?'):tr('sans condition','no condition'))+'</span> '+
    '<span class="dv-state '+(open?'ok':'lock')+'">'+esc(open?tr('Téléchargement ouvert','Download open'):tr('Téléchargement verrouillé','Download locked'))+'</span>'+
    '<span class="dv-tools">'+(x.preview?'<button class="btn sm line" type="button" data-dv-open="preview">'+esc(tr('Voir l’aperçu','View preview'))+'</button> ':'')+
    (x.final?'<button class="btn sm line" type="button" data-dv-open="final">'+esc(tr('Ouvrir le final','Open final'))+'</button> ':'')+
    '<button class="rm" type="button" data-dv-rm title="'+esc(tr('Retirer','Remove'))+'">×</button></span></li>';
  }).join('')+'</ul>':'<p class="muted">'+esc(tr('Aucun livrable pour l’instant.','No deliverable yet.'))+'</p>')+
  '<details class="dv-new"><summary>'+esc(tr('＋ Ajouter un livrable','＋ Add a deliverable'))+'</summary>'+
  '<label>'+esc(tr('Titre vu par le client','Title the client sees'))+'<input data-dv-title maxlength="120" placeholder="'+esc(tr('Vidéo de présentation','Presentation video'))+'"></label>'+
  '<label>'+esc(tr('Téléchargement du final','Final file download'))+'<select data-dv-inv>'+
   invs.map(function(i){return '<option value="'+esc(i.id)+'">'+esc(tr('Après le règlement de la facture n° ','Once invoice ')+i.num+(en()?' is paid':'')+' · '+i.amt+' €')+'</option>';}).join('')+
   '<option value="">'+esc(tr('Tout de suite, sans condition','At once, no condition'))+'</option></select></label>'+
  '<label>'+esc(tr('Aperçu, avec la marque « APERÇU » (MP4, PNG, JPG ou PDF)','Preview, with the « APERÇU » mark (MP4, PNG, JPG or PDF)'))+'<input type="file" accept="video/mp4,image/png,image/jpeg,application/pdf,.mp4,.png,.jpg,.jpeg,.pdf" data-dv-preview-file></label>'+
  '<label>'+esc(tr('Fichier final (MP4, PDF, PNG ou JPG ; facultatif pour l’instant)','Final file (MP4, PDF, PNG or JPG; optional for now)'))+'<input type="file" accept="video/mp4,application/pdf,image/png,image/jpeg,.mp4,.pdf,.png,.jpg,.jpeg" data-dv-final-file></label>'+
  '<p><button class="btn main" type="button" data-dv-save>'+esc(tr('Enregistrer le livrable','Save deliverable'))+'</button> '+
  '<button class="btn line" type="button" data-dv-cancel>'+esc(tr('Annuler sans rien envoyer','Cancel without sending anything'))+'</button></p><p class="muted" data-dv-out role="status"></p></details>';
}
function save(items){var d=data();return d.sb.update('quotes',d.QID,{deliverables:items}).then(function(){d.Q.deliverables=items;render();});}
// The file's type, from the browser or else from its name (some computers send no type for .mp4 files).
function kind(f){
 if(TYPES[f.type])return f.type;
 var m=/\.(mp4|pdf|png|jpe?g)$/i.exec(f.name||'');if(!m)return '';
 return {mp4:'video/mp4',pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg'}[m[1].toLowerCase()];
}
function checkFile(f){
 if(!f)return '';
 if(!kind(f))return tr('Choisissez un fichier MP4, PDF, PNG ou JPG.','Choose an MP4, PDF, PNG or JPG file.');
 if(f.size>MAX)return tr('Fichier de plus de 50 Mo : réduisez-le avant de l’envoyer.','File over 50 MB: make it smaller first.');
 return '';
}
function upload(path,f){
 var type=kind(f),file=f.type===type?f:new File([f],f.name,{type:type});
 return data().sb.files.upload(path,file);
}
function ext(f){return TYPES[kind(f)];}
box.addEventListener('click',function(e){
 var d=data(),li=e.target.closest('[data-dv]'),item=li&&list().filter(function(x){return x.id===li.dataset.dv;})[0];
 var openBtn=e.target.closest('[data-dv-open]');
 if(openBtn&&item){var w=window.open('','_blank');d.sb.files.link(item[openBtn.dataset.dvOpen]).then(function(u){w.location=u;},function(){w.close();});return;}
 if(e.target.closest('[data-dv-cancel]')){
  if(busy)return; // an upload is on its way: it cannot be made to look cancelled
  var det=box.querySelector('.dv-new');
  ['[data-dv-title]','[data-dv-preview-file]','[data-dv-final-file]'].forEach(function(s){var el=box.querySelector(s);if(el)el.value='';});
  var invSel=box.querySelector('[data-dv-inv]');if(invSel)invSel.selectedIndex=0; // back to the invoice gate, never a cancelled « no condition »
  var out0=box.querySelector('[data-dv-out]');if(out0)out0.textContent='';
  if(det){det.open=false;var sum=det.querySelector('summary');if(sum)sum.focus();}
  return;
 }
 if(e.target.closest('[data-dv-rm]')&&item){
  if(busy)return;
  if(!confirm(tr('Retirer « '+item.t+' » de l’espace du client ? Les fichiers seront supprimés.','Remove “'+item.t+'” from the client area? The files will be deleted.')))return;
  var paths=[item.preview,item.final].filter(Boolean),rmBtn=e.target.closest('[data-dv-rm]');
  busy=true;if(rmBtn){rmBtn.disabled=true;rmBtn.setAttribute('aria-busy','true');}
  save(list().filter(function(x){return x.id!==item.id;})).then(function(){return Promise.all(paths.map(function(p){return d.sb.files.remove(p).catch(function(){});}));})
   .then(function(){busy=false;},function(err){busy=false;render();
    var det2=box.querySelector('.dv-new'),o2=box.querySelector('[data-dv-out]');
    if(det2)det2.open=true;
    if(o2)o2.textContent=tr('Retrait impossible : rien n’a été supprimé. ','Could not remove it: nothing was deleted. ')+((err&&err.message)||'');});
  return;
 }
 if(e.target.closest('[data-dv-save]')){
  if(busy)return;
  var q=function(s){return box.querySelector(s);},out=q('[data-dv-out]'),title=q('[data-dv-title]').value.trim()||tr('Vidéo de présentation','Presentation video');
  var pf=q('[data-dv-preview-file]').files[0],ff=q('[data-dv-final-file]').files[0],inv=q('[data-dv-inv]').value;
  if(!pf&&!ff){out.textContent=tr('Ajoutez au moins l’aperçu ou le fichier final.','Add at least the preview or the final file.');return;}
  var bad=checkFile(pf)||checkFile(ff);if(bad){out.textContent=bad;return;}
  var id=(crypto.randomUUID?crypto.randomUUID():String(Date.now())).slice(0,8),base='u/livrables/'+d.QID+'/'+id;
  var item2={id:id,t:title.slice(0,120),inv:inv,at:new Date().toISOString()},btn=e.target.closest('[data-dv-save]');
  busy=true;btn.disabled=true;btn.setAttribute('aria-busy','true');
  var cancelBtn=box.querySelector('[data-dv-cancel]');if(cancelBtn)cancelBtn.disabled=true;
  box.querySelectorAll('[data-dv-rm]').forEach(function(b){b.disabled=true;});var btnText=btn.textContent;btn.textContent=tr('Envoi en cours…','Uploading…');out.textContent=tr('Envoi des fichiers… (une vidéo peut prendre une minute)','Uploading… (a video can take a minute)');
  var pp=pf&&base+'-apercu.'+ext(pf),fp=ff&&base+'-final.'+ext(ff);
  (pf?upload(pp,pf).then(function(){item2.preview=pp;}):Promise.resolve())
   .then(function(){return ff?upload(fp,ff).then(function(){item2.final=fp;}):null;})
   .then(function(){return save(list().concat([item2]));})
   .then(function(){busy=false;var o=box.querySelector('[data-dv-out]');if(o){o.closest('details').open=true;o.textContent=tr('✓ Livrable ajouté : le client le voit dans son espace.','✓ Deliverable added: the client sees it in their area.');}},
     function(err){busy=false;btn.disabled=false;btn.removeAttribute('aria-busy');btn.textContent=btnText;
      var cb=box.querySelector('[data-dv-cancel]');if(cb)cb.disabled=false;
      box.querySelectorAll('[data-dv-rm]').forEach(function(b){b.disabled=false;});
      out.textContent=tr('Envoi impossible : ','Upload failed: ')+((err&&err.message)||'');});
 }
});
document.addEventListener('dzoft:project-data',function(){if(!busy)render();});
document.addEventListener('dzoft:locale-change',function(){if(!busy)render();});
render();
})();
