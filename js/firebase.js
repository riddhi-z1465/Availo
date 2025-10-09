// Firebase integration layer
// For deployment: Update firebaseConfig with your production Firebase project settings

export let firebaseEnabled = false;
export let app, auth, db, storage, messaging;

// Detect if running on GitHub Pages or localhost
const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const isGitHubPages = window.location.hostname.endsWith('.github.io');

// Firebase configuration - UPDATE THESE VALUES for your deployed project
const firebaseConfig = {
  // Replace with your Firebase project configuration
  apiKey: "AIzaSyDQi3tayHmWN2cqDUXkYvcKvyRQ805bYLA",
  authDomain: isLocalhost ? "availo-27f82.firebaseapp.com" : "your-project-id.firebaseapp.com",
  databaseURL: "https://availo-27f82-default-rtdb.firebaseio.com",
  projectId: "availo-27f82",
  storageBucket: "availo-27f82.firebasestorage.app",
  messagingSenderId: "724973291995",
  appId: "1:724973291995:web:407274865d898eb3b5bffe",
  measurementId: "G-JKKJL711T9"
};

// Override auth domain for GitHub Pages deployment
if (isGitHubPages) {
  // Extract username from GitHub Pages URL (e.g., "username.github.io")
  const githubUsername = window.location.hostname.split('.')[0];
  firebaseConfig.authDomain = `${firebaseConfig.projectId}.firebaseapp.com`;
}

try {
  if (window.firebase && Object.keys(firebaseConfig).length > 0) {
    app = firebase.initializeApp(firebaseConfig);
    auth = firebase.auth();
    db = firebase.firestore();

    // Configure auth domain for different environments
    if (isGitHubPages) {
      // For GitHub Pages, we need to handle auth differently
      auth.useDeviceLanguage();
    }

    try { messaging = firebase.messaging(); } catch (_) { }
    try { storage = firebase.storage(); } catch (_) { }

    firebaseEnabled = true;
    console.info('[Availo] Firebase initialized for environment:', isLocalhost ? 'localhost' : 'production');
  } else {
    console.warn('[Availo] Firebase disabled: missing or invalid config');
  }
} catch (err) {
  console.warn('[Availo] Firebase initialization failed:', err.message);
  console.warn('[Availo] Running in offline mode');
}

// Auth helpers with deployment compatibility
export async function signInAnonymously() {
  if (!firebaseEnabled) return { user: { uid: 'local-dev' } };
  try {
    return await auth.signInAnonymously();
  } catch (err) {
    // Anonymous sign-in not enabled or blocked in production
    console.warn('[Availo] Anonymous sign-in failed:', err?.code || err?.message);
    if (isGitHubPages) {
      console.warn('[Availo] Anonymous auth may not work on GitHub Pages. Using guest mode.');
      return { user: { uid: 'guest' } };
    }
    return { user: { uid: 'guest' } };
  }
}

// Email/Password authentication with better error handling
export async function signInWithEmail(email, password) {
  if (!firebaseEnabled) throw new Error('Firebase disabled');
  try {
    return await auth.signInWithEmailAndPassword(email, password);
  } catch (err) {
    console.warn('[Availo] Email sign-in error:', err?.code || err?.message);

    // Handle deployment-specific errors
    if (isGitHubPages && err.code === 'auth/operation-not-allowed') {
      throw new Error('Email/password sign-in is disabled. Please use Google sign-in or contact support.');
    }

    throw err;
  }
}

export async function signUpWithEmail(email, password) {
  if (!firebaseEnabled) throw new Error('Firebase disabled');
  try {
    return await auth.createUserWithEmailAndPassword(email, password);
  } catch (err) {
    console.warn('[Availo] Email sign-up error:', err?.code || err?.message);

    // Handle deployment-specific errors
    if (isGitHubPages && err.code === 'auth/operation-not-allowed') {
      throw new Error('Email sign-up is disabled. Please use Google sign-in or contact support.');
    }

    throw err;
  }
}

// Google sign-in with popup fallback for deployment
export async function signInWithGoogle() {
  if (!firebaseEnabled) throw new Error('Firebase disabled');

  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');

    // For GitHub Pages, try popup first, then redirect
    if (isGitHubPages) {
      try {
        return await auth.signInWithPopup(provider);
      } catch (popupErr) {
        console.warn('[Availo] Popup sign-in failed, trying redirect:', popupErr.message);
        return await auth.signInWithRedirect(provider);
      }
    } else {
      return await auth.signInWithPopup(provider);
    }
  } catch (err) {
    console.warn('[Availo] Google sign-in error:', err?.code || err?.message);

    // Handle deployment-specific errors
    if (isGitHubPages) {
      if (err.code === 'auth/popup-blocked') {
        throw new Error('Popup was blocked. Please allow popups for this site and try again.');
      } else if (err.code === 'auth/popup-closed-by-user') {
        throw new Error('Sign-in was cancelled. Please try again.');
      }
    }

    throw err;
  }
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

