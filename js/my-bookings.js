import { db, firebaseEnabled, onAuthState, cancelBooking } from './firebase.js';
import { GOOGLE_MAPS_API_KEY } from './config.js';

// UI refs
const listEl = document.getElementById('list');
const emptyEl = document.getElementById('empty');
const searchEl = document.getElementById('search');
const filterEl = document.getElementById('filter');
const loadMoreBtn = document.getElementById('loadMore');

let all = [];
let view = [];
let pageSize = 10;
let shown = 0;
let unsub = null;
let uid = null;

function fmtTime(iso){
  try{
    const d = new Date(iso);
    const o = { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit' };
    return d.toLocaleString(undefined, o);
  }catch(_){ return iso || ''; }
}

function statusClass(s){
  const t = (s||'').toLowerCase();
  if (t === 'confirmed' || t === 'active') return 'status status--confirmed';
  if (t === 'completed') return 'status status--completed';
  if (t === 'canceled' || t === 'cancelled') return 'status status--canceled';
  return 'status status--pending';
}

function isActive(b){
  const t = (b.status||'').toLowerCase();
  return t === 'confirmed' || t === 'active' || t === 'ongoing';
}

function matchesFilter(b){
  const f = filterEl.value;
  const s = (b.status||'').toLowerCase();
  if (f === 'all') return true;
  if (f === 'active') return (s === 'confirmed' || s === 'active' || s === 'ongoing' || s === 'pending');
  return s === f; // 'completed' or 'canceled'
}

function matchesSearch(b){
  const q = searchEl.value.trim().toLowerCase();
  if (!q) return true;
  const vehicle = (b.vehicleName || b.vehicleId || '').toLowerCase();
  const pickup = (b.pickup?.label || '').toLowerCase();
  const dropoff = (b.dropoff?.label || '').toLowerCase();
  return vehicle.includes(q) || pickup.includes(q) || dropoff.includes(q);
}

function applyFilters(){
  view = all.filter(b => matchesFilter(b) && matchesSearch(b));
  // Sort reverse chronological by time (ISO)
  view.sort((a,b)=> String(b.time||'').localeCompare(String(a.time||'')));
  shown = 0;
  renderNext();
}

function renderNext(){
  listEl.innerHTML = '';
  const slice = view.slice(0, shown + pageSize);
  shown = slice.length;
  slice.forEach(renderCard);
  const hasMore = shown < view.length;
  loadMoreBtn.style.display = hasMore ? 'inline-flex' : 'none';
  const isEmpty = view.length === 0;
  emptyEl.style.display = isEmpty ? 'block' : 'none';
}

function staticMap(b){
  try{
    if (!GOOGLE_MAPS_API_KEY) return '';
    const p = b.pickup && b.pickup.lat && b.pickup.lng ? `${b.pickup.lat},${b.pickup.lng}` : '';
    const d = b.dropoff && b.dropoff.lat && b.dropoff.lng ? `${b.dropoff.lat},${b.dropoff.lng}` : '';
    if (!p || !d) return '';
    const markers = `markers=color:green|${p}&markers=color:red|${d}`;
    const path = `path=color:0xFFD700FF|weight:3|${p}|${d}`;
    return `https://maps.googleapis.com/maps/api/staticmap?size=480x200&scale=2&${markers}&${path}&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;
  }catch(_){ return ''; }
}

function renderCard(b){
  const root = document.createElement('div');
  root.className = 'booking-card';

  const vehicleTitle = `${b.vehicleName || 'Vehicle'}${b.vehicleNumber ? ' • ' + b.vehicleNumber : ''}`;
  const from = b.pickup?.label || '—';
  const to = b.dropoff?.label || '—';
  const time = fmtTime(b.time);
  const fare = typeof b.fare === 'number' ? `₹${b.fare}` : (b.fare || '—');
  const driver = (b.driverName || b.driver?.name) ? `${b.driverName || b.driver?.name} • ${b.driverContact || b.driver?.phone || ''}`.trim() : '';
  const mapUrl = staticMap(b);

  root.innerHTML = `
    <div class="bk-main">
      <h4>${vehicleTitle}</h4>
      <div class="bk-row">
        <span>${from}</span>
        <span class="arrow">→</span>
        <span>${to}</span>
      </div>
      <div class="bk-meta" style="margin-top:6px">
        <span>${fare}</span>
        <span>•</span>
        <span>${time}</span>
        <span>•</span>
        <span class="${statusClass(b.status)}">${(b.status||'pending').toString().replace(/^./, c=>c.toUpperCase())}</span>
      </div>
      ${driver ? `<div class="bk-row" style="margin-top:6px">👤 ${driver}</div>` : ''}
      ${mapUrl ? `<div style="margin-top:10px;border-radius:12px;overflow:hidden;border:1px solid #23252b"><img alt="route map" src="${mapUrl}"/></div>` : ''}
    </div>
    <div class="bk-actions">
      ${isActive(b) ? `<a class="btn btn-gold" href="./booking.html?bookingId=${encodeURIComponent(b.id)}">Track Ride</a>` : ''}
      ${String(b.status||'').toLowerCase() === 'pending' ? `<button data-act="cancel" class="btn btn-ghost">Cancel</button>` : ''}
      <a class="btn btn-outline" href="#" data-act="invoice">Download Invoice</a>
    </div>
  `;

  // Wire actions
  root.querySelectorAll('[data-act="cancel"]').forEach(el=>{
    el.addEventListener('click', async ()=>{
      el.disabled = true;
      try{ await cancelBooking(b.id); }catch(_){ }
      el.disabled = false;
    });
  });
  root.querySelectorAll('[data-act="invoice"]').forEach(el=>{
    el.addEventListener('click', async (e)=>{
      e.preventDefault();
      // Quick PDF-like print to PDF via browser's dialog
      try{
        const lines = [
          `Booking ID: ${b.id}`,
          `Vehicle: ${vehicleTitle}`,
          `Pickup: ${from}`,
          `Drop-off: ${to}`,
          `Fare: ${fare}`,
          `Time: ${time}`,
          `Status: ${b.status}`
        ];
        const win = window.open('', '_blank');
        win.document.write(`<pre style="font:14px/1.4 -apple-system,Segoe UI,Roboto,Helvetica,Arial;padding:20px">${lines.join('\n')}</pre>`);
        win.document.close();
        win.focus();
        win.print();
      }catch(_){ alert('Invoice download failed'); }
    });
  });

  listEl.appendChild(root);
}

function attachRealtime(userId){
  if (!firebaseEnabled){ all = []; applyFilters(); return; }
  if (unsub) { try{unsub();}catch(_){} unsub = null; }
  try{
    const q = db.collection('Bookings').where('userId','==', userId);
    unsub = q.onSnapshot((snap)=>{
      const arr = snap.docs.map(d=>({ id:d.id, ...d.data() }));
      // Sort client-side by time desc
      arr.sort((a,b)=> String(b.time||'').localeCompare(String(a.time||'')));
      all = arr;
      applyFilters();
    }, (err)=>{
      console.warn('[Availo] bookings subscribe failed', err?.code||err?.message);
    });
  }catch(err){ console.warn('[Availo] bookings query error', err?.message||err); }
}

// Events
searchEl.addEventListener('input', ()=> applyFilters());
filterEl.addEventListener('change', ()=> applyFilters());
loadMoreBtn.addEventListener('click', ()=> renderNext());

// Auth and init
onAuthState((user)=>{
  uid = user?.uid || 'guest';
  attachRealtime(uid);
});
