import { haversineKm, nearestVehicles, suggestAlternateSlot } from './dsa.js';
import { firebaseEnabled, fetchVehicles, createBooking, subscribeVehicleUpdates, requestNotificationPermission, onAuthState, signOut, subscribeUserNotifications } from './firebase.js';
import { GOOGLE_MAPS_API_KEY, FORCE_LEAFLET } from './config.js';

let map, markersLayer; // Leaflet vehicle markers
let myLocLayer; // Leaflet current location layer
let gMarkers = []; // Google Maps
let useGmaps = false;
let vehicles = [];
let selectedVehicle = null;
let currentRole = 'user';
let currentUid = null;
let myLocMarker = null;
let mapReady = false;
let mapReadyResolvers = [];
function waitForMap() { return mapReady ? Promise.resolve() : new Promise(r => mapReadyResolvers.push(r)); }

const statsParallax = document.getElementById('stats-parallax');
if (statsParallax) {
  const maxShift = 12; // px
  const onScroll2 = () => {
    const rect = statsParallax.getBoundingClientRect();
    const vh = Math.max(document.documentElement.clientHeight, window.innerHeight || 0);
    const mid = rect.top + rect.height / 2;
    const progress = 1 - Math.min(Math.max(mid / vh, 0), 1);
    const y = Math.round((progress - 0.5) * 2 * maxShift) / 1;
    statsParallax.style.transform = `translate3d(0, ${y}px, 0)`;
  };
  onScroll2();
  window.addEventListener('scroll', onScroll2, { passive: true });
}

// Loading screen handling: hide as soon as DOM is interactive
document.addEventListener('DOMContentLoaded', () => {
  const l = document.getElementById('loader');
  if (!l) return;
  // Soft fade after a short delay so first paint is smooth
  setTimeout(() => { try { l.classList.add('hidden'); } catch(_){} }, 2000);
  // Hard fallback to remove from layout in case transitions stall
  setTimeout(() => { try { l.style.display = 'none'; } catch(_){} }, 2000);
});

// Footer year (guard if element not present)
document.addEventListener('DOMContentLoaded', () => {
  const y = document.getElementById('year');
  if (y) y.textContent = String(new Date().getFullYear());
});

// Navbar role switching (optional dynamic nav)
const roleUserBtn = document.getElementById('role-user');
const roleOwnerBtn = document.getElementById('role-owner');
const navLinks = document.getElementById('nav-links');
const dynamicNav = navLinks?.dataset?.dynamic === '1';
function renderNavByRole() {
  if (!dynamicNav) return; // keep static nav on landing
  navLinks.innerHTML = '';
  // Passenger (User) menu
  const userMenu = [
    ['#home', 'Home'],
    ['./find.html', 'Find Vehicle'],
    ['./my-bookings.html', 'My Bookings'],
    ['./wallet.html', 'Payments / Wallet'],
    ['./notifications.html', 'Notifications'],
    ['./rewards.html', 'Rewards / Offers']
  ];
  // Owner menu
  const ownerMenu = [
    ['./owner-dashboard.html', 'Dashboard'],
    ['./owner-dashboard.html#vehicles', 'My Vehicles'],
    ['./owner-dashboard.html#bookings', 'Bookings'],
    ['./owner-dashboard.html#earnings', 'Earnings / Transactions'],
    ['./owner-dashboard.html#notifications', 'Notifications'],
    ['./owner-dashboard.html#analytics', 'Analytics / Reports']
  ];
  const links = currentRole === 'owner' ? ownerMenu : userMenu;
  for (const [href, text] of links) {
    const li = document.createElement('li');
    const a = document.createElement('a'); a.href = href; a.textContent = text; li.appendChild(a); navLinks.appendChild(li);
  }
}
roleUserBtn?.addEventListener('click', () => { currentRole = 'user'; roleUserBtn.classList.add('active'); roleOwnerBtn.classList.remove('active'); renderNavByRole(); });
roleOwnerBtn?.addEventListener('click', () => { currentRole = 'owner'; roleOwnerBtn.classList.add('active'); roleUserBtn.classList.remove('active'); renderNavByRole(); });
renderNavByRole();

// Hamburger toggle for mobile
document.getElementById('nav-toggle')?.addEventListener('click', () => {
  navLinks.classList.toggle('show');
});
navLinks.addEventListener('click', (e) => {
  if (e.target.tagName === 'A') navLinks.classList.remove('show');
});

