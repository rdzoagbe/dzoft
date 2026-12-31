/* DZOFT Admin PWA: update-aware, privacy-preserving, network-first.
   Never cache Supabase responses, sessions, private HTML or client data.
   Cache only the small static OFFLINE notice for connectivity failures. */
var CACHE = 'dzoft-admin-offline-v20261231-all-pages';
var OFFLINE = 'offline.html';

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return c.add(new Request(OFFLINE,{cache:'reload'}));
  }).then(function(){return self.skipWaiting();}));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){
      return k.indexOf('dzoft-admin-')===0 && k!==CACHE;
    }).map(function(k){return caches.delete(k);}));
  }).then(function(){return self.clients.claim();}));
});
self.addEventListener('fetch', function(e){
  if(e.request.method!=='GET')return;
  var url=new URL(e.request.url);
  if(url.origin!==self.location.origin)return; // Supabase/private APIs untouched.
  var isNavigate=e.request.mode==='navigate';
  var isAppAsset=/\.(?:js|css|html|webmanifest)$/.test(url.pathname);
  if(!isNavigate&&!isAppAsset)return;
  // Bypass browser disk cache on both installed PWA and laptop Chrome.
  // Do NOT persist HTML or runtime data in a Cache Storage cache.
  e.respondWith(fetch(new Request(e.request,{cache:'no-store'})).catch(function(err){
    if(!isNavigate)throw err;
    return caches.match(OFFLINE).then(function(fallback){
      if(fallback)return fallback;
      throw err;
    });
  }));
});

/* Notifications (owner-push, 15 Dec 2026): show what the server sent, open the right page when tapped.
   Nothing is stored; the text comes only from DZOFT's own function. */
self.addEventListener('push', function(e){
  var d={};
  try{d=e.data?e.data.json():{};}catch(_){d={};}
  var title=String(d.title||'DZOFT').slice(0,90);
  e.waitUntil(self.registration.showNotification(title,{
    body:String(d.body||'').slice(0,180),
    tag:String(d.tag||'dzoft').slice(0,80),
    renotify:true,
    icon:'icons/admin-192.png',
    badge:'icons/admin-192.png',
    data:{url:typeof d.url==='string'&&d.url.indexOf(self.registration.scope)===0?d.url:self.registration.scope+'index.html'}
  }));
});
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var url=(e.notification.data&&e.notification.data.url)||self.registration.scope+'index.html';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(list){
    for(var i=0;i<list.length;i++){var c=list[i];if(c.url.indexOf(self.registration.scope)===0&&'focus' in c){return c.navigate(url).then(function(w){return (w||c).focus();}).catch(function(){return c.focus();});}}
    return self.clients.openWindow(url);
  }));
});
