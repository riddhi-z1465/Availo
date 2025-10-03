// Rewards page interactions
// - Points/tier dashboard (mocked locally)
// - Recent rewards list
// - Tier progress calculation
// - Countdown timer for limited-time offer
// - Copy promo codes

import { onAuthState } from './firebase.js';

const TIERS = [
  { name: 'Bronze', min: 0, nextAt: 1000 },
  { name: 'Silver', min: 1000, nextAt: 3000 },
  { name: 'Gold', min: 3000, nextAt: Infinity },
];

function getMock(user){
  const uid = user?.uid || 'guest';
  const key = `availo_rewards_${uid}`;
  let data = null;
  try{ data = JSON.parse(localStorage.getItem(key) || 'null'); }catch(_){ }
  if(!data){
    data = {
      points: 1180,
      redeemed: 4,
      recent: [
        { title: '₹50 Cashback', at: Date.now()-86400000 },
        { title: 'Free Priority Booking', at: Date.now()-3*86400000 },
        { title: '5% Ride Credit', at: Date.now()-6*86400000 },
      ]
    };
    try{ localStorage.setItem(key, JSON.stringify(data)); }catch(_){ }
  }
  return data;
}

function calcTier(points){
  if(points >= TIERS[2].min) return TIERS[2];
  if(points >= TIERS[1].min) return TIERS[1];
  return TIERS[0];
}

function renderDashboard(user){
  const data = getMock(user);
  const tier = calcTier(data.points);
  const next = tier.nextAt;
  const base = tier.min;
  const progress = next === Infinity ? 100 : Math.round(((data.points - base) / (next - base)) * 100);
  const needed = next === Infinity ? 0 : Math.max(0, next - data.points);

  const pointsEl = document.getElementById('rw-points');
  const tierEl = document.getElementById('rw-tier');
  const redEl = document.getElementById('rw-redeemed');
  const fill = document.getElementById('rw-progress');
  const label = document.getElementById('rw-progress-text');
  const recent = document.getElementById('rw-recent');

  if(pointsEl) pointsEl.textContent = String(data.points);
  if(tierEl) tierEl.textContent = tier.name;
  if(redEl) redEl.textContent = String(data.redeemed);
  if(fill) fill.style.width = `${Math.max(0, Math.min(progress, 100))}%`;
  if(label){
    if(next === Infinity){ label.textContent = 'Max tier reached — Gold'; }
    else {
      const nextName = tier.name === 'Bronze' ? 'Silver' : 'Gold';
      label.textContent = `${needed} / ${next - base} pts to ${nextName}`;
    }
  }
  if(recent){
    recent.innerHTML = '';
    data.recent.slice(0,5).forEach(item => {
      const li = document.createElement('li');
      const when = new Date(item.at).toLocaleDateString();
      li.textContent = `${item.title} • ${when}`;
      recent.appendChild(li);
    });
  }
}

function setupCountdown(){
  const root = document.querySelector('.countdown');
  if(!root) return;
  const total = Number(root.getAttribute('data-seconds') || '0');
  let end = Date.now() + total*1000;
  const dd = document.getElementById('cd-days');
  const hh = document.getElementById('cd-hours');
  const mm = document.getElementById('cd-mins');
  const ss = document.getElementById('cd-secs');
  const pad = (n)=> String(n).padStart(2,'0');
  const iv = setInterval(()=>{
    const remain = Math.max(0, end - Date.now());
    const s = Math.floor(remain/1000);
    const d = Math.floor(s/86400);
    const h = Math.floor((s%86400)/3600);
    const m = Math.floor((s%3600)/60);
    const sec = s%60;
    if(dd) dd.textContent = pad(d);
    if(hh) hh.textContent = pad(h);
    if(mm) mm.textContent = pad(m);
    if(ss) ss.textContent = pad(sec);
    if(s<=0) clearInterval(iv);
  }, 1000);
}

function setupCopy(){
  document.querySelectorAll('[data-copy]')?.forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      const code = btn.getAttribute('data-copy');
      try{ await navigator.clipboard.writeText(code); }catch(_){ }
      const old = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(()=>{ btn.textContent = old; }, 1200);
    });
  });
}

// Basic navbar toggle for this page
(function(){
  const navLinks = document.getElementById('nav-links');
  document.getElementById('nav-toggle')?.addEventListener('click', ()=>{
    navLinks?.classList.toggle('show');
  });
  navLinks?.addEventListener('click', (e)=>{
    if(e.target.tagName==='A') navLinks.classList.remove('show');
  });
})();

onAuthState(user=>{ renderDashboard(user); });
document.addEventListener('DOMContentLoaded', ()=>{
  renderDashboard(null);
  setupCountdown();
  setupCopy();
});