// Auth button
const authBtn = document.getElementById('auth-btn');
authBtn.addEventListener('click', async () => {
  if (authBtn.dataset.mode === 'profile') {
    window.location.href = './profile.html';
    return;
  }
  window.location.href = './signin.html';
});

// Reflect auth state in navbar
let notifUnsub = null;
function ensureNotifBadge() {
  const nav = document.getElementById('nav-links');
  if (!nav) return null;
  const link = Array.from(nav.querySelectorAll('a')).find(a => /notifications\.html/.test(a.getAttribute('href')));
  if (!link) return null;
  let b = link.querySelector('.notif-badge');
  if (!b) {
    b = document.createElement('span');
    b.className = 'notif-badge';
    b.style.cssText = 'display:none;margin-left:6px;background:#ff3b30;color:#fff;border-radius:10px;padding:0 6px;font-size:11px;font-weight:700;line-height:16px;min-width:16px;text-align:center;';
    link.appendChild(b);
  }
  return b;
}

onAuthState(async (user) => {
  if (user) {
    currentUid = user.uid;
    // Show profile with name/email when authenticated
    const label = user.displayName || user.email || 'Profile';
    authBtn.textContent = label;
    authBtn.dataset.mode = 'profile';
    // Populate Google avatar (prefer Google photoURL, else fallback to initials) and show it
    try {
      const wrap = document.getElementById('nav-profile-wrap');
      const img = document.querySelector('#nav-profile-btn img');
      if (wrap && img) {
        const fallback = (user.displayName || user.email || 'A').split(' ').map(s => s[0]).slice(0, 2).join('');
        const fallbackUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(fallback)}&background=111318&color=f5f7fa`;
        img.src = user.photoURL || fallbackUrl;
        wrap.style.display = 'inline-flex';
      }
    } catch (_) { }
    if (await requestNotificationPermission()) {
      console.log('[Availo] Notifications permitted');
    }
    // Notifications badge subscription
    try { if (notifUnsub) { notifUnsub(); notifUnsub = null; } } catch(_) {}
    const badge = ensureNotifBadge();
    try {
      notifUnsub = subscribeUserNotifications(currentUid, (list) => {
        const unread = list.filter(n => !n.isRead).length;
        if (badge) {
          if (unread > 0) { badge.style.display = 'inline-block'; badge.textContent = String(unread); }
          else { badge.style.display = 'none'; badge.textContent = ''; }
        }
      });
    } catch (_) { }
  } else {
    // Fallback to sign in
    authBtn.textContent = 'Sign In';
    delete authBtn.dataset.mode;
    // Hide avatar and clear src; close menu
    try {
      const wrap = document.getElementById('nav-profile-wrap');
      const img = document.querySelector('#nav-profile-btn img');
      const menu = document.getElementById('nav-profile-menu');
      if (img) { img.removeAttribute('src'); }
      if (wrap) { wrap.style.display = 'none'; }
      if (menu) { menu.classList.remove('show'); menu.setAttribute('aria-hidden', 'true'); }
    } catch (_) { }
    try { if (notifUnsub) { notifUnsub(); notifUnsub = null; } } catch(_) {}
    // Hide badge if present
    const nav = document.getElementById('nav-links');
    const link = nav ? Array.from(nav.querySelectorAll('a')).find(a => /notifications\.html/.test(a.getAttribute('href'))) : null;
    const b = link?.querySelector?.('.notif-badge');
    if (b) { b.style.display = 'none'; b.textContent = ''; }
  }
});

// Profile dropdown (index navbar)
const navProfileWrap = document.getElementById('nav-profile-wrap');
const navProfileBtn = document.getElementById('nav-profile-btn');
const navProfileMenu = document.getElementById('nav-profile-menu');
const navLogoutBtn = document.getElementById('nav-logout');

function closeProfileMenu() {
  if (!navProfileMenu) return;
  navProfileMenu.classList.remove('show');
  navProfileBtn?.setAttribute('aria-expanded', 'false');
  navProfileMenu?.setAttribute('aria-hidden', 'true');
}
function toggleProfileMenu() {
  if (!navProfileMenu) return;
  const willShow = !navProfileMenu.classList.contains('show');
  navProfileMenu.classList.toggle('show', willShow);
  navProfileBtn?.setAttribute('aria-expanded', String(willShow));
  navProfileMenu?.setAttribute('aria-hidden', String(!willShow));
}
navProfileBtn?.addEventListener('click', (e) => { e.stopPropagation(); toggleProfileMenu(); });
document.addEventListener('click', (e) => { if (navProfileWrap && !navProfileWrap.contains(e.target)) { closeProfileMenu(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeProfileMenu(); });
navLogoutBtn?.addEventListener('click', async () => {
  try { await signOut(); } catch (_) { }
  window.location.href = './signin.html';
});

// Map
function loadGoogleMaps(key) {
  return new Promise((resolve, reject) => {
    if (window.google && window.google.maps) return resolve();
    const s = document.createElement('script');
    // Load marker library for AdvancedMarkerElement
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&libraries=marker&v=weekly`;
    s.async = true; s.defer = true; s.onload = () => resolve(); s.onerror = reject; document.head.appendChild(s);
  });
}

async function initMap() {
  if (!FORCE_LEAFLET && GOOGLE_MAPS_API_KEY) {
    try {
      await loadGoogleMaps(GOOGLE_MAPS_API_KEY);
      useGmaps = true;
      map = new google.maps.Map(document.getElementById('map'), {
        center: { lat: 19.076, lng: 72.878 },
        zoom: 12,
        mapTypeId: 'roadmap',
        backgroundColor: '#0b0b0d'
      });
      // If map fails to render (no idle within 2s), fallback to Leaflet
      await new Promise((resolve) => {
        let done = false; const t = setTimeout(() => { if (!done) { resolve(false); } }, 2000);
        google.maps.event.addListenerOnce(map, 'idle', () => { done = true; clearTimeout(t); resolve(true); });
      }).then(ok => { if (!ok) { useGmaps = false; } });
    } catch (_) { useGmaps = false; }
  }
  if (FORCE_LEAFLET || !useGmaps) {
    map = L.map('map', { zoomControl: true }).setView([19.076, 72.878], 12);
    addLeafletTiles();
    markersLayer = L.layerGroup().addTo(map);
    myLocLayer = L.layerGroup().addTo(map);
    // Ensure Leaflet recalculates size once DOM is fully painted
    setTimeout(() => { try { map.invalidateSize(false); } catch (_) { } }, 150);
    window.addEventListener('resize', () => { try { map.invalidateSize(false); } catch (_) { } });
  }
  mapReady = true; mapReadyResolvers.forEach(r => r()); mapReadyResolvers = [];
}
const hasMapEl = !!document.getElementById('map');
if (hasMapEl) { initMap(); }

// Leaflet tile fallback chain
function addLeafletTiles() {
  const providers = [
    { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', attr: '&copy; OpenStreetMap' },
    { url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', attr: '&copy; OpenStreetMap contributors, HOT' },
    { url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png', attr: '&copy; OpenStreetMap & CARTO' }
  ];
  let i = 0; let layer;
  const tryNext = () => {
    if (layer) { try { map.removeLayer(layer); } catch (_) { } }
    if (i >= providers.length) return;
    const p = providers[i++];
    layer = L.tileLayer(p.url, { maxZoom: 19, attribution: p.attr });
    layer.on('tileerror', () => { tryNext(); });
    let loaded = false; layer.on('load', () => { loaded = true; });
    layer.addTo(map);
    setTimeout(() => { if (!loaded) tryNext(); }, 2000);
  };
  tryNext();
}

function goldIcon() {
  if (!useGmaps) {
    return L.divIcon({
      className: '',
      html: `<div style="background:#d4af37;border:2px solid #b7962f;width:16px;height:16px;border-radius:50%;box-shadow:0 0 0 2px rgba(0,0,0,.4)"></div>`,
      iconSize: [16, 16]
    });
  }
  // Google Maps SVG path marker
  return {
    path: google.maps.SymbolPath.CIRCLE,
    scale: 7,
    fillColor: '#d4af37',
    fillOpacity: 1,
    strokeColor: '#b7962f',
    strokeWeight: 2
  };
}

function renderMarkers(list) {
  if (!mapReady) return; // will be rendered on next actions
  if (useGmaps) {
    gMarkers.forEach(m => m.map = null);
    gMarkers = [];
    list.forEach(v => {
      const el = document.createElement('div');
      el.style.width = '16px'; el.style.height = '16px'; el.style.borderRadius = '50%';
      el.style.background = '#d4af37'; el.style.border = '2px solid #b7962f'; el.style.boxShadow = '0 0 0 2px rgba(0,0,0,.4)';
      const marker = new google.maps.marker.AdvancedMarkerElement({
        position: { lat: v.location.lat, lng: v.location.lng },
        map,
        content: el,
        title: v.title || v.type
      });
      marker.addListener('gmp-click', () => selectVehicle(v));
      gMarkers.push(marker);
    });
    return;
  }
  if (!markersLayer) { markersLayer = L.layerGroup().addTo(map); }
  markersLayer.clearLayers();
  list.forEach(v => {
    const m = L.marker([v.location.lat, v.location.lng], { icon: goldIcon() }).addTo(markersLayer);
    m.bindPopup(`<strong>${v.title || v.type}</strong><br/>${(v.distanceKm || 0).toFixed(2)} km • ₹${v.price}${v.available ? '' : ' (busy)'}`);
    m.on('click', () => selectVehicle(v));
  });
}

function getCenterLatLng() {
  if (useGmaps) { const c = map.getCenter(); return { lat: c.lat(), lng: c.lng() }; }
  const c = map.getCenter(); return { lat: c.lat, lng: c.lng };
}

function centerTo(lat, lng) {
  if (!mapReady) return; // ignore until map is ready
  if (useGmaps) { map.setCenter({ lat, lng }); } else { map.setView([lat, lng], Math.max(map.getZoom(), 13)); }
  // persistent my-location marker
  if (useGmaps) {
    if (myLocMarker) myLocMarker.map = null;
    const el = document.createElement('div');
    el.style.width = '14px'; el.style.height = '14px'; el.style.borderRadius = '50%'; el.style.background = '#00aaff'; el.style.border = '2px solid #fff';
    myLocMarker = new google.maps.marker.AdvancedMarkerElement({ position: { lat, lng }, map, content: el, title: 'You are here' });
  } else {
    if (!myLocLayer) { myLocLayer = L.layerGroup().addTo(map); }
    if (myLocMarker) myLocLayer.removeLayer(myLocMarker);
    myLocMarker = L.circleMarker([lat, lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#00aaff', fillOpacity: 0.9 }).addTo(myLocLayer);
  }
}

function selectVehicle(v) {
  selectedVehicle = v;
  const el = document.getElementById('summary-content');
  const soon = suggestAlternateSlot(v);
  el.innerHTML = `
    <div class="card">
      <h4>${v.title || v.type}</h4>
      <small>${v.type.toUpperCase()} • ₹${v.price}/hr</small>
      <div style="margin-top:6px;color:#9aa3ad">${v.available ? 'Available now' : 'Busy'}</div>
      <div style="margin-top:6px">Distance: ${(v.distanceKm || haversineKm(getCenterLatLng(), v.location)).toFixed(2)} km</div>
    </div>
  `;
  document.getElementById('book-btn').disabled = false;
  document.getElementById('alt-slot').textContent = v.available ? '' : `Alternate slot suggestion: ${soon.toLocaleString()}`;
}

// Fetch and realtime updates
async function loadVehicles() {
  vehicles = await fetchVehicles();
  renderMarkers(vehicles);
}
// Only auto-load on pages that include a map (see bottom for guarded call)

// Search & recommendations
const form = document.getElementById('search-form');
form?.addEventListener('submit', (e) => {
  e.preventDefault();
  const maxKm = Number(document.getElementById('distance-filter').value);
  const type = document.getElementById('type-filter').value;
  const price = document.getElementById('price-filter').value;

  const user = { lat: map.getCenter().lat, lng: map.getCenter().lng };
  let list = nearestVehicles(user, vehicles, maxKm);
  if (type !== 'any') list = list.filter(v => v.type === type);
  if (price === 'low') list.sort((a, b) => a.price - b.price);
  if (price === 'high') list.sort((a, b) => b.price - a.price);

  renderMarkers(list);
  renderRecommendations(list);
});

function renderRecommendations(list) {
  const root = document.getElementById('recommendations');
  if (!root) return;
  root.innerHTML = '';
  list.slice(0, 6).forEach(v => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `<h4>${v.title || v.type}</h4><small>${v.distanceKm?.toFixed(2) || '—'} km • ₹${v.price}</small>`;
    card.addEventListener('click', () => selectVehicle(v));
    root.appendChild(card);
  });
}

// Quick chips
Array.from(document.querySelectorAll('.chip')).forEach(ch => {
  ch.addEventListener('click', () => {
    Array.from(document.querySelectorAll('.chip')).forEach(c => c.classList.remove('active'));
    ch.classList.add('active');
    const user = { lat: map.getCenter().lat, lng: map.getCenter().lng };
    let list = nearestVehicles(user, vehicles, Number(document.getElementById('distance-filter').value));
    const mode = ch.dataset.reco;
    if (mode === 'cheapest') list.sort((a, b) => a.price - b.price);
    if (mode === 'soon') list.sort((a, b) => (a.waitMins || 0) - (b.waitMins || 0));
    renderMarkers(list);
    renderRecommendations(list);
  });
});

// Booking
const bookBtn = document.getElementById('book-btn');
bookBtn?.addEventListener('click', async () => {
  if (!selectedVehicle) return;
  const booking = {
    vehicleId: selectedVehicle.id,
    price: selectedVehicle.price,
    when: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    userId: currentUid || 'guest',
  };
  const res = await createBooking(booking);
  alert(`Booking confirmed: ${res.id}`);
});

// Register service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js');
  })
}

// Geolocation
const locateBtn = document.getElementById('locate-btn');
if (locateBtn) {
  locateBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      alert('Geolocation not supported');
      return;
    }
    locateBtn.disabled = true;
    navigator.geolocation.getCurrentPosition(pos => {
      const { latitude: lat, longitude: lng } = pos.coords;
      centerTo(lat, lng);
      // Re-run nearest search based on new center
      const user = { lat, lng };
      let list = nearestVehicles(user, vehicles, Number(document.getElementById('distance-filter').value));
      renderMarkers(list);
      renderRecommendations(list);
      locateBtn.disabled = false;
    }, err => {
      alert('Could not get location: ' + (err?.message || 'unknown error'));
      locateBtn.disabled = false;
    }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 2000 });
  });
}

