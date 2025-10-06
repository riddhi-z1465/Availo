import * as FB from './firebase.js?v=2';

// Simple toast
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

// Map setup with Leaflet
let map, pickupMarker, dropMarker, carMarker, routeLine, animRAF, routeCoords = [];
function dotIcon(bg = '#3b82f6', brd = '#ffffff') {
  return L.divIcon({
    className: '',
    html: `<div style="background:${bg};border:2px solid ${brd};width:18px;height:18px;border-radius:50%;box-shadow:0 0 0 2px rgba(0,0,0,.35)"></div>`,
    iconSize: [20, 20]
  });
}
async function initMap(pickup, dropoff) {
  map = L.map('map', { zoomControl: false });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
  pickupMarker = L.marker(pickup, { title: 'Pickup', icon: dotIcon('#10b981', '#ffffff') }).addTo(map);
  dropMarker = L.marker(dropoff, { title: 'Drop-off', icon: dotIcon('#ef4444', '#ffffff') }).addTo(map);
  // Create initial placeholder line while routing loads
  routeLine = L.polyline([pickup, dropoff], { color: '#1e90ff', weight: 4, opacity: .35, dashArray: '4 6' }).addTo(map);
  map.fitBounds(routeLine.getBounds(), { padding: [30, 30] });
  // Do not add the car marker yet; only show after confirmation
  // Draw real route
  await drawRoute(pickup, dropoff);
}
async function drawRoute(pick, drop) {
  try {
    const base = 'https://router.project-osrm.org';
    const url = `${base}/route/v1/driving/${pick[1]},${pick[0]};${drop[1]},${drop[0]}?overview=full&geometries=geojson`;
    const r = await fetch(url);
    const j = await r.json();
    if (j.code === 'Ok' && j.routes && j.routes[0]) {
      const rt = j.routes[0];
      // Convert [lng,lat] to [lat,lng]
      routeCoords = rt.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
      try { routeLine.remove(); } catch (_) { }
      routeLine = L.polyline(routeCoords, { color: '#1e90ff', weight: 4, opacity: .9 }).addTo(map);
      map.fitBounds(routeLine.getBounds(), { padding: [30, 30] });
      // Update distance and ETA text and compute fare based on price/unit
      try {
        const kmNum = rt.distance / 1000;
        const km = kmNum.toFixed(1);
        const mins = Math.round(rt.duration / 60);
        // Sidebar distance
        const distanceVal = document.getElementById('distanceVal');
        if (distanceVal) distanceVal.textContent = `${km} km`;
        // Under-map route info
        const ri = document.getElementById('routeInfo');
        if (ri) ri.textContent = `Route: ${km} km • ~${mins} min`;
        const distKm = rt.distance / 1000; // number
        const durSec = rt.duration; // seconds
        let factor = 1;
        if (unit.includes('km')) factor = distKm;
        else if (unit.includes('30m')) factor = durSec / 1800;
        else if (unit.includes('hr')) factor = durSec / 3600;
        const computed = price ? Math.max(price, Math.round(price * factor)) : currentFare;
        currentFare = computed;
        const fv = document.getElementById('fareVal');
        if (fv) fv.textContent = `₹${computed}`;
      } catch (_) { }
    }
  } catch (err) { console.warn('[Availo] route error', err); }
}
function animateToPickup(pickup) {
  if (!carMarker) {
    carMarker = L.marker(pickup, { title: 'Car', icon: dotIcon('#ff9900', '#ffffff') }).addTo(map);
  }
  if (routeCoords && routeCoords.length > 1) {
    // Animate along the computed route
    let i = 0;
    function step() {
      if (i >= routeCoords.length) { cancelAnimationFrame(animRAF); return; }
      carMarker.setLatLng(routeCoords[i++]);
      animRAF = requestAnimationFrame(step);
    }
    animRAF = requestAnimationFrame(step);
    return;
  }
  // Fallback: animate straight line to pickup
  const speed = 0.00025; // degrees per frame approx
  function step() {
    const pos = carMarker.getLatLng();
    const dLat = pickup[0] - pos.lat; const dLng = pickup[1] - pos.lng;
    const dist = Math.hypot(dLat, dLng);
    if (dist < 0.0002) { cancelAnimationFrame(animRAF); return; }
    const nx = pos.lat + speed * (dLat / dist);
    const ny = pos.lng + speed * (dLng / dist);
    carMarker.setLatLng([nx, ny]);
    animRAF = requestAnimationFrame(step);
  }
  animRAF = requestAnimationFrame(step);
}

