import { onAuthState, subscribeUserNotifications, markNotificationRead, markAllNotificationsRead, deleteNotification, clearAllNotifications } from './firebase.js';

const sectionsEl = document.getElementById('sections');
const emptyEl = document.getElementById('empty');
const markAllBtn = document.getElementById('markAll');
const clearAllBtn = document.getElementById('clearAll');
const typeFilterEl = document.getElementById('typeFilter');
const toastEl = document.getElementById('toast');

let currentUid = null;
let notifUnsub = null;
let allNotifs = [];
let lastIds = new Set();

function iconFor(type) {
  switch (type) {
    case 'Booking Update': return '🕒';
    case 'Ride Completed': return '🚗';
    case 'Payment Successful': return '💳';
    case 'System Alert': return '⚙️';
    default: return '🔔';
  }
}

function relTime(ts) {
  const d = ts instanceof Date ? ts : (ts?.toDate ? ts.toDate() : new Date(ts));
  const now = new Date();
  const diff = (now - d) / 1000; // seconds
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  const y = now.toDateString() === d.toDateString();
  if (y) return `${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  const yest = new Date(now); yest.setDate(now.getDate() - 1);
  if (yest.toDateString() === d.toDateString()) return `Yesterday ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function groupByDate(list) {
  const now = new Date();
  const yest = new Date(); yest.setDate(now.getDate() - 1);
  const out = { Today: [], Yesterday: [], Earlier: [] };
  for (const n of list) {
    const d = n.timestamp?.toDate ? n.timestamp.toDate() : new Date(n.timestamp || Date.now());
    const ds = d.toDateString();
    if (ds === now.toDateString()) out.Today.push(n);
    else if (ds === yest.toDateString()) out.Yesterday.push(n);
    else out.Earlier.push(n);
  }
  return out;
}

function render() {
  const filt = typeFilterEl?.value || 'all';
  const list = allNotifs.filter(n => filt === 'all' || n.type === filt);
  const groups = groupByDate(list);
  sectionsEl.innerHTML = '';

  let totalRendered = 0;
  for (const key of ['Today', 'Yesterday', 'Earlier']) {
    const items = groups[key];
    if (!items.length) continue;
    const title = document.createElement('div');
    title.className = 'group-title';
    title.textContent = key;
    sectionsEl.appendChild(title);
    for (const n of items) {
      const card = document.createElement('div');
      card.className = 'notif-card' + (!n.isRead ? ' unread' : '');
      card.dataset.id = n.id;
      card.innerHTML = `
        <div class="n-icon" aria-hidden="true">${iconFor(n.type)}</div>
        <div class="n-body">
          <div class="n-title">${n.title || n.type || 'Notification'}</div>
          <p class="n-msg">${n.message || ''}</p>
          <div class="n-meta">
            <span>${relTime(n.timestamp)}</span>
            <span>•</span>
            <span>${n.type || 'Notice'}</span>
          </div>
        </div>
        <div class="n-actions">
          ${!n.isRead ? '<button class="n-btn" data-act="read">Mark read</button>' : ''}
          <button class="trash" title="Delete" data-act="delete" aria-label="Delete">🗑️</button>
        </div>
      `;
      // Interactions
      card.addEventListener('click', async (e) => {
        const target = e.target;
        if (target.closest && target.closest('.n-actions')) return; // action buttons handle below
        if (!n.isRead) {
          await markNotificationRead(currentUid, n.id);
        }
      });
      card.querySelector('[data-act="read"]')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        await markNotificationRead(currentUid, n.id);
      });
      card.querySelector('[data-act="delete"]')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        const el = card;
        el.classList.add('fade-out');
        setTimeout(async () => {
          await deleteNotification(currentUid, n.id);
        }, 160);
      });
      sectionsEl.appendChild(card);
      totalRendered++;
    }
  }

  const hasAny = totalRendered > 0;
  emptyEl.style.display = hasAny ? 'none' : 'block';
}

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function start(userId) {
  if (notifUnsub) { try { notifUnsub(); } catch (_) { } notifUnsub = null; }
  notifUnsub = subscribeUserNotifications(userId, (list) => {
    // sort newest first just in case
    list.sort((a, b) => (b.timestamp?.toMillis?.() || new Date(b.timestamp || 0).getTime()) - (a.timestamp?.toMillis?.() || new Date(a.timestamp || 0).getTime()));

    // Toast for new notifications
    const newOnes = list.filter(n => !lastIds.has(n.id));
    if (lastIds.size && newOnes.length) {
      const msg = newOnes.length === 1 ? (newOnes[0].title || 'New notification') : `${newOnes.length} new notifications`;
      showToast(msg);
    }
    lastIds = new Set(list.map(n => n.id));

    allNotifs = list;
    render();
  });
}

markAllBtn?.addEventListener('click', async () => {
  if (!currentUid) return;
  await markAllNotificationsRead(currentUid);
});

clearAllBtn?.addEventListener('click', async () => {
  if (!currentUid) return;
  if (!confirm('Delete all notifications? This cannot be undone.')) return;
  await clearAllNotifications(currentUid);
});

typeFilterEl?.addEventListener('change', render);

onAuthState((user) => {
  currentUid = user?.uid || null;
  if (!currentUid) {
    // If not signed in, send to sign-in page
    try { window.location.href = './signin.html'; } catch (_) { }
    return;
  }
  start(currentUid);
});
