import { firebaseEnabled, onAuthState, getWallet, listenWallet, topUpWallet, deductWallet, listTransactions } from './firebase.js';
import { RAZORPAY_KEY } from './config.js';

// Elements
const balanceEl = document.getElementById('walletBalance');
const rewardsPtsEl = document.getElementById('rewardsPts');
const addMoneyBtn = document.getElementById('addMoneyBtn');
const withdrawBtn = document.getElementById('withdrawBtn');
const payRideBtn = document.getElementById('payRideBtn');
const convertRewardsBtn = document.getElementById('convertRewardsBtn');
const rideAmountInput = document.getElementById('rideAmount');

const txList = document.getElementById('txList');
const txCountPill = document.getElementById('txCountPill');
const loadMoreBtn = document.getElementById('loadMoreBtn');

// Modal
const addMoneyModal = document.getElementById('addMoneyModal');
const topupAmountInput = document.getElementById('topupAmount');
const paymentMethodSel = document.getElementById('paymentMethod');
const confirmTopupBtn = document.getElementById('confirmTopupBtn');
const closeTopupBtn = document.getElementById('closeTopupBtn');

// Toast
const toastEl = document.getElementById('toast');
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  setTimeout(() => toastEl.classList.remove('show'), 2200);
}

// Simple count-up animation for balance
let currentDisplayed = 0;
function animateBalance(toValue) {
  const duration = 600; // ms
  const fromValue = currentDisplayed;
  const start = performance.now();
  function step(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; // easeInOutQuad
    const val = fromValue + (toValue - fromValue) * eased;
    balanceEl.innerHTML = `<span class="accent">₹</span>${val.toFixed(2)}`;
    if (t < 1) requestAnimationFrame(step); else currentDisplayed = toValue;
  }
  requestAnimationFrame(step);
}

function formatAmount(a) {
  const sign = a < 0 ? '-' : '';
  return `${sign}₹${Math.abs(a).toFixed(2)}`;
}
function fmtDate(ts) {
  try {
    const d = ts?.toDate ? ts.toDate() : (ts instanceof Date ? ts : new Date());
    return d.toLocaleString();
  } catch (_) {
    return '—';
  }
}

let uid = null;
let isAuthed = false;
let txCursor = null; // Firestore doc snapshot for pagination
let totalTxCount = 0; // best-effort display

function renderTxItem(tx) {
  const row = document.createElement('div');
  row.className = 'tx';
  const icon = tx.type === 'Top-Up' ? '💳' : (tx.type === 'Refund' ? '🔁' : '🚗');
  const statusClass = (tx.status || 'Success') === 'Success' ? 'status-ok' : 'status-bad';
  row.innerHTML = `
    <div>
      <div><strong>${icon} ${tx.type || 'Transaction'}</strong></div>
      <div class="meta">${fmtDate(tx.timestamp)} • ${tx.description || ''}</div>
    </div>
    <div style="text-align:right">
      <div>${formatAmount(Number(tx.amount || 0))}</div>
      <div class="${statusClass}" style="font-size:12px">${tx.status || 'Success'}</div>
    </div>
  `;
  txList.appendChild(row);
}

async function loadTransactions(initial = false) {
  if (!uid) return;
  const pageSize = 10;
  const res = await listTransactions(uid, pageSize, txCursor);
  const items = res.items || [];
  if (initial) txList.innerHTML = '';
  items.forEach(renderTxItem);
  totalTxCount += items.length;
  txCountPill.textContent = `${totalTxCount} records`;
  txCursor = res.next || null;
  loadMoreBtn.style.display = txCursor ? 'inline-flex' : 'none';
}

function openModal() {
  addMoneyModal.classList.add('show');
  addMoneyModal.setAttribute('aria-hidden', 'false');
  topupAmountInput.focus();
}
function closeModal() {
  addMoneyModal.classList.remove('show');
  addMoneyModal.setAttribute('aria-hidden', 'true');
}
addMoneyBtn.addEventListener('click', openModal);
closeTopupBtn.addEventListener('click', closeModal);

loadMoreBtn.addEventListener('click', () => loadTransactions(false));

