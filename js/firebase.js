// Firebase integration layer
// Fill firebaseConfig with your keys in README instructions.

export let firebaseEnabled = false;
export let app, auth, db, storage, messaging;

const firebaseConfig = {
  // TODO: fill with your Firebase project's config
  apiKey: "AIzaSyDQi3tayHmWN2cqDUXkYvcKvyRQ805bYLA",
  authDomain: "availo-27f82.firebaseapp.com",
  databaseURL: "https://availo-27f82-default-rtdb.firebaseio.com",
  projectId: "availo-27f82",
  storageBucket: "availo-27f82.firebasestorage.app",
  messagingSenderId: "724973291995",
  appId: "1:724973291995:web:407274865d898eb3b5bffe",
  measurementId: "G-JKKJL711T9"
};

try {
  if (window.firebase && Object.keys(firebaseConfig).length) {
    app = firebase.initializeApp(firebaseConfig);
    auth = firebase.auth();
    db = firebase.firestore();
    try { messaging = firebase.messaging(); } catch (_) { }
    try { storage = firebase.storage(); } catch (_) { }
    firebaseEnabled = true;
    console.info('[Availo] Firebase initialized');
  } else {
    console.warn('[Availo] Firebase disabled: missing config');
  }
} catch (err) {
  console.warn('[Availo] Firebase not available', err);
}

// Auth helpers
export async function signInAnonymously() {
  if (!firebaseEnabled) return { user: { uid: 'local-dev' } };
  try {
    return await auth.signInAnonymously();
  } catch (err) {
    // Anonymous sign-in not enabled => admin-restricted-operation
    console.warn('[Availo] Sign-in failed:', err?.code || err?.message);
    return { user: { uid: 'guest' } };
  }
}

// Email/Password
export async function signInWithEmail(email, password) {
  if (!firebaseEnabled) throw new Error('Firebase disabled');
  return auth.signInWithEmailAndPassword(email, password);
}
export async function signUpWithEmail(email, password) {
  if (!firebaseEnabled) throw new Error('Firebase disabled');
  return auth.createUserWithEmailAndPassword(email, password);
}

// Google
export async function signInWithGoogle() {
  if (!firebaseEnabled) throw new Error('Firebase disabled');
  const provider = new firebase.auth.GoogleAuthProvider();
  return auth.signInWithPopup(provider);
}

// Sign out
export async function signOut() {
  if (!firebaseEnabled) return;
  return auth.signOut();
}

// Auth state listener
export function onAuthState(callback) {
  if (!firebaseEnabled) {
    callback({ uid: 'local-dev' });
    return () => { };
  }
  return auth.onAuthStateChanged(user => callback(user));
}

// Firestore helpers
export async function fetchVehicles() {
  const mock = [
    { id: 'v1', type: 'car', price: 150, available: true, nextAvailableMins: 0, location: { lat: 19.075983, lng: 72.877655 }, title: 'City Hatch' },
    { id: 'v2', type: 'scooter', price: 45, available: true, nextAvailableMins: 5, location: { lat: 19.082, lng: 72.88 }, title: 'E-Scooter' },
    { id: 'v3', type: 'car', price: 220, available: true, nextAvailableMins: 0, location: { lat: 19.07, lng: 72.87 }, title: 'City Sedan' },
    { id: 'v4', type: 'bike', price: 60, available: false, nextAvailableMins: 25, location: { lat: 19.09, lng: 72.89 }, title: 'Commuter Bike' },
    { id: 'v5', type: 'ev', price: 180, available: true, nextAvailableMins: 0, location: { lat: 19.06, lng: 72.86 }, title: 'EV Compact' }
  ];
  if (!firebaseEnabled) {
    return mock;
  }
  try {
    const snap = await db.collection('Vehicles').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.warn('[Availo] Vehicles read failed:', err?.code || err?.message, '— using mock data');
    return mock;
  }
}

export async function createBooking(booking) {
  if (!firebaseEnabled) {
    console.log('[Availo] Dev booking', booking);
    return { id: 'bk-' + Math.random().toString(36).slice(2) };
  }
  const ref = await db.collection('Bookings').add(booking);
  return { id: ref.id };
}

