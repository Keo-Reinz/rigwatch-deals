import { parseCommand } from './smart-search.js';
import { offerPrice, esc, money, icon, gpuColour, dealHref, photo, condBadge, diyLine, sellerChannel, sellerButton, sellerLinkAttrs, baseBuildNote, deliveryNote } from './desk-render.js';
export const byScore = (a, b) => score(b) - score(a) || a.p - b.p;
export const score = d => d.rs?.[0] ?? d.sc ?? 0;
export const storageName = d => d.storage ?? (['NSW','VIC','QLD','WA','SA','TAS','ACT','NT'].includes(d.st) ? '' : d.st || '');
export const band = d => d.rs?.[1] || (d.sec === 'laptop' ? (score(d) >= 85 ? 'Excellent' : score(d) >= 70 ? 'Good' : score(d) >= 55 ? 'Fair' : 'Skip') : 'Skip');
// Cards shown before "Show more" on the home page and every list page.
export const PAGE = 25;
const BAND = { Excellent: '#3df5a7', Good: '#4cc9ff', Fair: '#ffb547', Skip: '#6d7d90' };
export const bandC = d => BAND[band(d)] || BAND.Skip;
export const sourceName = d => (d.known && d.seller) || 'eBay sellers';
export const sourceSlug = d => d.storeSlug || (sourceName(d) === 'eBay sellers' ? 'ebay' : sourceName(d).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
export const sectionOf = d => d.sec === 'laptop' ? (d.laptopUsed ? 'used' : 'full') : d.sec || 'full';
// Red high-risk line on lower-rated cards with common scam signs.
const riskLine = d => d.rk?.length ? `<p class="lr-risk">${icon('shield', 12)}<b>High risk:</b> ${esc(d.rk.map(r => r[0]).join(' · '))}</p>` : '';
export const safePhoto = d => photo(d, 600, 380);
export const underTag = d => {
  if (!d.med) return '';
  const gap = d.med - d.p;
  if (Math.abs(gap) < 25) return `<span class="under flat">about typical</span>`;
  return gap > 0 ? `<span class="under good">${money(gap)} under typical</span>` : `<span class="under bad">${money(-gap)} over typical</span>`;
};
export function card(d, index, maxVpk) {
  const gc = gpuColour(d.g), bc = bandC(d), s = score(d);
  const qualityClass = /weak|bad/i.test(d.qs || '') ? 'weak' : /good|solid|no weak/i.test(d.qs || '') ? 'good' : '';
  const { warns, goods } = d.warns == null ? counts(d) : d;
  const signs = `${goods ? `<span class="g">✓ ${goods} good sign${goods === 1 ? '' : 's'}</span>` : ''}${warns ? `<span class="w">! ${warns} warning${warns === 1 ? '' : 's'}</span>` : ''}${!goods && !warns ? 'No warnings' : ''}`;
  const hidden = index >= PAGE ? ' hidden' : '';
  const laptop = d.sec === 'laptop';
  const screen = laptop ? [d.screenInches ? `${d.screenInches}″` : '', d.refreshHz ? `${d.refreshHz} Hz` : '', d.resolution || ''].filter(Boolean).join(' · ') : '';
  return `<article class="card deal-card${d.lr ? ' is-lowrated' : ''}" data-deal${d.lr ? ` data-lr="1" data-spct="${d.sellerPct || 0}" data-scount="${d.sellerCount || 0}"` : ''} data-sec="${sectionOf(d)}" data-src="${esc(sourceSlug(d))}" data-id="${esc(d.id)}" data-slug="${esc(d.slug)}" data-open="${esc(d.slug)}" data-price="${d.p}" data-under="${d.med ? Math.round(d.med - d.p) : ''}" data-vsdiy="${d.vsDiy ?? ''}" data-gpu="${esc(d.g)}" data-vram="${d.vr || 0}" data-ram="${d.ramGb || 0}" data-storage="${d.stGb || 0}" data-score="${s}" data-band="${esc(band(d))}" data-perf="${d.gp || 0}" data-vpk="${d.vpk || 0}" data-cpu="${esc(d.c || '')}" data-created="${esc(d.created || '')}" data-drops="${!!d.drops}" data-st="${esc(d.st || '')}" data-lat="${d.ll?.[0] ?? ''}" data-lon="${d.ll?.[1] ?? ''}" data-loc="${esc(d.loc || '')}" data-llq="${d.llq || ''}"${laptop ? ` data-screen="${d.screenInches || ''}"` : ''} style="--gpu:${gc};--bc:${bc};--s:${s};--d:${(index % PAGE * .035).toFixed(3)}s"${hidden}>
    <div class="card-media">${safePhoto(d)}<span class="scan"></span>
      <span class="seller-tag ${d.lr ? 'lowrated' : d.known ? 'known' : ''}">${icon(d.lr ? 'shield' : 'tag', 11)}${d.lr ? 'Lower-rated seller' : esc(sellerChannel(d))}</span>${d.sellerCount ? `<small class="seller-rating">${d.sellerPct.toFixed(1)}% positive · ${d.sellerCount.toLocaleString('en-AU')} ratings</small>` : d.lr ? '<small class="seller-rating">New seller · no ratings yet</small>' : ''}
      <span class="ring" aria-label="Rigwatch Score ${s} out of 100"><svg viewBox="0 0 56 56" aria-hidden="true"><circle class="bg" cx="28" cy="28" r="23"/><circle class="fg" cx="28" cy="28" r="23" pathLength="100"/></svg><b>${s}</b></span>
      <span class="badges"><span class="badge" style="--bc:${bc}">${esc(band(d))}</span>${d.top && d.top <= 10 ? `<span class="badge" style="--bc:#edf3f8">Top ${d.top}%</span>` : ''}</span>
      <button class="watch" type="button" data-watch="${esc(d.id)}" aria-pressed="false" aria-label="Watch this ${laptop ? 'laptop' : 'PC'}">${icon('star', 15)}</button>
    </div>
    <div class="card-body">${riskLine(d)}
      <div class="card-title"><h3><a href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t)}</a></h3><small class="near-distance" hidden></small></div>
      <div class="price-row"><b class="price">${offerPrice(d)}</b>${condBadge(d)}${d.drops ? `<span class="under">Down ${money(d.drop)}</span>` : underTag(d)}</div>
      ${baseBuildNote(d)}${deliveryNote(d)}
      ${diyLine(d) || '<p class="diy-comparison is-empty" aria-hidden="true"></p>'}
      ${d.rs?.[6] ? `<p class="reason">${esc(d.rs[6])}</p>` : laptop && d.med ? `<p class="reason">Scored against other ${esc(d.g.replace(/ Laptop GPU$/, ''))} laptops${d.peers ? `` : ''}.</p>` : '<p class="reason is-empty" aria-hidden="true"></p>'}
      ${laptop ? `<span class="q-chip">${icon('gpu', 12)}${esc(screen ? `Laptop · ${screen}` : 'Laptop · screen not stated')}${d.laptopUsed ? ' · used' : ''}</span>` : `<span class="q-chip ${qualityClass}">${icon('shield', 12)}${esc(`${d.statedParts ?? 0} of 8 parts stated`)}${d.qs ? ` · ${esc(d.qs)}` : ''}</span>`}
      <div class="spec-lines">
        <div class="spec-line">${icon('gpu', 15, ` style="color:${gc}"`)}<span>${esc(d.g)}${d.vr ? `<small>${d.vr} GB</small>` : ''}</span>${meter(d.gp, gc)}</div>
        <div class="spec-line">${icon('cpu', 15)}<span class="${d.c ? '' : 'miss'}">${esc(d.c || 'Processor not stated')}</span>${meter(d.cp, '#3df5a7')}</div>
      </div>
      <div class="chips">
        <span class="chip ${d.ram ? '' : 'miss'}">${icon('ram', 12)}${esc(d.ram || 'Memory not stated')}</span>
        <span class="chip ${storageName(d) ? '' : 'miss'}">${icon('disk', 12)}${esc(storageName(d) || 'Storage not stated')}</span>
        ${d.psu && !laptop ? `<span class="chip">${icon('bolt', 12)}${esc(d.psu)}</span>` : ''}
        ${laptop && d.weightKg ? `<span class="chip">${d.weightKg} kg</span>` : ''}
        ${d.diy ? `<span class="chip">${money(d.diy)} in parts</span>` : ''}
      </div>
      <div class="vpk"><div class="bar"><i style="--w:${Math.min(100, (+d.vpk || 0) / maxVpk * 100).toFixed(1)}"></i></div><span><b>${(+d.vpk || 0).toFixed(1)}</b> speed / $1k</span></div>
      <div class="card-foot"><span class="signs">${signs}</span><a class="bd-btn" href="${dealHref(d)}" data-open="${esc(d.slug)}">Full breakdown</a><a class="icon-btn" href="${esc(d.url || '#')}" target="_blank" ${sellerLinkAttrs(d)} aria-label="${esc(sellerButton(d))}">${icon('out', 15)}</a></div>
    </div>
  </article>`;
}

function meter(value, colour) {
  const count = Math.max(0, Math.min(5, Math.ceil((+value || 0) / 20)));
  return `<span class="meter" style="--c:${colour}" aria-label="${count} of 5">${[0, 1, 2, 3, 4].map(i => `<i class="${i < count ? 'on' : ''}"></i>`).join('')}</span>`;
}
// Cards for the two other tabs: no score ring, a plain label, and what's built in or missing.
const BUILT_IN = {
  strong: 'Strong built-in graphics: plays most games at 1080p on lower settings.',
  light: 'Built-in graphics handle lighter games like Valorant, Fortnite and Minecraft at 1080p on low settings.',
  basic: 'Built-in graphics: fine for office work and video, and only older or lighter games.',
  none: 'Sold without a graphics card. You add your own before gaming.'
};
const tableRow = (d, laptop = false) => `<tr data-table-row data-id="${esc(d.id)}"${d.lr ? ' data-lr="1"' : ''}><td><a href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t)}</a>${d.lr ? ' <small class="lr-mark">Lower-rated seller</small>' : ''}${d.rk?.length ? ' <small class="lr-mark lr-risk-mark">High risk</small>' : ''}</td><td>${['nogpu', 'vague'].includes(d.sec) ? 'Not scored' : `${score(d)} · ${esc(band(d))}`}</td><td>${esc(d.g)}</td><td>${esc(d.c || 'Not stated')}</td><td>${esc(d.ram || 'Not stated')}</td><td>${esc(storageName(d) || 'Not stated')}</td><td>${laptop ? (d.screenInches ? `${d.screenInches}″` : 'Not stated') : d.vsDiy == null ? '?' : d.vsDiy < 0 ? `Saves ${money(-d.vsDiy)} vs building` : `${money(d.vsDiy)} more vs building`}</td><td>${offerPrice(d)}</td></tr>`;
function extraCard(d, index = PAGE) {
  const nog = d.sec === 'nogpu', colour = nog ? '#94a3b8' : '#ffb547';
  const tip = nog ? BUILT_IN[d.igTier] || BUILT_IN.basic : `${d.miss?.length ? `Not stated: ${d.miss.join(', ')}. ` : ''}Ask the seller for the exact parts before you buy.`;
  const postage = d.ship === 0 ? 'free postage' : d.ship ? 'includes ' + money(d.ship) + ' postage' : '';
  return `<article class="card deal-card is-extra${d.lr ? ' is-lowrated' : ''}" data-deal${d.lr ? ` data-lr="1" data-spct="${d.sellerPct || 0}" data-scount="${d.sellerCount || 0}"` : ''} data-sec="${d.sec}" data-src="${esc(sourceSlug(d))}" data-id="${esc(d.id)}" data-slug="${esc(d.slug)}" data-open="${esc(d.slug)}" data-price="${d.p}" data-under="${d.med ? Math.round(d.med - d.p) : ''}" data-gpu="${esc(d.g)}" data-vram="${d.vr || 0}" data-ram="${d.ramGb || 0}" data-storage="${d.stGb || 0}" data-score="0" data-band="" data-perf="${d.gp || 0}" data-vpk="0" data-cpu="${esc(d.c || '')}" data-created="${esc(d.created || '')}" data-drops="${!!d.drops}" data-st="${esc(d.st || '')}" data-lat="${d.ll?.[0] ?? ''}" data-lon="${d.ll?.[1] ?? ''}" data-loc="${esc(d.loc || '')}" data-llq="${d.llq || ''}" style="--gpu:${colour};--bc:${colour}"${index >= PAGE ? ' hidden' : ''}>
    <div class="card-media">${safePhoto(d)}
      <span class="seller-tag ${d.lr ? 'lowrated' : d.known ? 'known' : ''}">${icon(d.lr ? 'shield' : 'tag', 11)}${d.lr ? 'Lower-rated seller' : esc(sellerChannel(d))}</span>${d.sellerCount ? `<small class="seller-rating">${d.sellerPct.toFixed(1)}% positive · ${d.sellerCount.toLocaleString('en-AU')} ratings</small>` : d.lr ? '<small class="seller-rating">New seller · no ratings yet</small>' : ''}
      <span class="badges"><span class="badge" style="--bc:${colour}">${nog ? 'No graphics card' : 'Vague specs'}</span></span>
      <button class="watch" type="button" data-watch="${esc(d.id)}" aria-pressed="false" aria-label="Watch this PC">${icon('star', 15)}</button>
    </div>
    <div class="card-body">${riskLine(d)}
      <h3><a href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t)}</a></h3><small class="near-distance" hidden></small>
      <div class="price-row"><b class="price">${offerPrice(d)}</b>${condBadge(d)}<span class="under flat">${postage}</span></div>
      <p class="reason extra-tip">${esc(tip)}</p>
      <div class="spec-lines">
        <div class="spec-line">${icon('gpu', 15, ` style="color:${colour}"`)}<span class="${/not named|not stated/i.test(d.g) ? 'miss' : ''}">${esc(d.g)}${d.vr ? `<small>${d.vr} GB</small>` : ''}</span></div>
        <div class="spec-line">${icon('cpu', 15)}<span class="${/not (?:stated|listed)/i.test(d.c || '') ? 'miss' : ''}">${esc(d.c || 'Processor not stated')}</span></div>
      </div>
      <div class="chips">
        <span class="chip ${d.ram ? '' : 'miss'}">${icon('ram', 12)}${esc(d.ram || 'Memory not stated')}</span>
        <span class="chip ${storageName(d) ? '' : 'miss'}">${icon('disk', 12)}${esc(storageName(d) || 'Storage not stated')}</span>
      </div>
      <div class="card-foot"><span class="signs">Not scored</span><a class="bd-btn" href="${dealHref(d)}" data-open="${esc(d.slug)}">Details</a><a class="icon-btn" href="${esc(d.url || '#')}" target="_blank" ${sellerLinkAttrs(d)} aria-label="${esc(sellerButton(d))}">${icon('out', 15)}</a></div>
    </div>
  </article>`;
}
export function counts(d) {
  return {
    warns: (d.flags || []).filter(f => f[0] === 'warn' || f[0] === 'bad').length,
    goods: (d.q || []).filter(x => x[1] === 'good').length + Number(!!d.known) + Number(!!d.win),
  };
}

export const isExtra = d => d.sec === 'nogpu' || d.sec === 'vague';
export function catalogOrder(list, sort = 'score') {
  return [...list].sort((a, b) => {
    switch (sort) {
      case 'nearest': return (a.distance ?? Infinity) - (b.distance ?? Infinity);
      case 'price': return a.p - b.p;
      case 'perf': return (b.gp || 0) - (a.gp || 0) || a.p - b.p;
      case 'under': return (b.med ? Math.round(b.med - b.p) : -Infinity) - (a.med ? Math.round(a.med - a.p) : -Infinity) || a.p - b.p;
      case 'vsdiy': return (a.vsDiy ?? Infinity) - (b.vsDiy ?? Infinity);
      case 'newest': return (Date.parse(b.created) || 0) - (Date.parse(a.created) || 0);
      default: return Number(isExtra(a)) - Number(isExtra(b)) || byScore(a, b);
    }
  });
}

// Ship the field names once. Omit breakdowns, history, comparisons and warning text.
const fields = ('id slug sec t p ship g c ram storage st ramGb stGb vr gp cp sc rs med top vpk qs statedParts ' +
  'warns goods seller known sellerCount sellerPct img url channel affiliate storeSlug configurable cond ' +
  'psu diy vsDiy diyLive diyDate drops drop created ll llq loc laptopUsed screenInches refreshHz resolution weightKg igTier miss').split(' ');

export function catalogIndex(list) {
  const rows = list.filter(d => !d.lr).map(d => {
    const item = { ...d, ...counts(d), rs: d.rs && [score(d), band(d), d.rs[6]] };
    const row = fields.map(key => item[key]);
    while (row.length && row.at(-1) == null) row.pop();
    return row;
  });
  return { fields, rows };
}

export function unpackCatalog({ fields, rows }) {
  return rows.map(row => {
    const d = Object.fromEntries(row.map((v, i) => [fields[i], v]));
    if (d.rs) d.rs = [d.rs[0], d.rs[1], null, null, null, null, d.rs[2]];
    return d;
  });
}

export function renderCards(visible, all) {
  const max = { full: 1, used: 1 };
  for (const d of all) {
    const key = sectionOf(d);
    if (!isExtra(d) && !d.lr) max[key] = Math.max(max[key], +d.vpk || 0);
  }
  return visible.map((d, i) => isExtra(d) ? extraCard(d, i % PAGE) : card(d, i % PAGE, max[sectionOf(d)])).join('');
}

export function renderTable(visible, laptop) {
  return `<table class="tbl"><thead><tr><th>${laptop ? 'Laptop' : 'PC'}</th><th>Score</th><th>Graphics</th><th>Processor</th><th>Memory</th><th>Storage</th><th>${laptop ? 'Screen' : 'Compared with building'}</th><th>Price</th></tr></thead><tbody>${visible.map(d => tableRow(d, laptop)).join('')}</tbody></table>`;
}

export function stateChips(list) {
  return ['all','NSW','VIC','QLD','WA','SA','TAS','ACT','NT'].map(st => {
    const all = st === 'all';
    return `<button type="button" data-state="${st}" aria-pressed="${all}"${all ? ' class="on"' : ''}>${all ? 'All states' : st} <small>${all ? list.length : list.filter(d => d.st === st).length}</small></button>`;
  }).join('');
}

const BANDS = { any: [0, Infinity], lt1: [0, 1000], lt15: [0, 1500], lt2: [0, 2000], b23: [2000, 3000], b34: [3000, 4000], gt4: [4000, Infinity], lt25: [0, 2500], gt25: [2500, Infinity] };
const screenMatches = {
  any: () => true,
  '14': inches => inches > 0 && inches <= 14,
  '15-16': inches => inches >= 15 && inches < 17,
  '17': inches => inches >= 17
};
export const kmBetween = (a, b) => { const rad = n => n * Math.PI / 180, dlat = rad(b[0] - a[0]), dlon = rad(b[1] - a[1]), h = Math.sin(dlat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dlon / 2) ** 2; return 6371.0088 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)); };

