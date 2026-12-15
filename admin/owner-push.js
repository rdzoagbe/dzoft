/* DZOFT admin · « Notifications » in Paramètres (15 Dec 2026, Roland's request).
   Turns notifications on or off for THIS phone or computer: the admin app (service worker sw.js) receives a Web Push when a
   client writes, signs, validates a step, reports a payment, signs or refuses an extra, sends a file or a review, and when
   a new quote request arrives. The lock screen shows what happened and the client's first name (Roland's choice).
   The key pair is created and kept on the server (Edge function owner-push); nothing secret is in this page.
   On iPhone, notifications only work in the app installed on the home screen (iOS 16.4 or later). */
(function(){
'use strict';
var box=document.getElementById('owner-push');
if(!box)return;
var en=function(){return document.documentElement.lang==='en';};
var tr=function(fr,english){return en()?english:fr;};
var busy=false,note='';
var supported=function(){return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;};
var iphone=function(){return /iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);};
var installed=function(){return (window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;};
var device=function(){var u=navigator.userAgent;return iphone()?'iPhone / iPad':/Android/.test(u)?'Android':'Ordinateur';};
function keyBytes(b64){var pad='='.repeat((4-b64.length%4)%4),raw=atob((b64+pad).replace(/-/g,'+').replace(/_/g,'/')),out=new Uint8Array(raw.length);
 for(var i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;}
function call(body){return window.RDsb.fn('owner-push',body);}
function current(){
 if(!supported())return Promise.resolve(null);
 return navigator.serviceWorker.getRegistration().then(function(r){return r?r.pushManager.getSubscription():null;}).catch(function(){return null;});
}
function render(){
 if(!supported()){
  box.innerHTML='<p class="settings-body-help">'+(iphone()&&!installed()?
   tr('Sur iPhone, les notifications ne marchent que dans l’app installée : dans Safari, touchez Partager › « Sur l’écran d’accueil », ouvrez l’app DZOFT depuis l’écran d’accueil, puis revenez ici.',
      'On iPhone, notifications only work in the installed app: in Safari, tap Share › “Add to Home Screen”, open the DZOFT app from the home screen, then come back here.'):
   tr('Ce navigateur ne permet pas les notifications. Essayez Chrome, Edge, Firefox ou l’app installée.','This browser does not support notifications. Try Chrome, Edge, Firefox or the installed app.'))+'</p>';
  return Promise.resolve();
 }
 return current().then(function(sub){
  var blocked=Notification.permission==='denied',h='';
  h+='<p class="settings-body-help">'+tr('Une notification quand un client vous écrit, signe un devis ou un supplément, valide une étape, annonce un paiement, envoie un fichier ou un avis, et pour chaque nouvelle demande de devis. L’écran verrouillé montre ce qui s’est passé et le prénom du client, jamais le texte d’un message ni un montant.',
   'A notification when a client writes, signs a quote or an extra, approves a step, reports a payment, sends a file or a review, and for each new quote request. The lock screen shows what happened and the client’s first name, never a message text or an amount.')+'</p>';
  if(blocked)h+='<p class="push-state push-off" role="status">'+tr('Bloquées pour ce site dans les réglages du navigateur. Autorisez les notifications pour « rdzoagbe.github.io », puis revenez ici.','Blocked for this site in the browser settings. Allow notifications for “rdzoagbe.github.io”, then come back here.')+'</p>';
  else if(sub)h+='<p class="push-state push-on" role="status">✓ '+tr('Activées sur cet appareil','On for this device')+' ('+device()+').</p>'+
   '<div class="acts"><button class="btn line" type="button" data-push-test'+(busy?' disabled':'')+'>'+tr('Envoyer un test','Send a test')+'</button>'+
   '<button class="btn ghost" type="button" data-push-off'+(busy?' disabled':'')+'>'+tr('Désactiver sur cet appareil','Turn off for this device')+'</button></div>';
  else h+='<p class="push-state push-off" role="status">'+tr('Désactivées sur cet appareil.','Off for this device.')+'</p>'+
   '<div class="acts"><button class="btn main" type="button" data-push-on'+(busy?' disabled':'')+'>'+tr('Activer les notifications','Turn on notifications')+'</button></div>'+
   (iphone()&&!installed()?'<p class="settings-body-help">'+tr('Sur iPhone, ouvrez d’abord l’app installée sur l’écran d’accueil.','On iPhone, first open the app installed on the home screen.')+'</p>':'');
  if(note)h+='<p class="settings-body-help" role="status">'+note+'</p>';
  box.innerHTML=h;
 });
}
function fail(e){
 var m=String(e&&e.message||e||'');
 note=/second_factor/.test(m)?tr('Reconnectez-vous avec votre code de sécurité, puis réessayez.','Sign in again with your security code, then try again.'):
  tr('Ça n’a pas marché. Vérifiez la connexion et réessayez.','That did not work. Check the connection and try again.');
}
function done(){busy=false;render();}
box.addEventListener('click',function(e){
 if(busy)return;
 if(e.target.closest('[data-push-on]')){
  busy=true;note='';render();
  // The permission question comes first, straight from the tap (required on iPhone).
  Notification.requestPermission().then(function(p){
   if(p!=='granted'){note=tr('Notifications non autorisées sur cet appareil.','Notifications were not allowed on this device.');return;}
   return Promise.all([call({action:'key'}),navigator.serviceWorker.ready]).then(function(r){
    var key=r[0]&&r[0].public_key;if(!key)throw new Error('no key');
    return r[1].pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(key)});
   }).then(function(sub){return call({action:'subscribe',subscription:sub.toJSON(),device:device()});})
   .then(function(){note=tr('C’est fait. Touchez « Envoyer un test » pour vérifier.','Done. Tap “Send a test” to check.');});
  }).catch(fail).then(done);
  return;
 }
 if(e.target.closest('[data-push-test]')){
  busy=true;note='';render();
  call({action:'test'}).then(function(r){note=r&&r.ok?tr('Test envoyé : la notification doit arriver dans quelques secondes.','Test sent: the notification should arrive in a few seconds.'):
   tr('Le test n’a pas pu partir. Désactivez puis réactivez sur cet appareil.','The test could not be sent. Turn notifications off and on again on this device.');}).catch(fail).then(done);
  return;
 }
 if(e.target.closest('[data-push-off]')){
  busy=true;note='';render();
  current().then(function(sub){
   if(!sub)return;
   var endpoint=sub.endpoint;
   return sub.unsubscribe().then(function(){return call({action:'unsubscribe',subscription:{endpoint:endpoint}});});
  }).then(function(){note=tr('Désactivées sur cet appareil. Vos autres appareils les reçoivent toujours.','Turned off for this device. Your other devices still get them.');}).catch(fail).then(done);
 }
});
document.addEventListener('dzoft:locale-change',render);
window.DzoftOwnerPush={render:render};
render();
})();