export function subscribeVehicleUpdates(cb) {
  if (!firebaseEnabled) {
    // No realtime in local mode, just return unsubscriber
    return () => { };
  }
  try {
    return db.collection('Vehicles').onSnapshot(snap => {
      cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, err => {
      console.warn('[Availo] Realtime subscription failed:', err?.code || err?.message);
    });
  } catch (err) {
    console.warn('[Availo] Realtime subscribe error:', err?.code || err?.message);
    return () => { };
  }
}

// Booking realtime subscription
export function subscribeBooking(bookingId, cb) {
  if (!bookingId) throw new Error('Missing bookingId');
  if (!firebaseEnabled) {
    const mock = { id: bookingId, status: 'pending' };
    cb(mock);
    const t = setTimeout(() => cb({ ...mock, status: 'confirmed', driver: { name: 'Rahul', vehicleNo: 'MH01-AB-1234', phone: '+91-90000-00000' }, etaMins: 7 }), 1500);
    return () => clearTimeout(t);
  }
  try {
    return db.collection('Bookings').doc(bookingId).onSnapshot(doc => {
      cb({ id: doc.id, ...doc.data() });
    }, err => console.warn('[Availo] Booking subscribe failed:', err?.code || err?.message));
  } catch (err) {
    console.warn('[Availo] Booking subscribe error:', err?.code || err?.message);
    return () => { };
  }
}

// Update booking status
export async function updateBookingStatus(bookingId, data) {
  if (!bookingId) throw new Error('Missing bookingId');
  if (!firebaseEnabled) {
    console.log('[Availo] Dev updateBookingStatus', bookingId, data);
    return true;
  }
  try {
    await db.collection('Bookings').doc(bookingId).update(data);
    return true;
  } catch (err) {
    console.warn('[Availo] Update booking failed:', err?.code || err?.message);
    return false;
  }
}

// Cancel booking convenience
export async function cancelBooking(bookingId) {
  return updateBookingStatus(bookingId, { status: 'canceled' });
}

export async function requestNotificationPermission() {
  if (!('Notification' in window)) return false;
  const res = await Notification.requestPermission();
  return res === 'granted';
}

// Storage helpers
export async function uploadVehicleImage(file, pathHint = 'vehicles') {
  if (!file) throw new Error('No file provided');
  if (!firebaseEnabled || !storage) {
    // In local mode, return a data URL so UI can still render something
    return await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }
  const id = Math.random().toString(36).slice(2);
  const ext = (file.name?.split('.').pop() || 'jpg').toLowerCase();
  const path = `${pathHint}/${id}.${ext}`;
  const ref = storage.ref().child(path);
  const snap = await ref.put(file, { contentType: file.type || 'image/jpeg' });
  return await snap.ref.getDownloadURL();
}

// Vehicle persistence
export async function addVehicle(vehicle) {
  // vehicle: { name, type, price, location, status, img, ownerId, createdAt }
  if (!firebaseEnabled) {
    const id = 'v-' + Math.random().toString(36).slice(2);
    return { id };
  }
  const ref = await db.collection('Vehicles').add(vehicle);
  return { id: ref.id };
}

// Update existing vehicle
export async function updateVehicle(id, data) {
  if (!id) throw new Error('Missing vehicle id');
  if (!firebaseEnabled) {
    console.log('[Availo] Dev updateVehicle', id, data);
    return true;
  }
  try {
    await db.collection('Vehicles').doc(id).update(data);
    return true;
  } catch (err) {
    console.warn('[Availo] Update vehicle failed:', err?.code || err?.message);
    return false;
  }
}

export async function fetchOwnerVehicles(ownerId) {
  if (!firebaseEnabled) {
    return [];
  }
  try {
    const q = await db.collection('Vehicles').where('ownerId', '==', ownerId).get();
    return q.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.warn('[Availo] Owner vehicles read failed:', err?.code || err?.message);
    return [];
  }
}
