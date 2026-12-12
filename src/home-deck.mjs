import { topHeader, telegramButton } from './shell.mjs';
import { esc, money, icon, gpuColour, dealHref, photo, condBadge, diyLine } from '../web/desk-render.js';
import { GPUS } from './analysis/parts-data.mjs';
import { RAW_EXCELLENT } from './analysis/rig-score.mjs';
import { leaderboard, marketPulse } from '../web/boards.js';

// From 1 December to 7 January the hero points Boxing Day shoppers to the sale-price pages.
export function boxingLine(at) {
  const d = new Date(at || Date.now()), m = d.getUTCMonth(), day = d.getUTCDate();
  if (!(m === 11 || (m === 0 && day <= 7))) return '';
  return `<p class="bd-line"><b>Boxing Day:</b> is that sale price actually good? <a href="/boxing-day/">See the best-value PCs</a> or <a href="/check/">check a sale price</a>.</p>`;
}

const REL = 'sponsored nofollow noopener';
const PARTS = [
  { key: 'Market', i: 2, w: 30, c: '#3df5a7', what: 'Price against similar PCs' },
  { key: 'Speed', i: 3, w: 35, c: '#4cc9ff', what: 'Speed for every $1,000' },
  { key: 'Parts', i: 4, w: 25, c: '#a58bff', what: 'Price against its parts' },
  { key: 'Build', i: 5, w: 10, c: '#ffb547', what: 'Weak spots in the build' },
];
const byScore = (a, b) => score(b) - score(a) || a.p - b.p;
const score = d => d.rs?.[0] ?? d.sc ?? 0;
const storageName = d => d.storage ?? (['NSW','VIC','QLD','WA','SA','TAS','ACT','NT'].includes(d.st) ? '' : d.st || '');
const band = d => d.rs?.[1] || (d.sec === 'laptop' ? (score(d) >= 85 ? 'Excellent' : score(d) >= 70 ? 'Good' : score(d) >= 55 ? 'Fair' : 'Skip') : 'Skip');
// Cards shown before "Show more" on the home page and every list page.
export const PAGE = 25;
const BAND = { Excellent: '#3df5a7', Good: '#4cc9ff', Fair: '#ffb547', Skip: '#6d7d90' };
const bandC = d => BAND[band(d)] || BAND.Skip;
const sourceName = d => d.rt || (d.known && d.seller) || 'eBay sellers';
const sourceSlug = d => sourceName(d) === 'eBay sellers' ? 'ebay' : sourceName(d).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sectionOf = d => d.sec === 'laptop' ? (d.laptopUsed ? 'used' : 'full') : d.sec || 'full';
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
// Red high-risk line on lower-rated cards with common scam signs.
const riskLine = d => d.rk?.length ? `<p class="lr-risk">${icon('shield', 12)}<b>High risk:</b> ${esc(d.rk.map(r => r[0]).join(' · '))}</p>` : '';
const safePhoto = d => d.img && (String(d.img).startsWith('https://i.ebayimg.com/') || (d.rt && String(d.img).startsWith('https://'))) ? photo(d, 600, 380) : photo({ ...d, img: null });
const underTag = d => {
  if (!d.med) return '';
  const gap = d.med - d.p;
  if (Math.abs(gap) < 25) return `<span class="under flat">about typical</span>`;
  return gap > 0 ? `<span class="under good">${money(gap)} under typical</span>` : `<span class="under bad">${money(-gap)} over typical</span>`;
};
const partsScore = (d, p) => d.rs?.[p.i] ?? null;

function miniBars(d) {
  return `<div class="mini-bars">${PARTS.map((p, k) => {
    const v = partsScore(d, p);
    return `<div class="mb"><small>${p.key}<b>${v == null ? '—' : v}</b></small><i style="--v:${v ?? 0};--pc:${p.c};--dl:${.15 + k * .12}s"></i></div>`;
  }).join('')}</div>`;
}

function pickCards(deals) {
  const used = new Set();
  const take = (label, list) => {
    const d = [...list].filter(x => !used.has(x.id)).sort((a, b) => score(b) - score(a) || a.p - b.p)[0];
    if (d) used.add(d.id);
    return d && [label, d];
  };
  const sets = [
    take('Best under $1,500', deals.filter(d => d.p < 1500)),
    take('Best $1,500 to $2,000', deals.filter(d => d.p >= 1500 && d.p < 2000)),
    take('Best $2,000 to $3,000', deals.filter(d => d.p >= 2000 && d.p < 3000)),
    take('Best $3,000 to $4,000', deals.filter(d => d.p >= 3000 && d.p < 4000)),
    take('Best over $4,000', deals.filter(d => d.p >= 4000)),
  ].filter(Boolean);
  return sets.map(([label, d]) => `<article class="pick reveal" data-open="${esc(d.slug)}" style="--c:${bandC(d)}">
    <div class="pick-in">
      <div class="pick-media">${safePhoto(d)}<span class="pick-label">${icon('bolt', 12)}${label}</span>
        <div class="pick-score"><b data-count="${score(d)}">${score(d)}</b><small>${esc(band(d))} · Rigwatch Score</small></div>
      </div>
      <div class="pick-body">
        <h3>${esc(d.t)}</h3>
        <div class="pick-price"><b>${money(d.p)}</b>${underTag(d)}</div>
        <p class="pick-reason">${esc(d.rs?.[6] || 'Strong value for its price.')}</p>
        <div class="chips">
          <span class="chip" style="color:${gpuColour(d.g)}">${icon('gpu', 12)}${esc(d.g)}${d.vr ? ` ${d.vr} GB` : ''}</span>
          <span class="chip">${icon('cpu', 12)}${esc(d.c || 'CPU not stated')}</span>
          <span class="chip">${esc(d.ram || 'RAM not stated')}</span>
          <span class="chip">${esc(storageName(d) || 'Storage not stated')}</span>
        </div>${miniBars(d)}
      </div>
    </div>
  </article>`).join('');
}

