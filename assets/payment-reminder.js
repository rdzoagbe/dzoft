(function () {
  'use strict';
  var busy = false;
  var en = function () { return document.documentElement.lang === 'en'; };
  var t = function (fr, eng) { return en() ? eng : fr; };
  var escape = function (v) { return String(v || '').replace(/[&<>"']/g, function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };
  var errorText = function (message) { if (!en()) return message; var errors = {
    'Ajoutez d’abord une facture impayée avec son numéro officiel et son montant dans la fiche projet.':'First add an unpaid invoice with its official number and amount to the project record.',
    'Le devis doit être accepté et visible dans l’espace client.':'The quote must be accepted and visible in the client workspace.',
    'Une relance a déjà été préparée ou envoyée par ce canal dans les 30 dernières minutes. Vérifiez l’historique avant de recommencer.':'A reminder was already prepared or sent through this channel in the last 30 minutes. Check the history before trying again.',
    'Session administrateur expirée : reconnectez-vous':'Your admin session has expired. Please sign in again.',
    'Ajoutez l’adresse e-mail à la fiche client.':'Add an email address to the client record.',
    'PDF indisponible ou supérieur à 7 Mo':'The PDF is unavailable or larger than 7 MB.',
    'PDF privé indisponible':'The private PDF is unavailable.',
    'Relance déjà en cours ou journal indisponible.':'A reminder is already being processed, or the activity log is unavailable.',
    'Traitement en cours — résultat à vérifier':'Processing — check the result',
    'Service e-mail non configuré':'The email service is not configured.',
    'Adresse en copie invalide.':'The copy address is not valid.',
    'L’adresse en copie est déjà le destinataire principal.':'The copy address is already the main recipient.'
  }; return errors[message] || 'Unable to complete this action. Check the invoice details and your connection, then try again.'; };
  // The archived PDF, read when the window opens: a phone's share menu only accepts a file that is ready when Roland taps.
  function loadPdf(pdf){
    return window.RDsb.files.link(pdf.path).then(function(url){return fetch(url);}).then(function(r){if(!r.ok)throw new Error('pdf');return r.blob();}).then(function(blob){
      return blob.slice(0,5).text().then(function(head){if(head!=='%PDF-')throw new Error('pdf');return new File([blob],pdf.name,{type:'application/pdf'});});
    });
  }
  function savePdf(file){
    var a=document.createElement('a'),u=URL.createObjectURL(file);a.href=u;a.download=file.name;document.body.appendChild(a);a.click();a.remove();
    setTimeout(function(){URL.revokeObjectURL(u);},10000);
  }
  // Phones only: there the share menu can hand the PDF itself to WhatsApp, SMS… On a computer it is downloaded.
  function canShare(file){try{return !!(file&&window.matchMedia&&matchMedia('(pointer: coarse)').matches&&navigator.canShare&&navigator.canShare({files:[file]}));}catch(_){return false;}}
  window.DzoftReminder = { open: async function (quoteId, invoiceId) {
    if (document.getElementById('payment-reminder')) return;
    var dialog = document.createElement('dialog'); dialog.id = 'payment-reminder';
    dialog.style.cssText = 'width:min(580px,calc(100vw - 32px));max-height:90vh;overflow:auto;border:1px solid #cbd5e1;border-radius:20px;padding:24px;color:#172033;background:#fff;box-sizing:border-box';
    dialog.innerHTML = '<h2>' + t('Relance de paiement','Payment reminder') + '</h2><div data-content role="status">' + t('Chargement…','Loading…') + '</div><p><button type="button" class="btn line" data-close>' + t('Fermer','Close') + '</button></p>';
    document.body.appendChild(dialog); dialog.showModal();
    dialog.querySelector('[data-close]').onclick = function(){if(!busy) dialog.close();};
    dialog.addEventListener('cancel',function(e){if(busy)e.preventDefault();});
    dialog.addEventListener('close',function(){dialog.remove();});
    var box=dialog.querySelector('[data-content]'); var messageLanguage=null; var delivered=''; var pendingPreview=null; var previewTurn=0; var pdfReady=null, pdfFile=null; // only the latest preview may touch the window // first preview: the client's saved language
    var call=function(action,extra){return window.RDsb.fn('payment-reminder',Object.assign({action:action,quote_id:quoteId,invoice_id:invoiceId},messageLanguage?{lang:messageLanguage}:{},delivered?{delivered:delivered}:{},extra||{}));};
    async function load(){
      // A new preview rebuilds the window: keep what the owner already chose (channels, copy address, number, PDF), and
      // never let a reminder leave with the text of the previous preview.
      var q=function(sel){return box.querySelector(sel);}, kept=q('[data-send]')?{email:q('[data-email]').checked,cc:q('[data-cc]').value,wa:q('[data-wa]').checked,phone:q('[data-phone]').value}:null;
      var turn=++previewTurn;
      try {
        var p=await call('preview'); if(turn!==previewTurn)return true; invoiceId=p.invoice_id;
        // The PDF of the invoice on screen; a failure is said when WhatsApp needs it (the e-mail takes it on the server).
        pdfFile=null; pdfReady=p.pdf?loadPdf(p.pdf).then(function(f){if(turn===previewTurn||invoiceId===p.invoice_id)pdfFile=f;return f;}):null; if(pdfReady)pdfReady.catch(function(){});
        if(!messageLanguage)messageLanguage=p.lang==='en'?'en':'fr';
        box.innerHTML='<p><b>'+escape(p.client)+'</b> · '+escape(p.amount)+'</p><label>'+(p.deposit_only?t('Acompte prévu au devis accepté','Deposit from the accepted quote'):t('Facture','Invoice'))+'<select data-invoice style="width:100%">'+p.invoices.map(function(i){return '<option value="'+escape(i.id)+'"'+(i.id===invoiceId?' selected':'')+'>'+escape(i.label)+'</option>';}).join('')+'</select></label>'+
          '<p><label><input type="checkbox" data-email '+(p.email?'checked':'disabled')+'> E-mail · '+escape(p.email||t('Adresse manquante dans la fiche client','Add an email to the client record'))+'</label></p>'+
          '<label>'+t('Copie à (facultatif, une adresse)','Copy to (optional, one address)')+'<input data-cc type="email" autocomplete="off" placeholder="nom@exemple.fr" style="width:100%;box-sizing:border-box"></label>'+
          '<p style="font-size:13px">'+t('Le même e-mail part aussi à cette adresse ; les deux adresses sont notées dans l’historique.','The same email also goes to this address; both addresses are logged in the history.')+'</p>'+
          '<p><label><input type="checkbox" data-wa> '+t('WhatsApp ou SMS','WhatsApp or text')+'</label></p><label>'+t('Numéro WhatsApp du client (+33…)','Client WhatsApp number (+33…)')+'<input data-phone type="tel" value="'+escape(p.phone?('+'+p.phone):'')+'" style="width:100%;box-sizing:border-box"></label>'+
          '<p style="font-size:13px">'+t('WhatsApp utilise le compte connecté sur cet appareil. Vérifiez qu’il s’agit de votre numéro professionnel, puis appuyez sur Envoyer dans WhatsApp.','WhatsApp uses the account signed in on this device. Check that it is your business number, then tap Send in WhatsApp.')+'</p>'+
          '<label>'+t('Langue du message','Message language')+'<select data-message-language><option value="fr"'+(messageLanguage==='fr'?' selected':'')+'>Français</option><option value="en"'+(messageLanguage==='en'?' selected':'')+'>English</option></select></label>'+(p.balance?'<label>'+t('Date de livraison (mise en ligne)','Delivery date (go-live)')+'<input data-delivered type="date" value="'+escape(p.delivery||'')+'" style="width:100%;box-sizing:border-box"></label><p style="font-size:13px">'+(p.delivery?(p.delivery_recorded&&!delivered?t('Reprise de l’étape « Mise en ligne » du projet. La fin des corrections gratuites est calculée à partir de cette date.','Taken from the project’s “Go-live” step. The end of free corrections is calculated from this date.'):t('Utilisée pour ce message seulement. Cochez l’étape « Mise en ligne » du projet pour l’enregistrer.','Used for this message only. Tick the project’s “Go-live” step to record it.')):t('Non enregistrée sur ce projet : indiquez-la pour que le message donne la date de fin des corrections gratuites.','Not recorded on this project: enter it so the message gives the end date of free corrections.'))+'</p>':'')+'<label>'+t('Message au client','Client message')+'<textarea data-message data-no-translate maxlength="3000" rows="16" style="width:100%;box-sizing:border-box">'+escape(p.message)+'</textarea></label>'+
          '<p data-pdf-note>'+escape(p.pdf?t('✓ Le PDF part avec le message : ','✓ The PDF goes with the message: ')+p.pdf.name:p.deposit_only?t('Pas de facture pour cet acompte : le message contient le lien.','No invoice for this deposit: the message contains the link.'):t('Aucun PDF archivé pour cette facture : le message contient seulement le lien.','No archived PDF for this invoice: the message only contains the link.'))+'</p>'+
          '<button type="button" class="btn main" data-send>'+t('Envoyer la relance','Send reminder')+'</button><p data-result role="status" style="white-space:pre-wrap"></p><h3>'+t('Dernières relances','Recent reminders')+'</h3><div>'+ (p.history.length?p.history.map(function(h){return '<p style="font-size:13px">'+escape(new Date(h.created_at).toLocaleString())+' · '+(h.kind==='payment_whatsapp'?'WhatsApp': 'E-mail')+(h.recipient?' · '+escape(h.recipient):'')+' · '+escape(h.kind==='payment_whatsapp'&&h.ok?t('Préparé, envoi à confirmer dans WhatsApp','Prepared; confirm sending in WhatsApp'):h.ok?t('Accepté par le service e-mail (réception non confirmée)','Accepted by email service (delivery not confirmed)'):errorText(h.error))+'</p>';}).join(''):t('Aucune relance.','No reminders yet.'))+'</div>';
        if(kept){if(!q('[data-email]').disabled)q('[data-email]').checked=kept.email;q('[data-cc]').value=kept.cc;q('[data-wa]').checked=kept.wa;q('[data-phone]').value=kept.phone;}
        box.querySelector('[data-message-language]').onchange=function(e){messageLanguage=e.target.value;reload();};
        box.querySelector('[data-invoice]').onchange=function(e){invoiceId=e.target.value;reload();};
        if(box.querySelector('[data-delivered]'))box.querySelector('[data-delivered]').onchange=function(e){
          var field=e.target, value=field.value;
          if(value&&!/^(19|20)\d\d-/.test(value))return; // a year still being typed
          delivered=value;
          var turn=++previewTurn;
          var mine=pendingPreview=call('preview').then(function(n){
            if(turn!==previewTurn)return true; // a newer preview (date, language, invoice) took over
            box.querySelector('[data-message]').value=n.message;
            if(!value&&n.delivery)field.value=n.delivery;
            return true;
          },function(err){if(turn!==previewTurn)return true;var st=box.querySelector('[data-result]');if(st)st.textContent=errorText(err.message);return false;}).then(function(ok){if(pendingPreview===mine)pendingPreview=null;return ok;});
        };
        box.querySelector('[data-send]').onclick=async function(){
          if(busy)return;
          // A preview still on its way (delivery date, language): wait for it, so the text sent is the text shown.
          if(pendingPreview){
            box.querySelector('[data-result]').textContent=t('Mise à jour du message…','Updating the message…');
            var fresh=true; try{fresh=await pendingPreview;}catch(_){fresh=false;}
            // Nothing leaves if the window was closed meanwhile, or if the message could not be brought up to date.
            if(!dialog.isConnected||!box.querySelector('[data-message]'))return;
            if(fresh===false){box.querySelector('[data-result]').textContent=t('Le message n’a pas pu être mis à jour : rien n’a été envoyé. Vérifiez le texte, puis réessayez.','The message could not be updated: nothing was sent. Check the text, then try again.');return;}
            box.querySelector('[data-result]').textContent='';
            if(busy)return;
          }
          var email=box.querySelector('[data-email]').checked, wa=box.querySelector('[data-wa]').checked;
          var status=box.querySelector('[data-result]');
          if(!email&&!wa){status.textContent=t('Choisissez au moins un canal.','Select at least one channel.');return;}
          var number=box.querySelector('[data-phone]').value;
          if(wa&&!/^\+?[1-9][\d\s().-]{7,20}$/.test(number)){status.textContent=t('Indiquez le numéro WhatsApp avec son indicatif (+33…).','Enter the WhatsApp number including country code (+33…).');return;}
          var message=box.querySelector('[data-message]').value.trim();
          if(!message){status.textContent=t('Ajoutez un message.','Enter a message.');return;}
          var attach=!!p.pdf;
          var cc=email?box.querySelector('[data-cc]').value.trim():'';
          if(cc&&!/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(cc)){status.textContent=t('Adresse en copie invalide.','The copy address is not valid.');return;}
          if(cc&&cc.toLowerCase()===String(p.email||'').toLowerCase()){status.textContent=t('L’adresse en copie est déjà le destinataire principal.','The copy address is already the main recipient.');return;}
          // Reserve a window during the user gesture; asynchronous requests otherwise trigger popup blockers.
          // On a phone the PDF goes through the share menu (a tap of its own, on the result), so no chat is opened here.
          var file=pdfFile, share=wa&&canShare(file);
          var popup=wa&&!share?window.open('about:blank','_blank'):null;
          if(popup)popup.opener=null;
          busy=true;
          var outcomes=[];
          box.innerHTML='<div data-outcome tabindex="-1" role="status" aria-live="polite" style="padding:18px;border-radius:12px;background:#eef3ff;color:#172033"><h3>'+t('Envoi en cours…','Sending…')+'</h3><p>'+t('Veuillez patienter. Ne renvoyez pas la demande.','Please wait. Do not send the request again.')+'</p></div>';
          dialog.querySelector('[data-close]').disabled=true;
          function draw(done) {
            var failed=outcomes.some(function(x){return x.kind==='error';});
            var pending=outcomes.some(function(x){return x.kind==='pending';});
            box.innerHTML='<div data-outcome tabindex="-1" role="'+(failed?'alert':'status')+'" aria-live="polite" style="padding:18px;border-radius:12px;background:'+(failed?'#fff0ee':pending?'#fff8df':'#edf9f0')+';color:#172033"><h3>'+escape(!done?t('Envoi en cours…','Sending…'):failed?t('La relance nécessite votre attention','Reminder needs your attention'):pending?t('WhatsApp : envoi à terminer','WhatsApp: finish sending'):t('Envoi terminé','Sending completed'))+'</h3>'+outcomes.map(function(x){return '<p><strong>'+escape(x.title)+'</strong><br>'+escape(x.message)+(x.share?'<br><button type="button" class="btn main" data-share style="margin-top:10px">'+t('Envoyer le PDF (WhatsApp, SMS…)','Send the PDF (WhatsApp, text…)')+'</button><span data-share-out role="status" style="display:block;margin-top:8px"></span>':'')+(x.url?'<br><a href="'+escape(x.url)+'" target="_blank" rel="noopener">'+t('Ouvrir WhatsApp et envoyer','Open WhatsApp and send')+'</a>':'')+'</p>';}).join('')+'</div>';
            var button=box.querySelector('[data-share]');
            if(button)button.onclick=function(){
              var say=function(v){box.querySelector('[data-share-out]').textContent=v;};
              // Both calls start inside the tap: browsers refuse them later.
              try{if(navigator.clipboard)navigator.clipboard.writeText(message).catch(function(){});}catch(_){}
              navigator.share({files:[file],text:message}).then(function(){say(t('PDF remis à l’application choisie. Vérifiez qu’il est bien parti : DZOFT ne peut pas le savoir.','PDF handed to the app you chose. Check that it was sent: DZOFT cannot know.'));},
                function(err){say(err&&err.name==='AbortError'?t('Partage annulé. Rien n’a été envoyé.','Sharing cancelled. Nothing was sent.'):t('Le partage n’a pas marché sur ce téléphone. Rien n’a été envoyé.','Sharing did not work on this phone. Nothing was sent.'));});
            };
            dialog.scrollTop=0;box.querySelector('[data-outcome]').focus();
          }
          async function deliver(action, values) {
            var timer;
            try { return await Promise.race([call(action,values),new Promise(function(_,reject){timer=setTimeout(function(){reject(new Error('delivery-unknown'));},45000);})]); }
            finally {clearTimeout(timer);}
          }
          function failure(e) {return e.message==='pdf-not-ready'?t('Le PDF n’a pas pu être lu ici : rien n’a été préparé. Fermez la fenêtre, puis réessayez.','The PDF could not be read here: nothing was prepared. Close the window, then try again.'):e.message==='delivery-unknown'?t('Délai dépassé : le résultat de l’envoi est inconnu. Vérifiez l’historique avant toute nouvelle tentative.','Timed out: the sending result is unknown. Check the reminder history before trying again.'):errorText(e.message);}
          try {
            if(email){try {
              var sent=await deliver('email',Object.assign({message:message,attach_pdf:attach},cc?{cc:cc}:{}));
              if(!sent || sent.ok!==true)throw new Error('unconfirmed');
              outcomes.push({kind:sent.warning?'error':'success',title:t('✓ E-mail envoyé au service de messagerie','✓ Email submitted successfully'),message:t('Destinataire : ','Recipient: ')+p.email+(cc?t(' · copie : ',' · copy: ')+cc:'')+' · '+new Date().toLocaleString(en()?'en-GB':'fr-FR')+'\n'+t('L’envoi a été accepté par Brevo. La réception dans la boîte du client n’est pas encore confirmée.','Brevo accepted the email. Delivery to the client’s inbox is not yet confirmed.')+(sent.warning?'\n'+t('Le journal n’a pas pu être mis à jour. Ne renvoyez pas cet e-mail.','The activity log could not be updated. Do not resend this email.'):'')});
            }catch(e){outcomes.push({kind:'error',title:t('E-mail : envoi non confirmé','Email: sending not confirmed'),message:failure(e)});}draw(false);}
            if(wa){try {
              // The message says « en pièce jointe »: without the PDF, nothing is prepared.
              if(p.pdf&&!file){try{file=await pdfReady;}catch(_){throw new Error('pdf-not-ready');}}
              var prepared=await deliver('whatsapp',{message:message,phone:number});
              if(!prepared || !prepared.ok || !/^https:\/\/wa\.me\//.test(prepared.url||''))throw new Error('unconfirmed');
              if(share)outcomes.push({kind:'pending',share:true,title:t('WhatsApp ou SMS : à vous d’envoyer','WhatsApp or text: your turn to send'),message:t('Touchez le bouton, choisissez l’application puis le client. Le message est aussi copié : collez-le s’il n’apparaît pas avec le PDF.','Tap the button, choose the app, then the client. The message is copied too: paste it if it does not appear with the PDF.')});
              else {
                if(file)savePdf(file);
                if(popup&&!popup.closed)popup.location.href=prepared.url;
                outcomes.push({kind:'pending',title:t('WhatsApp : votre validation est nécessaire','WhatsApp: your confirmation is needed'),message:(file?t('Le PDF est dans vos téléchargements : ajoutez-le dans la discussion. ','The PDF is in your downloads: add it to the chat. '):'')+t('Le message est préparé. Appuyez sur Envoyer dans WhatsApp. Le site ne peut pas confirmer son envoi ou sa réception.','The message is prepared. Tap Send in WhatsApp. This site cannot confirm sending or delivery.'),url:prepared.url});
              }
            }catch(e){if(popup&&!popup.closed)popup.close();outcomes.push({kind:'error',title:t('WhatsApp : préparation non confirmée','WhatsApp: preparation not confirmed'),message:failure(e)});}}
          } finally {
            busy=false;draw(true);dialog.querySelector('[data-close]').disabled=false;
            // The project page and the dashboard reread the reminder history (« Dernière relance », « À faire », « Fil du projet »).
            try{document.dispatchEvent(new CustomEvent('dzoft:reminder-sent',{detail:{quote:quoteId}}));}catch(_){}
            dialog.querySelector('[data-close]').textContent=t('Terminer','Done');
          }
          // Keep the result visible until dismissed; never retry a successful channel automatically.

        };
        return true;
      } catch(e){if(turn!==previewTurn)return true;box.textContent=errorText(e.message);var link=document.createElement('a');link.href='suivi.html?q='+encodeURIComponent(quoteId);link.textContent=t('Ouvrir la fiche projet et les factures','Open project and invoices');box.appendChild(document.createElement('br'));box.appendChild(link);return false;}
    }
    function reload(){var mine=pendingPreview=load().then(function(ok){if(pendingPreview===mine)pendingPreview=null;return ok;});return mine;}
    await load();
  }};
})();
