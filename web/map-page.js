// Full map page: filters, "go to a suburb", and a list that follows what the map shows.
import { initMap } from './au-map.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Math.round(+n || 0).toLocaleString('en-AU');
const thumb = d => d.img && String(d.img).startsWith('https://i.ebayimg.com/')
  ? `<img src="${esc(d.img.replace(/s-l\d+/, 's-l140'))}" alt="" width="64" height="48" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<img class="mpg-noimg" src="/assets/no-photo-${d.sec === 'laptop' ? 'laptop' : 'desktop'}-sm.webp" alt="" width="64" height="48" loading="lazy" decoding="async">`;
const tag = d => d.sec === 'laptop' ? `${d.laptopUsed ? 'Used laptop' : 'Laptop'}${d.sc ? ' · score ' + d.sc : ''}` : d.sec === 'used' ? (d.cond || 'Used') : d.sec === 'nogpu' ? 'No graphics card' : d.sec === 'vague' ? 'Vague specs' : d.rs ? `Score ${d.rs[0]}` : '';
const LIMIT = 60;
const scoreOf = d => +(d.rs?.[0] ?? (d.sec === 'laptop' ? d.sc : 0)) || 0, unscored = d => (d.sec && d.sec !== 'used' && d.sec !== 'laptop' ? 1 : 0);

const state = { sec: '', gpu: '', max: 0, sort: 'best', picked: null, inView: [] };
const q = new URLSearchParams(location.search);
state.sec = ['full', 'used', 'nogpu', 'vague', 'laptop'].includes(q.get('sec')) ? q.get('sec') : '';
state.gpu = q.get('gpu') || '';
state.max = Number(q.get('max')) || 0;

const load = url => fetch(url).then(r => r.ok ? r.json() : []).catch(() => []);
const getDeals = async () => { const [main, used] = await Promise.all([load('/desk.json'), load('/desk-used.json')]); return [...main, ...used]; };
const passes = d => (!state.sec || (d.sec || 'full') === state.sec) && (!state.gpu || d.g === state.gpu) && (!state.max || d.p <= state.max);

// The map fills the space under the top bar; the floating panels' footprint keeps Australia in the open part.
const stage = $('#mpMap'), side = $('#mpSide'), listBox = $('#mpList');
const setTop = () => document.documentElement.style.setProperty('--mpg-top', `${Math.round($('#top')?.getBoundingClientRect().bottom || 0)}px`);
setTop();
function covered() {
  const s = stage.getBoundingClientRect(), p = { l: 0, r: 0, t: 0, b: 0 };
  const L = listBox.getBoundingClientRect();
  if (L.width && L.width < s.width * 0.6) p.r = s.right - L.left + 12; else if (L.height) p.b = s.bottom - L.top + 8;
  const S = side.getBoundingClientRect();
  if (S.width && S.width < s.width * 0.6 && getComputedStyle(side).display !== 'none') p.l = S.right - s.left + 12; else p.t = 52;
  return p;
}
const map = initMap(stage, getDeals, {
  fill: covered,
  onOpen: open,
  onView: deals => { const key = deals.map(d => d.slug).join(); if (key === state.viewKey) return; state.viewKey = key; state.inView = deals; if (!state.picked) render(); },
  onPick: (title, deals) => { state.picked = { title, deals }; render(); },
});

function open(slug) { if (window.rwOpenDeal) window.rwOpenDeal(slug).then?.(ok => { if (ok === false) location.href = `/deal/${slug}/`; }); else location.href = `/deal/${slug}/`; }

function sorted(list) {
  const rows = [...list];
  if (state.sort === 'price') return rows.sort((a, b) => a.p - b.p);
  if (state.sort === 'new') return rows.sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')));
  return rows.sort((a, b) => unscored(a) - unscored(b) || scoreOf(b) - scoreOf(a) || a.p - b.p);
}

function render() {
  const list = state.picked ? state.picked.deals : state.inView;
  const rows = sorted(list);
  const noun = state.sec === 'laptop' ? 'laptop' : 'PC'; $('#mpCount').textContent = state.picked ? `${state.picked.title} · ${rows.length} ${noun}${rows.length === 1 ? '' : 's'}` : `${rows.length} ${noun}${rows.length === 1 ? '' : 's'} in view`;
  $('#mpBack').hidden = !state.picked;
  $('#mpRows').innerHTML = rows.slice(0, LIMIT).map(d => `<li><button type="button" data-slug="${esc(d.slug)}" data-ll="${d.ll ? esc(d.ll.join(',')) : ''}">${thumb(d)}<span class="mpg-row"><b class="mono">${money(d.p) + (d.ship == null ? ' plus delivery' : '')}</b><span class="mpg-t">${esc(d.t)}</span><small>${esc(d.g || '')}${tag(d) ? ' · ' + esc(tag(d)) : ''} · ${esc(d.loc || d.st || '')}</small></span></button></li>`).join('')
    || '<li class="mpg-empty">No PCs here with these filters. Zoom out or change a filter.</li>';
  $('#mpMore').hidden = rows.length <= LIMIT;
  $('#mpMore').textContent = `Showing ${LIMIT} of ${rows.length}. Zoom in or filter to narrow it down.`;
}

