// Availo Home: Auto marketing popup notifications
// Appears every 15s, auto-hides after ~4.5s, only one visible

(function(){
  // Track first user interaction so we can use APIs that require activation (e.g., vibrate)
  let userInteracted = false;
  const markInteracted = () => { userInteracted = true; try{ window.removeEventListener('pointerdown', markInteracted); window.removeEventListener('keydown', markInteracted); }catch(_){} };
  window.addEventListener('pointerdown', markInteracted, { once: true });
  window.addEventListener('keydown', markInteracted, { once: true });
  const marketingNotifications = [
    { kind: "gift", title: "Festive Offer", message: "Get 20% off on your next ride! Use code AVAIL20." },
    { kind: "car", title: "Driver Nearby", message: "A vehicle is available near your location now!" },
    { kind: "wallet", title: "Wallet Bonus", message: "Top-up ₹500 and earn ₹50 cashback instantly." },
    { kind: "clock", title: "Evening Saver", message: "Save ₹30 on rides booked between 6–9 PM today." },
    { kind: "bolt", title: "Quick Ride", message: "Book now and get instant vehicle confirmation!" }
  ];

  // Inject minimal styles once
  function ensureStyles(){
    if(document.getElementById('hp-toast-styles')) return;
    const st = document.createElement('style');
    st.id = 'hp-toast-styles';
    st.textContent = `
      .hp-toast{position:fixed;z-index:1200;right:20px;bottom:20px;max-width:320px;width:calc(100% - 24px);box-sizing:border-box;
        background:#fff;border-left:4px solid var(--gold);color:#111;border:1px solid #e5e7eb;border-radius:12px;
        box-shadow:0 12px 28px rgba(0,0,0,.18);padding:12px 14px;display:flex;gap:10px;align-items:flex-start;
        opacity:0;transform:translateY(18px);animation:hpFadeInUp .45s ease forwards}
      .hp-toast.hide{animation:hpFadeOutDown .28s ease forwards}
      .hp-ico{flex:0 0 auto;width:32px;height:32px;border-radius:10px;display:grid;place-items:center;background:#fff7cc;border:1px solid #f2e49a}
      .hp-ico svg{width:18px;height:18px;stroke:#a17900}
      .hp-body{flex:1;min-width:0}
      .hp-title{margin:0 0 2px;font-weight:800}
      .hp-msg{margin:0;color:#4b5563;font-size:13px}
      .hp-close{background:transparent;border:0;cursor:pointer;color:#6b7280;line-height:1;font-size:18px;padding:2px 4px;border-radius:6px}
      .hp-close:hover{color:#111}
      @keyframes hpFadeInUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
      @keyframes hpFadeOutDown{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(10px)}}
      @media (max-width: 560px){ .hp-toast{left:12px;right:12px;max-width:unset} }
    `;
    document.head.appendChild(st);
  }

  let idx = Math.floor(Math.random()*marketingNotifications.length);
  let showing = null; // current toast element
  let timer = null;
  let dismissTimer = null;

  function svgFor(kind){
    // Feather-like stroked icons
    const base = 'fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
    switch(kind){
      case 'gift': return `<svg viewBox="0 0 24 24" ${base}><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5" rx="1"/><path d="M12 22V7"/><path d="M12 7s-2.5-4-5-3 0 3 0 3h5"/><path d="M12 7s2.5-4 5-3 0 3 0 3h-5"/></svg>`;
      case 'car': return `<svg viewBox="0 0 24 24" ${base}><path d="M3 13l2-6h14l2 6"/><path d="M5 13h14"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>`;
      case 'wallet': return `<svg viewBox="0 0 24 24" ${base}><path d="M20 7H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14V7z"/><path d="M20 7V5a2 2 0 0 0-2-2H6"/><circle cx="16" cy="12" r="1"/></svg>`;
      case 'clock': return `<svg viewBox="0 0 24 24" ${base}><circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/></svg>`;
      case 'bolt': return `<svg viewBox="0 0 24 24" ${base}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;
      default: return `<svg viewBox="0 0 24 24" ${base}><path d="M18 8a6 6 0 1 1-12 0"/><path d="M9 21h6"/></svg>`;
    }
  }

  function vibrate(){
    try{
      const ua = navigator.userActivation;
      const allowed = !!(navigator.vibrate && (ua?.hasBeenActive || userInteracted));
      if(allowed){ navigator.vibrate(10); }
    }catch(_){}
  }
  function beep(){ try{ const ctx = new (window.AudioContext||window.webkitAudioContext)(); const o=ctx.createOscillator(); const g=ctx.createGain(); o.connect(g); g.connect(ctx.destination); o.type='sine'; o.frequency.setValueAtTime(880, ctx.currentTime); g.gain.setValueAtTime(0.001, ctx.currentTime); g.gain.linearRampToValueAtTime(0.03, ctx.currentTime+0.01); o.start(); setTimeout(()=>{ g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime+0.2); o.stop(); ctx.close(); }, 180); }catch(_){} }

  function showNext(){
    ensureStyles();
    const data = marketingNotifications[idx % marketingNotifications.length]; idx++;

    // If already showing, hide it first
    if(showing){ try{ showing.classList.add('hide'); }catch(_){ }
      clearTimeout(dismissTimer);
      setTimeout(()=>{ try{ showing.remove(); }catch(_){}; create(); }, 240);
      return;
    }
    create();
    function create(){
      const el = document.createElement('div');
      el.className = 'hp-toast';
      el.setAttribute('role','status');
      el.setAttribute('aria-live','polite');
      el.innerHTML = `
        <div class="hp-ico" aria-hidden="true">${svgFor(data.kind)}</div>
        <div class="hp-body">
          <div class="hp-title">${data.title||'Availo'}</div>
          <p class="hp-msg">${data.message||''}</p>
        </div>
        <button class="hp-close" aria-label="Dismiss">×</button>
      `;
      document.body.appendChild(el);
      showing = el;
      // Interactions
      el.querySelector('.hp-close')?.addEventListener('click', ()=> hide(el));
      // Auto hide after ~4.5s
      dismissTimer = setTimeout(()=> hide(el), 4600);
      // Optional subtle feedback
      vibrate();
      // beep(); // uncomment to enable a soft sound
    }
  }

  function hide(el){
    if(!el) return;
    try{ el.classList.add('hide'); }catch(_){ }
    setTimeout(()=>{ if(showing===el) showing=null; try{ el.remove(); }catch(_){ } }, 260);
  }

  function start(){
    // Skip if not on home page anchor; safe to run anyway
    showNext();
    timer = setInterval(showNext, 15000);
    document.addEventListener('visibilitychange', ()=>{
      if(document.hidden){ clearInterval(timer); timer=null; }
      else if(!timer){ timer = setInterval(showNext, 12000); }
    });
    window.addEventListener('beforeunload', ()=>{ try{ clearInterval(timer); }catch(_){} });
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
