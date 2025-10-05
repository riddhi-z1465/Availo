const STATIC_CACHE='availo-static-v11';
const DYNAMIC_CACHE='availo-dynamic-v11';
// Use relative asset keys so the worker works under subpaths (e.g., GitHub Pages project sites)
const ASSETS=[
  './',
  './index.html',
  './profile.html',
  './settings.html',
  './help.html',
  './find.html',
  './owner-dashboard.html',
  './signin.html',
  './offline.html',
  './styles.css',
  './js/app.js',
  './js/auth.js',
  './js/dsa.js',
  './js/firebase.js',
  './js/config.js',
  './assets/logo.svg',
  './assets/hero-vehicles-map.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png'
];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(STATIC_CACHE).then(c=>c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate',e=>{
  e.waitUntil((async ()=>{
    // Clean old caches
    const keys = await caches.keys();
    await Promise.all(keys.filter(k=>![STATIC_CACHE,DYNAMIC_CACHE].includes(k)).map(k=>caches.delete(k)));
    // Turn on navigation preload (faster HTML response on refresh)
    try{ if(self.registration.navigationPreload) await self.registration.navigationPreload.enable(); }catch(_){ }
  })());
  self.clients.claim();
});

// Helper: cache-first for static, network-first for others with offline fallback
self.addEventListener('fetch',e=>{
  const url = new URL(e.request.url);
  if(e.request.method !== 'GET'){
    return; // Let non-GET pass through; we handle background sync for bookings separately
  }
  // Normalize pathname against the SW scope and origin, producing a './...' key
  const scopePath = new URL(self.registration.scope).pathname; // e.g., '/repo/'
  const key = url.origin === self.location.origin
    ? ('./' + url.pathname.replace(scopePath,'').replace(/^$/,'index.html'))
    : null;
  const isHTML = e.request.destination === 'document' || (e.request.headers.get('accept')||'').includes('text/html');

  // HTML: network with short timeout; fallback to cached for instant paint; update cache in background
  if(isHTML){
    e.respondWith((async ()=>{
      const timeoutMs = 3000;
      const cache = await caches.open(STATIC_CACHE);
      const cached = await caches.match(e.request);
      const preload = e.preloadResponse ? (await e.preloadResponse) : null;
      const networkPromise = (async ()=>{
        try{
          const res = await fetch(e.request);
          cache.put(e.request, res.clone()).catch(()=>{});
          return res;
        }catch(err){
          if(cached) return cached;
          throw err;
        }
      })();
      // If we have a preloaded response, use it immediately
      if(preload){ cache.put(e.request, preload.clone()).catch(()=>{}); return preload; }
      // Race network with timeout, fallback to cache
      const timer = new Promise((resolve)=> setTimeout(()=> resolve(cached || fetch(e.request).catch(()=>null)), timeoutMs));
      const first = await Promise.race([networkPromise, timer]);
      return first || cached || caches.match('./offline.html');
    })());
    return;
  }

  // Cache-first for known static assets ONLY when there is no querystring.
  // This ensures versioned URLs like styles.css?v=2 bypass stale cache.
  if(!url.search && key && ASSETS.includes('./' + key.replace(/^\.\//,''))){
    e.respondWith(caches.match(e.request).then(r=> r || fetch(e.request).then(res=>{
      const copy = res.clone(); caches.open(STATIC_CACHE).then(c=>c.put(e.request, copy)); return res;
    })).catch(()=>caches.match('./offline.html')));
    return;
  }

  // Network-first for other requests with offline fallback
  e.respondWith(fetch(e.request).then(res=>{
    const copy = res.clone(); caches.open(DYNAMIC_CACHE).then(c=>c.put(e.request, copy)); return res;
  }).catch(()=>caches.match(e.request).then(r=> r || caches.match('./offline.html'))));
});

// Background sync for pending bookings using IndexedDB
const DB_NAME='availo-db';
const STORE_BOOKINGS='pendingBookings';
const STORE_VEHICLES='lastVehicles';

function idb(){
  return new Promise((resolve,reject)=>{
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = ()=>{
      const db = req.result;
      if(!db.objectStoreNames.contains(STORE_BOOKINGS)) db.createObjectStore(STORE_BOOKINGS, {keyPath:'id'});
      if(!db.objectStoreNames.contains(STORE_VEHICLES)) db.createObjectStore(STORE_VEHICLES, {keyPath:'id'});
    };
    req.onsuccess = ()=>resolve(req.result);
    req.onerror = ()=>reject(req.error);
  });
}

async function savePendingBooking(bk){
  const db = await idb();
  const tx = db.transaction(STORE_BOOKINGS, 'readwrite');
  tx.objectStore(STORE_BOOKINGS).put(bk);
  await tx.complete;
}

async function saveLastVehicles(list){
  const db = await idb();
  const tx = db.transaction(STORE_VEHICLES, 'readwrite');
  for(const v of list){ tx.objectStore(STORE_VEHICLES).put(v); }
  await tx.complete;
}

// Listen for messages from pages to cache last vehicles or queue bookings
self.addEventListener('message', (event)=>{
  const {type, payload} = event.data || {};
  if(type==='SAVE_LAST_VEHICLES') saveLastVehicles(payload||[]);
  if(type==='QUEUE_BOOKING'){
    const id = 'bk-'+Date.now();
    savePendingBooking({id, payload});
    self.registration.sync?.register('sync-bookings');
  }
  if(type==='SKIP_WAITING'){
    self.skipWaiting();
  }
});

self.addEventListener('sync', async (event)=>{
  if(event.tag==='sync-bookings'){
    event.waitUntil((async ()=>{
      const db = await idb();
      const tx = db.transaction(STORE_BOOKINGS, 'readwrite');
      const store = tx.objectStore(STORE_BOOKINGS);
      const all = await new Promise(res=>{ const req = store.getAll(); req.onsuccess=()=>res(req.result||[]); });
      for(const item of all){
        try{
          // Send to API/backend here (placeholder)
          // await fetch('/api/book', {method:'POST', body:JSON.stringify(item.payload)});
          store.delete(item.id);
        }catch(_){ /* keep for next sync */ }
      }
      await tx.complete;
    })());
  }
});

self.addEventListener('push', e=>{
  const data = e.data ? e.data.json() : {title:'Availo', body:'New notification'};
  e.waitUntil(self.registration.showNotification(data.title||'Availo', { body: data.body||'', icon:'./assets/logo.svg'}));
});