function applyFilters() {
  state.picked = null;
  map.setFilter(passes);
  $$('.mpg-secs [data-sec]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sec === state.sec)));
  const p = new URLSearchParams();
  if (state.sec) p.set('sec', state.sec); if (state.gpu) p.set('gpu', state.gpu); if (state.max) p.set('max', state.max);
  history.replaceState(history.state, '', p.toString() ? `?${p}` : location.pathname);
}

$$('.mpg-secs [data-sec]').forEach(b => b.addEventListener('click', () => { state.sec = b.dataset.sec; applyFilters(); }));
$('#mpGpu').value = state.gpu; $('#mpMax').value = state.max ? String(state.max) : '';
$('#mpGpu').addEventListener('change', e => { state.gpu = e.target.value; applyFilters(); });
$('#mpMax').addEventListener('change', e => { state.max = Number(e.target.value) || 0; applyFilters(); });
$('#mpSort').addEventListener('change', e => { state.sort = e.target.value; render(); });
$('#mpBack').addEventListener('click', () => { state.picked = null; render(); });
$('#mpRows').addEventListener('click', e => { const b = e.target.closest('[data-slug]'); if (b) open(b.dataset.slug); });
$('#mpRows').addEventListener('pointerover', e => { const b = e.target.closest('[data-ll]'); map.highlight(b?.dataset.ll ? b.dataset.ll.split(',').map(Number) : null); });
$('#mpRows').addEventListener('pointerleave', () => map.highlight(null));

// Go to a suburb or postcode, looked up in the browser from our own place list.
let places = null;
const getPlaces = async () => places ||= await load('/au-places.json');
const norm = s => String(s || '').trim().toLowerCase();
$('#mpGo').addEventListener('input', async e => {
  const v = norm(e.target.value); if (v.length < 2) return;
  const rows = (await getPlaces()).filter(r => String(r[0]).startsWith(v) || norm(r[1]).startsWith(v)).slice(0, 12);
  $('#mpPlaces').innerHTML = rows.map(r => `<option value="${esc(r[1])}, ${esc(r[2])} ${esc(r[0])}"></option>`).join('');
});
$('#mpGoForm').addEventListener('submit', async e => {
  e.preventDefault();
  const v = norm($('#mpGo').value); if (!v) return;
  const all = await getPlaces();
  const code = v.match(/\b\d{4}\b/)?.[0], name = v.replace(/,.*$/, '').replace(/\b\d{4}\b/, '').trim();
  const hit = (name && all.find(r => norm(r[1]) === name && (!code || String(r[0]) === code))) || (code && all.find(r => String(r[0]) === code)) || (name && all.find(r => norm(r[1]).startsWith(name)));
  if (!hit) { $('#mpGoStatus').textContent = 'No Australian suburb or postcode matched that.'; return; }
  $('#mpGoStatus').textContent = `Showing PCs around ${hit[1]}, ${hit[2]}.`;
  map.flyTo(Number(hit[3]), Number(hit[4]), 14);
});
$('#mpNear').addEventListener('click', () => {
  if (!navigator.geolocation) { $('#mpGoStatus').textContent = 'Your browser can’t share a location. Type a suburb instead.'; return; }
  $('#mpGoStatus').textContent = 'Finding you…';
  navigator.geolocation.getCurrentPosition(p => { $('#mpGoStatus').textContent = 'Showing PCs near you. Your location stays in your browser.'; map.flyTo(p.coords.latitude, p.coords.longitude, 14); },
    () => { $('#mpGoStatus').textContent = 'Location was not shared. Type a suburb or postcode instead.'; }, { maximumAge: 600000, timeout: 10000 });
});

// Phones: filters open over the map; the list is a sheet that grows when you tap its handle.
const phone = () => matchMedia('(max-width: 760px)').matches;
const setSide = open => { side.classList.toggle('is-open', open); $('#mpFiltersBtn').setAttribute('aria-expanded', String(open)); };
$('#mpFiltersBtn').addEventListener('click', () => setSide(!side.classList.contains('is-open')));
$('#mpSideClose').addEventListener('click', () => setSide(false));
$('#mpGoForm').addEventListener('submit', () => { if (phone()) setSide(false); });
$('#mpNear').addEventListener('click', () => { if (phone()) setSide(false); });
$('#mpGrab').addEventListener('click', () => { const open = !listBox.classList.contains('is-open'); listBox.classList.toggle('is-open', open); $('#mpGrab').setAttribute('aria-expanded', String(open)); });
addEventListener('resize', () => { setTop(); map.refit(); });

await map.show();
map.refit();
applyFilters();
