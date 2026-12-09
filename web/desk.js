// Deal desk behaviour. Everything stays in this browser (localStorage); no network calls except /desk.json.
import { parseCommand } from './smart-search.js';
import { breakdown, money, esc } from './desk-render.js';
import { leaderboard, marketPulse } from './boards.js';
import { compareIds, toggleCompare } from './compare-ui.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const get = (k, f) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? f; } catch { return f; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
const isHome = document.body.classList.contains('is-home');

// Theme
$('[data-theme-toggle]')?.addEventListener('click', () => { root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light'; set('rw-theme', root.dataset.theme); });

// Toast
let toastTimer;
function toast(text) { const t = $('.toast'); if (!t) return; t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600); }

// Freshness
(function freshness() {
  const box = $('.fresh'), at = box?.dataset.refreshed; if (!at) return;
  const hours = (Date.now() - new Date(at).getTime()) / 3600000, h = Math.floor(hours);
  const next = Math.max(0, Math.ceil(6 - (hours % 6)));
  $('[data-fresh-text]', box).textContent = h < 1 ? 'Checked under an hour ago' : `Checked ${h} hour${h === 1 ? '' : 's'} ago`;
  $('[data-fresh-sub]', box).textContent = hours > 13 ? 'checks are running late' : `next check in about ${next} hour${next === 1 ? '' : 's'}`;
  box.classList.toggle('is-late', hours > 7 && hours <= 13); box.classList.toggle('is-stale', hours > 13);
})();

// Mobile menu
const menuBtn = $('[data-menu]');
menuBtn?.addEventListener('click', () => { const open = menuBtn.getAttribute('aria-expanded') !== 'true'; menuBtn.setAttribute('aria-expanded', String(open)); $('#site-nav')?.classList.toggle('is-open', open); });

// Watch list and compare
const watches = get('rw-watch', {});
function syncWatch() {
  const n = Object.keys(watches).length; const c = $('#watch-count'); if (c) { const hits = targetHits().length; c.textContent = n; c.classList.toggle('is-zero', !n); c.classList.toggle('has-hit', hits > 0); c.title = hits ? `${hits} watched PC${hits === 1 ? ' is' : 's are'} at or under your target price` : ''; }
  for (const b of $$('[data-watch]')) { const on = !!watches[b.dataset.watch]; b.setAttribute('aria-pressed', String(on)); const l = $('[data-watch-label]', b); if (l) l.textContent = on ? 'Watching' : 'Watch'; }
  const ids = compareIds(); const cc = $('#compare-count'); if (cc) cc.textContent = ids.length;
  for (const b of $$('[data-compare]')) { const on = ids.includes(b.dataset.compare); b.setAttribute('aria-pressed', String(on)); const l = $('[data-compare-label]', b); if (l) l.textContent = on ? 'In compare' : 'Compare'; }
}
const priceOf = id => { const c = document.querySelector(`[data-deal][data-id="${CSS.escape(id)}"]`); return c ? +c.dataset.price : dealsById?.[id]?.p; };
// A watched PC keeps its title and graphics card, so the watch list can still name it and suggest similar PCs after the listing ends.
function snapshotOf(id) {
  const d = dealsById?.[id], c = document.querySelector(`[data-deal][data-id="${CSS.escape(id)}"]`);
  const t = d?.t || c?.querySelector('h3')?.textContent?.trim() || '', g = d?.g || c?.dataset.gpu || '', slug = d?.slug || c?.dataset.slug || '';
  return { t: t.slice(0, 140), g, slug };
}
// Deal pages have no card to read, so fill in the saved price and name from the deal files.
function fillWatch(id) { loadAll().then(() => { const d = dealsById[id], w = watches[id]; if (!d || !w) return; Object.assign(w, { price: w.price ?? d.p, t: d.t.slice(0, 140), g: d.g || '', slug: d.slug }); set('rw-watch', watches); syncWatch(); }).catch(() => {}); }
// Price targets: a watched PC at or under the price its watcher set lights the Watch list count.
function targetHits() { return Object.entries(watches).filter(([id, w]) => { const p = priceOf(id); return w.target > 0 && p > 0 && p <= w.target; }).map(([id]) => id); }
document.addEventListener('click', e => {
  const w = e.target.closest('[data-watch]');
  if (w) { e.preventDefault(); e.stopImmediatePropagation(); const id = w.dataset.watch; if (watches[id]) { delete watches[id]; toast('Removed from your watch list'); } else { watches[id] = { price: priceOf(id) ?? null, date: new Date().toISOString(), ...snapshotOf(id) }; toast('Added to your watch list'); if (watches[id].price == null || !watches[id].t) fillWatch(id); } set('rw-watch', watches); syncWatch(); return; }
  const c = e.target.closest('[data-compare]');
  if (c) { const before = compareIds().length; const ids = toggleCompare(c.dataset.compare); toast(ids.includes(c.dataset.compare) ? `Added to compare (${ids.length} of 3)` : before >= 3 && !ids.includes(c.dataset.compare) ? 'Compare holds 3 PCs. Remove one first.' : 'Removed from compare'); syncWatch(); }
});
syncWatch();

// Since you last looked (home only)
(function since() {
  const box = $('[data-since]'); if (!box || !isHome) return;
  const now = Object.fromEntries($$('[data-deal]:not([data-sec])').map(c => [c.dataset.id, +c.dataset.price]));
  const last = get('rw-last', null);
  if (!last || Date.now() - new Date(last.at).getTime() > 3600000) set('rw-last', { at: new Date().toISOString(), prices: now });
  if (!last?.prices) return;
  const ids = Object.keys(now), fresh = ids.filter(id => !(id in last.prices)), drops = ids.filter(id => id in last.prices && now[id] < last.prices[id]);
  const watched = Object.entries(watches).filter(([id, w]) => id in now && w.price && now[id] !== w.price);
  const gone = Object.keys(watches).filter(id => !(id in now)).length, hits = targetHits().filter(id => id in now);
  if (!fresh.length && !drops.length && !watched.length && !gone && !hits.length) return;
  const when = new Date(last.at).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const chip = (n, label, cls, filter) => n ? `<button type="button" class="since-chip ${cls}" ${filter ? `data-since-filter="${filter}"` : ''}><b>${n}</b> ${label}</button>` : '';
  box.innerHTML = `<p class="eyebrow">Since you last looked · ${esc(when)}</p><div class="since-chips">${chip(fresh.length, fresh.length === 1 ? 'new PC' : 'new PCs', 'c-green', 'new')}${chip(drops.length, drops.length === 1 ? 'price drop' : 'price drops', 'c-blue', 'drops')}${hits.length ? `<a class="since-chip c-green" href="/watchlist/"><b>${hits.length}</b> at or under your target price</a>` : ''}${chip(watched.length, 'watched PC' + (watched.length === 1 ? '' : 's') + ' changed price', 'c-amber', 'watch')}${gone ? `<span class="since-chip c-muted"><b>${gone}</b> watched PC${gone === 1 ? '' : 's'} no longer listed</span>` : ''}</div><p class="muted small">Worked out in your browser. No account needed.</p>`;
  box.hidden = false;
  const sets = { new: new Set(fresh), drops: new Set(drops), watch: new Set(watched.map(w => w[0])) };
  box.addEventListener('click', e => { const b = e.target.closest('[data-since-filter]'); if (!b) return; state.only = state.only === b.dataset.sinceFilter ? null : b.dataset.sinceFilter; state.onlySet = sets[state.only] || null; $$('[data-since-filter]', box).forEach(x => x.classList.toggle('is-on', x.dataset.sinceFilter === state.only)); apply(); $('#all')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); });
})();