// Try to locate on load automatically (once)
if (hasMapEl) {
  setTimeout(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async pos => {
      const { latitude: lat, longitude: lng } = pos.coords;
      await waitForMap();
      centerTo(lat, lng);
      const user = { lat, lng };
      let list = nearestVehicles(user, vehicles, Number(document.getElementById('distance-filter')?.value || 2));
      renderMarkers(list);
      renderRecommendations(list);
    }, () => { }, { enableHighAccuracy: true, timeout: 4000, maximumAge: 2000 });
  }, 1200);

  // Fetch and realtime updates (only when map present)
  async function loadVehiclesSafe() {
    vehicles = await fetchVehicles();
    renderMarkers(vehicles);
  }
  loadVehiclesSafe();
  subscribeVehicleUpdates(vs => { vehicles = vs; renderMarkers(vehicles); });
}

// Hero parallax (landing only)
const heroParallax = document.getElementById('hero-parallax');
if (heroParallax) {
  const maxShift = 18; // px
  const onScroll = () => {
    const rect = heroParallax.getBoundingClientRect();
    const vh = Math.max(document.documentElement.clientHeight, window.innerHeight || 0);
    // progress in viewport from 0 (top just entering) to 1 (just leaving)
    const mid = rect.top + rect.height / 2;
    const progress = 1 - Math.min(Math.max(mid / vh, 0), 1);
    const y = Math.round((progress - 0.5) * 2 * maxShift) / 1;
    heroParallax.style.transform = `translate3d(0, ${y}px, 0)`;
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
}

// Scroll reveal for sections with .reveal
document.addEventListener('DOMContentLoaded', () => {
  const targets = Array.from(document.querySelectorAll('.reveal'));
  if (!('IntersectionObserver' in window) || !targets.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('reveal-in');
        io.unobserve(e.target);
      }
    });
  }, { root: null, rootMargin: '0px 0px -10% 0px', threshold: 0.15 });
  targets.forEach(t => io.observe(t));
});

// Parallax for wave separators (slow subtle)
const waves = Array.from(document.querySelectorAll('.wave-sep svg path'));
if (waves.length) {
  const slow = () => {
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    const offset = (y * 0.03);
    waves.forEach((p, i) => {
      p.style.transform = `translate3d(0, ${offset}px, 0)`;
      p.style.transition = 'transform 0.08s ease-out';
    });
  };
  window.addEventListener('scroll', slow, { passive: true });
}