export function card(d, index, maxVpk) {
  const gc = gpuColour(d.g), bc = bandC(d), s = score(d);
  const qualityClass = /weak|bad/i.test(d.qs || '') ? 'weak' : /good|solid|no weak/i.test(d.qs || '') ? 'good' : '';
  const warns = (d.flags || []).filter(f => f[0] === 'warn' || f[0] === 'bad').length;
  const goods = (d.q || []).filter(x => x[1] === 'good').length + Number(d.known) + Number(d.win);
  const signs = `${goods ? `<span class="g">✓ ${goods} good sign${goods === 1 ? '' : 's'}</span>` : ''}${warns ? `<span class="w">! ${warns} warning${warns === 1 ? '' : 's'}</span>` : ''}${!goods && !warns ? 'No warnings' : ''}`;
  const hidden = index >= PAGE ? ' hidden' : '';
  const laptop = d.sec === 'laptop';
  const screen = laptop ? [d.screenInches ? `${d.screenInches}″` : '', d.refreshHz ? `${d.refreshHz} Hz` : '', d.resolution || ''].filter(Boolean).join(' · ') : '';
  return `<article class="card deal-card${d.lr ? ' is-lowrated' : ''}" data-deal${d.lr ? ` data-lr="1" data-spct="${d.sellerPct || 0}" data-scount="${d.sellerCount || 0}"` : ''} data-sec="${sectionOf(d)}" data-src="${esc(sourceSlug(d))}" data-id="${esc(d.id)}" data-slug="${esc(d.slug)}" data-open="${esc(d.slug)}" data-price="${d.p}" data-under="${d.med ? Math.round(d.med - d.p) : ''}" data-vsdiy="${d.vsDiy ?? ''}" data-gpu="${esc(d.g)}" data-vram="${d.vr || 0}" data-ram="${d.ramGb || 0}" data-storage="${d.stGb || 0}" data-score="${s}" data-band="${esc(band(d))}" data-perf="${d.gp || 0}" data-vpk="${d.vpk || 0}" data-cpu="${esc(d.c || '')}" data-created="${esc(d.created || '')}" data-drops="${d.drop > 0}" data-st="${esc(d.st || '')}" data-lat="${d.ll?.[0] ?? ''}" data-lon="${d.ll?.[1] ?? ''}" data-loc="${esc(d.loc || '')}" data-llq="${d.llq || ''}"${laptop ? ` data-screen="${d.screenInches || ''}"` : ''} style="--gpu:${gc};--bc:${bc};--s:${s};--d:${(index % PAGE * .035).toFixed(3)}s"${hidden}>
    <div class="card-media">${safePhoto(d)}<span class="scan"></span>
      <span class="seller-tag ${d.lr ? 'lowrated' : d.known ? 'known' : ''}">${icon(d.lr ? 'shield' : 'tag', 11)}${d.lr ? 'Lower-rated seller' : esc(d.seller || 'eBay seller')}</span>${d.sellerCount ? `<small class="seller-rating">${d.sellerPct.toFixed(1)}% positive · ${d.sellerCount.toLocaleString('en-AU')} ratings</small>` : d.lr ? '<small class="seller-rating">New seller · no ratings yet</small>' : ''}
      <span class="ring" aria-label="Rigwatch Score ${s} out of 100"><svg viewBox="0 0 56 56" aria-hidden="true"><circle class="bg" cx="28" cy="28" r="23"/><circle class="fg" cx="28" cy="28" r="23" pathLength="100"/></svg><b>${s}</b></span>
      <span class="badges"><span class="badge" style="--bc:${bc}">${esc(band(d))}</span>${d.top && d.top <= 10 ? `<span class="badge" style="--bc:#edf3f8">Top ${d.top}%</span>` : ''}</span>
      <button class="watch" type="button" data-watch="${esc(d.id)}" aria-pressed="false" aria-label="Watch this ${laptop ? 'laptop' : 'PC'}">${icon('star', 15)}</button>
    </div>
    <div class="card-body">${riskLine(d)}
      <div class="card-title"><h3><a href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t)}</a></h3><small class="near-distance" hidden></small></div>
      <div class="price-row"><b class="price">${money(d.p)}</b>${condBadge(d)}${underTag(d)}</div>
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
      <div class="card-foot"><span class="signs">${signs}</span><a class="bd-btn" href="${dealHref(d)}" data-open="${esc(d.slug)}">Full breakdown</a><a class="icon-btn" href="${esc(d.url || '#')}" target="_blank" rel="${REL}" aria-label="${d.rt ? 'View at ' + esc(d.rt) : 'View on eBay'}">${icon('out', 15)}</a></div>
    </div>
  </article>`;
}

function meter(value, colour) {
  const count = Math.max(0, Math.min(5, Math.ceil((+value || 0) / 20)));
  return `<span class="meter" style="--c:${colour}" aria-label="${count} of 5">${[0, 1, 2, 3, 4].map(i => `<i class="${i < count ? 'on' : ''}"></i>`).join('')}</span>`;
}