// Filters, sort, search
const PAGE = 25;
const params = new URLSearchParams(location.search);
var state = { budget: params.get('budget') || 'any', gpus: (params.get('gpu') || '').split(',').filter(Boolean), toggles: new Set((params.get('only') || '').split(',').filter(Boolean)), sort: params.get('sort') === 'nearest' && !get('rw-loc', null) ? 'score' : params.get('sort') || (get('rw-loc', null) ? 'nearest' : 'score'), vram: +params.get('vram') || 0, sec: ['full', 'used', 'nogpu', 'vague'].includes(params.get('sec')) ? params.get('sec') : 'all', band: params.get('band') || 'any', view: 'cards', q: params.get('q') || '', limit: PAGE, only: null, onlySet: null };
if (!['all', 'full', 'used'].includes(state.sec) && state.sort === 'score') state.sort = 'price'; // unscored tabs list cheapest first
const query = $('#query'), query2 = $('#q2'); if (query) query.value = state.q; if (query2) query2.value = state.q; if ($('#price')) $('#price').value = state.budget; if ($('#sort')) $('#sort').value = state.sort; if ($('#vram')) $('#vram').value = String(state.vram);
const cards = $$('#deal-grid [data-deal]');
const secOf = c => c.dataset.sec || 'full';
// "All PCs" (the default tab) shows every section: scored PCs first, best first, then unscored ones.
const inSec = (c, sec = state.sec) => sec === 'all' || secOf(c) === sec;
// Graphics picker: brand, then series, then model. Each step narrows the filter; models with no PCs stay listed.
const gpuPick = $('#gpuPick'), readCatalog = v => { try { return JSON.parse(v || '[]'); } catch { return []; } };
const catalogs = { full: readCatalog(gpuPick?.dataset.catalog), used: readCatalog(gpuPick?.dataset.catalogUsed) };
catalogs.all = (() => { // full and used catalogs merged, counts added
  const brands = new Map();
  for (const b of [...catalogs.full, ...catalogs.used]) {
    const nb = brands.get(b.brand) || { brand: b.brand, n: 0, series: [] }; nb.n += b.n || 0; brands.set(b.brand, nb);
    for (const s of b.series || []) {
      let ns = nb.series.find(x => x.name === s.name); if (!ns) nb.series.push(ns = { name: s.name, n: 0, models: [] }); ns.n += s.n || 0;
      for (const [m, n] of s.models || []) { const nm = ns.models.find(x => x[0] === m); if (nm) nm[1] = (nm[1] || 0) + (n || 0); else ns.models.push([m, n || 0]); }
    }
  }
  return [...brands.values()];
})();
const scored = () => state.sec === 'all' || state.sec === 'full' || state.sec === 'used';
// Lower-rated sellers: off on every visit; switching on asks first. Slider choices are remembered in this browser.
const LR_PCT = [98, 97, 95, 90, 85, 80, 0], LR_COUNT = [20, 10, 5, 1, 0];
const lrSaved = get('rw-lowrated', {});
const lr = { on: false, touched: false, pct: LR_PCT.includes(lrSaved.pct) ? lrSaved.pct : 90, count: LR_COUNT.includes(lrSaved.count) ? lrSaved.count : 5, loading: null };
function lrPass(c) { return lr.on && +c.dataset.spct >= lr.pct && +c.dataset.scount >= lr.count; }
function lrUi() {
  const pctOut = $('#lrPctOut'); if (!pctOut) return;
  const rule = $('#sellerRule'); if (rule) rule.textContent = lr.on ? `Lower-rated sellers are switched on (down to ${lr.pct ? lr.pct + '%' : 'any rating'}${lr.count ? ` from ${lr.count}+ ratings` : ''}); every other seller has 98%+ positive feedback from 20+ ratings.` : 'Every seller has 98%+ positive feedback from 20+ ratings.';
  pctOut.textContent = lr.pct ? lr.pct + '%' : 'Any'; $('#lrCountOut').textContent = lr.count ? lr.count + '+' : 'Any';
  $('#lrPct').value = String(LR_PCT.indexOf(lr.pct)); $('#lrCount').value = String(LR_COUNT.indexOf(lr.count));
  $('#lrWarn').hidden = !(lr.pct < 90 || lr.count < 5);
  const shown = cards.filter(c => c.dataset.lr && lrPass(c)).length, note = $('#lrNote');
  note.hidden = !lr.on; note.textContent = lr.on ? `Showing ${shown} PC${shown === 1 ? '' : 's'} from lower-rated sellers, marked in amber. Pay only through eBay checkout.` : '';
}
function loadLowRated() {
  return lr.loading ||= Promise.all([fetch('/lowrated-cards.html').then(r => r.ok ? r.text() : ''), fetch('/desk-lowrated.json').then(r => r.ok ? r.json() : []).catch(() => [])]).then(([html, list]) => {
    const doc = new DOMParser().parseFromString(html, 'text/html'), grid = $('#deal-grid'), body = $('[data-catalog-table] tbody');
    const tpl = doc.querySelector('#lrCards');
    for (const c of tpl ? [...tpl.content.children] : []) { const node = document.importNode(c, true); grid.append(node); cards.push(node); }
    for (const row of doc.querySelectorAll('#lrRows tr')) body?.append(document.importNode(row, true));
    return loadDeals().then(() => { for (const d of list) { dealsById[d.id] = d; dealsBySlug[d.slug] = d; } });
  }).catch(() => { lr.loading = null; toast('Lower-rated listings could not load. Try again.'); });
}
// Section 3 boards follow the lower-rated switch: the same PCs the catalogue shows (new PCs with full specs).
function refreshBoards() {
  const lb = $('#lb'), mp = $('#mp'); if (!lb || !mp) return;
  loadDeals().then(() => {
    const list = Object.values(dealsById).filter(d => !d.sec && !d.rt && (!d.lr || (lr.on && +d.sellerPct >= lr.pct && +d.sellerCount >= lr.count)));
    const top = lb.scrollTop; lb.innerHTML = leaderboard(list); lb.scrollTop = top;
    const keep = $('.mp-scroll', mp)?.scrollTop || 0; mp.innerHTML = marketPulse(list); const sc = $('.mp-scroll', mp); if (sc) sc.scrollTop = keep;
  }).catch(() => {});
}
function lrSet(on) {
  lr.on = on; lr.touched = true; state.limit = PAGE;
  $('#lrSwitch')?.setAttribute('aria-checked', String(on)); const panel = $('#lrPanel'); if (panel) panel.hidden = !on;
  if (on) loadLowRated().then(() => { apply(false); reveal(); refreshBoards(); }); else { apply(false); refreshBoards(); }
}
const catalogNow = () => catalogs[state.sec] || catalogs.full;
const gpuSel = { brand: '', series: '', model: '' };
(function selFromParam() {
  const raw = params.get('gpu') || ''; if (!raw) return;
  const [a, b, c] = raw.split('|');
  const catalog = [...catalogNow(), ...catalogs.full];
  if (catalog.some(x => x.brand === a)) { Object.assign(gpuSel, { brand: a, series: b || '', model: c || '' }); return; }
  for (const br of catalog) for (const s of br.series) if (s.models.some(m => m[0] === a)) { Object.assign(gpuSel, { brand: br.brand, series: s.name, model: a }); return; }
})();
function gpuNames() {
  const b = [...catalogNow(), ...catalogs.full].find(x => x.brand === gpuSel.brand); if (!b) return [];
  if (gpuSel.model) return [gpuSel.model];
  return (gpuSel.series ? b.series.filter(s => s.name === gpuSel.series) : b.series).flatMap(s => s.models.map(m => m[0]));
}
// Live counts: how many PCs each card would show with every other filter as it is now (lower-rated sellers, state,
// budget, search...). Null until the first apply(), then the server's counts are replaced.
let liveCounts = null;
const withCounts = catalog => !liveCounts ? catalog : catalog.map(b => {
  const series = b.series.map(s => { const models = s.models.map(m => [m[0], liveCounts.get(m[0]) || 0]); return { ...s, models, n: models.reduce((t, m) => t + m[1], 0) }; });
  return { ...b, series, n: series.reduce((t, s) => t + s.n, 0) };
});
function renderPicker() {
  if (!gpuPick) return;
  const catalog = withCounts(catalogNow()), b = catalog.find(x => x.brand === gpuSel.brand), s = b?.series.find(x => x.name === gpuSel.series);
  $('#gpuBrand').innerHTML = `<option value="">Any brand</option>${catalog.map(x => `<option value="${esc(x.brand)}">${esc(x.brand)} (${x.n})</option>`).join('')}`;
  $('#gpuBrand').value = gpuSel.brand;
  const series = $('#gpuSeries'), model = $('#gpuModel');
  series.innerHTML = `<option value="">${b ? 'Any ' + esc(b.brand) + ' series' : 'Any series'}</option>${(b?.series || []).map(x => `<option value="${esc(x.name)}">${esc(x.name)} (${x.n})</option>`).join('')}`;
  series.value = gpuSel.series; series.disabled = !b;
  model.innerHTML = `<option value="">${s ? 'Any ' + esc(s.name.replace(/ series$/, '')) : 'Any model'}</option>${(s?.models || []).map(m => `<option value="${esc(m[0])}">${esc(m[0])} (${m[1] || 'none right now'})</option>`).join('')}`;
  model.value = gpuSel.model; model.disabled = !s;
  $('#gpuClear').hidden = !gpuSel.brand;
}
function setGpu(next) { Object.assign(gpuSel, next); state.gpus = gpuNames(); state.limit = PAGE; renderPicker(); apply(); }
state.gpus = gpuSel.brand ? gpuNames() : state.gpus;
const SEC_TEXT = {
  all: { head: n => `All <span id="allCount">${n}</span> PCs, <span class="dim">best first.</span>`, note: '' },
  full: { head: n => `<span id="allCount">${n}</span> PCs with full specs, <span class="dim">best first.</span>`, note: '' },
  used: { head: n => `<span id="allCount">${n}</span> used and refurbished PCs, <span class="dim">best first.</span>`, note: 'From the same reliable sellers. Each one is scored against other used and refurbished PCs, not against new ones, so a used PC’s score tells you how it compares with what else is on the second-hand market. Check the condition and warranty on eBay before you buy.' },
  nogpu: { head: n => `<span id="allCount">${n}</span> PCs <span class="dim">without a graphics card.</span>`, note: 'From the same reliable sellers. These have graphics built into the processor, or come without a graphics card, so they aren’t scored or compared with the gaming PCs. Cheapest first.' },
  vague: { head: n => `<span id="allCount">${n}</span> PCs <span class="dim">with vague specs.</span>`, note: 'From the same reliable sellers, but the listing doesn’t name the graphics card or processor model, so we can’t score them. Ask the seller for the exact parts before you buy. Cheapest first.' }
};
const RADII = [25, 50, 100, 250, 500, 1000, 4000];
let places = null, placesLoading = null;
const loadPlaces = () => placesLoading ||= fetch('/au-places.json').then(r => { if (!r.ok) throw new Error('Place data unavailable'); return r.json(); }).then(rows => places = rows);
const radiusFromUrl = +params.get('radius') || 50;
const nearby = { location: get('rw-loc', null), radius: RADII.includes(radiusFromUrl) ? radiusFromUrl : 50, state: params.get('state') || 'all' };
window.rwNearbyState = nearby;
const kmBetween = (a, b) => { const rad = n => n * Math.PI / 180, dlat = rad(b[0] - a[0]), dlon = rad(b[1] - a[1]), h = Math.sin(dlat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dlon / 2) ** 2; return 6371.0088 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)); };
function setLocation(loc) { nearby.location = loc; if (loc) set('rw-loc', loc); else { try { localStorage.removeItem('rw-loc'); } catch {} } $('#forgetLocation').hidden = !loc; if (loc) $('#nearInput').value = loc.label || ''; if ($('#sort')) { const option = $('#sort').querySelector('[value="nearest"]'); if (option) option.hidden = !loc; if (loc && state.sort === 'score') state.sort = 'nearest'; if (!loc && state.sort === 'nearest') state.sort = 'score'; $('#sort').value = state.sort; } window.dispatchEvent(new CustomEvent('rw-location-change', { detail: nearby })); apply(); }
async function preparePlaces() { try { await loadPlaces(); } catch { $('#nearStatus').textContent = 'Postcode lookup is unavailable right now.'; } }
function choosePlace(value) { const v = String(value || '').trim().toLowerCase(); if (!v || !places) return false; let row = places.find(r => String(r[0]) === v); row ||= places.find(r => `${r[1]} ${r[2]} ${r[0]}`.toLowerCase() === v); row ||= places.find(r => `${r[1]} ${r[2]}`.toLowerCase() === v); row ||= places.find(r => String(r[1]).trim().toLowerCase() === v); if (!row) return false; setLocation({ lat: +row[3], lon: +row[4], label: `${row[1]} ${row[2]} ${row[0]}` }); $('#nearStatus').textContent = `Showing PCs near ${row[1]}, ${row[2]}.`; return true; }
$('#nearControl')?.addEventListener('toggle', e => { if (e.target.open) preparePlaces(); });
$('#nearInput')?.addEventListener('input', async e => { const q=e.target.value.trim().toLowerCase(); if(q.length<2) return; await preparePlaces(); const rows=places.filter(r=>String(r[0]).startsWith(q)||String(r[1]).toLowerCase().includes(q)).slice(0,40); $('#placeOptions').innerHTML=rows.map(r=>`<option value="${esc(`${r[1]} ${r[2]} ${r[0]}`)}"></option>`).join(''); });
$('#nearInput')?.addEventListener('change', async e => { await preparePlaces(); if (!choosePlace(e.target.value)) $('#nearStatus').textContent = 'Choose a postcode or suburb from the suggestions.'; });
$('#radius')?.addEventListener('change', e => { nearby.radius = +e.target.value; state.sort = nearby.location ? 'nearest' : state.sort; apply(); window.dispatchEvent(new CustomEvent('rw-radius-change', { detail: nearby })); });
// The radar panel's own "See PCs near you" row drives the same controls as the toolbar's Near panel.
$('[data-near-use]')?.addEventListener('click', () => $('#useLocation')?.click());
$('#radarNearInput')?.addEventListener('input', e => { const n = $('#nearInput'); if (!n) return; n.value = e.target.value; n.dispatchEvent(new Event('input')); });
$('#radarNearInput')?.addEventListener('change', e => { const n = $('#nearInput'); if (!n) return; n.value = e.target.value; n.dispatchEvent(new Event('change')); });
$('#radarNearInput')?.addEventListener('keydown', e => { if (e.key === 'Enter') e.target.dispatchEvent(new Event('change')); });
{ const s = $('#nearStatus'), r = $('#radarNearStatus'); if (s && r) new MutationObserver(() => { r.textContent = s.textContent; }).observe(s, { childList: true, characterData: true, subtree: true }); }
window.addEventListener('rw-location-change', () => { const r = $('#radarNearInput'); if (r) r.value = nearby.location?.label || ''; });
$('#forgetLocation')?.addEventListener('click', () => { setLocation(null); $('#nearInput').value = ''; $('#nearStatus').textContent = 'Your location was forgotten.'; });
$('#useLocation')?.addEventListener('click', () => { if (!navigator.geolocation) { $('#nearStatus').textContent = 'Location sharing is unavailable in this browser.'; return; } $('#nearStatus').textContent = 'Waiting for your location...'; navigator.geolocation.getCurrentPosition(async pos => { const loc = { lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'Your location' }; await preparePlaces(); const nearest = places?.reduce((best, r) => { const d = kmBetween([loc.lat,loc.lon],[+r[3],+r[4]]); return !best || d < best.d ? {r,d} : best; }, null); if (nearest && nearest.d < 30) loc.label = `${nearest.r[1]} ${nearest.r[2]} ${nearest.r[0]}`; setLocation(loc); $('#nearStatus').textContent = 'Your location stays in this browser.'; }, () => { $('#nearStatus').textContent = 'Could not get your location. Enter a postcode or suburb instead.'; }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }); });
if (nearby.location && $('#nearControl')) { $('#nearControl').open = false; $('#nearInput').value = nearby.location.label || 'Saved location'; $('#radius').value = String(nearby.radius); $('#forgetLocation').hidden = false; const nearestOption = $('#sort')?.querySelector('[value="nearest"]'); if (nearestOption) nearestOption.hidden = false; preparePlaces(); }
if ($('#radius')) $('#radius').value = String(nearby.radius); // only the home page has the Near controls
const STATES = ['NSW','VIC','QLD','WA','SA','TAS','ACT','NT'];
const BANDS = { any: [0, Infinity], lt2: [0, 2000], b23: [2000, 3000], b34: [3000, 4000], gt4: [4000, Infinity] };
let currentPass = () => true; // the latest filter test, for buttons outside apply()
function apply(push = true) {
  if (!isHome) return;
  const parsed = parseCommand(state.q || ''), f = parsed.filters || {}, [lo, hi] = BANDS[state.budget] || BANDS.any;
  const t = state.toggles, words = (f.q || (parsed.tokens?.length ? '' : state.q) || '').toLowerCase().split(/\s+/).filter(Boolean);
  const pass = (c, ignoreGpu = false) => {
    const p = +c.dataset.price, ram = +c.dataset.ram, text = c.textContent.toLowerCase();
    const distance = nearby.location && Number.isFinite(+c.dataset.lat) && Number.isFinite(+c.dataset.lon) ? kmBetween([nearby.location.lat, nearby.location.lon], [+c.dataset.lat, +c.dataset.lon]) : null;
    c.dataset.distance = distance == null ? '' : String(distance);
    const distanceLabel = c.querySelector('.near-distance');
    if (distanceLabel) { distanceLabel.hidden = !nearby.location; distanceLabel.textContent = !nearby.location ? '' : distance == null ? (c.dataset.st || '') : `${c.dataset.llq === 'area' ? 'About ' : ''}${Math.round(distance)} km away${c.dataset.loc ? ' · ' + c.dataset.loc : ''}`; }
    if (!inSec(c)) return false;
    if (c.dataset.lr && !lrPass(c)) return false;
    if (nearby.state !== 'all' && c.dataset.st !== nearby.state) return false;
    if (nearby.location && (distance == null || (nearby.radius < 4000 && distance > nearby.radius))) return false;
    if (p < lo || p >= hi) return false;
    if (scored() && state.band !== 'any' && c.dataset.band !== state.band) return false;
    if (!ignoreGpu && scored() && state.gpus.length && !state.gpus.includes(c.dataset.gpu)) return false;
    if (scored() && state.vram && +c.dataset.vram < state.vram) return false;
    if ((t.has('x3d') || f.x3dOnly) && !/x3d/i.test(c.dataset.cpu)) return false;
    if (t.has('ram32') && ram < 32) return false;
    if (t.has('tb1') && +c.dataset.storage < 1000) return false;
    if (t.has('drops') && c.dataset.drops !== 'true') return false;
    if (state.onlySet && !state.onlySet.has(c.dataset.id)) return false;
    if (f.priceMax && p > f.priceMax) return false; if (f.priceMin && p < f.priceMin) return false; if (f.minRam && ram < f.minRam) return false;
    if (f.gpus?.length && !f.gpus.some(g => c.dataset.gpu.toLowerCase() === g.toLowerCase())) return false;
    if (words.length && !words.every(w => text.includes(w))) return false;
    return true;
  };
  currentPass = pass;
  if (gpuPick && scored()) { liveCounts = new Map(); for (const c of cards) if (pass(c, true)) liveCounts.set(c.dataset.gpu, (liveCounts.get(c.dataset.gpu) || 0) + 1); renderPicker(); }
  for (const c of cards) if (nearby.location && Number.isFinite(+c.dataset.lat) && Number.isFinite(+c.dataset.lon)) c.dataset.distance = String(kmBetween([nearby.location.lat, nearby.location.lon], [+c.dataset.lat, +c.dataset.lon])); else c.dataset.distance = '';
  const sorted = [...cards].sort((a, b) => state.sort === 'nearest' ? (a.dataset.distance ? +a.dataset.distance : Infinity) - (b.dataset.distance ? +b.dataset.distance : Infinity) : state.sort === 'price' ? a.dataset.price - b.dataset.price : state.sort === 'perf' ? b.dataset.perf - a.dataset.perf || a.dataset.price - b.dataset.price : state.sort === 'under' ? (b.dataset.under === '' ? -1e9 : +b.dataset.under) - (a.dataset.under === '' ? -1e9 : +a.dataset.under) || a.dataset.price - b.dataset.price : state.sort === 'vsdiy' ? (a.dataset.vsdiy === '' ? Infinity : +a.dataset.vsdiy) - (b.dataset.vsdiy === '' ? Infinity : +b.dataset.vsdiy) : state.sort === 'newest' ? new Date(b.dataset.created) - new Date(a.dataset.created) : b.dataset.score - a.dataset.score || a.dataset.price - b.dataset.price);
  const grid = $('#deal-grid'); let shown = 0, matched = 0;
  const matchedIds = new Set();
  for (const c of sorted) { grid.append(c); const ok = pass(c); c.dataset.matches = String(ok); if (ok) { matched++; matchedIds.add(c.dataset.id); } const vis = ok && shown < state.limit; if (vis) shown++; c.hidden = !vis; }
  const tableBody=$('[data-catalog-table] tbody');
  for(const c of sorted){const row=$(`[data-table-row][data-id="${CSS.escape(c.dataset.id)}"]`);if(row){tableBody?.append(row);row.hidden=!matchedIds.has(c.dataset.id);}}
  const table = $('[data-catalog-table]'); if (table) table.hidden = state.view !== 'table'; grid.hidden = state.view === 'table';
  $('[data-shown]').textContent = Math.min(state.limit, matched); $('[data-empty]').hidden = matched > 0 || (nearby.location && nearby.radius < 4000 && matched === 0); $('[data-more]').hidden = matched <= state.limit; $('.more-row').hidden = matched <= state.limit;
  const missingCoords = cards.filter(c => !c.dataset.lat || !c.dataset.lon).length;
  const unknownNote = $('#unknownLocationNote'); if (unknownNote) { unknownNote.hidden = !nearby.location || nearby.radius >= 4000 || !missingCoords; unknownNote.textContent = `${missingCoords} PCs with no clear location aren't shown in radius searches.`; }
  const emptyNear = $('#nearEmpty'); if (emptyNear) { emptyNear.hidden = matched > 0 || !nearby.location || nearby.radius >= 4000; if (!emptyNear.hidden) { const savedRadius = nearby.radius, savedState = nearby.state; nearby.radius = 4000; nearby.state = 'all'; const candidates = cards.filter(c => c.dataset.distance && pass(c)); nearby.radius = savedRadius; nearby.state = savedState; const nearest = [...candidates].sort((a,b) => +a.dataset.distance - +b.dataset.distance)[0]; const next = RADII.find(r => r > nearby.radius && r < 4000); emptyNear.innerHTML = `No PCs within ${nearby.radius.toLocaleString('en-AU')} km match.${nearest ? ` Nearest match: ${Math.round(+nearest.dataset.distance)} km away in ${esc(nearest.dataset.loc || nearest.dataset.st)}.` : ''} ${next ? `<button type="button" data-widen="${next}">Widen to ${next.toLocaleString('en-AU')} km</button>` : ''}<button type="button" data-australia>All of Australia</button><button type="button" data-nearest-state>Try the nearest state</button>`; } }
  const secCards = cards.filter(c => inSec(c) && (!c.dataset.lr || lrPass(c)));
  if (lr.touched) $$('[data-sec-tab]').forEach(b => { const n = b.querySelector('small'); if (n) n.textContent = cards.filter(c => inSec(c, b.dataset.secTab) && (!c.dataset.lr || lrPass(c))).length; });
  lrUi();
  const stateCounts = Object.fromEntries(['NSW','VIC','QLD','WA','SA','TAS','ACT','NT'].map(st => [st, secCards.filter(c => c.dataset.st === st).length]));
  const chipKey = `${state.sec}|${lr.on}|${lr.pct}|${lr.count}`, chips = $('#stateChips'); if (chips && chips.dataset.key !== chipKey) chips.dataset.key = chipKey, chips.innerHTML = `<button type="button" data-state="all">All states <small>${secCards.length}</small></button>${Object.entries(stateCounts).map(([st,n]) => `<button type="button" data-state="${st}">${st} <small>${n}</small></button>`).join('')}`;
  $$('[data-state]').forEach(b => { b.classList.toggle('on', b.dataset.state === nearby.state); b.setAttribute('aria-pressed', String(b.dataset.state === nearby.state)); });
  const moreLabel = $('.more-row small'); if (moreLabel) moreLabel.textContent = `${Math.min(state.limit, matched)} of ${matched} shown`;
  const moreBar = $('.more-bar i'); if (moreBar) moreBar.style.width = `${matched ? Math.min(state.limit, matched) / matched * 100 : 0}%`;
  $$('[data-budget]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.budget === state.budget)));
  $$('[data-toggle]').forEach(b => b.setAttribute('aria-pressed', String(t.has(b.dataset.toggle))));
  $$('[data-sort]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === state.sort)));
  $$('[data-gpu-filter]').forEach(i => { i.checked = state.gpus.includes(i.value); });
  // Section tabs: full specs (scored), no graphics card, vague specs. Score, graphics and memory filters only apply to full specs.
  $$('[data-sec-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.secTab === state.sec)));
  const heading = $('#allHeading'); if (heading) heading.innerHTML = SEC_TEXT[state.sec].head(secCards.length);
  const note = $('#secNote'); if (note) { note.textContent = SEC_TEXT[state.sec].note; note.hidden = !note.textContent; }
  const total = $('[data-total]'); if (total) total.textContent = matched;
  for (const el of [$('#bandSeg'), gpuPick, $('#vram')]) if (el) el.hidden = !scored();
  if (scored()) { const counts = { any: secCards.length, Excellent: 0, Good: 0, Fair: 0, Skip: 0 }; for (const c of secCards) counts[c.dataset.band] = (counts[c.dataset.band] || 0) + 1; $$('[data-band-count]').forEach(n => { n.textContent = counts[n.dataset.bandCount] ?? 0; }); }
  const hint = $('[data-empty-hint]'); if (hint) { let text = ''; if (!matched && scored() && gpuSel.model) { const s = catalogNow().find(x => x.brand === gpuSel.brand)?.series.find(x => x.name === gpuSel.series); const live = s?.models.filter(m => m[1] > 0).map(m => m[0]) || []; text = `No ${gpuSel.model} PCs are listed right now.${live.length ? ` In the same series: ${live.join(', ')}.` : ''}`; } hint.textContent = text; }
  $$('.r-dot').forEach(d => d.classList.toggle('is-dim', state.gpus.length > 0 && !state.gpus.includes(d.dataset.gpu)));
  $$('#bandSeg [data-band]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.band === state.band)));
  if (push) { const u = new URL(location.href); for (const [k, v] of [['q', state.q], ['budget', state.budget === 'any' ? '' : state.budget], ['gpu', gpuSel.brand ? [gpuSel.brand, gpuSel.series, gpuSel.model].join('|').replace(/\|+$/, '') : ''], ['sec', state.sec === 'all' ? '' : state.sec], ['only', [...t].join(',')], ['band', state.band === 'any' ? '' : state.band], ['sort', state.sort === 'score' || state.sort === 'nearest' ? '' : state.sort], ['vram', state.vram ? String(state.vram) : ''], ['radius', nearby.radius === 50 ? '' : String(nearby.radius)], ['state', nearby.state === 'all' ? '' : nearby.state]]) v ? u.searchParams.set(k, v) : u.searchParams.delete(k); u.searchParams.delete('location'); u.searchParams.delete('postcode'); history.replaceState(history.state, '', u); }
  reveal();
}
if (isHome) {
  $$('[data-budget]').forEach(b => b.addEventListener('click', () => { state.budget = b.dataset.budget; state.limit = PAGE; apply(); }));
  $$('[data-toggle]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.toggle; state.toggles.has(k) ? state.toggles.delete(k) : state.toggles.add(k); state.limit = PAGE; apply(); }));
  $$('[data-sort]').forEach(b => b.addEventListener('click', () => { state.sort = b.dataset.sort; apply(); }));
  $('#stateChips')?.addEventListener('click', e => { const b = e.target.closest('[data-state]'); if (!b) return; nearby.state = b.dataset.state; state.limit = PAGE; apply(); });
  $('#nearEmpty')?.addEventListener('click', e => { const widen = e.target.closest('[data-widen]'); if (widen) { nearby.radius = +widen.dataset.widen; $('#radius').value = String(nearby.radius); window.dispatchEvent(new CustomEvent('rw-radius-change', { detail: nearby })); apply(); } if (e.target.closest('[data-australia]')) { nearby.radius = 4000; $('#radius').value = '4000'; window.dispatchEvent(new CustomEvent('rw-radius-change', { detail: nearby })); apply(); } if (e.target.closest('[data-nearest-state]')) { const oldRadius=nearby.radius,oldState=nearby.state;nearby.radius=4000;nearby.state='all';const candidates=cards.filter(c=>c.dataset.distance&&currentPass(c));nearby.radius=oldRadius;nearby.state=oldState;const nearest=[...candidates].sort((a,b)=>+a.dataset.distance-+b.dataset.distance)[0];if(nearest){nearby.state=nearest.dataset.st;nearby.radius=4000;$('#radius').value='4000';apply();} } });
  $$('#bandSeg [data-band]').forEach(b => b.addEventListener('click', () => { state.band = b.dataset.band; state.limit = PAGE; apply(); }));
  $$('[data-view]').forEach(b => b.addEventListener('click', () => { state.view = b.dataset.view; $$('[data-view]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); apply(false); }));
  $$('[data-gpu-filter]').forEach(i => i.addEventListener('change', () => { state.gpus = $$('[data-gpu-filter]:checked').map(x => x.value); state.limit = PAGE; apply(); }));
  const reset = () => { Object.assign(gpuSel, { brand: '', series: '', model: '' }); renderPicker(); Object.assign(state, { budget: 'any', gpus: [], toggles: new Set(), band: 'any', q: '', sort: scored() ? 'score' : 'price', vram: 0, limit: PAGE, only: null, onlySet: null }); if ($('#vram')) $('#vram').value = '0'; if (query) query.value = ''; if (query2) query2.value = ''; if ($('#price')) $('#price').value = 'any'; if ($('#sort')) $('#sort').value = state.sort; $$('[data-since-filter]').forEach(x => x.classList.remove('is-on')); apply(); };
  $('#filter-reset')?.addEventListener('click', reset); $('[data-reset-inline]')?.addEventListener('click', reset);
  $('[data-more]')?.addEventListener('click', () => { state.limit += PAGE; apply(false); });
  $('#price')?.addEventListener('change', e => { state.budget = e.target.value; state.limit = PAGE; apply(); });
  $('#vram')?.addEventListener('change', e => { state.vram = +e.target.value || 0; state.limit = PAGE; apply(); });
  $('#sort')?.addEventListener('change', e => { state.sort = e.target.value; state.limit = PAGE; apply(); });
  $('#gpuBrand')?.addEventListener('change', e => setGpu({ brand: e.target.value, series: '', model: '' }));
  $('#gpuSeries')?.addEventListener('change', e => setGpu({ series: e.target.value, model: '' }));
  $('#gpuModel')?.addEventListener('change', e => setGpu({ model: e.target.value }));
  $('#gpuClear')?.addEventListener('click', () => setGpu({ brand: '', series: '', model: '' }));
  renderPicker();
  const lrDialog = $('#lrDialog');
  $('#lrSwitch')?.addEventListener('click', () => { if (lr.on) lrSet(false); else if (lrDialog?.showModal) lrDialog.showModal(); else if (confirm('Show PCs from lower-rated sellers? Scams are more common among them. Pay only through eBay checkout.')) lrSet(true); });
  lrDialog?.addEventListener('click', e => { if (e.target.closest('[data-lr-cancel]')) lrDialog.close(); else if (e.target.closest('[data-lr-confirm]')) { lrDialog.close(); lrSet(true); } });
  const lrSlide = () => { lr.pct = LR_PCT[+$('#lrPct').value] ?? 90; lr.count = LR_COUNT[+$('#lrCount').value] ?? 5; set('rw-lowrated', { pct: lr.pct, count: lr.count }); state.limit = PAGE; apply(false); if (lr.on) refreshBoards(); };
  $('#lrPct')?.addEventListener('input', lrSlide); $('#lrCount')?.addEventListener('input', lrSlide);
  $('#secTabs')?.addEventListener('click', e => { const b = e.target.closest('[data-sec-tab]'); if (!b || b.dataset.secTab === state.sec) return; state.sec = b.dataset.secTab; state.limit = PAGE; if (state.sort !== 'nearest') state.sort = scored() ? 'score' : 'price'; if ($('#sort')) $('#sort').value = state.sort; nearby.state = 'all'; state.gpus = gpuSel.brand ? gpuNames() : []; renderPicker(); apply(); });
  query?.addEventListener('input', () => { state.q = query.value; if (query2) query2.value = query.value; state.limit = PAGE; apply(); });
  query2?.addEventListener('input', () => { state.q = query2.value; if (query) query.value = query2.value; state.limit = PAGE; apply(); });
  $('#search')?.addEventListener('submit', e => { e.preventDefault(); const all = $('#all'); if (all) all.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); else location.href = `/?q=${encodeURIComponent(query?.value || '')}#all`; });
  const fo = $('[data-filters-open]'); fo?.addEventListener('click', () => { const open = !$('#filters').classList.contains('is-open'); $('#filters').classList.toggle('is-open', open); fo.setAttribute('aria-expanded', String(open)); });
  apply(false);
}

document.addEventListener('keydown', e => { if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); query?.focus(); } });

// Reveal motion: rings, meters and bars animate in once visible
var io;
function reveal() {
  const targets = $$('.deal-card:not(.in),.panel:not(.in),.bd-sec:not(.in)');
  if (reduced || !('IntersectionObserver' in window)) { targets.forEach(t => t.classList.add('in')); return; }
  io ||= new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }, { threshold: .06, rootMargin: '0px 0px -5% 0px' });
  targets.forEach(t => io.observe(t));
}
root.classList.add('js'); reveal();

// Game picker (deal pages and panel)
document.addEventListener('click', e => {
  const b = e.target.closest('[data-game]'); if (!b) return;
  const wrap = b.closest('.bd-sec'); b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
  const on = $$('[data-game][aria-pressed="true"]', wrap).map(x => x.dataset.game);
  $$('[data-game-row]', wrap).forEach(r => { r.hidden = on.length > 0 && !on.includes(r.dataset.gameRow); });
});

// Share and Discord
var dealsById = null, dealsBySlug = null, loading = null;
function loadDeals() { return loading ||= fetch('/desk.json').then(r => r.json()).then(list => { dealsById = Object.fromEntries(list.map(d => [d.id, d])); dealsBySlug = Object.fromEntries(list.map(d => [d.slug, d])); return list; }); }
// Used and refurbished PCs live in their own file, fetched the first time one is opened.
let loadingUsed = null;
function loadUsed() { return loadingUsed ||= loadDeals().then(() => fetch('/desk-used.json')).then(r => r.ok ? r.json() : []).then(list => { for (const d of list) { dealsById[d.id] = d; dealsBySlug[d.slug] = d; } return list; }).catch(() => []); }
const dealUrl = slug => `${location.origin}/deal/${slug}/`;
async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
document.addEventListener('click', async e => {
  const s = e.target.closest('[data-share]');
  if (s) { const url = dealUrl(s.dataset.share); if (navigator.share) { try { await navigator.share({ title: document.title, url }); } catch {} } else toast(await copy(url) ? 'Link copied' : url); return; }
  const dc = e.target.closest('[data-discord]');
  if (dc) {
    await loadDeals(); if (!dealsBySlug[dc.dataset.discord]) await loadUsed(); const d = dealsBySlug[dc.dataset.discord]; if (!d) return;
    const lines = [`**${d.t}**`, d.sec === 'nogpu' || d.sec === 'vague' ? `${money(d.p)} · ${d.sec === 'nogpu' ? 'no graphics card' : 'vague specs, ask the seller for the exact parts'}` : `${money(d.p)} · deal score ${d.sc}/100 · ${d.vpk.toFixed(1)} perf per $1k`, `${d.g}${d.vr ? ' ' + d.vr + ' GB' : ''} · ${d.c}${d.ram ? ' · ' + d.ram : ''}${d.storage ? ' · ' + d.storage : ''}`];
    if (d.med && d.p < d.med) lines.push(`${money(d.med - d.p)} under the typical ${d.g} PC`);
    if (d.diy) lines.push(`Parts would cost about ${money(d.diy)}`);
    lines.push(`Breakdown: ${dealUrl(d.slug)}`);
    toast(await copy(lines.join('\n')) ? 'Copied. Paste it into Discord.' : 'Copy failed. Use Share instead.');
  }
});

// Breakdown panel
const backdrop = $('[data-panel]'), drawer = $('.bd-drawer');
let opener = null, current = null, tab = 'overview';
function renderPanel() {
  const d = current; if (!d) return;
  $('[data-bd-seller]').textContent = `${d.seller} · ${d.rt ? 'Australian retailer' : 'eBay Australia'}${d.sellerCount ? ` · ${d.sellerPct.toFixed(1)}% positive · ${d.sellerCount.toLocaleString('en-AU')} ratings` : ''}`; $('[data-bd-title]').textContent = d.t; $('[data-bd-page]').href = `/deal/${d.slug}/`;
  $('[data-bd-body]').innerHTML = breakdown(d, { byId: dealsById }, { mode: 'panel', tab });
  syncWatch(); reveal();
  pinTabs(); requestAnimationFrame(pinTabs);
}
// The section tabs stick just under the panel header, whatever height the header wraps to.
function pinTabs() {
  const top = document.querySelector('.bd-top'), h = top?.offsetHeight;
  if (h) top.closest('.bd-drawer')?.style.setProperty('--bd-top-h', h + 'px');
}
async function openPanel(slug, t = 'overview', fromHash = false) {
  if (!backdrop) return false;
  await loadDeals().catch(() => null); if (!dealsBySlug?.[slug]) await loadUsed(); if (!dealsBySlug?.[slug]) await loadAll().catch(() => null); const d = dealsBySlug?.[slug]; if (!d) return false;
  if (!fromHash) opener = document.activeElement;
  current = d; tab = ['overview', 'parts', 'history'].includes(t) ? t : 'overview';
  renderPanel(); backdrop.hidden = false; document.body.classList.add('panel-open'); if (window.lenis) window.lenis.stop();
  requestAnimationFrame(() => backdrop.classList.add('is-open')); drawer.scrollTop = 0; drawer.focus({ preventScroll: true });
  const h = `#deal=${d.slug}${tab === 'overview' ? '' : '&tab=' + tab}`; if (location.hash !== h) history.replaceState(history.state, '', h);
  return true;
}
window.rwOpenDeal = slug => openPanel(slug);
// Every listing (desktops, used, laptops) for the watch list and compare pages.
let loadingAll = null;
function loadAll() {
  return loadingAll ||= Promise.all([loadDeals(), loadUsed(), fetch('/desk-laptops.json').then(r => r.ok ? r.json() : []).catch(() => []), document.querySelector('a[href="/retailers/"]') ? fetch('/desk-retail.json').then(r => r.ok ? r.json() : []).catch(() => []) : []])
    .then(([deals, used, laptops, retail]) => loadLowRatedData().then(low => { const more = [...laptops, ...retail, ...low]; for (const d of more) { dealsById[d.id] = d; dealsBySlug[d.slug] = d; } return [...deals, ...used, ...more]; }));
}
// Watched or compared PCs from lower-rated sellers still need their data on the watch list and compare pages.
function loadLowRatedData() { return fetch('/desk-lowrated.json').then(r => r.ok ? r.json() : []).catch(() => []);
}
if ($('[data-shortlist]')) import('./shortlist.js').then(m => m.init({ watches, saveWatches: () => { set('rw-watch', watches); syncWatch(); }, sync: syncWatch, toast, loadAll, copy }));
function closePanel() {
  if (!backdrop || backdrop.hidden) return;
  backdrop.classList.remove('is-open'); document.body.classList.remove('panel-open');
  setTimeout(() => { backdrop.hidden = true; }, reduced ? 0 : 260);
  history.replaceState(history.state, '', location.pathname + location.search); current = null; if (window.lenis) window.lenis.start();
  if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
}
document.addEventListener('click', async e => {
  const o = e.target.closest('[data-open]');
  if (o && e.target.closest('a[rel~="sponsored"]')) return;
  if (o && backdrop && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) { e.preventDefault(); if (!(await openPanel(o.dataset.open))) location.href = o.href; return; }
  if (e.target.closest('[data-close]') || e.target === backdrop) { closePanel(); return; }
  const t = e.target.closest('[data-tab]'); if (t && current) { tab = t.dataset.tab; renderPanel(); $(`[data-tab="${tab}"]`)?.focus(); history.replaceState(history.state, '', `#deal=${current.slug}${tab === 'overview' ? '' : '&tab=' + tab}`); }
});
document.addEventListener('keydown', e => {
  if (!backdrop || backdrop.hidden) return;
  if (e.key === 'Escape') { e.preventDefault(); closePanel(); return; }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const t = e.target.closest?.('[data-tab]'); if (t) { const all = $$('[data-tab]'), n = (all.indexOf(t) + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length; all[n].click(); } }
  if (e.key === 'Tab') { const f = $$('a[href],button:not([disabled]),input,[tabindex="0"]', drawer).filter(x => x.offsetParent !== null); if (!f.length) return; const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
});
function fromHash() { const m = location.hash.match(/^#deal=([A-Za-z0-9-]+)(?:&tab=(\w+))?/); if (m) openPanel(m[1], m[2], true); else closePanel(); }
window.addEventListener('hashchange', fromHash); if (location.hash.startsWith('#deal=')) fromHash();

// Laptop list filters stay on the page and only filter the generated laptop cards.
// List pages show 25 cards at a time; "Show 25 more" adds the next 25 of the cards that pass the laptop filters.
(function listPager() {
  const more = $('[data-list-more]'), controls = $$('[data-laptop-filter]'), grid = $('#deal-grid');
  if (isHome || !grid || (!more && !controls.length)) return;
  const step = +(more?.dataset.page || 25); let limit = step;
  const cards = $$('[data-deal]', grid);
  const passes = c => {
    if (!controls.length) return true;
    const v = Object.fromEntries(controls.map(x => [x.dataset.laptopFilter, x.value])), price = +c.dataset.price, screen = +c.dataset.laptopScreen;
    return (!v.gpu || c.dataset.laptopGpu === v.gpu) && (!v.price || price <= +v.price) && (!v.screen || (v.screen === '15' ? screen > 0 && screen <= 15 : screen >= 16)) && (!v.condition || c.dataset.laptopCondition === v.condition);
  };
  const show = () => {
    let matched = 0, shown = 0;
    for (const c of cards) { const ok = passes(c); if (ok) matched++; const vis = ok && shown < limit; if (vis) shown++; c.hidden = !vis; }
    if (more) { more.hidden = matched <= limit; const n = $('[data-list-count]', more); if (n) n.textContent = `${shown} of ${matched} shown`; const b = $('[data-list-more-btn]', more); if (b) b.textContent = `Show ${Math.min(step, matched - shown)} more`; }
    reveal();
  };
  more?.addEventListener('click', e => { if (!e.target.closest('[data-list-more-btn]')) return; limit += step; show(); });
  controls.forEach(x => x.addEventListener('change', () => { limit = step; show(); }));
  show();
})();
