// Rigwatch map of where PCs are sold. Drawn from our own simplified outline of Australia (no map tiles, no
// third-party requests). Suburb dots merge into numbered bubbles as you zoom out and split as you zoom in.

const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Math.round(+n || 0).toLocaleString('en-AU');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Simplified coastline, in order around the mainland: WA north to south, SA, VIC, NSW, QLD, NT. [lon, lat]
const COAST = {
  wa: [[129,-14.9],[128.1,-15.2],[127.4,-14],[126.6,-13.9],[126,-13.9],[125,-14.6],[124.3,-15.5],[123.6,-16.3],[122.9,-16.4],[122.2,-17.3],[122.2,-18],[121.4,-19],[121,-19.5],[119.8,-20],[119,-20],[117.8,-20.6],[117,-20.6],[116,-21],[115.5,-21.4],[114.6,-21.8],[114,-22.5],[113.6,-24],[113.4,-25.5],[114,-26.5],[114.1,-27.7],[114.6,-28.8],[115,-30],[115.5,-31.3],[115.75,-32],[115.6,-33.3],[115,-33.6],[115.1,-34.3],[116,-35],[117.9,-35.1],[119.5,-34.4],[120.6,-33.9],[121.9,-33.9],[123.5,-33.9],[124.2,-33],[125.5,-32.5],[127,-32.3],[129,-31.7]],
  sa: [[129,-31.7],[131.1,-31.5],[132.5,-32],[133.7,-32.1],[134.3,-33.2],[135.2,-34.5],[135.9,-34.8],[136.5,-33.9],[137.5,-33],[137.8,-32.5],[138,-33.4],[137.6,-34],[137.5,-34.9],[137,-35.2],[137.8,-35.1],[138.1,-34.2],[138.5,-34.9],[138.4,-35.6],[139,-35.6],[139.6,-36.5],[139.9,-37.2],[140.6,-38],[141,-38.05]],
  vic: [[141,-38.05],[141.6,-38.4],[142.5,-38.4],[143.5,-38.8],[144,-38.5],[144.3,-38.35],[144.63,-38.26],[144.5,-38.1],[144.7,-37.95],[144.9,-37.88],[144.97,-37.87],[145.05,-37.95],[145.12,-38.15],[144.95,-38.35],[144.66,-38.31],[144.9,-38.48],[145,-38.5],[145.6,-38.6],[146.4,-39.1],[147.3,-38.3],[148.3,-37.8],[149.5,-37.8],[149.98,-37.5]],
  nsw: [[149.98,-37.5],[150.1,-36.6],[150.2,-35.7],[150.6,-35.1],[150.9,-34.6],[150.95,-34.4],[151.15,-34.1],[151.27,-33.98],[151.32,-33.8],[151.35,-33.5],[151.6,-33.1],[151.8,-32.9],[152.5,-32.3],[152.9,-31.4],[153.16,-30.3],[153.6,-28.6],[153.55,-28.17]],
  qld: [[153.55,-28.17],[153.4,-27.5],[153.1,-26.4],[153.2,-25],[152.4,-24.6],[151.3,-23.8],[150.8,-23.1],[150.5,-22.5],[149.2,-21.2],[148.5,-20.3],[146.8,-19.25],[146,-18.2],[145.8,-16.9],[145.4,-15.5],[144.5,-14.3],[143.5,-13.7],[143.5,-12.5],[142.5,-10.7],[142,-11.5],[141.6,-12.6],[141.6,-13.8],[141.5,-15],[141.1,-16.6],[140.6,-17.5],[139.9,-17.6],[139.2,-17.3],[138,-16.8]],
  nt: [[138,-16.8],[137,-15.9],[136.1,-15.3],[135.5,-14.7],[135.9,-13.6],[136.6,-12.2],[136,-12],[135,-12.2],[133,-11.4],[132,-11.5],[131,-12.2],[130.8,-12.45],[130.2,-12.9],[129.8,-13.7],[129.6,-14.4],[129,-14.9]],
};
// Inland borders.
const QLD_NSW = [[141,-29],[148.9,-29],[150.4,-28.65],[151,-28.9],[151.9,-28.8],[152.5,-28.3],[153.55,-28.17]];
const MURRAY = [[141,-34],[142.4,-34.6],[143.3,-35.3],[144.5,-36],[145.5,-35.9],[146.6,-36],[147.6,-36],[148.2,-36.8],[149.98,-37.5]];
const rev = a => [...a].reverse();
const SHAPES = {
  WA: [...COAST.wa],
  NT: [...COAST.nt, [129,-26], [138,-26]],
  SA: [...COAST.sa, [141,-34], [141,-29], [141,-26], [129,-26]],
  VIC: [...COAST.vic, ...rev(MURRAY).slice(1, -1), [141,-34]],
  NSW: [...COAST.nsw, ...rev(QLD_NSW).slice(1), [141,-34], ...MURRAY.slice(1, -1)],
  QLD: [...COAST.qld, [138,-26], [141,-26], ...QLD_NSW.slice(0, -1)],
  TAS: [[144.7,-40.7],[145.9,-41],[146.6,-41.1],[147.6,-40.9],[148.3,-40.9],[148.3,-42],[148,-42.8],[147.9,-43.2],[147.3,-43.3],[146.9,-43.6],[146,-43.6],[145.4,-42.8],[145.2,-42.2],[144.7,-41.2]],
  ACT: [[149.0,-35.15],[149.4,-35.3],[149.2,-35.9],[148.8,-35.75]],
};
// Where each state's name and its "no suburb given" count sit.
const LABELS = { WA: [121.5,-25.5], NT: [133.4,-19.5], SA: [135.4,-29.5], QLD: [144.5,-22.5], NSW: [146.2,-32.2], VIC: [142.7,-36.7], TAS: [146.6,-42.1], ACT: [150.9,-36.9] };
const CITIES = [['Perth',115.86,-31.95],['Darwin',130.84,-12.46],['Adelaide',138.6,-34.93],['Melbourne',144.96,-37.81],['Hobart',147.33,-42.88],['Canberra',149.13,-35.28],['Sydney',151.21,-33.87],['Brisbane',153.03,-27.47],['Cairns',145.77,-16.92],['Townsville',146.82,-19.26],['Alice Springs',133.88,-23.7]];