// Notifications API
// Firestore structure: notifications/{userId}/userNotifications/{doc}
function userNotificationsRef(userId) {
  if (!userId) throw new Error('Missing userId');
  return db.collection('notifications').doc(userId).collection('userNotifications');
}

// Subscribe to a user's notifications in realtime (newest first)
export function subscribeUserNotifications(userId, cb, onErr) {
  if (!userId) throw new Error('Missing userId');
  if (!firebaseEnabled) {
    // Local dev: emit empty once and return noop
    try { cb([]); } catch (_) { }
    return () => { };
  }
  try {
    return userNotificationsRef(userId)
      .orderBy('timestamp', 'desc')
      .onSnapshot(snap => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        cb(list);
      }, err => {
        console.warn('[Availo] Notifications subscribe failed:', err?.code || err?.message);
        if (onErr) onErr(err);
      });
  } catch (err) {
    console.warn('[Availo] Notifications subscribe error:', err?.code || err?.message);
    return () => { };
  }
}

export async function markNotificationRead(userId, notifId) {
  if (!userId || !notifId) throw new Error('Missing params');
  if (!firebaseEnabled) return true;
  try {
    await userNotificationsRef(userId).doc(notifId).set({ isRead: true }, { merge: true });
    return true;
  } catch (err) {
    console.warn('[Availo] markNotificationRead failed:', err?.code || err?.message);
    return false;
  }
}

export async function markAllNotificationsRead(userId) {
  if (!userId) throw new Error('Missing userId');
  if (!firebaseEnabled) return true;
  try {
    const batch = db.batch();
    const snap = await userNotificationsRef(userId).where('isRead', '==', false).get();
    snap.forEach(doc => batch.set(doc.ref, { isRead: true }, { merge: true }));
    await batch.commit();
    return true;
  } catch (err) {
    console.warn('[Availo] markAllNotificationsRead failed:', err?.code || err?.message);
    return false;
  }
}

export async function deleteNotification(userId, notifId) {
  if (!userId || !notifId) throw new Error('Missing params');
  if (!firebaseEnabled) return true;
  try {
    await userNotificationsRef(userId).doc(notifId).delete();
    return true;
  } catch (err) {
    console.warn('[Availo] deleteNotification failed:', err?.code || err?.message);
    return false;
  }
}

export async function clearAllNotifications(userId) {
  if (!userId) throw new Error('Missing userId');
  if (!firebaseEnabled) return true;
  try {
    const batch = db.batch();
    const snap = await userNotificationsRef(userId).get();
    snap.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    return true;
  } catch (err) {
    console.warn('[Availo] clearAllNotifications failed:', err?.code || err?.message);
    return false;
  }
}

// ============================
// Wallet & Payments
// ============================
function walletDocRef(userId) {
  if (!userId) throw new Error('Missing userId');
  return db.collection('users').doc(userId).collection('wallet').doc('wallet');
}

function transactionsColRef(userId) {
  if (!userId) throw new Error('Missing userId');
  return db.collection('users').doc(userId).collection('transactions');
}

let _localWallets = {};
let _localTx = {};

export async function getWallet(userId) {
  if (!userId) throw new Error('Missing userId');
  if (!firebaseEnabled) {
    const w = _localWallets[userId] || { balance: 0 };
    _localWallets[userId] = w;
    return w;
  }
  try {
    const ref = walletDocRef(userId);
    const doc = await ref.get();
    if (!doc.exists) {
      await ref.set({ balance: 0 });
      return { balance: 0 };
    }
    return { balance: Number(doc.data().balance || 0) };
  } catch (err) {
    console.warn('[Availo] getWallet failed:', err?.code || err?.message);
    return { balance: 0 };
  }
}

export function listenWallet(userId, cb) {
  if (!userId) throw new Error('Missing userId');
  if (!firebaseEnabled) {
    try { cb(_localWallets[userId] || { balance: 0 }); } catch (_) { }
    return () => { };
  }
  try {
    return walletDocRef(userId).onSnapshot(doc => {
      cb({ balance: Number((doc.data() || {}).balance || 0) });
    }, err => console.warn('[Availo] listenWallet failed:', err?.code || err?.message));
  } catch (err) {
    console.warn('[Availo] listenWallet error:', err?.code || err?.message);
    return () => { };
  }
}