// The filter and map share requests. A failed request may be retried on the next interaction.
const requests = new Map();
function readOnce(url) {
  if (!requests.has(url)) requests.set(url, fetch(url).then(r => {
    if (!r.ok) throw new Error('Catalogue unavailable');
    return r.json();
  }).catch(error => { requests.delete(url); throw error; }));
  return requests.get(url);
}
export const loadIndex = url => readOnce(url).then(unpackCatalog);
export const radarData = () => readOnce('/radar.json');

export function catalogPass(state, nearby, searchGpus) {
  const parsed = parseCommand(state.q, { gpus: searchGpus }), f = parsed.filters;
  const words = (f.q || (parsed.tokens.length ? '' : state.q) || '').toLowerCase().split(/\s+/).filter(Boolean);
  const [lo, hi] = BANDS[state.budget], t = state.toggles;
  const scored = !['nogpu','vague'].includes(state.sec);
  return (d, ignoreGpu = false) => {
    if (state.sec !== 'all' && sectionOf(d) !== state.sec) return false;
    if (nearby.state !== 'all' && d.st !== nearby.state) return false;
    if (nearby.location && nearby.radius < 4000 && (d.distance == null || d.distance > nearby.radius)) return false;
    if (d.p < lo || d.p >= hi) return false;
    if (state.source !== 'all' && sourceSlug(d) !== state.source) return false;
    if (!screenMatches[state.screen](+d.screenInches || 0)) return false;
    if (scored && state.band !== 'any' && (isExtra(d) || band(d) !== state.band)) return false;
    if (!ignoreGpu && scored && state.gpus.length && !state.gpus.includes(d.g)) return false;
    if (scored && (+d.vr || 0) < state.vram) return false;
    if ((t.has('x3d') || f.x3dOnly) && !/x3d/i.test(d.c)) return false;
    if (t.has('ram32') && (+d.ramGb || 0) < 32) return false;
    if (t.has('tb1') && (+d.stGb || 0) < 1000) return false;
    if (t.has('drops') && !d.drops) return false;
    if (state.onlySet && !state.onlySet.has(d.id)) return false;
    if (f.priceMax && d.p > f.priceMax || f.priceMin && d.p < f.priceMin) return false;
    if ((+d.ramGb || 0) < (f.minRam || 0) || (+d.vr || 0) < (f.minVram || 0) || (+d.stGb || 0) < (f.minStorageGB || 0)) return false;
    if (f.gpus?.length && !f.gpus.includes(d.g.toLowerCase().replace(/ laptop gpu$/, ''))) return false;
    if (words.length) {
      const text = [d.t, d.g, d.c, d.ram, storageName(d), d.psu, d.cond, sellerChannel(d), d.loc, d.st, d.resolution,
        d.refreshHz && d.refreshHz + ' Hz', d.screenInches, d.qs, d.rs?.[6], band(d), offerPrice(d), d.sec, sectionOf(d)].join(' ').toLowerCase();
      if (!words.every(word => text.includes(word))) return false;
    }
    return true;
  };
}

export function distanceFrom(d, location) {
  return location && d.ll ? kmBetween([location.lat, location.lon], d.ll) : null;
}