// UI refs
const confirmBtn = document.getElementById('confirmBtn');
const detailsBtn = document.getElementById('detailsBtn');
const cancelBtn = document.getElementById('cancelBtn');
const trackBtn = document.getElementById('trackBtn');
const statusWrap = document.getElementById('statusWrap');
const statusVal = document.getElementById('statusVal');
const driverCard = document.getElementById('driverCard');
const driverInfo = document.getElementById('driverInfo');
const pickupVal = document.getElementById('pickupVal');
const dropoffVal = document.getElementById('dropoffVal');
const distanceVal = document.getElementById('distanceVal');
const fareVal = document.getElementById('fareVal');
const vehicleTag = document.getElementById('vehicleTag');

// Seed inputs from query params (fallbacks provided)
const params = new URLSearchParams(location.search);
const bookingId = params.get('bookingId');
const vehicleId = params.get('vehicleId') || 'v1';
const vehicleName = params.get('vehicleName') || '';
const vehicleType = params.get('vehicleType') || '';
const pickupLabel = params.get('pickup') || 'Bandra, Mumbai';
const dropLabel = params.get('drop') || 'Powai, Mumbai';
const estimatedKm = Number(params.get('km') || '7.2');
const passedFare = Number(params.get('fare') || '0');
const price = Number(params.get('price') || '0');
const unit = (params.get('unit') || '/hr').toLowerCase();
// Coordinates: take from params if provided; fallback to Mumbai area
const pLat = parseFloat(params.get('pLat') || '19.0760');
const pLng = parseFloat(params.get('pLng') || '72.8777');
const dLat = parseFloat(params.get('dLat') || '19.0896');
const dLng = parseFloat(params.get('dLng') || '72.8656');
const pickup = [pLat, pLng];
const dropoff = [dLat, dLng];

const vehLabel = vehicleName ? `${vehicleName}${vehicleType ? ' — ' + vehicleType : ''}` : vehicleId;
vehicleTag.textContent = `Vehicle: ${vehLabel}`;
pickupVal.textContent = pickupLabel;
dropoffVal.textContent = dropLabel;
distanceVal.textContent = `${estimatedKm} km`;
// Initial fare placeholder before route; if price provided, show a quick estimate
let currentFare = passedFare || (price ? Math.max(price, Math.round(price * (unit.includes('km') ? estimatedKm : 1))) : 0);
fareVal.textContent = currentFare ? `₹${currentFare}` : '—';

initMap(pickup, dropoff);
// Ensure Leaflet recalculates after layout
setTimeout(() => { try { map.invalidateSize(); } catch (_) { } }, 100);

let currentBookingId = null; let unsub = null;
async function getUserId() {
  try {
    if (FB.firebaseEnabled && window.firebase?.auth) {
      const u = firebase.auth().currentUser;
      if (u) return u.uid;
      return await new Promise(resolve => {
        const off = FB.onAuthState(user => { resolve(user?.uid || 'guest'); off && off(); });
      });
    }
  } catch (_) { }
  return 'guest';
}
function setStatusBadge(text) { statusVal.innerHTML = `<span class="pill">${text}</span>`; }
function setLoading(text) { statusWrap.className = 'loading'; statusWrap.innerHTML = `<div class="spinner"></div><span>${text}</span>`; }
function setSuccess(text) { statusWrap.className = 'success'; statusWrap.textContent = text; }