const K = 20, W = 790, H = 690;
const px = lon => (lon - 112.1) * 0.9 * K;
const py = lat => (-10 - lat) * K;
const path = pts => 'M' + pts.map(([lo, la]) => `${px(lo).toFixed(1)},${py(la).toFixed(1)}`).join('L') + 'Z';
const MAX_ZOOM = 48;

export function initMap(stage, getDeals, { onOpen } = {}) {
  let deals = [], view = { s: 1, x: 0, y: 0 }, active = null, built = false, anim = 0;
  stage.innerHTML = `<svg class="m-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of Australia showing where PCs are for sale">
    <defs>
      <pattern id="mHalf" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" class="m-land"/><circle cx="3" cy="3" r=".9" class="m-half"/></pattern>
      <radialGradient id="mGlow"><stop offset="0" class="m-glow-in"/><stop offset="1" class="m-glow-out"/></radialGradient>
    </defs>
    <g class="m-world">
      <g class="m-grat">${Array.from({ length: 9 }, (_, i) => 115 + i * 5).map(lo => `<line x1="${px(lo)}" y1="0" x2="${px(lo)}" y2="${H}"/>`).join('')}${Array.from({ length: 7 }, (_, i) => -10 - i * 5).map(la => `<line x1="0" y1="${py(la)}" x2="${W}" y2="${py(la)}"/>`).join('')}</g>
      <g class="m-states">${Object.entries(SHAPES).map(([st, pts]) => `<path d="${path(pts)}" data-st="${st}" vector-effect="non-scaling-stroke"/>`).join('')}</g>
    </g>
    <g class="m-over"></g>
  </svg>
  <div class="m-ctl"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">−</button><button type="button" data-z="reset" aria-label="Show all of Australia">⤢</button></div>
  <div class="m-hint">Scroll or pinch to zoom · drag to move · tap a bubble</div>
  <aside class="m-list" hidden aria-live="polite"></aside>`;
  const svg = stage.querySelector('svg'), world = svg.querySelector('.m-world'), over = svg.querySelector('.m-over');
  const half = svg.querySelector('#mHalf'), list = stage.querySelector('.m-list');

  // Screen units per SVG unit (the SVG scales to its box).
  const unit = () => svg.getBoundingClientRect().width / W || 1;
  const small = () => svg.getBoundingClientRect().width < 480; // phones: smaller marks, tighter merging
  const toScreen = (x, y) => [x * view.s + view.x, y * view.s + view.y];
  const fix = () => {
    const pad = 80;
    view.s = clamp(view.s, 1, MAX_ZOOM);
    view.x = clamp(view.x, W - W * view.s - pad, pad);
    view.y = clamp(view.y, H - H * view.s - pad, pad);
  };

  function points() {
    const bySuburb = new Map(), byState = new Map();
    for (const d of deals) {
      if (d.ll) {
        const key = d.ll.join(',');
        if (!bySuburb.has(key)) bySuburb.set(key, { x: px(d.ll[1]), y: py(d.ll[0]), name: d.loc || '', deals: [] });
        bySuburb.get(key).deals.push(d);
      } else if (d.st) {
        if (!byState.has(d.st)) byState.set(d.st, []);
        byState.get(d.st).push(d);
      }
    }
    return { suburbs: [...bySuburb.values()], byState };
  }
  let P = { suburbs: [], byState: new Map() };

  function clusters() {
    // Merge suburbs closer than ~30 screen pixels at this zoom, biggest first.
    const r = (small() ? 24 : 30) / unit();
    const out = [];
    for (const p of [...P.suburbs].sort((a, b) => b.deals.length - a.deals.length)) {
      const [sx, sy] = toScreen(p.x, p.y);
      const hit = out.find(c => Math.hypot(c.sx - sx, c.sy - sy) < r);
      if (hit) {
        const n = hit.n + p.deals.length;
        hit.x = (hit.x * hit.n + p.x * p.deals.length) / n; hit.y = (hit.y * hit.n + p.y * p.deals.length) / n;
        hit.n = n; hit.members.push(p);
      } else out.push({ sx, sy, x: p.x, y: p.y, n: p.deals.length, members: [p] });
    }
    return out;
  }

  function draw() {
    world.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.s})`);
    half.setAttribute("patternTransform", `scale(${1 / view.s})`);
    svg.style.touchAction = view.s > 1.05 ? 'none' : 'pan-y';
    const k = (small() ? 0.74 : 1) / unit(); // keep marks a steady size on screen
    let html = '';
    for (const [name, lo, la] of CITIES) {
      const [x, y] = toScreen(px(lo), py(la));
      if (x < -40 || y < -20 || x > W + 40 || y > H + 20) continue;
      html += `<g class="m-city" transform="translate(${x} ${y}) scale(${k})"><circle r="2.5"/><text x="6" y="3.5">${esc(name)}</text></g>`;
    }
    for (const [st, [lo, la]] of Object.entries(LABELS)) {
      const [x, y] = toScreen(px(lo), py(la));
      if (x < -60 || y < -30 || x > W + 60 || y > H + 30) continue;
      const loose = P.byState.get(st)?.length || 0;
      html += `<g class="m-region" transform="translate(${x} ${y}) scale(${k})"><text class="m-st-name" text-anchor="middle">${st}</text>${loose ? `<g class="m-loose" data-loose="${st}" tabindex="0" role="button" aria-label="${loose} PCs in ${st} with no suburb given">${small() ? `<rect x="-17" y="7" width="34" height="17" rx="8.5"/><text y="19.5" text-anchor="middle">+${loose}</text>` : `<rect x="-38" y="7" width="76" height="17" rx="8.5"/><text y="19.5" text-anchor="middle">+${loose} no suburb</text>`}</g>` : ''}</g>`;
    }
    for (const [i, c] of clusters().entries()) {
      const [x, y] = toScreen(c.x, c.y);
      if (x < -30 || y < -30 || x > W + 30 || y > H + 30) continue;
      const single = c.members.length === 1;
      const r = single && c.n === 1 ? 5 : clamp(8 + Math.sqrt(c.n) * 2.6, 9, 26);
      const label = single && view.s >= 6 ? `<text class="m-name" x="${r + 5}" y="4">${esc(c.members[0].name.replace(/,\s*[A-Z]{2,3}$/, ''))}</text>` : '';
      const on = active && c.members.includes(active) ? ' on' : '';
      html += `<g class="m-dot${single ? ' one' : ''}${on}" data-c="${i}" transform="translate(${x} ${y}) scale(${k})" tabindex="0" role="button" aria-label="${c.n} PCs ${single ? 'in ' + esc(c.members[0].name) : 'in ' + c.members.length + ' suburbs'}"><circle class="m-halo" r="${r + 6}"/><circle r="${r}"/>${c.n > 1 ? `<text y="4" text-anchor="middle">${c.n}</text>` : ''}${label}</g>`;
    }
    over.innerHTML = html;
    over._clusters = clusters();
  }

  function animateTo(target, ms = 420) {
    cancelAnimationFrame(anim);
    const from = { ...view }, t0 = performance.now();
    const step = now => {
      const t = Math.min(1, (now - t0) / ms), e = 1 - (1 - t) ** 3;
      view = { s: from.s + (target.s - from.s) * e, x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e };
      draw();
      if (t < 1) anim = requestAnimationFrame(step);
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { view = target; draw(); } else anim = requestAnimationFrame(step);
  }
  const zoomAt = (factor, cx = W / 2, cy = H / 2, smooth = true) => {
    const s = clamp(view.s * factor, 1, MAX_ZOOM), f = s / view.s;
    const next = { s, x: cx - (cx - view.x) * f, y: cy - (cy - view.y) * f };
    const keep = view; view = next; fix(); const target = view; view = keep;
    smooth ? animateTo(target) : (view = target, draw());
  };
  const fitTo = members => {
    const xs = members.map(m => m.x), ys = members.map(m => m.y);
    const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
    const s = clamp(Math.min(W / (w * 1.8 + 1), H / (h * 1.8 + 1)), view.s * 1.6, MAX_ZOOM);
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const keep = view; view = { s, x: W / 2 - cx * s, y: H / 2 - cy * s }; fix(); const target = view; view = keep;
    animateTo(target);
  };

  function showList(title, items) {
    const order = d => (d.sec ? 1 : 0);
    const rows = [...items].sort((a, b) => order(a) - order(b) || (+(b.rs?.[0] || 0) - +(a.rs?.[0] || 0)) || a.p - b.p);
    const tag = d => d.sec === 'used' ? 'Used' : d.sec === 'nogpu' ? 'No graphics card' : d.sec === 'vague' ? 'Vague specs' : d.rs ? `Score ${d.rs[0]}` : '';
    list.innerHTML = `<header><b>${esc(title)}</b><span>${rows.length} PC${rows.length === 1 ? '' : 's'}</span><button type="button" data-close aria-label="Close list">×</button></header>
      <ol>${rows.map(d => `<li><button type="button" data-slug="${esc(d.slug)}"><b class="mono">${money(d.p)}</b><span class="m-t">${esc(d.t)}</span><small>${esc(d.g || '')}${tag(d) ? ' · ' + esc(tag(d)) : ''}</small></button></li>`).join('')}</ol>`;
    list.hidden = false;
  }
  const closeList = () => { list.hidden = true; active = null; draw(); };

  function pick(g) {
    const c = over._clusters?.[+g.dataset.c];
    if (!c) return;
    const many = c.members.length > 1;
    if (many && view.s < MAX_ZOOM * 0.95) { fitTo(c.members); return; }
    active = c.members[0];
    showList(many ? `${c.members.length} suburbs` : c.members[0].name, c.members.flatMap(m => m.deals));
    draw();
  }

  // Pointer: drag to pan, two fingers to pinch, wheel to zoom.
  const ptrs = new Map(); let moved = false, pinch = null, start = [0, 0];
  const local = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  svg.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' && view.s <= 1.05 && !ptrs.size) { moved = false; ptrs.set(e.pointerId, local(e)); return; }
    ptrs.set(e.pointerId, local(e)); moved = false; start = local(e); svg.setPointerCapture?.(e.pointerId);
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: view.s }; }
  });
  svg.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId), now = local(e);
    ptrs.set(e.pointerId, now);
    if (ptrs.size === 2 && pinch) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      zoomAt((pinch.s * d / pinch.d) / view.s, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, false); moved = true; return;
    }
    if (e.pointerType === 'touch' && view.s <= 1.05) return; // let the page scroll
    const dx = now[0] - prev[0], dy = now[1] - prev[1];
    if (Math.hypot(now[0] - start[0], now[1] - start[1]) > 5) moved = true;
    view.x += dx; view.y += dy; fix(); draw();
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', e => { e.preventDefault(); const [cx, cy] = local(e); zoomAt(e.deltaY < 0 ? 1.35 : 1 / 1.35, cx, cy); }, { passive: false });
  svg.addEventListener('dblclick', e => { const [cx, cy] = local(e); zoomAt(2, cx, cy); });
  svg.addEventListener('click', e => {
    if (moved) { moved = false; return; }
    const hit = document.elementFromPoint(e.clientX, e.clientY) || e.target; // pointer capture retargets clicks to the svg
    const loose = hit.closest('[data-loose]');
    if (loose) { const st = loose.dataset.loose; active = null; showList(`${st} · no suburb given`, P.byState.get(st) || []); return; }
    const g = hit.closest('.m-dot'); if (g) pick(g);
  });
  svg.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const g = e.target.closest('.m-dot'), loose = e.target.closest('[data-loose]');
    if (g || loose) { e.preventDefault(); g ? pick(g) : loose.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });
  svg.addEventListener('pointerover', e => { const st = e.target.closest('[data-st]'); svg.querySelectorAll('.m-states .hot').forEach(p => p.classList.remove('hot')); st?.classList.add('hot'); });
  stage.querySelector('.m-ctl').addEventListener('click', e => {
    const z = e.target.closest('[data-z]')?.dataset.z;
    if (z === 'in') zoomAt(1.8); else if (z === 'out') zoomAt(1 / 1.8); else if (z === 'reset') { closeList(); animateTo({ s: 1, x: 0, y: 0 }); }
  });
  list.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return closeList();
    const slug = e.target.closest('[data-slug]')?.dataset.slug;
    if (slug) onOpen ? onOpen(slug) : (location.href = `/deal/${slug}/`);
  });
  addEventListener('resize', () => built && draw());

  return {
    async show() {
      if (!built) { deals = await getDeals(); P = points(); built = true; }
      draw();
      return { pcs: deals.length, placed: P.suburbs.reduce((n, p) => n + p.deals.length, 0), suburbs: P.suburbs.length };
    },
  };
}
export { SHAPES };
