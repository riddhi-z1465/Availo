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

function carIcon() {
  return L.divIcon({
    className: 'car-marker',
    html: `<div style="
      background: linear-gradient(135deg, #ff9900, #ff7700);
      border: 2px solid #ffffff;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      box-shadow: 0 0 0 3px rgba(0,0,0,.35), 0 2px 8px rgba(0,0,0,.3);
      position: relative;
    ">
      <div style="
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 8px;
        height: 8px;
        background: #ffffff;
        border-radius: 50%;
      "></div>
    </div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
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
    // Start car from a location near the pickup (simulating driver's current location)
    const startLat = pickup[0] + 0.02; // Start 2km north of pickup
    const startLng = pickup[1] + 0.015; // Start 1.5km east of pickup
    carMarker = L.marker([startLat, startLng], {
      title: 'Vehicle approaching',
      icon: carIcon()
    }).addTo(map);

    // Add a label showing the vehicle is approaching
    carMarker.bindPopup('Vehicle approaching pickup location');
  }

  // Animate along a curved path towards pickup
  const startPos = carMarker.getLatLng();
  const speed = 0.00008; // degrees per frame (slower for more realistic movement)
  let progress = 0;
  const totalSteps = 200; // More steps for smoother animation

  function animateStep() {
    progress += 1 / totalSteps;

    if (progress >= 1) {
      // Animation complete - vehicle has arrived
      carMarker.setLatLng(pickup);
      carMarker.bindPopup('Vehicle arrived at pickup');
      toast('Vehicle has arrived at pickup location');
      return;
    }

    // Calculate curved path (ease-in-out animation)
    const easeProgress = easeInOutCubic(progress);

    // Move towards pickup location
    const currentLat = startPos.lat + (pickup[0] - startPos.lat) * easeProgress;
    const currentLng = startPos.lng + (pickup[1] - startPos.lng) * easeProgress;

    carMarker.setLatLng([currentLat, currentLng]);

    // Update popup to show progress
    const distance = Math.sqrt(
      Math.pow(pickup[0] - currentLat, 2) +
      Math.pow(pickup[1] - currentLng, 2)
    ) * 111; // Rough km conversion

    const eta = Math.max(1, Math.round(distance * 3)); // Estimate 3 minutes per km
    carMarker.bindPopup(`Vehicle approaching • ETA: ${eta} min`);

    animRAF = requestAnimationFrame(animateStep);
  }

  // Start animation
  animRAF = requestAnimationFrame(animateStep);
}

// Easing function for smooth animation
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;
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
const countdownTimer = document.getElementById('countdownTimer');
const countdownValue = document.getElementById('countdownValue');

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

    // Start countdown timer
    let countdown = 15;
    countdownTimer.style.display = 'block';
    countdownValue.textContent = countdown;

    const countdownInterval = setInterval(() => {
      countdown--;
      countdownValue.textContent = countdown;

      if (countdown <= 0) {
        clearInterval(countdownInterval);
        countdownTimer.style.display = 'none';
      }
    }, 1000);

    // Auto-confirm booking after 15 seconds
    const autoConfirmTimeout = setTimeout(async () => {
      clearInterval(countdownInterval); // Stop countdown
      countdownTimer.style.display = 'none';

      try {
        // Update booking status to confirmed
        await FB.updateBookingStatus(currentBookingId, {
          status: 'confirmed',
          driver: { name: 'Rahul', vehicleNo: 'MH01-AB-1234', phone: '+91-90000-00000' },
          etaMins: 7
        });

        // Update UI to show confirmation
        setSuccess('[✓] Ride Confirmed! Your driver is on the way.');
        driverCard.style.display = 'block';
        if (driverInfo) {
          driverInfo.textContent = `Rahul • MH01-AB-1234 • ETA 7 mins`;
        }
        toast('Driver assigned. ETA 7 mins');
        animateToPickup(pickup);
      } catch (err) {
        console.warn('[Availo] Auto-confirmation failed:', err);
      }
    }, 15000); // 15 seconds

    // Realtime updates (backup to auto-confirmation)
    if (unsub) unsub();
    unsub = FB.subscribeBooking(currentBookingId, snap => {
      // Clear auto-confirmation timers if booking status changes (including retry timers)
      if (snap.status !== 'pending') {
        if (typeof countdownInterval !== 'undefined') clearInterval(countdownInterval);
        if (typeof autoConfirmTimeout !== 'undefined') clearTimeout(autoConfirmTimeout);
        if (typeof retryCountdownInterval !== 'undefined') clearInterval(retryCountdownInterval);
        if (typeof retryAutoConfirmTimeout !== 'undefined') clearTimeout(retryAutoConfirmTimeout);
        if (typeof animRAF !== 'undefined') cancelAnimationFrame(animRAF);
        countdownTimer.style.display = 'none';
      }

      setStatusBadge(snap.status || 'pending');
      if (snap.status === 'confirmed') {
        setSuccess('[✓] Ride Confirmed! Your driver is on the way.');
        driverCard.style.display = 'block';
        const d = snap.driver || { name: 'Rahul', vehicleNo: 'MH01-AB-1234', phone: '+91-90000-00000' };
        driverInfo.textContent = `${d.name} • ${d.vehicleNo} • ETA ${snap.etaMins || 7} mins`;
        toast('Driver assigned. ETA ' + (snap.etaMins || 7) + ' mins');
        animateToPickup(pickup);
      }
    });
  } catch (err) {
    console.warn('[Availo] confirm failed', err);
    toast('Could not confirm. Trying again...');

    // Don't disable the button immediately - let auto-confirmation handle it
    // confirmBtn.disabled = false; confirmBtn.textContent = 'Confirm Booking';
    setStatusBadge('retrying');

    // Retry booking creation after a short delay
    setTimeout(async () => {
      try {
        const userId = await getUserId();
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

        toast('Booking successful! Waiting for confirmation...');
        setStatusBadge('confirmed');

        // Set up auto-confirmation for the retry case
        const retryCountdown = 15;
        countdownTimer.style.display = 'block';
        countdownValue.textContent = retryCountdown;

        const retryCountdownInterval = setInterval(() => {
          const currentCount = parseInt(countdownValue.textContent) - 1;
          countdownValue.textContent = currentCount;

          if (currentCount <= 0) {
            clearInterval(retryCountdownInterval);
            countdownTimer.style.display = 'none';
          }
        }, 1000);

        const retryAutoConfirmTimeout = setTimeout(async () => {
          clearInterval(retryCountdownInterval);
          countdownTimer.style.display = 'none';

          try {
            await FB.updateBookingStatus(currentBookingId, {
              status: 'confirmed',
              driver: { name: 'Rahul', vehicleNo: 'MH01-AB-1234', phone: '+91-90000-00000' },
              etaMins: 7
            });

            setSuccess('[✓] Ride Confirmed! Your driver is on the way.');
            driverCard.style.display = 'block';
            if (driverInfo) {
              driverInfo.textContent = `Rahul • MH01-AB-1234 • ETA 7 mins`;
            }
            toast('Driver assigned. ETA 7 mins');
            animateToPickup(pickup);
          } catch (err) {
            console.warn('[Availo] Retry auto-confirmation failed:', err);
          }
        }, retryCountdown * 1000);
      } catch (retryErr) {
        console.warn('[Availo] retry failed', retryErr);
        toast('Booking unavailable. Please try again later.');
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'Confirm Booking';
        setStatusBadge('error');
      }
    }, 3000); // Retry after 3 seconds
  }
});

cancelBtn.addEventListener('click', async () => {
  if (!currentBookingId) return;

  // Clear any pending auto-confirmation timers (including retry timers)
  if (typeof countdownInterval !== 'undefined') clearInterval(countdownInterval);
  if (typeof autoConfirmTimeout !== 'undefined') clearTimeout(autoConfirmTimeout);
  if (typeof retryCountdownInterval !== 'undefined') clearInterval(retryCountdownInterval);
  if (typeof retryAutoConfirmTimeout !== 'undefined') clearTimeout(retryAutoConfirmTimeout);
  if (typeof animRAF !== 'undefined') cancelAnimationFrame(animRAF);
  countdownTimer.style.display = 'none';

  // Reset car marker
  if (carMarker) {
    carMarker.remove();
    carMarker = null;
  }

  await FB.cancelBooking(currentBookingId);
  setStatusBadge('canceled');
  toast('Ride canceled');
});

trackBtn.addEventListener('click', () => {
  toast('Live tracking started');
  animateToPickup(pickup);

  // Add a pulsing effect to the car marker to show it's being tracked
  if (carMarker) {
    carMarker.setOpacity(0.7);
    setInterval(() => {
      carMarker.setOpacity(carMarker.getOpacity() === 0.7 ? 1 : 0.7);
    }, 1000);
  }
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

      // Show countdown for pending bookings
      if ((snap.status || 'pending') === 'pending') {
        countdownTimer.style.display = 'block';
        let countdown = 15;
        countdownValue.textContent = countdown;

        const interval = setInterval(() => {
          countdown--;
          countdownValue.textContent = countdown;

          if (countdown <= 0) {
            clearInterval(interval);
            countdownTimer.style.display = 'none';
          }
        }, 1000);

        // Auto-confirm after 15 seconds
        setTimeout(async () => {
          clearInterval(interval);
          countdownTimer.style.display = 'none';

          try {
            await FB.updateBookingStatus(currentBookingId, {
              status: 'confirmed',
              driver: { name: 'Rahul', vehicleNo: 'MH01-AB-1234', phone: '+91-90000-00000' },
              etaMins: 7
            });
          } catch (err) {
            console.warn('[Availo] Deep-link auto-confirmation failed:', err);
          }
        }, 15000);
      }

      // Clear timers if booking status changes (including retry timers)
      if (snap.status !== 'pending') {
        if (typeof interval !== 'undefined') clearInterval(interval);
        if (typeof retryCountdownInterval !== 'undefined') clearInterval(retryCountdownInterval);
        if (typeof retryAutoConfirmTimeout !== 'undefined') clearTimeout(retryAutoConfirmTimeout);
        if (typeof animRAF !== 'undefined') cancelAnimationFrame(animRAF);
        countdownTimer.style.display = 'none';
      }

      // Populate driver info when confirmed
      if (snap.status === 'confirmed') {
        setSuccess('[✓] Ride Confirmed! Your driver is on the way.');
        driverCard.style.display = 'block';
        const d = snap.driver || { name: 'Rahul', vehicleNo: 'MH01-AB-1234', phone: '+91-90000-00000' };
        driverInfo.textContent = `${d.name} • ${d.vehicleNo} • ETA ${snap.etaMins || 7} mins`;
      }
      if (snap.status === 'completed') {
        setSuccess('[✓] Ride Completed');
      }
      if ((snap.status || '').toLowerCase().startsWith('cancel')) {
        setSuccess('[✗] Ride Cancelled');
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
