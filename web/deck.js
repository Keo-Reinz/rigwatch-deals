const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Math.round(+n || 0).toLocaleString('en-AU');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const kmBetweenRadar = (a,b) => { const rad=n=>n*Math.PI/180,dlat=rad(b[0]-a[0]),dlon=rad(b[1]-a[1]),h=Math.sin(dlat/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dlon/2)**2; return 6371.0088*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h)); };
const bearingRadar = (a,b) => { const rad=n=>n*Math.PI/180, y=Math.sin(rad(b[1]-a[1]))*Math.cos(rad(b[0])), x=Math.cos(rad(a[0]))*Math.sin(rad(b[0]))-Math.sin(rad(a[0]))*Math.cos(rad(b[0]))*Math.cos(rad(b[1]-a[1])); return Math.atan2(y,x); };
const GPU_COLOURS = { 'RTX 5050': '#4cc9ff', 'RTX 5060': '#3df5a7', 'RTX 5060 Ti': '#2dd4bf', 'RTX 5070': '#a58bff', 'RTX 5070 Ti': '#ffb547', 'RTX 5080': '#ff5d73', 'RTX 5090': '#ff4fd8' };
const SPARE = ['#7dd3fc', '#c4b5fd', '#fda4af', '#fcd34d', '#86efac', '#f0abfc'];
const BAND = { Excellent: '#3df5a7', Good: '#4cc9ff', Fair: '#ffb547', Skip: '#6d7d90' };
const PARTS = [
  { key: 'Market', i: 2, w: 40, c: '#3df5a7', what: 'Price against similar PCs' },
  { key: 'Speed', i: 3, w: 30, c: '#4cc9ff', what: 'Speed for every $1,000' },
  { key: 'Parts', i: 4, w: 20, c: '#a58bff', what: 'Price against its parts' },
  { key: 'Build', i: 5, w: 10, c: '#ffb547', what: 'Weak spots in the build' },
];
const score = d => d.rs ? +d.rs[0] : +d.sc || 0;
const band = d => d.rs?.[1] || 'Skip';
const bandC = d => BAND[band(d)] || BAND.Skip;
function gpuColour(g) {
  if (GPU_COLOURS[g]) return GPU_COLOURS[g];
  if (/RTX 40/.test(g || '')) return '#94a3b8';
  let h = 0; for (const ch of String(g || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SPARE[h % SPARE.length];
}
function safeImage(d, width = 600, height = 380) {
  if (!d?.img || !String(d.img).startsWith('https://i.ebayimg.com/')) return '';
  return `<img src="${esc(d.img)}" alt="${esc(d.t)}" width="${width}" height="${height}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
}

let D = [];
try {
  const response = await fetch('/desk.json');
  if (!response.ok) throw new Error('Could not load current deal data');
  D = (await response.json()).filter(d => !d.sec); // the radar only shows full-spec, scored PCs
} catch (error) {
  console.error('Rigwatch home interactions could not load deal data.', error);
}
D.sort((a, b) => score(b) - score(a) || a.p - b.p);

const PARTS_DATA = PARTS;
const fams = (() => {
  const groups = new Map();
  D.forEach(d => { if (!groups.has(d.g)) groups.set(d.g, []); groups.get(d.g).push(d); });
  return [...groups.entries()].map(([g, items]) => ({
    g, items, gp: items.reduce((sum, d) => sum + (+d.gp || 0), 0) / Math.max(1, items.length), c: gpuColour(g)
  })).sort((a, b) => a.gp - b.gp);
})();

function initRadar() {
  const cv = $('#radar'), stage = $('#radarStage'), panel = $('#radarPanel'), tip = $('#rtip'), lock = $('#lock');
  if (!cv || !stage || !lock) return;
  const ctx = cv.getContext('2d');
  if (!ctx) { cv.style.background = 'radial-gradient(circle,rgba(61,245,167,.1),transparent 65%)'; return; }
  let W = 0, H = 0, R = 0, cx = 0, cy = 0, dpr = 1, visible = true, hover = null, focusFam = null, nearbyMode = !!window.rwNearbyState?.location;
  const TAU = Math.PI * 2;
  const radial = s => .06 + .9 * Math.min(1, Math.pow(Math.max(0, 100 - s) / 72, .85));
  const minSpan = .16;
  const total = fams.reduce((sum, f) => sum + Math.max(minSpan, f.items.length / Math.max(1, D.length) * TAU), 0) || TAU;
  let angle = -Math.PI / 2;
  const blips = [];
  fams.forEach(f => {
    f.span = Math.max(minSpan, f.items.length / Math.max(1, D.length) * TAU) * TAU / total;
    f.a0 = angle; angle += f.span;
    f.items.forEach(d => {
      const seed = String(d.id || d.slug);
      const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };
      blips.push({ d, f, ang: f.a0 + f.span * (.1 + .8 * hash(seed)), rr: clamp(radial(score(d)) + (hash(seed + 'r') - .5) * .04, .04, .98), ping: -1, lastRev: -1 });
    });
  });
  $('#legend')?.addEventListener('click', e => {
    const button = e.target.closest('button'); if (!button) return;
    focusFam = focusFam === button.dataset.g ? null : button.dataset.g;
    $$('#legend button').forEach(x => x.classList.toggle('on', x.dataset.g === focusFam));
  });
  function resize() {
    const box = stage.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    W = box.width; H = box.height; cv.width = W * dpr; cv.height = H * dpr;
    cx = W / 2; cy = H / 2; R = Math.max(0, Math.min(W, H) / 2 - 34);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
  resize();
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(stage);
  function setRadius(value) { const radius = Math.max(0, Math.min(6, [25,50,100,250,500,1000,4000].indexOf(+value))); if (radius < 0) return; const sel = $('#radius'); if (sel) { sel.value = String(value); sel.dispatchEvent(new Event('change', { bubbles: true })); } }
  const ZOOM_STEPS = [25, 50, 100, 250, 500, 1000, 4000];
  const zoomBy = dir => { const i = Math.max(0, ZOOM_STEPS.indexOf(+(window.rwNearbyState?.radius || 50))); setRadius(ZOOM_STEPS[Math.max(0, Math.min(6, i + dir))]); }; // dir -1 zooms in (smaller radius), +1 zooms out
  $('#radarZoomIn')?.addEventListener('click', () => zoomBy(-1));
  $('#radarZoomOut')?.addEventListener('click', () => zoomBy(1));
  $('#radarMode')?.addEventListener('click', () => { nearbyMode = !nearbyMode; drawOnce(); });
  window.addEventListener('rw-location-change', () => { nearbyMode = !!window.rwNearbyState?.location; drawOnce(); });
  window.addEventListener('rw-radius-change', drawOnce);
  function drawOnce() { if (!reduced) return; frame(performance.now()); }
  let pinchStart = null;
  cv.addEventListener('touchstart', e => { if (e.touches.length === 2) pinchStart = Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY); }, { passive:true });
  cv.addEventListener('touchmove', e => { if (pinchStart == null || e.touches.length !== 2) return; const next=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY); if (Math.abs(next-pinchStart)>32) { const steps=[25,50,100,250,500,1000,4000],i=steps.indexOf(+(window.rwNearbyState?.radius || 50)); setRadius(steps[Math.max(0,Math.min(6,i+(next>pinchStart?-1:1)))]); pinchStart=next; } }, { passive:true });
  cv.addEventListener('touchend', () => { pinchStart=null; }, { passive:true });
  stage.addEventListener('wheel', e => { if (e.ctrlKey || e.target === cv) { e.preventDefault(); const steps=[25,50,100,250,500,1000,4000],i=steps.indexOf(+(window.rwNearbyState?.radius || 50)); setRadius(steps[Math.max(0,Math.min(6,i+(e.deltaY<0?-1:1)))]); } }, { passive:false });

  const lockList = D.slice(0, 6);
  let lockDeal = lockList[0] || null, lockIdx = 0, pinned = false, lockHover = false, lockTimer = performance.now();
  function setLock(d, label) {
    if (!d) return;
    lockDeal = d;
    const current = lock.querySelector('.lock-target');
    if (!current) return;
    current.setAttribute('aria-label', `${label}. Open breakdown for ${d.t}`);
    current.innerHTML = `<span class="ph">${safeImage(d, 54, 54)}</span><span class="meta"><small>${esc(label)}<em>${esc(d.g)}</em></small><span class="lock-title">${esc(d.t)}</span><span class="row"><span>${money(d.p)}</span><b style="color:${bandC(d)}">${score(d)} · ${esc(band(d))}</b></span></span>`;
    lock.classList.remove('flash'); void lock.offsetWidth; lock.classList.add('flash');
  }
  function showTop(index) {
    if (!lockList.length) return;
    lockIdx = (index + lockList.length) % lockList.length;
    pinned = false; setLock(lockList[lockIdx], `Top ${lockIdx + 1} of ${lockList.length}`); lockTimer = performance.now();
  }
  showTop(0);
  lock.addEventListener('click', e => {
    const step = e.target.closest('[data-step]');
    if (step) { e.preventDefault(); e.stopPropagation(); showTop(lockIdx + Number(step.dataset.step)); return; }
    if (e.target.closest('[data-radar-open]')) if (window.rwOpenDeal) window.rwOpenDeal(lockDeal?.slug); else if (lockDeal) location.href = `/deal/${lockDeal.slug}/`;
  });
  lock.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); showTop(lockIdx + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); showTop(lockIdx - 1); }
  });
  lock.addEventListener('pointerenter', () => { lockHover = true; });
  lock.addEventListener('pointerleave', () => { lockHover = false; lockTimer = performance.now(); });

  const start = performance.now(), PERIOD = 6.5;
  let revision = 0, frameNo = 0;
  function frame(now) {
    if (!visible || !W || !H) { if (!reduced) requestAnimationFrame(frame); return; }
    const t = (now - start) / 1000;
    const near = nearbyMode && window.rwNearbyState?.location ? window.rwNearbyState : null;
    const nearRadius = near?.radius || 50;
    const sweep = (-Math.PI / 2 + (reduced ? .6 : t / PERIOD * TAU)) % TAU;
    revision = Math.floor((reduced ? 0 : t) / PERIOD);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const glowBase = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.05);
    glowBase.addColorStop(0, 'rgba(61,245,167,.09)'); glowBase.addColorStop(.6, 'rgba(61,245,167,.02)'); glowBase.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glowBase; ctx.beginPath(); ctx.arc(cx, cy, R * 1.05, 0, TAU); ctx.fill();
    ctx.lineWidth = 1;
    if (near) {
      [0.25,0.5,0.75,1].forEach((part,k) => { const r=R*part; ctx.strokeStyle=k===3?'rgba(148,178,210,.3)':'rgba(148,178,210,.16)';ctx.setLineDash(k===3?[]:[2,5]);ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='rgba(167,180,194,.7)';ctx.font='600 9px Cascadia Code, Consolas, monospace';const km=nearRadius*part, nice=km>=100?Math.round(km/10)*10:Math.round(km); ctx.fillText(nearRadius===4000&&k===3?'Australia':`${nice.toLocaleString('en-AU')} km`,cx+5,cy-r+11); });
    } else [[90, 'EXCELLENT'], [75, 'GOOD'], [60, 'FAIR'], [0, '']].forEach(([s, label]) => {
      const r = (s ? radial(s) : 1) * R;
      ctx.strokeStyle = s ? 'rgba(148,178,210,.16)' : 'rgba(148,178,210,.28)'; ctx.setLineDash(s ? [2, 5] : []); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      if (label) { ctx.setLineDash([]); ctx.fillStyle = 'rgba(167,180,194,.65)'; ctx.font = '600 9px Cascadia Code, Consolas, monospace'; ctx.fillText(s + ' ' + label, cx + 6, cy - r + 12); }
    });
    ctx.setLineDash([]);
    for (let k = 0; k < 120; k++) {
      const a = k / 120 * TAU, long = k % 10 === 0, r1 = R + 4, r2 = R + (long ? 12 : 7);
      ctx.strokeStyle = long ? 'rgba(148,178,210,.4)' : 'rgba(148,178,210,.16)';
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(148,178,210,.08)';
    ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
    if (!near) fams.forEach(f => {
      const dim = focusFam && focusFam !== f.g;
      ctx.strokeStyle = 'rgba(148,178,210,.07)';
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(f.a0) * R * .08, cy + Math.sin(f.a0) * R * .08); ctx.lineTo(cx + Math.cos(f.a0) * R, cy + Math.sin(f.a0) * R); ctx.stroke();
      if (f.span > .22) {
        const mid = f.a0 + f.span / 2, lr = R + 22;
        ctx.save(); ctx.translate(cx + Math.cos(mid) * lr, cy + Math.sin(mid) * lr);
        let rot = mid + Math.PI / 2; if (Math.sin(mid) > 0) rot += Math.PI;
        ctx.rotate(rot); ctx.fillStyle = dim ? 'rgba(109,125,144,.4)' : f.c; ctx.globalAlpha = dim ? 1 : .85;
        ctx.font = '700 9.5px Cascadia Code, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(f.g.replace('RTX ', '').replace('RX ', 'RX '), 0, 0); ctx.restore(); ctx.globalAlpha = 1;
      }
    });
    if (!near && !reduced && ctx.createConicGradient) {
      const wedge = 1.1, conic = ctx.createConicGradient(sweep - wedge, cx, cy), edge = wedge / TAU;
      conic.addColorStop(0, 'rgba(61,245,167,0)'); conic.addColorStop(edge * .7, 'rgba(61,245,167,.06)'); conic.addColorStop(edge, 'rgba(61,245,167,.26)'); conic.addColorStop(Math.min(1, edge + .0005), 'rgba(61,245,167,0)'); conic.addColorStop(1, 'rgba(61,245,167,0)');
      ctx.fillStyle = conic; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    }
    if (!near && !reduced) {
      ctx.strokeStyle = 'rgba(61,245,167,.85)'; ctx.lineWidth = 1.5; ctx.shadowColor = '#3df5a7'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R); ctx.stroke(); ctx.shadowBlur = 0;
    }
    ctx.lineWidth = 1;
    let visibleCount=0, beyondCount=0;
    for (const b of blips) {
      const card = document.querySelector(`[data-deal][data-id="${CSS.escape(b.d.id)}"]`);
      let x, y, pointDistance=null;
      if (near) {
        if (!b.d.ll || !card) { b.visible=false; continue; }
        pointDistance = kmBetweenRadar([near.location.lat,near.location.lon], b.d.ll);
        // Count PCs past the radius before the list filter hides them (the list hides them because of the radius itself).
        if (pointDistance > nearRadius) { b.visible=false; beyondCount++; continue; }
        if (card.dataset.matches === 'false') { b.visible=false; continue; }
        const bearing = bearingRadar([near.location.lat,near.location.lon],b.d.ll), rr=Math.min(1,pointDistance/nearRadius)*R;
        x=cx+Math.sin(bearing)*rr; y=cy-Math.cos(bearing)*rr; b.visible=true; visibleCount++;
      } else { x=cx+Math.cos(b.ang)*b.rr*R; y=cy+Math.sin(b.ang)*b.rr*R; b.visible=true; }
      b.x = x; b.y = y;
      let since = (sweep - b.ang) % TAU; if (since < 0) since += TAU;
      const glow = near || reduced ? .6 : Math.exp(-since * 1.5), dim = focusFam && focusFam !== b.f.g, s = score(b.d);
      if (!reduced && since < .06 && b.lastRev !== revision) { b.lastRev = revision; if (s >= 90) b.ping = t; }
      const base = s >= 90 ? 4.6 : s >= 75 ? 3.8 : s >= 60 ? 3 : 2.2, alpha = dim ? .08 : (.42 + .58 * glow) * (s >= 60 ? 1 : .55);
      ctx.globalAlpha = alpha;
      if (glow > .05 && !dim) {
        const halo = ctx.createRadialGradient(x, y, 0, x, y, base * 5); halo.addColorStop(0, b.f.c); halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha * glow * .55; ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, base * 5, 0, TAU); ctx.fill(); ctx.globalAlpha = alpha;
      }
      ctx.fillStyle = b.f.c; ctx.beginPath(); ctx.arc(x, y, base + glow * 1.2, 0, TAU); ctx.fill();
      if (b.ping > 0 && t - b.ping < 1.4 && !dim) { const p = (t - b.ping) / 1.4; ctx.globalAlpha = (1 - p) * .9; ctx.strokeStyle = b.f.c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, base + p * 22, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.lineWidth = 1;
    }
    if (!reduced && !pinned && !lockHover && !hover && now - lockTimer > 4500) showTop(lockIdx + 1);
    const locked = lockDeal && blips.find(b => b.d === lockDeal && b.visible);
    if (locked) {
      const rot = reduced ? 0 : t * 1.2, rr = 13 + (reduced ? 0 : Math.sin(t * 3) * 1.5);
      ctx.strokeStyle = '#3df5a7'; ctx.lineWidth = 2; ctx.shadowColor = '#3df5a7'; ctx.shadowBlur = 8;
      for (let k = 0; k < 4; k++) { const a = rot + k * Math.PI / 2; ctx.beginPath(); ctx.arc(locked.x, locked.y, rr, a, a + .7); ctx.stroke(); }
      ctx.shadowBlur = 0; ctx.lineWidth = 1; ctx.fillStyle = '#3df5a7'; ctx.font = '700 9px Cascadia Code, Consolas, monospace'; ctx.textAlign = 'left';
      ctx.fillText(pinned ? 'PINNED' : 'LOCK ' + (lockIdx + 1), locked.x + rr + 5, locked.y - rr + 4);
    }
    if (hover) { ctx.strokeStyle = '#edf3f8'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(hover.x, hover.y, 9, 0, TAU); ctx.stroke(); ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(237,243,248,.35)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(hover.x, hover.y); ctx.stroke(); ctx.setLineDash([]); }
    ctx.fillStyle = '#3df5a7'; ctx.shadowColor = '#3df5a7'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
    const deg = Math.round(((sweep + Math.PI / 2) % TAU + TAU) % TAU / TAU * 360);
    if (panel.classList.contains('is-map')) { /* the map owns the header */ } else if (near) { $('#radarTitle').textContent=`Nearby radar · ${nearRadius===4000?'Australia':nearRadius.toLocaleString('en-AU')+' km'} · ${visibleCount} PCs`; $('#radarSub').textContent=''; $('#radarNote').hidden=false; $('#radarNote').textContent=beyondCount?`${beyondCount} more PCs are beyond this radius. Zoom out to see them.`:'Showing all PCs with a clear location in range.'; $('#radarMode').hidden=false; $('#radarMode').textContent='Deal radar'; $('#radarZoomIn').hidden=false; $('#radarZoomOut').hidden=false; $('#radarZoomIn').disabled=nearRadius===25; $('#radarZoomOut').disabled=nearRadius===4000; $('#sweepRead').textContent=`${visibleCount} PCs nearby`; }
    else { $('#radarTitle').textContent='Deal radar'; $('#radarSub').textContent='closer to the centre = better deal'; $('#radarNote').hidden=true; $('#radarMode').hidden=!window.rwNearbyState?.location; $('#radarMode').textContent='Nearby radar'; $('#radarZoomIn').hidden=true; $('#radarZoomOut').hidden=true; if (frameNo++ % 6 === 0) $('#sweepRead').textContent = `SWEEP ${String(deg).padStart(3, '0')}° · ${D.length} PCs`; }
    if (!reduced) requestAnimationFrame(frame);
  }
  frame(start);

  function pick(e) {
    const box = cv.getBoundingClientRect(), mx = e.clientX - box.left, my = e.clientY - box.top;
    let best = null, distance = 196;
    for (const b of blips) { if (!b.visible || (focusFam && focusFam !== b.f.g)) continue; const d2 = (b.x - mx) ** 2 + (b.y - my) ** 2; if (d2 < distance) { distance = d2; best = b; } }
    return { best, mx, my };
  }
  cv.addEventListener('pointermove', e => {
    const { best, mx, my } = pick(e); hover = best; cv.style.cursor = best ? 'pointer' : 'default';
    if (best) {
      const d = best.d;
      tip.innerHTML = `${safeImage(d, 210, 118)}<p>${esc(d.t)}</p><div class="row"><span>${money(d.p)}</span><span class="gpu-tag" style="--c:${best.f.c}">${esc(d.g)}</span><b style="color:${bandC(d)}">${score(d)}</b></div>`;
      const left = mx + 248 > W ? mx - 248 : mx + 18, top = clamp(my - 70, 6, H - 190);
      tip.style.left = `${left}px`; tip.style.top = `${top}px`; tip.classList.add('on');
    } else tip.classList.remove('on');
  });
  cv.addEventListener('pointerleave', () => { hover = null; tip.classList.remove('on'); });
  cv.addEventListener('click', e => {
    const { best } = pick(e); if (!best) return;
    pinned = true; lockDeal = best.d; lockIdx = lockList.indexOf(best.d);
    setLock(best.d, 'Pinned'); if (window.rwOpenDeal) window.rwOpenDeal(best.d.slug); else location.href = `/deal/${best.d.slug}/`;
  });
  cv.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); showTop(lockIdx + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); showTop(lockIdx - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.rwOpenDeal?.(lockDeal?.slug); }
  });
  if (!reduced && matchMedia('(pointer:fine)').matches) {
    panel.parentElement.addEventListener('pointermove', e => {
      const rect = panel.getBoundingClientRect(), px = (e.clientX - rect.left) / rect.width - .5, py = (e.clientY - rect.top) / rect.height - .5;
      panel.style.transform = `rotateY(${px * 6}deg) rotateX(${-py * 5}deg)`;
    });
    panel.parentElement.addEventListener('pointerleave', () => { panel.style.transform = ''; });
  }
}

function dialParts(root, d, fills) {
  const segs = $$('.seg', root);
  let totalWeight = 0, sum = 0;
  PARTS_DATA.forEach(p => { if (d.rs?.[p.i] != null) totalWeight += p.w; });
  PARTS_DATA.forEach((p, k) => {
    const value = d.rs?.[p.i], fill = fills[k] ?? 1, length = (value ?? 0) * fill;
    if (segs[k]) { segs[k].setAttribute('stroke-dasharray', `${length.toFixed(2)} 100`); segs[k].style.visibility = length < .5 ? 'hidden' : 'visible'; }
    if (value != null && totalWeight) sum += value * p.w / totalWeight * fill;
  });
  const complete = fills.every(fill => fill >= 1), number = $('.dn', root), label = $('.db', root);
  if (number) number.textContent = complete ? score(d) : String(Math.round(sum));
  if (label) { label.textContent = complete ? band(d) : 'Scoring…'; label.style.color = complete ? bandC(d) : ''; }
}

function initScoreStory() {
  const d = D[0], dial = $('#bigDial');
  if (!d || !dial) return null;
  const apply = p => {
    const fills = PARTS.map((_, k) => clamp(p * 4.4 - k, 0, 1));
    dialParts(dial, d, fills);
    const active = Math.min(3, Math.floor(p * 4.4));
    $$('.step').forEach((step, k) => step.classList.toggle('on', k === active));
  };
  apply(0);
  // Only one step's details are open at a time, and step 4's are the tallest. Reserve room for the tallest
  // so the column (and the footer below it) keeps one height whichever step is open.
  const box = $('#steps');
  const reserve = () => {
    if (!box) return;
    box.style.minHeight = '';
    const vizs = $$('.step-viz', box);
    const collapsed = box.offsetHeight - vizs.reduce((t, v) => t + v.offsetHeight, 0);
    box.style.minHeight = `${Math.ceil(collapsed + Math.max(0, ...vizs.map(v => Math.min(160, v.scrollHeight))))}px`;
  };
  reserve();
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(reserve, 150); });
  document.fonts?.ready.then(reserve);
  return { deal: d, apply };
}

function initShader() {
  const canvas = $('#bg');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) { canvas.style.background = 'radial-gradient(80% 60% at 70% 10%,rgba(61,245,167,.08),transparent),#05070a'; return; }
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `precision mediump float;uniform vec2 r;uniform float t;uniform float s;uniform vec2 m;
  float h(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract(p.x*p.y);}
  void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy-r*.5)/r.y;float T=t*.12;
    p+=(m-.5)*.06;
    float y1=p.y-.28+s*.35-(sin(p.x*2.1+T)*.14+sin(p.x*3.7-T*.7)*.06);
    float y2=p.y+.18+s*.25-(sin(p.x*1.6-T*.8+1.7)*.16+sin(p.x*4.3+T*.5)*.05);
    float b1=exp(-abs(y1)*9.)*(.55+.45*sin(p.x*6.+T*2.));
    float b2=exp(-abs(y2)*7.)*(.5+.5*sin(p.x*5.-T*1.6+2.));
    float lines=pow(.5+.5*sin((y1)*90.),18.)*exp(-abs(y1)*5.)*.35;
    vec3 c=vec3(.02,.027,.04);
    c+=vec3(.12,.95,.62)*b1*.16;c+=vec3(.25,.7,1.)*b2*.11;c+=vec3(.2,1.,.7)*lines*.12;
    c*=1.-.55*length(uv-vec2(.5,.35));
    c+=(h(gl_FragCoord.xy+t)-.5)*.012;
    gl_FragColor=vec4(c,1.);}`;
  const compile = (type, source) => { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); return shader; };
  const program = gl.createProgram(); gl.attachShader(program, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(program); gl.useProgram(program);
  const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const ur = gl.getUniformLocation(program, 'r'), ut = gl.getUniformLocation(program, 't'), us = gl.getUniformLocation(program, 's'), um = gl.getUniformLocation(program, 'm');
  const scale = .5; let mx = .5, my = .5, tmx = .5, tmy = .5;
  const size = () => { canvas.width = innerWidth * scale; canvas.height = innerHeight * scale; gl.viewport(0, 0, canvas.width, canvas.height); };
  size(); addEventListener('resize', size);
  addEventListener('pointermove', e => { tmx = e.clientX / innerWidth; tmy = 1 - e.clientY / innerHeight; }, { passive: true });
  const start = performance.now();
  const draw = now => {
    if (!document.hidden) {
      mx += (tmx - mx) * .04; my += (tmy - my) * .04;
      const scroll = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight), 0, 1);
      gl.uniform2f(ur, canvas.width, canvas.height); gl.uniform1f(ut, reduced ? 10 : (now - start) / 1000); gl.uniform1f(us, scroll); gl.uniform2f(um, mx, my);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!reduced) requestAnimationFrame(draw);
  };
  draw(start);
}

function goTo(selector) {
  const target = $(selector); if (!target) return;
  if (window.lenis) window.lenis.scrollTo(target, { offset: -100 });
  else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
}

function countUp(element, duration = 1.4) {
  const target = +element.dataset.count, suffix = element.dataset.suf || '';
  if (reduced || !window.gsap) { element.textContent = target + suffix; return; }
  const value = { n: 0 };
  window.gsap.to(value, { n: target, duration, ease: 'power3.out', onUpdate: () => { element.textContent = Math.round(value.n) + suffix; } });
}

function decode(element) {
  if (!element || reduced) return;
  const final = element.textContent, chars = '01#/<>_$%ABCDEFX';
  let frame = 0; const total = 18;
  const timer = setInterval(() => {
    frame++; element.textContent = final.split('').map((ch, i) => ch === ' ' || i < frame / total * final.length ? ch : chars[Math.random() * chars.length | 0]).join('');
    if (frame >= total) { clearInterval(timer); element.textContent = final; }
  }, 40);
}

function initMotion(story) {
  const progress = $('.progress'), top = $('#top'), jump = $('#jump'), all = $('#all'), hero = $('#hero');
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight, value = clamp(scrollY / Math.max(1, max), 0, 1);
    if (progress) progress.style.transform = `scaleX(${value})`;
    top?.classList.toggle('scrolled', scrollY > 20);
    if (jump && all && hero) {
      const r = all.getBoundingClientRect(), h = hero.getBoundingClientRect(), inAll = r.top < innerHeight * .6 && r.bottom > innerHeight * .4;
      jump.classList.toggle('on', h.bottom < innerHeight * .5 && !inAll && !$('.dw')?.classList.contains('is-open'));
      $('#jumpTxt').textContent = r.bottom < 0 ? 'Back to all PCs' : 'Jump to all PCs';
    }
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const sections = ['hero', 'picks', 'all', 'board', 'score'].map(id => $('#' + id)).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const railIO = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) $$('.rail a').forEach(a => a.classList.toggle('on', a.dataset.sec === entry.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(section => railIO.observe(section));
  }
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a || a.getAttribute('href').length < 2) return; e.preventDefault(); goTo(a.getAttribute('href')); });

  if (reduced || !window.gsap || !window.ScrollTrigger) {
    $('#hl')?.style.setProperty('--u', 1);
    $$('.step').forEach(step => step.classList.add('on'));
    if (story) story.apply(1);
    $('#bigWord')?.style.setProperty('--fill', '100%');
    $$('.lb-row,.mp-row,.pick,.panel').forEach(el => el.classList.add('in'));
    return;
  }

  const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);
  const lenis = new window.Lenis({ lerp: .1, smoothWheel: true });
  window.lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  gsap.timeline({ defaults: { ease: 'expo.out' } })
    .from('.eyebrow', { y: 16, opacity: 0, duration: .8 })
    .from('.h1 .ln>span', { yPercent: 110, duration: 1.2, stagger: .1 }, '-=.5')
    .add(() => $('#hl')?.style.setProperty('--u', 1), '-=.6')
    .from('.lede', { y: 18, opacity: 0, duration: .9 }, '-=.9')
    .from('.ctas .btn', { y: 16, opacity: 0, duration: .8, stagger: .08 }, '-=.75')
    .from('#stats .stat', { opacity: 0, y: 18, duration: .8, stagger: .07, onStart: () => $$('#stats [data-count]').forEach(node => countUp(node)) }, '-=.6')
    .from('#radarPanel', { opacity: 0, scale: .94, y: 30, duration: 1.4 }, .2)
    .from('#legend button', { opacity: 0, y: 8, stagger: .03, duration: .5 }, '-=.8');
  $$('.reveal').forEach(el => gsap.fromTo(el, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 97%', once: true, onEnter: () => { el.classList.add('in'); $$('[data-count]', el).forEach(node => countUp(node, 1.2)); } } }));
  $$('.pick').forEach((el, k) => gsap.fromTo(el, { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 1.1, delay: k * .1, ease: 'expo.out', scrollTrigger: { trigger: '#picksGrid', start: 'top 82%', once: true } }));
  $$('.kicker').forEach(kicker => ScrollTrigger.create({ trigger: kicker, start: 'top 90%', once: true, onEnter: () => decode(kicker.querySelector('em')) }));
  if (matchMedia('(min-width: 981px)').matches && story) {
    // No pin: the catalogue above changes height as people filter, which left a pinned stage floating over the cards.
    // The score builds up as the stage scrolls through the view instead.
    ScrollTrigger.create({ trigger: '#scoreStage', start: 'top 85%', end: 'bottom 55%', scrub: true, onUpdate: self => story.apply(self.progress) });
  } else if (story) {
    $$('.step').forEach(step => ScrollTrigger.create({ trigger: step, start: 'top 75%', once: true, onEnter: () => step.classList.add('on') }));
    ScrollTrigger.create({ trigger: '#bigDial', start: 'top 70%', once: true, onEnter: () => { const value = { p: 0 }; gsap.to(value, { p: 1, duration: 2.2, ease: 'power2.inOut', onUpdate: () => story.apply(value.p) }); } });
  }
  // Filtering, tabs and "Show more" change the page height: re-measure every scroll trigger when they do.
  { let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 150); }).observe(document.querySelector('#main') || document.body); }
  gsap.to('#bigWord', { '--fill': '100%', duration: 1.6, ease: 'power2.inOut', scrollTrigger: { trigger: '.big-word', start: 'top 98%', once: true } });
  if (matchMedia('(pointer:fine)').matches) $$('.magnet').forEach(button => {
    button.addEventListener('pointermove', e => { const r = button.getBoundingClientRect(); gsap.to(button, { x: (e.clientX - r.left - r.width / 2) * .25, y: (e.clientY - r.top - r.height / 2) * .35, duration: .4, ease: 'power3.out' }); });
    button.addEventListener('pointerleave', () => gsap.to(button, { x: 0, y: 0, duration: .7, ease: 'elastic.out(1,.4)' }));
  });
  $$('.pick').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.querySelector('.pick-in')?.style.setProperty('--mx', px * 100 + '%'); el.querySelector('.pick-in')?.style.setProperty('--my', py * 100 + '%');
      el.style.transform = `perspective(900px) rotateY(${(px - .5) * 7}deg) rotateX(${(.5 - py) * 6}deg) translateY(-4px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

initShader();
initRadar();
initMotion(initScoreStory());

// Radar | Map switch: the map shows where every PC in the catalogue is sold.
import('./au-map.js').then(({ initMap }) => {
  const panel = $('#radarPanel'), stage = $('#mapStage');
  if (!panel || !stage) return;
  const getDeals = async () => {
    const load = url => fetch(url).then(r => r.ok ? r.json() : []).catch(() => []);
    const [main, used] = await Promise.all([load('/desk.json'), load('/desk-used.json')]);
    return [...main, ...used];
  };
  const map = initMap(stage, getDeals, { onOpen: slug => window.rwOpenDeal ? window.rwOpenDeal(slug) : (location.href = '/deal/' + slug + '/') });
  const title = $('#radarTitle').textContent, sub = $('#radarSub').textContent;
  $$('.rp-views [data-view]', panel).forEach(b => b.addEventListener('click', async () => {
    const isMap = b.dataset.view === 'map';
    $$('.rp-views [data-view]', panel).forEach(x => x.setAttribute('aria-selected', String(x === b)));
    panel.classList.toggle('is-map', isMap);
    stage.hidden = !isMap;
    if (isMap) {
      $('#radarTitle').textContent = 'Where they’re sold';
      $('#radarSub').textContent = 'loading…';
      const n = await map.show();
      $('#radarSub').textContent = `${n.placed} PCs in ${n.suburbs} suburbs`;
    } else { $('#radarTitle').textContent = title; $('#radarSub').textContent = sub; }
  }));
});
