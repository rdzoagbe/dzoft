/* DZOFT admin · « Installer l’app » in Paramètres (22 Dec 2026).
   The browser's own install offer is never cancelled: it is only kept so that the button here can open it again.
   When the browser makes no offer (app already installed, offer refused, browser without it), the steps of the browser menu
   are shown instead, so installing never depends on a button that may not appear. Nothing is saved or sent. */
(function(){
'use strict';
var box=document.getElementById('install-app');
if(!box)return;
var ask=null,done=false;
var tr=function(fr,english){return document.documentElement.lang==='en'?english:fr;};
var ua=navigator.userAgent;
var standalone=window.matchMedia?matchMedia('(display-mode: standalone)'):null;
function installed(){return !!(standalone&&standalone.matches)||navigator.standalone===true;}
function steps(){
 if(/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))
  return tr('Dans Safari : touchez Partager, puis « Sur l’écran d’accueil ».','In Safari: tap Share, then “Add to Home Screen”.');
 if(/SamsungBrowser/.test(ua))
  return tr('Dans Samsung Internet : ouvrez le menu ☰ en bas, touchez « Ajouter la page à », puis « Écran d’accueil ».','In Samsung Internet: open the ☰ menu at the bottom, tap “Add page to”, then “Home screen”.');
 if(/Android/.test(ua))
  return tr('Dans Chrome : ouvrez le menu ⋮ en haut à droite, touchez « Ajouter à l’écran d’accueil », puis « Installer ».','In Chrome: open the ⋮ menu at the top right, tap “Add to home screen”, then “Install”.');
 return tr('Dans Chrome ou Edge sur ordinateur : cliquez sur l’icône d’installation à droite de la barre d’adresse.','In Chrome or Edge on a computer: click the install icon at the right of the address bar.');
}
function render(){
 var h;
 if(installed())h='<p class="push-state push-on" role="status">✓ '+tr('Vous êtes dans l’app installée.','You are in the installed app.')+'</p>';
 else if(done)h='<p class="push-state push-on" role="status">✓ '+tr('App installée. Ouvrez-la depuis l’écran d’accueil.','App installed. Open it from the home screen.')+'</p>';
 else h=(ask?'<div class="acts"><button class="btn main" type="button" data-install>'+tr('Installer l’app','Install the app')+'</button></div>':'')+
  '<p class="settings-body-help" style="margin-top:12px">'+(ask?tr('Le bouton ne marche pas ? ','The button does not work? '):'')+steps()+'</p>'+
  '<p class="settings-body-help">'+tr('Une ancienne icône DZOFT est encore sur l’appareil ? Désinstallez-la d’abord : elle vient de l’ancienne adresse du site.','Is an old DZOFT icon still on the device? Uninstall it first: it comes from the site’s old address.')+'</p>';
 box.innerHTML=h;
 var label=document.getElementById('install-app-label');
 if(label)label.innerHTML='<strong>'+tr('Installer l’app','Install the app')+'</strong><small>'+tr('DZOFT Admin sur l’écran d’accueil','DZOFT Admin on the home screen')+'</small>';
}
// No preventDefault(): the browser stays free to show its own offer.
window.addEventListener('beforeinstallprompt',function(e){ask=e;done=false;render();});
window.addEventListener('appinstalled',function(){ask=null;done=true;render();});
box.addEventListener('click',function(e){
 if(!ask||!e.target.closest('[data-install]'))return;
 var offer=ask;ask=null; // an offer can be opened only once
 Promise.resolve().then(function(){return offer.prompt();}).then(function(){return offer.userChoice;}).catch(function(){}).then(render);
});
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
render();
})();