function dialMarkup(d) {
  const c = 100, r = 82, start = 135, sweep = 270, gap = 5, usable = sweep - gap * (PARTS.length - 1);
  const point = deg => [c + r * Math.cos(deg * Math.PI / 180), c + r * Math.sin(deg * Math.PI / 180)];
  const arc = (a0, a1) => { const [x0, y0] = point(a0), [x1, y1] = point(a1); return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
  let angle = start;
  const segs = PARTS.map((p, k) => {
    const length = usable * p.w / 100, value = partsScore(d, p) ?? 0;
    const row = `<path class="track" d="${arc(angle, angle + length)}"/><path class="seg" data-k="${k}" style="--c:${p.c};stroke:${p.c}" pathLength="100" stroke-dasharray="${value} 100" d="${arc(angle, angle + length)}"/>`;
    angle += length + gap;
    return row;
  }).join('');
  const ticks = Array.from({ length: 55 }, (_, k) => {
    const deg = start + k / 54 * sweep, a = deg * Math.PI / 180, r1 = r + 16, r2 = r + (k % 9 === 0 ? 22 : 19);
    return `<line class="tick" x1="${(c + r1 * Math.cos(a)).toFixed(2)}" y1="${(c + r1 * Math.sin(a)).toFixed(2)}" x2="${(c + r2 * Math.cos(a)).toFixed(2)}" y2="${(c + r2 * Math.sin(a)).toFixed(2)}"/>`;
  }).join('');
  return `<svg viewBox="0 0 200 200" aria-hidden="true">${ticks}${segs}</svg><div class="dial-num"><div><b class="dn">${score(d)}</b><small class="db" style="color:${bandC(d)}">${esc(band(d))}</small><span>out of 100</span></div></div>`;
}

function scoreStory(d, deals) {
  if (!d) return '';
  const peers = deals.filter(x => x.g === d.g).map(x => x.p);
  const lo = Math.min(...peers, d.med || d.p) * .95, hi = Math.max(...peers, d.med || d.p) * 1.03;
  const px = v => hi === lo ? 50 : (v - lo) / (hi - lo) * 100;
  const market = `<div class="strip">${peers.map(p => `<i style="left:${px(p).toFixed(2)}%"></i>`).join('')}${d.med ? `<span class="typ" style="left:${px(d.med).toFixed(2)}%"></span><label style="left:${px(d.med).toFixed(2)}%">typical ${money(d.med)}</label>` : ''}<i class="me" style="left:${px(d.p).toFixed(2)}%"></i><label class="me" style="left:${px(d.p).toFixed(2)}%">this PC ${money(d.p)}</label></div>`;
  const speeds = deals.map(x => +x.vpk || 0).filter(Boolean).sort((a, b) => a - b), medSpeed = median(speeds), max = Math.max(...speeds, 1);
  const speed = `<div class="hbars">${[['This PC', d.vpk || 0, '#4cc9ff'], ['Typical PC', medSpeed, '#6d7d90'], ['Best today', max, '#a7b4c2']].map(([label, v, c]) => `<div><span>${label}</span><i style="width:${(v / max * 100).toFixed(1)}%;--c:${c}"></i><b>${(+v).toFixed(1)}</b></div>`).join('')}</div>`;
  const parts = (d.parts || []).filter(p => p[2] > 0), diy = d.diy || parts.reduce((s, p) => s + p[2], 0);
  const partsCounted = d.rs?.[4] != null;
  const stack = !partsCounted ? `<p class="muted step-skip">${diy ? `We priced the parts it names at ${money(diy)}, but the listing doesn't state enough of them to compare fairly.` : "The listing doesn't name enough parts for us to price them."} This check isn't counted, and the other three make up the score.</p>` : `<div class="stack">${parts.map((p, k) => `<i title="${esc(p[0])} ${money(p[2])}" style="flex:${p[2]};--o:${(1 - k / Math.max(1, parts.length)).toFixed(2)}"></i>`).join('')}<i style="flex:${Math.max(0, d.p - diy)};background:rgba(255,255,255,.1);--o:1"></i></div><div class="stack-legend"><span>Parts <b>${money(diy)}</b></span><span>Seller's price <b>${money(d.p)}</b> (${diy ? `${d.p >= diy ? '+' : ''}${Math.round((d.p / diy - 1) * 100)}%` : 'not available'})</span></div>`;
  const checks = `<div class="checks">${(d.q || []).slice(0, 9).map(x => `<span class="${esc(x[1])}"><i></i>${esc(x[0])}</span>`).join('')}</div>`;
  const gap = (d.med || d.p) - d.p;
  const markups = deals.filter(x => x.diy > 0).map(x => x.p / x.diy - 1);
  const typicalMarkup = Math.round(median(markups) * 100);
  const texts = [
    `It's <b>${money(Math.abs(gap))} ${gap >= 0 ? 'under' : 'over'}</b> the typical ${esc(d.g)} PC today, out of ${peers.length} for sale. Worth up to 30 points.`,
    `Our speed estimate per $1,000 is <b>${(+d.vpk || 0).toFixed(1)}</b>, against ${medSpeed.toFixed(1)} for a typical PC. Worth up to 35 points.`,
    partsCounted ? `Bought separately, the parts come to <b>${money(diy)}</b>. Most eBay prebuilts cost about ${typicalMarkup}% more than their parts. Worth up to 25 points.` : `We compare the price with what its parts would cost new. Most eBay prebuilts cost about ${typicalMarkup}% more than their parts. Worth up to 25 points.`,
    `We read the listing for weak spots like a small drive or an unnamed power supply. Worth up to 10 points.`,
  ];
  const viz = [market, speed, stack, checks];
  const earned = PARTS.map(p => { const v = partsScore(d, p); return v == null ? null : Math.round(v * p.w / 100); });
  const got = earned.reduce((s, v) => s + (v ?? 0), 0), counted = PARTS.reduce((s, p, k) => s + (earned[k] == null ? 0 : p.w), 0);
  const pct = counted ? Math.round(got / counted * 100) : 0;
  const sumLine = counted ? `<p class="score-sum">Adds up to <b>${got} of ${counted}</b> points${counted < 100 ? ' (checks we could not run are left out)' : ''}, which is ${pct}%. We scale that so ${RAW_EXCELLENT}% equals 90, the start of Excellent, which gives this PC <b>${score(d)}</b>.</p>` : '';
  const stepHtml = PARTS.map((p, k) => {
    const value = earned[k];
    return `<div class="step" data-k="${k}" style="--c:${p.c}"><div class="step-h"><span class="n">0${k + 1}</span><h3>${p.what}</h3><span class="w">${value == null ? 'not counted' : `of ${p.w}`}</span><span class="v" data-v="${value ?? '—'}">${value ?? '—'}</span></div><p>${texts[k].replace(/<b>/g, '<b style="color:var(--text)">')}</p><div class="step-viz">${viz[k]}</div></div>`;
  }).join('');
  return `<div class="score-stage" id="scoreStage"><div class="dial-box"><div class="dial" id="bigDial">${dialMarkup(d)}</div><div class="dial-deal"><p>${esc(d.t)}</p><b>${money(d.p)}</b> <span class="gpu-tag" style="--c:${gpuColour(d.g)}">${esc(d.g)}</span></div></div><div><div class="steps" id="steps">${stepHtml}</div>${sumLine}<div class="bands"><span style="--c:var(--accent)"><i></i>90+ Excellent</span><span style="--c:var(--cyan)"><i></i>75+ Good</span><span style="--c:var(--amber)"><i></i>60+ Fair</span><span style="--c:#6d7d90"><i></i>Below 60 Skip</span></div></div></div>`;
}

function targetLock(d, index, total) {
  if (!d) return '<div class="lock" id="lock"><span class="muted">No listings to lock on to.</span></div>';
  return `<div class="lock" id="lock">
    <button class="lock-target" type="button" data-radar-open aria-label="Open breakdown for ${esc(d.t)}">
      <span class="ph">${safePhoto(d)}</span><span class="meta"><small>Top ${index + 1} of ${total}<em>${esc(d.g)}</em></small><span class="lock-title">${esc(d.t)}</span><span class="row"><span>${money(d.p)}</span><b style="color:${bandC(d)}">${score(d)} · ${esc(band(d))}</b></span></span>
    </button>
    <span class="lock-nav"><button type="button" data-step="-1" aria-label="Previous top PC">‹</button><button type="button" data-step="1" aria-label="Next top PC">›</button></span>
  </div>`;
}

function bandSeg(deals) {
  const counts = { Excellent: 0, Good: 0, Fair: 0, Skip: 0 };
  deals.forEach(d => { counts[band(d)] = (counts[band(d)] || 0) + 1; });
  return [['any', 'All', deals.length], ...Object.entries(counts).map(([b, n]) => [b, b, n])].map(([v, label, n]) => `<button type="button" data-band="${v}" aria-pressed="${v === 'any'}">${label} <small data-band-count="${v}">${n}</small></button>`).join('');
}

function gpuButtons(deals) {
  const families = new Map();
  deals.forEach(d => families.set(d.g, (families.get(d.g) || 0) + 1));
  return `<button type="button" data-gpu="all" class="on" style="--c:#edf3f8"><i></i>All graphics</button>${[...families].sort((a, b) => b[1] - a[1]).map(([g, n]) => `<button type="button" data-gpu="${esc(g)}" style="--c:${gpuColour(g)}"><i></i>${esc(g)} <small>${n}</small></button>`).join('')}`;
}

// Graphics picker: brand, then series, then every model in that series (even ones with no PCs right now).
const SERIES_ORDER = ['RTX 50 series', 'RTX 40 series', 'RTX 30 series', 'RTX 20 series', 'GTX 16 series', 'GTX 10 series', 'RX 9000 series', 'RX 7000 series', 'RX 6000 series', 'RX 5000 series', 'RX 500 series', 'Arc B series', 'Arc A series', 'Other'];
export function seriesOf(name = '') {
  let m;
  if ((m = name.match(/^RTX (\d{2})\d{2}/))) return `RTX ${m[1]} series`;
  if ((m = name.match(/^GTX (1[06])\d{2}/))) return `GTX ${m[1]} series`;
  if ((m = name.match(/^RX ([5-9])\d{3}/))) return `RX ${m[1]}000 series`;
  if (/^RX 5\d0\b/.test(name)) return 'RX 500 series';
  if ((m = name.match(/^Arc ([AB])/))) return `Arc ${m[1]} series`;
  return 'Other';
}
const brandOf = name => /^(?:RTX|GTX)/.test(name) ? 'NVIDIA' : /^RX/.test(name) ? 'AMD' : /^Arc/.test(name) ? 'Intel' : 'Other';
export function gpuCatalog(deals, laptop = false) {
  const counts = {}; for (const d of deals) counts[d.g] = (counts[d.g] || 0) + 1;
  const perf = Object.fromEntries(Object.values(GPUS).map(g => [g.name, g.perf || 0]));
  const names = laptop ? Object.keys(counts) : [...new Set([...Object.keys(perf), ...Object.keys(counts)])];
  const brands = {};
  for (const name of names) {
    const b = brandOf(name), s = seriesOf(name);
    if (b === 'Other' && !counts[name]) continue;
    ((brands[b] ||= {})[s] ||= []).push([name, counts[name] || 0]);
  }
  return ['NVIDIA', 'AMD', 'Intel', 'Other'].filter(b => brands[b]).map(b => ({ brand: b, n: Object.values(brands[b]).flat().reduce((t, x) => t + x[1], 0),
    series: Object.entries(brands[b]).sort((x, y) => SERIES_ORDER.indexOf(x[0]) - SERIES_ORDER.indexOf(y[0])).map(([s, models]) => ({ name: s, n: models.reduce((t, x) => t + x[1], 0), models: models.sort((x, y) => (perf[x[0]] || 0) - (perf[y[0]] || 0)) })) }));
}
function gpuPicker(full, used, laptop) {
  const catalog = gpuCatalog(full, laptop);
  const all = gpuCatalog([...full, ...used], laptop);
  return `<div class="gpu-pick" id="gpuPick" data-catalog="${esc(JSON.stringify(catalog))}" data-catalog-used="${esc(JSON.stringify(gpuCatalog(used, laptop)))}" data-catalog-all="${esc(JSON.stringify(all))}"><span class="gpu-pick-label">${icon('gpu', 14)}Graphics card</span>
<select id="gpuBrand" aria-label="Graphics card brand"><option value="">Any brand</option>${all.map(b => `<option value="${esc(b.brand)}">${esc(b.brand)} (${b.n})</option>`).join('')}</select>
<select id="gpuSeries" aria-label="Graphics card series" disabled><option value="">Any series</option></select>
<select id="gpuModel" aria-label="Graphics card model" disabled><option value="">Any model</option></select>
<button type="button" id="gpuClear" class="link-btn" hidden>Clear</button></div>`;
}

// Cards for the two other tabs: no score ring, a plain label, and what's built in or missing.
const BUILT_IN = {
  strong: 'Strong built-in graphics: plays most games at 1080p on lower settings.',
  light: 'Built-in graphics handle lighter games like Valorant, Fortnite and Minecraft at 1080p on low settings.',
  basic: 'Built-in graphics: fine for office work and video, and only older or lighter games.',
  none: 'Sold without a graphics card. You add your own before gaming.'
};
const tableRow = (d, laptop = false) => `<tr data-table-row data-id="${esc(d.id)}"${d.lr ? ' data-lr="1"' : ''} hidden><td><a href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t)}</a>${d.lr ? ' <small class="lr-mark">Lower-rated seller</small>' : ''}${d.rk?.length ? ' <small class="lr-mark lr-risk-mark">High risk</small>' : ''}</td><td>${['nogpu', 'vague'].includes(d.sec) ? 'Not scored' : `${score(d)} · ${esc(band(d))}`}</td><td>${esc(d.g)}</td><td>${esc(d.c || 'Not stated')}</td><td>${esc(d.ram || 'Not stated')}</td><td>${esc(storageName(d) || 'Not stated')}</td><td>${laptop ? (d.screenInches ? `${d.screenInches}″` : 'Not stated') : d.vsDiy == null ? '?' : d.vsDiy < 0 ? `Saves ${money(-d.vsDiy)} vs building` : `${money(d.vsDiy)} more vs building`}</td><td>${money(d.p)}</td></tr>`;

// Lower-rated sellers: cards and table rows, loaded only when a visitor switches them on.
export function lowRatedFragment(list) {
  const full = list.filter(d => !d.sec).sort((a, b) => score(b) - score(a) || a.p - b.p);
  const used = list.filter(d => d.sec === 'used').sort((a, b) => score(b) - score(a) || a.p - b.p);
  const extra = list.filter(d => d.sec === 'nogpu' || d.sec === 'vague').sort((a, b) => a.p - b.p);
  const maxFull = Math.max(1, ...full.map(d => +d.vpk || 0)), maxUsed = Math.max(1, ...used.map(d => +d.vpk || 0));
  const cards = full.map(d => card(d, PAGE, maxFull)).join('') + used.map(d => card(d, PAGE, maxUsed)).join('') + extra.map(d => extraCard(d)).join('');
  return `<template id="lrCards">${cards}</template><table><tbody id="lrRows">${[...full, ...used, ...extra].map(d => tableRow(d)).join('')}</tbody></table>`;
}

function lowRatedControl(total) {
  if (!total) return '';
  return `<div class="lr-control" id="lrControl"><button type="button" class="lr-switch" id="lrSwitch" role="switch" aria-checked="false" aria-controls="lrPanel"><span class="sw" aria-hidden="true"><i></i></span>${icon('shield', 13)} Include lower-rated sellers <small>+${total}</small></button>
<div class="lr-panel" id="lrPanel" hidden><label><span>Lowest positive feedback <output id="lrPctOut"></output></span><input type="range" id="lrPct" min="0" max="6" step="1" aria-describedby="lrWarn"></label><label><span>Fewest ratings <output id="lrCountOut"></output></span><input type="range" id="lrCount" min="0" max="4" step="1" aria-describedby="lrWarn"></label><p class="lr-warn small" id="lrWarn" hidden>Below 90% positive or under 5 ratings, many listings come from brand-new or problem accounts. Check the seller's feedback on eBay before you buy.</p></div></div>
<dialog class="lr-dialog" id="lrDialog" aria-labelledby="lrTitle"><h3 id="lrTitle">${icon('shield', 16)} Show PCs from lower-rated sellers?</h3>
<p>Rigwatch normally lists only sellers with 98% or more positive feedback from at least 20 ratings. This adds up to ${total} more PCs from sellers below that bar, including brand-new eBay accounts.</p>
<ul><li>Scams are more common among these sellers.</li><li>eBay's Money Back Guarantee only covers you when you pay through eBay checkout. Never pay by bank transfer, gift card or anywhere outside eBay.</li><li>These PCs are marked in amber, and they never appear in our picks or on the radar.</li><li>You choose how low to go with the two sliders. This setting is off again the next time you visit.</li></ul>
<div class="lr-actions"><button type="button" class="btn" data-lr-cancel>Keep reliable only</button><button type="button" class="btn btn-accent" data-lr-confirm>Show them</button></div></dialog>`;
}

function extraCard(d, index = PAGE) {
  const nog = d.sec === 'nogpu', colour = nog ? '#94a3b8' : '#ffb547';
  const tip = nog ? BUILT_IN[d.igTier] || BUILT_IN.basic : `${d.miss?.length ? `Not stated: ${d.miss.join(', ')}. ` : ''}Ask the seller for the exact parts before you buy.`;
  const postage = d.ship === 0 ? 'free postage' : d.ship ? `+ ${money(d.ship)} postage` : (d.rt ? `postage shown at ${esc(d.rt)}` : 'postage shown on eBay');
  return `<article class="card deal-card is-extra${d.lr ? ' is-lowrated' : ''}" data-deal${d.lr ? ` data-lr="1" data-spct="${d.sellerPct || 0}" data-scount="${d.sellerCount || 0}"` : ''} data-sec="${d.sec}" data-src="${esc(sourceSlug(d))}" data-id="${esc(d.id)}" data-slug="${esc(d.slug)}" data-open="${esc(d.slug)}" data-price="${d.p}" data-under="${d.med ? Math.round(d.med - d.p) : ''}" data-gpu="${esc(d.g)}" data-vram="${d.vr || 0}" data-ram="${d.ramGb || 0}" data-storage="${d.stGb || 0}" data-score="0" data-band="" data-perf="${d.gp || 0}" data-vpk="0" data-cpu="${esc(d.c || '')}" data-created="${esc(d.created || '')}" data-drops="${d.drop > 0}" data-st="${esc(d.st || '')}" data-lat="${d.ll?.[0] ?? ''}" data-lon="${d.ll?.[1] ?? ''}" data-loc="${esc(d.loc || '')}" data-llq="${d.llq || ''}" style="--gpu:${colour};--bc:${colour}"${index >= PAGE ? ' hidden' : ''}>
    <div class="card-media">${safePhoto(d)}
      <span class="seller-tag ${d.lr ? 'lowrated' : d.known ? 'known' : ''}">${icon(d.lr ? 'shield' : 'tag', 11)}${d.lr ? 'Lower-rated seller' : esc(d.seller || 'eBay seller')}</span>${d.sellerCount ? `<small class="seller-rating">${d.sellerPct.toFixed(1)}% positive · ${d.sellerCount.toLocaleString('en-AU')} ratings</small>` : d.lr ? '<small class="seller-rating">New seller · no ratings yet</small>' : ''}
      <span class="badges"><span class="badge" style="--bc:${colour}">${nog ? 'No graphics card' : 'Vague specs'}</span></span>
      <button class="watch" type="button" data-watch="${esc(d.id)}" aria-pressed="false" aria-label="Watch this PC">${icon('star', 15)}</button>
    </div>
    <div class="card-body">${riskLine(d)}
      <h3><a href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t)}</a></h3><small class="near-distance" hidden></small>
      <div class="price-row"><b class="price">${money(d.p)}</b>${condBadge(d)}<span class="under flat">${postage}</span></div>
      <p class="reason extra-tip">${esc(tip)}</p>
      <div class="spec-lines">
        <div class="spec-line">${icon('gpu', 15, ` style="color:${colour}"`)}<span class="${/not named|not stated/i.test(d.g) ? 'miss' : ''}">${esc(d.g)}${d.vr ? `<small>${d.vr} GB</small>` : ''}</span></div>
        <div class="spec-line">${icon('cpu', 15)}<span class="${/not (?:stated|listed)/i.test(d.c || '') ? 'miss' : ''}">${esc(d.c || 'Processor not stated')}</span></div>
      </div>
      <div class="chips">
        <span class="chip ${d.ram ? '' : 'miss'}">${icon('ram', 12)}${esc(d.ram || 'Memory not stated')}</span>
        <span class="chip ${storageName(d) ? '' : 'miss'}">${icon('disk', 12)}${esc(storageName(d) || 'Storage not stated')}</span>
      </div>
      <div class="card-foot"><span class="signs">Not scored</span><a class="bd-btn" href="${dealHref(d)}" data-open="${esc(d.slug)}">Details</a><a class="icon-btn" href="${esc(d.url || '#')}" target="_blank" rel="${REL}" aria-label="${d.rt ? 'View at ' + esc(d.rt) : 'View on eBay'}">${icon('out', 15)}</a></div>
    </div>
  </article>`;
}

export function panelShell() {
  return `<div class="bd-backdrop dw" data-panel hidden><div class="dw-scrim" data-close></div><aside class="bd-drawer dw-panel" data-lenis-prevent role="dialog" aria-modal="true" aria-labelledby="bd-title" tabindex="-1"><div class="bd-top dw-top"><div class="bd-titles"><p class="eyebrow" data-bd-seller></p><h2 id="bd-title" data-bd-title></h2></div><a class="icon-btn" data-bd-page href="#" aria-label="Open the full deal page">${icon('out', 15)}</a><button type="button" class="icon-btn" data-close aria-label="Close breakdown">${icon('x', 16)}</button></div><div class="bd-body dw-body" data-bd-body></div></aside></div><div class="toast" role="status" aria-live="polite" hidden></div>`;
}

const budgets = {
  common: [['any', 'Any budget'], ['lt1', 'Under $1,000'], ['lt15', 'Under $1,500'], ['lt2', 'Under $2,000']],
  pc: [['b23', '$2,000 to $3,000'], ['b34', '$3,000 to $4,000'], ['gt4', '$4,000 and up']],
  laptop: [['lt25', 'Under $2,500'], ['gt25', '$2,500 and up']]
};

function sourceSelect(list) {
  const sources = new Map();
  for (const d of list) {
    const slug = sourceSlug(d), source = sources.get(slug) || { name: sourceName(d), count: 0 };
    source.count++;
    sources.set(slug, source);
  }
  if (sources.size < 2) return '';
  const ordered = [...sources].sort(([a, x], [b, y]) => a === 'ebay' ? -1 : b === 'ebay' ? 1 : x.name.localeCompare(y.name));
  return `<select id="src" aria-label="Where from"><option value="all">All sources (${list.length})</option>${ordered.map(([slug, { name, count }]) => `<option value="${esc(slug)}">${esc(name)} (${count})</option>`).join('')}</select>`;
}

export function catalogSection({ kind = 'pc', full = [], used = [], extras = [], summary = {}, heading, kicker = '', lowRated = 0, home = false, sortBySavings = false }) {
  const laptop = kind === 'laptop', plural = laptop ? 'laptops' : 'PCs';
  const defaultSort = sortBySavings ? 'vsdiy' : 'score', reveal = home ? ' reveal' : '';
  const ordered = [...full, ...used].sort(sortBySavings ? (a, b) => (a.vsDiy ?? Infinity) - (b.vsDiy ?? Infinity) : byScore);
  const list = [...ordered, ...[...extras].sort((a, b) => a.p - b.p)];
  const maxVpk = Math.max(1, ...full.map(d => +d.vpk || 0)), maxUsedVpk = Math.max(1, ...used.map(d => +d.vpk || 0));
  const cards = list.map((d, i) => ['nogpu', 'vague'].includes(d.sec) ? extraCard(d, i) : card(d, i, sectionOf(d) === 'used' ? maxUsedVpk : maxVpk)).join('');
  const tableRows = list.map(d => tableRow(d, laptop)).join('');
  const tabs = [
    ['full', laptop ? 'New' : 'Full specs', laptop ? 'New gaming laptops' : 'Every part named and scored', full.length],
    ['used', 'Used &amp; refurbished', laptop ? 'Used and refurbished gaming laptops' : 'Scored against other used PCs', used.length],
    ...(!laptop ? [
      ['nogpu', 'No graphics card', 'Built-in graphics or bring your own card', extras.filter(d => d.sec === 'nogpu').length],
      ['vague', 'Vague specs', 'Graphics card or processor model not named', extras.filter(d => d.sec === 'vague').length]
    ] : [])
  ];
  const showTabs = tabs.filter(([, , , count]) => count).length > 1;
  const secTabs = `<div class="sec-tabs" id="secTabs" role="group" aria-label="Which ${plural} to show"${showTabs ? '' : ' hidden'}>${[['all', `All ${plural}`, 'Every section together, scored first', list.length], ...tabs].map(([key, label, tip, count]) => `<button type="button" data-sec-tab="${key}" aria-pressed="${key === 'all'}"${count ? '' : ' hidden'}><b>${label}</b><small>${count}</small><em>${tip}</em></button>`).join('')}</div><p class="sec-note small muted" id="secNote" hidden></p>`;
  const budgetOptions = [...budgets.common, ...budgets[kind]].map(([key, label]) => `<option value="${key}">${label}</option>`).join('');
  const screen = laptop ? '<select id="screen" aria-label="Screen size"><option value="any">Any screen</option><option value="14">14″ or smaller</option><option value="15-16">15 to 16″</option><option value="17">17″ or larger</option></select>' : '';
  const sources = sourceSelect(list);
  const toggleOptions = [
    ['x3d', 'X3D', d => /x3d/i.test(d.c || '')],
    ['ram32', '32 GB+ memory', d => d.ramGb >= 32],
    ['tb1', '1 TB+ storage', d => d.stGb >= 1000],
    ['drops', 'Price dropped', d => d.drop > 0]
  ].filter(([, , matches]) => list.some(matches));
  const toggles = toggleOptions.length ? `<div class="toggle-row" id="toggleRow"><span>Only show</span>${toggleOptions.map(([key, label]) => `<button type="button" data-toggle="${key}" aria-pressed="false">${label}</button>`).join('')}</div>` : '';
  const sellerRule = list.some(d => d.rt) ? '' : '<span id="sellerRule">Every seller has 98%+ positive feedback from 20+ ratings.</span>';
  return `<section id="all" class="${home ? 'wrap sec ' : ''}cat-sec" data-kind="${kind}" data-sort="${defaultSort}">${kicker ? `<div class="kicker${reveal}">${kicker}</div>` : ''}<h2 class="h2${reveal}" id="allHeading">${heading || `All <span id="allCount">${list.length}</span> ${plural}, <span class="dim">${sortBySavings ? 'biggest saving first.' : 'best first.'}</span>`}</h2>
  ${secTabs}
  <div class="toolbar"><div class="tb"><div class="seg" id="bandSeg" role="group" aria-label="Score band">${bandSeg([...full, ...used])}</div>
    <details class="near-control" id="nearControl"><summary>Near</summary><div class="near-panel"><button type="button" id="useLocation">Use my location</button><label>Postcode or suburb<input id="nearInput" type="search" list="placeOptions" autocomplete="off" placeholder="Parramatta NSW 2150"></label><datalist id="placeOptions"></datalist><label>Radius<select id="radius"><option value="25">25 km</option><option value="50" selected>50 km</option><option value="100">100 km</option><option value="250">250 km</option><option value="500">500 km</option><option value="1000">1,000 km</option><option value="4000">All of Australia</option></select></label><button type="button" id="forgetLocation" hidden>Forget my location</button><small id="nearStatus" aria-live="polite"></small></div></details><select id="price" aria-label="Budget">${budgetOptions}</select>${sources}${screen}
    <select id="vram" aria-label="Graphics memory, for running AI models"><option value="0">Any graphics memory</option><option value="12">12 GB+ graphics memory</option><option value="16">16 GB+ graphics memory</option><option value="24">24 GB+ graphics memory</option></select>
    <select id="sort" aria-label="Sort"><option value="score"${sortBySavings ? '' : ' selected'}>Best score</option><option value="nearest" hidden>Nearest</option><option value="price">Lowest price</option><option value="perf">Fastest graphics</option><option value="under">Biggest saving vs typical price</option>${laptop ? '' : `<option value="vsdiy"${sortBySavings ? ' selected' : ''}>Biggest saving vs building it</option>`}<option value="newest">Newest</option></select>
    <input type="search" id="q2" placeholder="Filter: 5070, 32GB, x3d…" aria-label="Filter ${plural}">
    <span class="grow"></span><div class="seg" id="viewSeg" role="group" aria-label="View"><button type="button" class="on" data-view="cards" aria-pressed="true">Cards</button><button type="button" data-view="table" aria-pressed="false">Table</button></div>
  </div>${gpuPicker(full, used, laptop)}
  <div class="catalog-extra">${toggles}<p class="small muted">${sellerRule}${home ? ` PCs with under 16 GB of system memory (RAM) are hidden (${summary.hidden || 0}).` : ''}</p></div>
  </div>
  <div class="chips-row"><nav class="state-chips" id="stateChips" aria-label="Filter by state"></nav>${laptop ? '' : lowRatedControl(lowRated)}</div><p class="lr-note small" id="lrNote" hidden></p><p class="small muted" id="unknownLocationNote" hidden></p>${home ? '<section class="since" data-since hidden aria-live="polite"></section>' : ''}
  <div class="result-line"><span><b data-shown>${Math.min(PAGE, list.length)}</b> of <span data-total>${list.length}</span> ${plural}</span><span>Prices include delivery. Scores update every 45 minutes.</span></div>
  <div id="results"><div class="grid" id="deal-grid">${cards}</div><div class="table-wrap catalog-table" data-catalog-table hidden><table class="tbl"><thead><tr><th>${laptop ? 'Laptop' : 'PC'}</th><th>Score</th><th>Graphics</th><th>Processor</th><th>Memory</th><th>Storage</th><th>${laptop ? 'Screen' : 'Compared with building'}</th><th>Price</th></tr></thead><tbody>${tableRows}</tbody></table></div></div>
  <p class="empty" data-empty${list.length ? ' hidden' : ''}><span data-empty-hint></span> No ${plural} match these filters. <button type="button" class="link-btn" data-reset-inline>Reset filters</button></p><div id="nearEmpty" class="empty nearby-empty" hidden></div>
  <div class="more-row" id="moreRow"${list.length > PAGE ? '' : ' hidden'}><button type="button" class="btn" data-more>Show more ${plural}</button><div class="more-bar"><i></i></div><small>${Math.min(PAGE, list.length)} of ${list.length} shown</small></div>
</section>`;
}

export function homeDeck(deals, summary, base, extras = [], tickerMarkup) {
  if (typeof extras === 'string') { tickerMarkup = extras; extras = []; }
  const ordered = [...deals].sort((a, b) => score(b) - score(a) || a.p - b.p);
  const counts = { Excellent: 0, Good: 0, Fair: 0, Skip: 0 };
  ordered.forEach(d => { counts[band(d)] = (counts[band(d)] || 0) + 1; });
  const markups = ordered.filter(d => d.diy > 0).map(d => d.p / d.diy - 1);
  const middleMarkup = markups.length ? median(markups) : 0;
  const leader = ordered[0];
  const bestScore = leader ? score(leader) : 0;
  const checking = summary.refreshedAt ? new Date(summary.refreshedAt).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Australia/Sydney' }) : 'not checked yet';
  const radarFamilies = new Map();
  ordered.forEach(d => { radarFamilies.set(d.g, (radarFamilies.get(d.g) || 0) + 1); });
  const legends = [...radarFamilies].filter(([, n]) => n >= 5).map(([g]) => `<button type="button" style="--c:${gpuColour(g)}" data-g="${esc(g)}"><i></i>${esc(g.replace(/^RTX /, ''))}</button>`).join('');
  const category = [
    // Everything we track: PCs from reliable sellers, gaming laptops and lower-rated sellers' listings (shown on request).
    [ordered.length + extras.length + (summary.laptops || 0) + (summary.lowRated || 0), 'total listings tracked', '#a58bff', ''],
    [ordered.length + extras.length, 'PCs from reliable sellers', '#edf3f8', ''],
    [counts.Excellent, 'rated Excellent today', '#3df5a7', ''],
    [Math.round(middleMarkup * 100), 'typical markup over the parts', '#ffb547', '%'],
    [bestScore, 'best score today', '#4cc9ff', ''],
  ];
  const stats = category.map(([value, label, colour, suffix]) => `<div class="stat" style="--c:${colour}"><b data-count="${value}" data-suf="${suffix}">${value}${suffix}</b><span>${label}</span></div>`).join('');
  const lock = targetLock(leader, 0, Math.min(6, ordered.length));
  const lead = leaderboard(ordered);
  const pulse = marketPulse(ordered);
  const picks = pickCards(ordered);
  const story = scoreStory(leader, ordered);
  const checked = esc(checking);
  const ticker = tickerMarkup || '';
  return `<canvas id="bg" aria-hidden="true"></canvas><div class="bg-grid" aria-hidden="true"></div><div class="bg-grain" aria-hidden="true"></div><div class="progress" aria-hidden="true"></div>
${topHeader({ refreshedAt: summary.refreshedAt, ticker, home: true })}
<nav class="rail" aria-label="Sections"><a href="#hero" data-sec="hero" class="on"><span>RADAR</span><i></i></a><a href="#picks" data-sec="picks"><span>01 PICKS</span><i></i></a><a href="#all" data-sec="all"><span>02 EVERY PC</span><i></i></a><a href="#board" data-sec="board"><span>03 SPEED</span><i></i></a><a href="#score" data-sec="score"><span>04 SCORE</span><i></i></a></nav>
<main id="main" class="home-main">
<section id="hero" class="wrap hero"><div>
  <span class="eyebrow"><span class="pulse"></span> Live <span class="sep">/</span> eBay Australia <span class="sep">/</span> <span id="eyeCount">${ordered.length + extras.length}</span> PCs</span>
  <h1 class="h1"><span class="ln"><span>Every gaming PC</span></span><span class="ln"><span>on eBay Australia,</span></span><span class="ln"><span class="hl" id="hl">scored.</span></span></h1>
  <p class="lede">We check <b>every reliable Australian seller every 45 minutes</b>, price every part, and score each PC out of 100 against everything else for sale. The good ones sit near the centre of the radar.</p>
  <div class="ctas"><a class="btn btn-accent magnet" href="#picks">See today's best deals</a><a class="btn magnet" href="#score">How the score works</a><a class="btn magnet" href="/laptops/">Gaming laptops</a></div>${boxingLine(summary.refreshedAt)}
  <div class="stats" id="stats">${stats}</div>
</div><div class="radar-wrap"><div class="radar-panel" id="radarPanel">
  <div class="rp-head"><div class="rp-row"><b id="radarTitle">Deal radar</b><div class="rp-views" role="tablist" aria-label="Radar or map"><button type="button" role="tab" aria-selected="true" data-view="radar">Radar</button><button type="button" role="tab" aria-selected="false" data-view="map">Map</button></div></div>
  <div class="rp-sub"><span id="radarSub">closer to the centre = better deal</span><span class="radar-controls"><button type="button" id="radarMode" hidden>Deal radar</button></span><div class="radar-zoom" role="group" aria-label="Zoom the radar"><button type="button" id="radarZoomIn" aria-label="Zoom in">+</button><button type="button" id="radarZoomOut" aria-label="Zoom out" disabled>−</button><button type="button" id="radarZoomReset" aria-label="Reset zoom" hidden>1×</button></div><em id="sweepRead">SWEEP 000°</em></div></div>
  <div class="radar-near" id="radarNear"><span>See PCs near you</span><button type="button" data-near-use>Use my location</button><input id="radarNearInput" type="search" list="placeOptions" autocomplete="off" placeholder="or type a postcode or suburb" aria-label="Postcode or suburb"><small id="radarNearStatus" aria-live="polite"></small></div><p id="radarNote" class="small muted" hidden></p><div class="radar-stage" id="radarStage"><canvas id="radar" tabindex="0" role="img" aria-label="Deal radar. Use arrow keys to cycle through the six top PCs, then press Enter to open a breakdown."></canvas><div class="rtip" id="rtip"></div></div><div class="map-stage" id="mapStage" data-lenis-prevent hidden></div>
  <div class="rp-foot"><div class="legend" id="legend">${legends}</div>${lock}</div>
</div></div></section>
<section id="picks" class="wrap sec"><div class="sec-head"><div><div class="kicker reveal">01 <em>/ Today's picks</em></div><h2 class="h2 reveal">Best for <span class="dim">your budget.</span></h2><p class="sub reveal">The highest-scoring PC in each price range right now: under $1,500, $1,500 to $2,000, $2,000 to $3,000, $3,000 to $4,000, and over $4,000.</p></div></div><div class="picks" id="picksGrid">${picks}</div></section>
${catalogSection({ full: ordered, used: extras.filter(d => d.sec === 'used'), extras: extras.filter(d => d.sec !== 'used'), summary, kicker: '02 <em>/ Every PC</em>', lowRated: summary.lowRated, home: true })}
<section id="board" class="wrap sec"><div class="sec-head"><div><div class="kicker reveal">03 <em>/ Speed for the money</em></div><h2 class="h2 reveal">Most frames <span class="dim">per dollar.</span></h2><p class="sub reveal">Our speed estimate for each PC, divided by its price. Then what every graphics card is going for today.</p></div></div>
  <div class="board-grid"><div class="panel reveal" id="lbPanel"><div class="panel-h"><b>Value leaderboard</b><span>speed per $1,000</span></div><div id="lb" class="board-scroll" data-lenis-prevent tabindex="0" aria-label="Value leaderboard, top 20">${lead}</div></div>
    <div class="panel reveal" id="mpPanel"><div class="panel-h"><b>Market pulse</b><span>price range by graphics card</span></div><div id="mp">${pulse}</div><div class="mp-key"><span><i style="width:18px;height:6px;border-radius:4px;background:rgba(148,178,210,.3)"></i>where most PCs sit</span><span><i style="width:2px;height:12px;background:#edf3f8"></i>typical</span><span><i style="width:9px;height:9px;border-radius:50%;background:var(--accent)"></i>cheapest</span></div></div>
  </div>
</section>
<section id="score" class="score-sec"><div class="wrap"><div class="kicker reveal">04 <em>/ The Rigwatch Score</em></div><h2 class="h2 reveal">One number. <span class="dim">Four honest parts.</span></h2><p class="sub reveal">Scroll to watch today's top PC get scored. Every PC gets the same four checks, weighted by how much they matter to what you pay.</p></div><div class="wrap">${story}</div></section>
${panelShell()}
</main>
<footer class="foot"><div class="wrap"><div class="foot-in"><div><p><b>Affiliate disclosure:</b> We may earn a commission when you buy through links on this site, at no extra cost to you. It never changes a score.</p><p>No accounts, cookies or trackers. We only count presses of each listing's seller button, with nothing about you. Your watch list, compare list and theme stay in your browser. Listing photos load from eBay.</p><p class="mono" style="font-size:11.5px">Live deal data checked ${checked}.</p></div>${telegramButton('tg-foot')}<nav aria-label="More pages"><a href="/boxing-day/">Boxing Day deals</a><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/calculators/">Calculators</a><a href="/budget/under-1500/">Under $1,500</a><a href="/budget/1500-2000/">$1,500–$2,000</a><a href="/budget/2000-3000/">$2,000–$3,000</a><a href="/gpu/rtx-5060/">RTX 5060 PCs</a><a href="/gpu/rtx-5070/">RTX 5070 PCs</a><a href="/games/">Gaming PCs by game</a><a href="/pcs-for-ai-models/">PCs for running AI models</a><a href="/laptops/">Gaming laptops</a><a href="/guide/">Find me a PC</a><a href="/check/">Check a listing</a></nav></div><div class="big-word" aria-hidden="true"><span id="bigWord">RIGWATCH</span></div></div></footer>
<a class="jump" id="jump" href="#all"><span id="jumpTxt">Jump to all PCs</span><b id="jumpN">${ordered.length}</b></a>`;
}