async function startRazorpayCheckout(amount) {
  // If no Razorpay on window or no key, simulate success in local/dev.
  if (!window.Razorpay || !RAZORPAY_KEY || !firebaseEnabled) {
    return { simulated: true, paymentId: 'pay_' + Math.random().toString(36).slice(2) };
  }
  return new Promise((resolve, reject) => {
    const options = {
      key: RAZORPAY_KEY,
      amount: Math.round(amount * 100), // paise
      currency: 'INR',
      name: 'Availo',
      description: 'Wallet Top-up',
      handler: function (response) {
        resolve({ paymentId: response.razorpay_payment_id });
      },
      theme: { color: '#FFD700' },
      modal: { animate: true },
      // Prefill is optional
    };
    try {
      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (resp) {
        reject(resp?.error || new Error('Payment failed'));
      });
      rzp.open();
    } catch (err) {
      reject(err);
    }
  });
}

confirmTopupBtn.addEventListener('click', async () => {
  const amt = Number(topupAmountInput.value || 0);
  if (!(amt > 0)) { toast('Enter a valid amount'); return; }
  if (firebaseEnabled && !isAuthed) { toast('Please sign in to add money'); return; }
  confirmTopupBtn.disabled = true;
  try {
    const payRes = await startRazorpayCheckout(amt);
    const meta = payRes.simulated ? { mode: 'local' } : { gateway: 'razorpay', paymentId: payRes.paymentId };
    const r = await topUpWallet(uid, amt, { description: 'Wallet Top-up', meta });
    if (r.ok) { toast('Money added successfully'); closeModal(); topupAmountInput.value = ''; await loadTransactions(true); }
    else {
      const e = String(r.error || '').toLowerCase();
      if (e.includes('permission') || e.includes('permission-denied')) {
        toast('Missing permissions. Sign in and update Firestore rules.');
      } else {
        toast('Could not update wallet after payment');
      }
    }
  } catch (err) {
    console.warn('[Wallet] Payment failed:', err);
    toast('Payment failed, please try again.');
  }
  confirmTopupBtn.disabled = false;
});

payRideBtn.addEventListener('click', async () => {
  const fare = Number(rideAmountInput.value || 0);
  if (!(fare > 0)) { toast('Enter a valid fare'); return; }
  if (firebaseEnabled && !isAuthed) { toast('Please sign in to pay from wallet'); return; }
  payRideBtn.disabled = true;
  try {
    const r = await deductWallet(uid, fare, { description: 'Ride Payment' });
    if (r.ok) { toast('Ride paid from wallet'); rideAmountInput.value = ''; await loadTransactions(true); }
    else { toast(r.error || 'Insufficient balance'); }
  } catch (err) {
    toast('Payment failed');
  }
  payRideBtn.disabled = false;
});

convertRewardsBtn.addEventListener('click', async () => {
  // Simple demo: convert 50 pts => ₹50
  const pts = Number(rewardsPtsEl.textContent || 0);
  if (pts < 50) { toast('Need at least 50 points'); return; }
  convertRewardsBtn.disabled = true;
  try {
    const amt = 50;
    const r = await topUpWallet(uid, amt, { description: 'Rewards conversion', meta: { source: 'rewards' } });
    if (r.ok) {
      toast('Converted 50 points to ₹50');
      rewardsPtsEl.textContent = String(pts - 50);
      await loadTransactions(true);
    } else {
      toast('Conversion failed');
    }
  } catch (_) { toast('Conversion failed'); }
  convertRewardsBtn.disabled = false;
});

// Auth + initial load
onAuthState(async (user) => {
  uid = user?.uid || 'local-dev';
  isAuthed = !!(user && user.uid);
  // Disable actions when Firebase is enabled but user not signed in
  if (firebaseEnabled && !isAuthed) {
    try {
      confirmTopupBtn.disabled = false; // keep clickable to show toast guard
      payRideBtn.disabled = false;
    } catch (_) {}
  }
  // Init balance
  const w = await getWallet(uid);
  currentDisplayed = Number(w.balance || 0);
  balanceEl.innerHTML = `<span class=\"accent\">₹</span>${currentDisplayed.toFixed(2)}`;
  // Listen updates
  try {
    listenWallet(uid, (snap) => {
      const b = Number(snap.balance || 0);
      animateBalance(b);
    });
  } catch (_) { }
  // Transactions
  txCursor = null; totalTxCount = 0;
  await loadTransactions(true);
});