export async function addTransaction(userId, tx) {
  if (!userId) throw new Error('Missing userId');
  const payload = {
    type: tx.type || 'Top-Up',
    amount: Number(tx.amount || 0),
    status: tx.status || 'Success',
    description: tx.description || '',
    timestamp: firebaseEnabled ? firebase.firestore.FieldValue.serverTimestamp() : new Date(),
    meta: tx.meta || null,
  };
  if (!firebaseEnabled) {
    const list = _localTx[userId] || [];
    const id = 'tx-' + Math.random().toString(36).slice(2);
    list.unshift({ id, ...payload, timestamp: new Date() });
    _localTx[userId] = list;
    return { id };
  }
  try {
    const ref = await transactionsColRef(userId).add(payload);
    return { id: ref.id };
  } catch (err) {
    console.warn('[Availo] addTransaction failed:', err?.code || err?.message);
    return { id: null, ok: false, error: err?.code || err?.message };
  }
}

export async function listTransactions(userId, limit = 10, startAfterDoc = null) {
  if (!userId) throw new Error('Missing userId');
  if (!firebaseEnabled) {
    const list = (_localTx[userId] || []).slice();
    return { items: list.slice(0, limit), next: null };
  }
  try {
    let q = transactionsColRef(userId).orderBy('timestamp', 'desc').limit(limit);
    if (startAfterDoc) q = q.startAfter(startAfterDoc);
    const snap = await q.get();
    const items = snap.docs.map(d => ({ id: d.id, _doc: d, ...d.data() }));
    const next = snap.docs.length === limit ? snap.docs[snap.docs.length - 1] : null;
    return { items, next };
  } catch (err) {
    console.warn('[Availo] listTransactions failed:', err?.code || err?.message);
    return { items: [], next: null };
  }
}

export async function topUpWallet(userId, amount, { description = 'Wallet Top-up', meta = null } = {}) {
  amount = Number(amount || 0);
  if (!userId) throw new Error('Missing userId');
  if (!(amount > 0)) throw new Error('Invalid amount');
  if (!firebaseEnabled) {
    const w = _localWallets[userId] || { balance: 0 };
    w.balance += amount;
    _localWallets[userId] = w;
    await addTransaction(userId, { type: 'Top-Up', amount, status: 'Success', description, meta });
    return { ok: true, balance: w.balance };
  }
  try {
    await db.runTransaction(async (trx) => {
      const wref = walletDocRef(userId);
      const wdoc = await trx.get(wref);
      const cur = Number(wdoc.exists ? (wdoc.data().balance || 0) : 0);
      trx.set(wref, { balance: cur + amount }, { merge: true });
      const txref = transactionsColRef(userId).doc();
      trx.set(txref, {
        type: 'Top-Up', amount, status: 'Success', description, meta,
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
      });
    });
    const w = await getWallet(userId);
    return { ok: true, balance: w.balance };
  } catch (err) {
    const msg = err?.code || err?.message || 'unknown-error';
    console.warn('[Availo] topUpWallet failed:', msg);
    try { await addTransaction(userId, { type: 'Top-Up', amount, status: 'Failed', description }); } catch (_) { }
    return { ok: false, error: msg };
  }
}

export async function deductWallet(userId, amount, { description = 'Ride Payment', meta = null } = {}) {
  amount = Number(amount || 0);
  if (!userId) throw new Error('Missing userId');
  if (!(amount > 0)) throw new Error('Invalid amount');
  if (!firebaseEnabled) {
    const w = _localWallets[userId] || { balance: 0 };
    if (w.balance < amount) return { ok: false, error: 'Insufficient funds' };
    w.balance -= amount;
    _localWallets[userId] = w;
    await addTransaction(userId, { type: 'Ride Payment', amount: -amount, status: 'Success', description, meta });
    return { ok: true, balance: w.balance };
  }
  try {
    let result = { ok: true };
    await db.runTransaction(async (trx) => {
      const wref = walletDocRef(userId);
      const wdoc = await trx.get(wref);
      const cur = Number(wdoc.exists ? (wdoc.data().balance || 0) : 0);
      if (cur < amount) { result = { ok: false, error: 'Insufficient funds' }; return; }
      trx.set(wref, { balance: cur - amount }, { merge: true });
      const txref = transactionsColRef(userId).doc();
      trx.set(txref, {
        type: 'Ride Payment', amount: -amount, status: 'Success', description, meta,
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
      });
    });
    if (!result.ok) return result;
    const w = await getWallet(userId);
    return { ok: true, balance: w.balance };
  } catch (err) {
    const msg = err?.code || err?.message || 'unknown-error';
    console.warn('[Availo] deductWallet failed:', msg);
    try { await addTransaction(userId, { type: 'Ride Payment', amount: -amount, status: 'Failed', description }); } catch (_) { }
    return { ok: false, error: msg };
  }
}