confirmBtn.addEventListener('click', async () => {
  confirmBtn.disabled = true; confirmBtn.textContent = 'Confirming…';
  setLoading('Confirming your ride…');
  try {
    const userId = await getUserId();
    // Create booking
    const booking = {
      userId, vehicleId,
      pickup: { lat: pickup[0], lng: pickup[1], label: pickupLabel },
      dropoff: { lat: dropoff[0], lng: dropoff[1], label: dropLabel },
      fare: Number(currentFare || passedFare || price || 0),
      time: new Date().toISOString(),
      status: 'pending',
      meta: { unit, basePrice: price }
    };
    const { id } = await FB.createBooking(booking);
    currentBookingId = id;
    // Mark vehicle unavailable
    await FB.updateVehicle(vehicleId, { available: false, status: 'Booked' }).catch(() => { });
    setLoading('Booking created. Waiting for driver assignment…');
    detailsBtn.disabled = false; cancelBtn.disabled = false; trackBtn.disabled = false;
    // Realtime updates
    if (unsub) unsub();
    unsub = FB.subscribeBooking(currentBookingId, snap => {
      setStatusBadge(snap.status || 'pending');
      if (snap.status === 'confirmed') {
        setSuccess('✅ Ride Confirmed! Your driver is on the way.');
        driverCard.style.display = 'block';
        const d = snap.driver || { name: 'Rahul', vehicleNo: 'MH01-AB-1234', phone: '+91-90000-00000' };
        driverInfo.textContent = `${d.name} • ${d.vehicleNo} • ETA ${snap.etaMins || 7} mins`;
        toast('Driver assigned. ETA ' + (snap.etaMins || 7) + ' mins');
        animateToPickup(pickup);
      }
    });
  } catch (err) {
    console.warn('[Availo] confirm failed', err);
    toast('Could not confirm. Try again.');
    confirmBtn.disabled = false; confirmBtn.textContent = 'Confirm Booking';
    setStatusBadge('error');
  }
});

cancelBtn.addEventListener('click', async () => {
  if (!currentBookingId) return;
  await FB.cancelBooking(currentBookingId);
  setStatusBadge('canceled');
  toast('Ride canceled');
});

trackBtn.addEventListener('click', () => {
  toast('Live tracking started');
  animateToPickup(pickup);
});

detailsBtn.addEventListener('click', () => {
  const lines = [
    `Pickup: ${pickupVal.textContent}`,
    `Drop-off: ${dropoffVal.textContent}`,
    `Fare: ${fareVal.textContent}`
  ];
  toast('Ride Details opened');
  alert(lines.join('\n'));
});

// Deep-link tracking of an existing booking
if (bookingId) {
  currentBookingId = bookingId;
  confirmBtn.disabled = true;
  confirmBtn.textContent = 'Booking Created';
  detailsBtn.disabled = false; cancelBtn.disabled = false; trackBtn.disabled = false;
  setLoading('Loading your booking…');
  if (unsub) try { unsub(); } catch (_) { }
  unsub = FB.subscribeBooking(currentBookingId, snap => {
    try {
      setStatusBadge(snap.status || 'pending');
      // Populate driver info when confirmed
      if (snap.status === 'confirmed') {
        setSuccess('✅ Ride Confirmed! Your driver is on the way.');
        driverCard.style.display = 'block';
        const d = snap.driver || { name: 'Rahul', vehicleNo: 'MH01-AB-1234', phone: '+91-90000-00000' };
        driverInfo.textContent = `${d.name} • ${d.vehicleNo} • ETA ${snap.etaMins || 7} mins`;
      }
      if (snap.status === 'completed') {
        setSuccess('✔ Ride Completed');
      }
      if ((snap.status || '').toLowerCase().startsWith('cancel')) {
        setSuccess('✖ Ride Cancelled');
      }
      // Update labels
      if (snap.vehicleName || snap.vehicleNumber) {
        const veh = `${snap.vehicleName || vehLabel}${snap.vehicleNumber ? ' — ' + snap.vehicleNumber : ''}`;
        vehicleTag.textContent = `Vehicle: ${veh}`;
      }
      if (snap.pickup?.label) { pickupVal.textContent = snap.pickup.label; }
      if (snap.dropoff?.label) { dropoffVal.textContent = snap.dropoff.label; }
      if (typeof snap.fare !== 'undefined') {
        currentFare = Number(snap.fare) || currentFare;
        fareVal.textContent = `₹${currentFare}`;
      }
      // Redraw route from stored coordinates when available
      if (snap.pickup?.lat && snap.pickup?.lng && snap.dropoff?.lat && snap.dropoff?.lng) {
        const p = [snap.pickup.lat, snap.pickup.lng];
        const d = [snap.dropoff.lat, snap.dropoff.lng];
        try { drawRoute(p, d); } catch (_) { }
      }
    } catch (_) { }
  });
}
