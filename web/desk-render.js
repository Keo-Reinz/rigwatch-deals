// Shared deal-desk renderer: used at build time (home page, deal pages) and in the browser (breakdown panel).
// Pure functions that return HTML strings. Every listing value goes through esc().
import { GAME_REQS, gameCheck, pcFromDeal } from './game-reqs.js';
import { AI_REQS, aiCheck, aiPcFromDeal } from './ai-reqs.js';
export const esc = x => String(x ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export const money = n => '$' + Math.round(Number(n) || 0).toLocaleString('en-AU');
const REL = 'sponsored nofollow noopener';
const storageName = d => d.storage ?? (['NSW','VIC','QLD','WA','SA','TAS','ACT','NT'].includes(d.st) ? '' : d.st || '');

const GPU_COLOURS = { 'RTX 5050': '#4cc9ff', 'RTX 5060': '#3df5a7', 'RTX 5060 Ti': '#2dd4bf', 'RTX 5070': '#a58bff', 'RTX 5070 Ti': '#ffb547', 'RTX 5080': '#ff5d73', 'RTX 5090': '#ff4fd8' };
const SPARE = ['#7dd3fc', '#c4b5fd', '#fda4af', '#fcd34d', '#86efac', '#f0abfc'];
export function gpuColour(g) {
  if (GPU_COLOURS[g]) return GPU_COLOURS[g];
  if (/RTX 40/.test(g)) return '#94a3b8';
  let h = 0; for (const ch of String(g)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SPARE[h % SPARE.length];
}

const PATHS = {
  gpu: '<rect x="2" y="7" width="20" height="10" rx="2"/><circle cx="9" cy="12" r="2.5"/><circle cx="16" cy="12" r="2.5"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  ram: '<rect x="2" y="7" width="20" height="9" rx="1.5"/><path d="M6 16v3M10 16v3M14 16v3M18 16v3M6 10v3M10 10v3M14 10v3M18 10v3"/>',
  disk: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M17 8h.01"/>',
  store: '<path d="M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 11h.01M15 11h.01"/>',
  compare: '<path d="M8 3v18M16 3v18M3 8h5M16 16h5"/><rect x="3" y="3" width="18" height="18" rx="2"/>',
  out: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 18 6"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  tag: '<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 6-6"/>',
  game: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v4M5 13h4M15 12h.01M18 14h.01"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.5 3.6-5.5 7-5.5s6.2 2 7 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.8.8 3 2.5 3.5 5.2"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
};
export const icon = (name, size = 16, extra = '') => `<svg class="ic" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}><use href="#i-${name}"/></svg>`;

const CASE = '<rect x="1" y="1" width="298" height="188" rx="12" fill="#101820" stroke="#34424f"/><path d="M15 38h270M15 166h270M15 38v128M285 38v128" fill="none" stroke="#26343f" stroke-width=".7"/><path d="M15 52h270M15 66h270M15 80h270M15 94h270M15 108h270M15 122h270M15 136h270M15 150h270M29 38v128M43 38v128M57 38v128M71 38v128M85 38v128M99 38v128M113 38v128M127 38v128M141 38v128M155 38v128M169 38v128M183 38v128M197 38v128M211 38v128M225 38v128M239 38v128M253 38v128M267 38v128" fill="none" stroke="#1b2934" stroke-width=".45"/><path d="M53 49l31-8 22 9v91l-31 9-22-9z" fill="#111b24" stroke-width="1.4" style="stroke:var(--gpu)"/><path d="M84 41v99M53 49l31 9 22-8M53 140l31-9 22 9" fill="none" stroke="#80909d" stroke-width="1"/><path d="M60 56l18 5v68l-18 5z" fill="#0b1218" stroke="#53616d" stroke-width=".8"/><path d="M64 65l10 3v12l-10-3zM64 86l10 3v12l-10-3zM64 107l10 3v12l-10-3z" fill="none" stroke-width="1.1" style="stroke:var(--gpu)"/><path d="M88 55l12-3v74l-12 4z" fill="none" stroke="#53616d" stroke-width=".8"/><path d="M90 66h7M90 78h7M90 90h7M90 102h7M90 114h7" stroke-width="1" style="stroke:var(--gpu);opacity:.65"/><circle cx="79" cy="145" r="2" fill="#aeb9c2"/><rect x="40" y="36" width="35" height="22" rx="6" fill="#101820" stroke="#71808c" stroke-width=".9"/><path d="M49 43h4l2-2h5l2 2h3v9H49zM52 43l11 8M63 43l-11 8" fill="none" stroke-width="1.2" style="stroke:var(--gpu)"/><circle cx="57" cy="47.5" r="2" fill="none" stroke="#d1d9df" stroke-width=".8"/><path d="M126 56h154" stroke-width="1.2" style="stroke:var(--gpu);opacity:.75"/><text x="126" y="82" fill="#f0f4f7" style="font:600 14px &quot;Segoe UI Variable Text&quot;,&quot;Segoe UI&quot;,system-ui,sans-serif">No photo listed</text><text x="126" y="101" fill="#bac5ce" style="font:400 10px &quot;Segoe UI Variable Text&quot;,&quot;Segoe UI&quot;,system-ui,sans-serif">See the listing on eBay</text><path d="M126 116h112" stroke="#53616d" stroke-width=".8"/><circle cx="130" cy="135" r="2" style="fill:var(--gpu)"/><text x="138" y="138" fill="#96a5b1" style="font:500 8px &quot;Segoe UI Variable Text&quot;,&quot;Segoe UI&quot;,system-ui,sans-serif;letter-spacing:.8px">IMAGE UNAVAILABLE</text>';
// One hidden sprite per page: every icon and the PC case drawing are referenced with <use>, so cards stay small.
export const sprite = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${Object.entries(PATHS).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('')}<symbol id="case-art" viewBox="0 0 300 190">${CASE}</symbol></defs></svg>`;
export const caseArt = (cls = 'case-art') => `<svg class="${cls}" viewBox="0 0 300 190" aria-hidden="true"><use href="#case-art"/></svg>`;

export function photo(d, w = 500, h = 340) {
  const art = caseArt();
  if (!d.img || !(String(d.img).startsWith('https://i.ebayimg.com/') || (d.rt && String(d.img).startsWith('https://')))) return `<div class="photo is-art">${art}</div>`;
  return `<div class="photo">${art}<img src="${esc(d.img)}" alt="${esc(d.t)}" width="${w}" height="${h}" loading="lazy" decoding="async" referrerpolicy="no-referrer"></div>`;
}

const meter = (perf, colour) => {
  const lit = Math.max(1, Math.min(5, Math.ceil((perf || 0) / 20)));
  return `<span class="meter" style="--c:${colour}" aria-label="${lit} of 5">${[0, 1, 2, 3, 4].map(n => `<i${n < lit ? ' class="on"' : ''}></i>`).join('')}</span>`;
};
export const ring = (sc, size = 56) => `<span class="ring" style="--s:${Math.max(0, Math.min(100, sc))};width:${size}px;height:${size}px" aria-label="Deal score ${sc} out of 100"><svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="23" class="ring-bg"/><circle cx="28" cy="28" r="23" class="ring-fg" pathLength="100"/></svg><b>${sc}</b></span>`;
const goodCount = d => d.flags.filter(f => f[0] === 'good').length + (d.paid < d.med ? 1 : 0);
const under = d => (d.med && d.paid < d.med ? `−${money(d.med - d.paid)}` : '');
export const diyLine = d => d.vsDiy == null ? '' : `<p class="diy-comparison${d.vsDiy < 0 ? ' is-saving' : ''}">${d.vsDiy < 0 ? `Saves ${money(-d.vsDiy)} compared with building it yourself` : `${money(d.vsDiy)} more than building it yourself`}<small>${d.diyLive >= .999 ? `Parts priced from new Australian listings on ${esc(d.diyDate || 'the latest check')}` : 'Some parts use typical prices'}</small></p>`;
// Used, refurbished and open box PCs say so wherever the price shows.
export const condBadge = d => d.cond ? `<span class="cond-badge cond-${String(d.cond).toLowerCase().replace(/\s+/g, '-')}">${esc(d.cond)}</span>` : '';
export const dealHref = d => `/deal/${d.slug}/`;
const qPill = { good: ['Good', 'good'], ok: ['Okay', 'ok'], weak: ['Weak', 'weak'], unknown: ['Unknown', 'unknown'] };

export function card(d) {
  const colour = gpuColour(d.g);
  const score = d.rs?.[0] ?? d.sc, band = d.rs?.[1] || 'Unrated';
  const badges = [d.top <= 5 ? `<span class="badge b-top">TOP ${d.top}%</span>` : '', d.known ? '<span class="badge b-store">KNOWN STORE</span>' : '', d.drop > 0 ? `<span class="badge b-drop">DOWN ${money(d.drop)}</span>` : ''].join('');
  const weak = d.q.filter(q => q[1] === 'weak').length;
  return `<article class="deal-card" data-deal data-id="${esc(d.id)}" data-slug="${esc(d.slug)}" data-price="${d.p}" data-laptop-gpu="${esc(d.sec === 'laptop' ? d.g : '')}" data-laptop-screen="${d.screenInches || ''}" data-laptop-condition="${d.laptopUsed ? 'used' : 'new'}" data-vsdiy="${d.vsDiy ?? ''}" data-gpu="${esc(d.g)}" data-vram="${d.vr || 0}" data-ram="${d.ramGb}" data-storage="${d.stGb}" data-score="${score}" data-band="${esc(band)}" data-perf="${d.gp}" data-vpk="${d.vpk}" data-cpu="${esc(d.c)}" data-created="${esc(d.created || '')}" data-drops="${d.drop > 0}" data-st="${esc(d.st || '')}" data-lat="${d.ll?.[0] ?? ''}" data-lon="${d.ll?.[1] ?? ''}" data-loc="${esc(d.loc || '')}" data-llq="${d.llq || ''}" style="--gpu:${colour}">
<div class="card-media">${photo(d)}
<span class="seller-tag${d.known ? ' is-store' : ''}">${icon(d.known ? 'store' : 'tag', 12)}${esc(d.seller)}</span>${d.sellerCount ? `<small class="seller-rating">${d.sellerPct.toFixed(1)}% positive · ${d.sellerCount.toLocaleString('en-AU')} ratings</small>` : ''}
${ring(score)}<span class="band-badge band-${esc(band.toLowerCase())}">${esc(band)}</span>
<div class="card-badges">${badges}</div>
<button class="icon-btn watch-btn" type="button" data-watch="${esc(d.id)}" aria-pressed="false" aria-label="Watch this PC">${icon('star', 16)}</button>
</div>
<div class="card-body">
<div class="card-title"><h3><a href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t)}</a></h3><small class="near-distance" hidden></small></div>
<div class="price-row"><b class="price">${money(d.p)}</b>${under(d) ? `<span class="under">${under(d)} vs typical</span>` : '<span class="under is-flat">typical price</span>'}<span class="top-percent">TOP ${d.top}%</span></div>
${diyLine(d) || '<p class="diy-comparison is-empty" aria-hidden="true"></p>'}
${d.options ? `<p class="muted small option-line">Seller offers ${d.options.count} configurations. Scored as: ${esc(d.options.chosen)}</p>` : '<p class="option-line is-empty" aria-hidden="true"></p>'}
${d.sec === 'laptop' ? '<span class="q-chip">Laptop · same graphics chip</span>' : `<span class="q-chip${weak ? ' is-weak' : ''}">${icon('shield', 12)}${d.statedParts ?? 0} of 8 parts stated${d.qs ? ` · ${esc(d.qs)}` : ''}</span>`}
<div class="spec-lines">
<div class="spec-line">${icon('gpu', 15, ` style="color:${colour}"`)}<span>${esc(d.g)}${d.vr ? ` <small>${d.vr} GB</small>` : ''}</span>${meter(d.gp, colour)}</div>
<div class="spec-line">${icon('cpu', 15)}<span>${esc(d.c)}</span>${meter(d.cp, '#3df5a7')}</div>
</div>
<div class="chips"><span class="chip${d.ram ? '' : ' is-missing'}">${icon('ram', 12)}${esc(d.ram || 'Memory not stated')}</span><span class="chip${storageName(d) ? '' : ' is-missing'}">${icon('disk', 12)}${esc(storageName(d) || 'Storage not stated')}</span>${d.diy ? `<span class="chip">≈ ${money(d.diy)} in parts</span>` : ''}</div>
<div class="vpk"><div class="bar"><i style="width:${Math.min(100, Math.round(d.vpk / 20 * 100))}%"></i></div><span><b>${d.vpk.toFixed(1)}</b> perf / $1k</span></div>
<div class="card-foot"><span class="signs">${goodCount(d) ? `✓ ${goodCount(d)} good sign${goodCount(d) === 1 ? '' : 's'}` : ''}</span>
<a class="btn btn-ghost" href="${dealHref(d)}" data-open="${esc(d.slug)}">Full breakdown</a>
<a class="icon-btn" href="${esc(d.url)}" target="_blank" rel="${REL}" aria-label="${d.rt ? 'View at ' + esc(d.rt) : 'View on eBay'}">${icon('out', 15)}</a></div>
</div>
</article>`;
}

const section = (iconName, accent, title, body, extra = '') => `<section class="bd-sec" style="--acc:${accent}"${extra}><h3 class="sec-h">${icon(iconName, 15)}<span>${title}</span></h3>${body}</section>`;

function whyScore(d) {
  const known = d.q.filter(q => q[1] !== 'unknown').length, weak = d.q.filter(q => q[1] === 'weak').length;
  const priceGap = d.med ? (d.med - d.paid) / d.med : 0;
  const rows = [
    ['Gaming performance per $1,000', d.sc, `${d.vpk.toFixed(1)}`, 'grad'],
    [`Graphics performance (${esc(d.g)})`, Math.min(100, d.gp), `${d.gp}/100`, 'blue'],
    [`Price vs the typical ${esc(d.g)} PC`, Math.max(4, Math.min(100, Math.round(50 + priceGap * 150))), priceGap > 0 ? `−${money(d.med - d.paid)}` : priceGap < 0 ? `+${money(d.paid - d.med)}` : 'typical', priceGap >= 0 ? 'green' : 'amber'],
    [`Build details known (${known} of ${d.q.length})`, Math.max(4, Math.round(known / Math.max(1, d.q.length) * 100)), weak ? `${weak} weak` : 'no weak spots', weak ? 'amber' : 'muted']
  ];
  return `<p class="muted small">The deal score compares this PC’s gaming performance per dollar with the best PC on the site, which scores 100.</p><div class="why">${rows.map(r => `<div class="why-row"><span>${r[0]}</span><div class="bar t-${r[3]}"><i style="width:${r[1]}%"></i></div><b>${r[2]}</b></div>`).join('')}</div>
<ul class="signs-list"><li class="good">Top ${d.top}% for performance per dollar</li>${d.paid < d.med ? `<li class="good">${money(d.med - d.paid)} under the typical ${esc(d.g)} PC here (${money(d.med)})</li>` : ''}${d.flags.map(f => `<li class="${f[0] === 'good' ? 'good' : 'warn'}">${esc(f[1])}</li>`).join('')}</ul>`;
}

const REQ_PILL = { above: ['Well above recommended', 'good'], rec: ['Meets recommended', 'good'], min: ['Meets minimum', 'weak'], below: ['Below minimum', 'bad'], unknown: ['Not known', 'unknown'] };
function willItRun(d) {
  const pc = pcFromDeal(d);
  if (pc.gpu == null) return '<p class="muted">The graphics card isn’t known, so we can’t compare this PC with game requirements.</p>';
  const rows = GAME_REQS.map(game => ({ game, r: gameCheck(pc, game) }));
  const recCount = rows.filter(x => x.r.level === 'above' || x.r.level === 'rec').length;
  const minCount = rows.filter(x => x.r.level === 'min').length;
  const unknown = rows[0].r.unknown;
  const tier = t => t ? `${esc(t.gpuText)} · ${esc(t.cpuText)} · ${t.ram} GB` : '';
  const list = rows.map(({ game, r }) => {
    const p = REQ_PILL[r.level];
    const label = r.level === 'rec' && !game.rec ? 'Meets requirements' : p[0];
    const short = r.short.length ? `<small class="t-amber">Short on: ${r.short.join(', ').toLowerCase()}</small>` : '';
    const slug = game.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `<details class="req-row" data-req-level="${r.level}"><summary><span><a href="/games/${slug}/">${esc(game.name)}</a></span><span class="pill p-${p[1]}">${label}</span></summary><div class="req-body">${short}<p><b>Minimum</b> ${tier(game.min)}</p>${game.rec ? `<p><b>Recommended</b> ${tier(game.rec)}</p>` : ''}${game.note ? `<p class="muted">${esc(game.note)}</p>` : ''}<a href="${esc(game.src)}" target="_blank" rel="noopener">Official requirements ${icon('out', 12)}</a></div></details>`;
  }).join('');
  return `<p class="lead-line">Meets recommended specs for <b>${recCount} of ${rows.length}</b> popular games${minCount ? `, and minimum for ${minCount} more` : ''}.</p><div class="req-list">${list}</div><p class="muted small">Checked against each game’s official minimum and recommended PC specs${unknown.length ? `. The listing doesn’t state the ${unknown.join(' or ')}, so that part wasn’t checked` : ''}. Requirements don’t name a resolution or frame rate, so treat this as a guide.</p>`;
}

const AI_PILL = { fast: 'good', slow: 'weak', no: 'bad', unknown: 'unknown' };
function aiModels(d) {
  const pc = aiPcFromDeal(d);
  if (!pc.vram) return '<p class="muted">The listing doesn’t say how much graphics memory the card has, so we can’t check AI jobs.</p>';
  const rows = AI_REQS.map(job => ({ job, r: aiCheck(pc, job) }));
  const fast = rows.filter(x => x.r.level === 'fast').length;
  const list = rows.map(({ job, r }) => `<details class="req-row" data-ai-level="${r.level}"><summary><span>${esc(job.name)}</span><span class="pill p-${AI_PILL[r.level]}">${r.label}</span></summary><div class="req-body"><p class="muted">${esc(job.eg)}</p><p>${esc(r.why)}</p><p><b>Needs</b> ${job.vram} GB graphics memory${job.spill ? ` for full speed (about ${job.size} GB in total to run at all)` : ''}</p></div></details>`).join('');
  return `<p class="lead-line"><b>${pc.vram} GB</b> of graphics memory${pc.ram ? ` and ${pc.ram} GB of system memory` : ''}: runs <b>${fast} of ${rows.length}</b> common AI model jobs at full speed.</p><div class="req-list">${list}</div><p class="muted small">For running AI models on this PC itself, with tools like Ollama, LM Studio or ComfyUI. <a href="/pcs-for-ai-models/">Best PCs for running AI models</a>. Chat sizes are 4-bit models. Graphics memory decides what fits; ${pc.nvidia ? 'NVIDIA cards work with every common AI tool.' : 'most AI tools are built for NVIDIA first, so AMD and Intel cards can need extra setup.'}</p>`;
}

function overview(d, ctx) {
  const peerList = d.same.map(id => ctx.byId[id]).filter(Boolean);
  const pay = `<div class="kv4"><div><small>PRICE</small><b class="mono">${money(d.p)}</b></div><div><small>POSTAGE</small>${d.ship == null ? `<i>${ctx.listingCheck ? 'Not entered' : '' + (d.rt ? 'Shown at ' + esc(d.rt) : 'Shown on eBay')}</i>` : d.ship === 0 ? '<b>Free</b>' : `<b class="mono">${money(d.ship)}</b>`}</div><div><small>TOTAL</small>${d.ship == null ? `<b class="mono">${money(d.p)}+</b>` : `<b class="mono">${money(d.p + d.ship)}</b>`}</div><div><small>WARRANTY</small>${d.warranty ? `<b>${d.warranty} year${d.warranty === 1 ? '' : 's'}</b>` : '<i>Not stated</i>'}</div></div><p class="note">${icon('shield', 13)} ${ctx.listingCheck ? 'Your pasted listing text stays in this browser.' : (d.rt ? 'Sold by ' + esc(d.rt) + ', so their returns policy and Australian Consumer Law apply.' : 'Bought through eBay, so eBay’s Money Back Guarantee applies.')}</p>`;
  const quality = `<p class="lead-line">${esc(d.qs || 'Not enough detail listed')}</p><div class="q-grid">${d.q.map(q => { const p = qPill[q[1]] || qPill.unknown; return `<div class="q-cell"><p><b>${esc(q[0])}</b><span class="pill p-${p[1]}">${p[0]}</span></p><p class="muted">${esc(String(q[2]).replace(/The store doesn't say/g, 'The listing doesn’t say'))}</p>${q[3] ? `<p class="small">${esc(q[3])}</p>` : ''}</div>`; }).join('')}</div>`;
  const games = d.games.length ? `<div class="game-picks" data-game-picks>${d.games.map(g => `<button type="button" class="pick-chip" data-game="${esc(g[0])}" aria-pressed="false">${esc(g[0])}</button>`).join('')}</div><div class="table-wrap"><table class="games"><thead><tr><th>Game</th><th>1080p high</th><th>1440p high</th></tr></thead><tbody>${d.games.map(g => `<tr data-game-row="${esc(g[0])}"><td>${esc(g[0])}</td><td class="mono">${esc(g[1])} FPS</td><td class="mono">${esc(g[2])} FPS</td></tr>`).join('')}</tbody></table></div><p class="muted small">Rough estimate from typical benchmarks at native resolution with ray tracing, upscaling and frame generation off. Real results vary by PC.</p>` : '<p class="muted">Not enough detail to estimate game performance.</p>';
  const market = d.peers ? `<div class="tracks">${[['Price', d.pRank, money(d.paid)], ['Performance per $', d.vRank, d.vpk.toFixed(1)], ['Deal score', d.sRank, String(d.sc)]].map(m => `<div class="track-row"><span>${m[0]}</span><div class="track"><i style="left:${m[1]}%"></i></div><b class="mono">${m[2]}</b></div>`).join('')}</div><p class="muted small">Further right is better than more of the other ${esc(d.g)} PCs.</p>` : `<p class="muted">This is the only ${esc(d.g)} PC on the site right now.</p>`;
  const same = peerList.length ? `<div class="rows">${peerList.map(s => `<a class="row-link" href="${dealHref(s)}" data-open="${esc(s.slug)}"><span class="ellip">${esc(s.t)}</span><span class="muted small">score ${s.sc}</span><b class="mono${s.paid < d.paid ? ' t-good' : ''}">${money(s.p)}</b></a>`).join('')}</div>` : `<p class="muted">No other ${esc(d.g)} PCs listed right now.</p>`;
  return section('receipt', '#4cc9ff', 'What you’d pay', pay)
    + section('trophy', '#3df5a7', `Why this score <em class="mono t-good">${d.sc}/100</em>`, whyScore(d))
    + section('shield', '#ffb547', 'Build quality', quality)
    + section('game', '#a58bff', 'Will it run?', willItRun(d))
    + section('cpu', '#2dd4bf', 'Running AI models', aiModels(d))
    + section('chart', '#a58bff', 'Estimated game performance', games)
    + section('users', '#2dd4bf', `Against ${d.peers} other ${esc(d.g)} PC${d.peers === 1 ? '' : 's'}`, market)
    + section('gpu', '#ff5d73', 'Same graphics card elsewhere', same);
}

function partsTab(d) {
  const listed = [['Graphics', d.g + (d.vr ? ` ${d.vr} GB` : '')], ['Processor', d.c], ['Memory', d.ram], ['Storage', storageName(d)], ['Power supply', d.psu], ['Motherboard', d.board], ['Windows', d.win ? 'Windows included' : ''], ['Warranty', d.warranty ? `${d.warranty} years` : '']];
  const rows = listed.map(([k, v]) => `<div class="part-row"><span class="muted">${k}</span><span class="${v ? '' : 'is-missing'}">${esc(v || 'Not stated')}<span class="pill ${v ? 'p-good' : 'p-unknown'}">${v ? 'Listed' : 'Unknown'}</span></span></div>`).join('');
  const price = d.parts.length ? `<p class="small muted">Stated by the seller · Not stated: typical price used</p>${d.parts.map(r => `<div class="price-row2${r[3] ? '' : ' is-unstated'}"><div><small class="muted">${esc(r[0])}${r[4] ? ' · Live price from new Australian eBay listings' : ''}</small><p>${r[3] ? esc(r[1].replace(/\s*\(assumed\)/, '')) : `Not stated <span class="muted">— we used a typical ${money(r[2])} part</span>`}</p></div><b class="mono">${money(r[2])}</b></div>`).join('')}<div class="totals"><span>Parts total</span><b class="mono">${money(d.diy)}</b><span class="muted">This PC</span><span class="mono muted">${money(d.paid)}</span></div>${diyLine(d)}<p class="small">${d.paid >= d.diy ? `This PC costs <b class="t-amber">${money(d.paid - d.diy)}</b> more than its parts. That pays for assembly, testing, Windows and the seller’s warranty.` : `This PC costs <b class="t-good">${money(d.diy - d.paid)}</b> less than buying its parts.`}</p>` : '<p class="muted">Not enough detail to price the parts.</p>';
  const fixes = d.q.filter(q => q[1] === 'weak' && q[4]);
  const am5 = d.socket === 'AM5', am4 = d.socket === 'AM4';
  const up = [am5 ? ['good', 'AM5 platform: room for newer AMD processors later.'] : am4 ? ['warn', 'AM4 platform: the last generation of its socket, so processor upgrades are limited.'] : d.socket ? ['muted', `${esc(d.socket)} platform.`] : ['muted', 'Platform not stated: check the motherboard before planning upgrades.'],
    d.psu ? ['muted', `Power supply listed as ${esc(d.psu)}.`] : ['muted', 'Power supply not stated, so spare power for a bigger graphics card is unknown.'],
    ...fixes.map(q => ['warn', `${esc(q[0])}: ${esc(q[4])}`])];
  const options = d.options?.others?.length ? `<div class="other-options"><p class="small muted">Other configurations on this listing</p>${d.options.others.map(([label, price, url]) => `<p class="option-row"><a href="${esc(url)}" target="_blank" rel="${REL}">${esc(label)}</a><b class="mono">${money(price)}</b></p>`).join('')}</div>` : '';
  return section('wrench', '#4cc9ff', 'Parts', `${d.options ? `<p class="muted small option-line">Seller offers ${d.options.count} configurations. Scored as: ${esc(d.options.chosen)}${d.options.titleMismatch ? ' (the title names a different option)' : ''}</p>` : ''}<div class="parts">${rows}</div>${options}`)
    + section('tag', '#3df5a7', 'Parts price check <span class="tag-note">Reference prices, not live</span>', price)
    + section('bolt', '#ffb547', 'Upgrade path', `<ul class="signs-list">${up.map(u => `<li class="${u[0]}">${u[1]}</li>`).join('')}</ul>`);
}

function historyTab(d) {
  const h = d.hist.length ? d.hist : [d.p], lo = Math.min(...h), hi = Math.max(...h), flat = hi === lo;
  const pts = h.map((p, n) => `${(n / Math.max(1, h.length - 1) * 300).toFixed(1)},${flat ? 50 : (90 - (p - lo) / (hi - lo) * 80).toFixed(1)}`);
  const line = h.length > 1 ? pts.join(' ') : `0,50 300,50`;
  const changes = [];
  for (let n = 1; n < h.length; n++) if (h[n] !== h[n - 1]) changes.push(h[n] < h[n - 1] ? `Price dropped ${money(h[n - 1] - h[n])} to ${money(h[n])}.` : `Price rose ${money(h[n] - h[n - 1])} to ${money(h[n])}.`);
  const listed = d.created ? new Date(d.created).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Australia/Sydney' }) : null;
  const chart = `<p class="muted small">Low ${money(lo)} · high ${money(hi)} · ${h.length} check${h.length === 1 ? '' : 's'}</p><div class="chart"><svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-label="Price history chart"><polygon points="0,100 ${line} 300,100" class="chart-fill"/><polyline points="${line}" class="chart-line" vector-effect="non-scaling-stroke"/></svg><span class="c-hi mono">${money(hi)}</span>${flat ? '' : `<span class="c-lo mono">${money(lo)}</span>`}</div><p class="small">${flat ? 'The price hasn’t changed since Rigwatch started tracking it.' : d.p <= lo ? 'This is the lowest price Rigwatch has seen.' : `Currently ${money(d.p - lo)} above the lowest price seen.`}</p>`;
  const log = `<ul class="log">${changes.map(c => `<li>${c}</li>`).join('')}<li>Rigwatch started tracking this PC.</li>${listed ? `<li>Listed ${d.rt ? 'at ' + esc(d.rt) : 'on eBay'} since ${listed}.</li>` : ''}</ul>`;
  return section('chart', '#3df5a7', 'Price history', chart)
    + section('clock', '#a58bff', 'Why did this change?', log)
    + `<section class="bd-cta"><p>Watch this PC and you’ll see how much it has dropped since you saved it on your next visit. Saved only in your browser.</p><button class="btn btn-amber" type="button" data-watch="${esc(d.id)}" aria-pressed="false">${icon('star', 15)}<span data-watch-label>Watch</span></button></section>`;
}

// PCs from the other two tabs (no graphics card, vague specs): no score, just what you'd pay, what's listed and price history.
// Lower-rated sellers: the breakdown opens with a warning and this listing's own warning signs.
function lrWarn(d) {
  if (!d.lr) return '';
  const who = d.sellerCount ? `${(+d.sellerPct || 0).toFixed(1)}% positive from ${d.sellerCount.toLocaleString('en-AU')} rating${d.sellerCount === 1 ? '' : 's'}` : 'a new seller with no ratings yet';
  return `<div class="lr-alert" role="note">${icon('shield', 15)}<div><b>Lower-rated seller: ${esc(who)}</b><p>Below our usual bar of 98% positive from 20 or more ratings. Pay only through eBay checkout so eBay's Money Back Guarantee covers you, and never pay by bank transfer or outside eBay.</p>${d.chk?.length ? `<ul>${d.chk.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}</div></div>`;
}
function extraBreakdown(d, mode) {
  const nog = d.sec === 'nogpu', colour = nog ? '#94a3b8' : '#ffb547';
  const why = nog ? (d.igTier === 'none' ? 'Sold without a graphics card. You add your own before gaming, so it isn’t scored against the gaming PCs.' : 'Graphics are built into the processor, so it isn’t scored against PCs with a graphics card. Fine for office work, video and lighter games.')
    : `The listing doesn’t name ${d.miss?.length ? 'the ' + d.miss.join(', the ') : 'every main part'}, so we can’t score it. Ask the seller for the exact parts before you buy.`;
  const hero = `${lrWarn(d)}<div class="bd-hero" style="--gpu:${colour}"><div class="bd-photo">${photo(d)}</div><div class="bd-main">
<b class="bd-price mono">${money(d.p)}</b>${condBadge(d)}${d.sellerCount ? `<span class="seller-rating-breakdown">${d.sellerPct.toFixed(1)}% positive · ${d.sellerCount.toLocaleString('en-AU')} ratings</span>` : ''}
<p class="extra-why"><span class="badge" style="--bc:${colour}">${nog ? 'No graphics card' : 'Vague specs'}</span> ${esc(why)}</p>
<div class="bd-actions">${d.url ? `<a class="btn btn-primary" href="${esc(d.url)}" target="_blank" rel="${REL}">${d.rt ? 'View at ' + esc(d.rt) : 'View on eBay'} ${icon('out', 14)}</a>` : ''}<button class="btn" type="button" data-watch="${esc(d.id)}" aria-pressed="false">${icon('star', 14)}<span data-watch-label>Watch</span></button><button class="btn" type="button" data-share="${esc(d.slug)}">${icon('share', 14)}Share</button></div>
</div></div>`;
  const pay = `<div class="kv4"><div><small>PRICE</small><b class="mono">${money(d.p)}</b></div><div><small>POSTAGE</small>${d.ship == null ? '<i>' + (d.rt ? 'Shown at ' + esc(d.rt) : 'Shown on eBay') + '</i>' : d.ship === 0 ? '<b>Free</b>' : `<b class="mono">${money(d.ship)}</b>`}</div><div><small>TOTAL</small><b class="mono">${money(d.p + (d.ship || 0))}${d.ship == null ? '+' : ''}</b></div><div><small>WARRANTY</small>${d.warranty ? `<b>${d.warranty} year${d.warranty === 1 ? '' : 's'}</b>` : '<i>Not stated</i>'}</div></div><p class="note">${icon('shield', 13)} ${d.rt ? 'Sold by ' + esc(d.rt) + ', so their returns policy and Australian Consumer Law apply.' : 'Bought through eBay, so eBay’s Money Back Guarantee applies.'}</p>`;
  return `${hero}${mode === 'static' ? '' : '<div class="bd-pane" id="bd-pane">'}${section('receipt', '#4cc9ff', 'What you’d pay', pay)}${partsTab(d)}${historyTab(d)}${mode === 'static' ? '' : '</div>'}`;
}

// Laptops get the same panel as desktops, with laptop facts in place of the parts price check.
const chipName = g => String(g || '').replace(/ Laptop GPU$/, '');
const laptopBand = sc => sc >= 85 ? 'Excellent' : sc >= 70 ? 'Good' : sc >= 55 ? 'Fair' : 'Skip';
// eBay breakdowns: a similar new PC (same graphics card, about the same price) at an Australian retailer.
function altLine(d) {
  const a = d.alt; if (!a || d.rt) return '';
  return `<p class="alt-line small">${icon('store', 13)} Also new at ${esc(a.rt)}: <a href="${esc(a.url)}" target="_blank" rel="${REL}">${esc(a.t)}</a> <b class="mono">${money(a.p)}</b> · score ${a.sc}</p>`;
}
function laptopBreakdown(d, ctx, { mode = 'panel', tab = 'overview', listingCheck = false } = {}) {
  const colour = gpuColour(d.g), score = d.rs?.[0] ?? d.sc, chip = chipName(d.g), kind = d.laptopUsed ? 'used laptop' : 'laptop';
  const bars = [['Price', d.peers ? d.pRank : null], ['Value', d.peers ? d.vRank : null], ['Graphics', d.gp ?? null], ['Screen', d.refreshHz ? Math.min(100, Math.round(d.refreshHz / 240 * 100)) : null]];
  const gap = d.med ? d.med - d.paid : null;
  const hero = `${lrWarn(d)}<div class="bd-hero" style="--gpu:${colour}"><div class="bd-photo">${photo(d)}</div><div class="bd-main">
<b class="bd-price mono">${money(d.p)}</b>${condBadge(d)}${d.sellerCount ? `<span class="seller-rating-breakdown">${d.sellerPct.toFixed(1)}% positive · ${d.sellerCount.toLocaleString('en-AU')} ratings</span>` : ''}${gap > 0 ? `<span class="under">${money(gap)} under the typical ${esc(chip)} ${kind}</span>` : ''}
<div class="bd-scoreline"><span class="score-dial" style="--score:${score}"><b>${score}</b><small>${esc(laptopBand(score))}</small></span><div class="bd-scoreparts">${bars.map(([name, value]) => `<div><span>${name}</span><b>${value == null ? '—' : value}</b><i><em style="width:${value ?? 0}%"></em></i></div>`).join('')}</div></div>
<div class="kpis"><div><b class="mono t-good">${score}</b><small>Rigwatch score</small></div><div><b class="mono">${(+d.vpk || 0).toFixed(1)}</b><small>Perf per $1k</small></div><div><b class="mono ${gap > 0 ? 't-good' : 't-amber'}">${gap == null ? '—' : (gap >= 0 ? '−' : '+') + money(Math.abs(gap))}</b><small>vs typical ${esc(chip)}</small></div></div>
${altLine(d)}<div class="bd-actions">${d.url ? `<a class="btn btn-primary" href="${esc(d.url)}" target="_blank" rel="${REL}">${d.rt ? 'View at ' + esc(d.rt) : 'View on eBay'} ${icon('out', 14)}</a>` : ''}${listingCheck ? '' : `<button class="btn" type="button" data-watch="${esc(d.id)}" aria-pressed="false">${icon('star', 14)}<span data-watch-label>Watch</span></button><button class="btn" type="button" data-compare="${esc(d.id)}" aria-pressed="false">${icon('compare', 14)}<span data-compare-label>Compare</span></button><button class="btn btn-discord" type="button" data-discord="${esc(d.slug)}">${icon('chat', 14)}Copy for Discord</button><button class="btn" type="button" data-share="${esc(d.slug)}">${icon('share', 14)}Share</button>`}</div></div></div>`;
  const pay = `<div class="kv4"><div><small>PRICE</small><b class="mono">${money(d.p)}</b></div><div><small>POSTAGE</small>${d.ship == null ? '<i>' + (d.rt ? 'Shown at ' + esc(d.rt) : 'Shown on eBay') + '</i>' : d.ship === 0 ? '<b>Free</b>' : `<b class="mono">${money(d.ship)}</b>`}</div><div><small>TOTAL</small><b class="mono">${money(d.p + (d.ship || 0))}${d.ship == null ? '+' : ''}</b></div><div><small>WARRANTY</small>${d.warranty ? `<b>${d.warranty} year${d.warranty === 1 ? '' : 's'}</b>` : '<i>Not stated</i>'}</div></div><p class="note">${icon('shield', 13)} ${d.rt ? 'Sold by ' + esc(d.rt) + ', so their returns policy and Australian Consumer Law apply.' : 'Bought through eBay, so eBay’s Money Back Guarantee applies.'}</p>`;
  const why = `<ul class="signs-list"><li class="${score >= 70 ? 'good' : 'warn'}">Gaming speed per dollar: ${(+d.vpk || 0).toFixed(1)} per $1,000, scored against every other ${esc(chip)} ${kind} for sale (the best scores 100).</li>${gap != null ? `<li class="${gap > 0 ? 'good' : 'warn'}">${gap > 0 ? `${money(gap)} under` : `${money(-gap)} over`} the typical price of a ${esc(chip)} ${kind} (${money(d.med)}).</li>` : ''}${(d.flags || []).map(f => `<li class="${f[0] === 'good' ? 'good' : f[0] === 'info' ? 'muted' : 'warn'}">${esc(f[1])}</li>`).join('')}<li class="muted">Laptop prices are only compared with laptops, never with desktop PCs.</li></ul>`;
  const rows = [['Graphics chip', d.g + (d.vr ? ` ${d.vr} GB` : '')], ['Processor', d.c], ['Memory', d.ram], ['Storage', storageName(d)], ['Screen size', d.screenInches ? `${d.screenInches} inch` : ''], ['Refresh rate', d.refreshHz ? `${d.refreshHz} Hz` : ''], ['Resolution', d.resolution], ['Weight', d.weightKg ? `${d.weightKg} kg` : ''], ['Windows', d.win ? 'Windows included' : ''], ['Condition', d.laptopUsed ? 'Used or refurbished' : 'New'], ['Warranty', d.warranty ? `${d.warranty} years` : '']]
    .map(([k, v]) => `<div class="part-row"><span class="muted">${k}</span><span class="${v ? '' : 'is-missing'}">${esc(v || 'Not stated')}<span class="pill ${v ? 'p-good' : 'p-unknown'}">${v ? 'Listed' : 'Unknown'}</span></span></div>`).join('');
  const peerList = (d.same || []).map(id => ctx?.byId?.[id]).filter(Boolean);
  const market = d.peers ? `<div class="tracks">${[['Price', d.pRank, money(d.paid)], ['Performance per $', d.vRank, (+d.vpk || 0).toFixed(1)], ['Deal score', d.sRank, String(score)]].map(m => `<div class="track-row"><span>${m[0]}</span><div class="track"><i style="left:${m[1]}%"></i></div><b class="mono">${m[2]}</b></div>`).join('')}</div><p class="muted small">Further right is better than more of the other ${esc(chip)} laptops.</p>` : `<p class="muted">This is the only ${esc(chip)} ${kind} on the site right now.</p>`;
  const same = peerList.length ? `<div class="rows">${peerList.map(x => `<a class="row-link" href="${dealHref(x)}" data-open="${esc(x.slug)}"><span class="ellip">${esc(x.t)}</span><span class="muted small">score ${x.sc}</span><b class="mono${x.paid < d.paid ? ' t-good' : ''}">${money(x.p)}</b></a>`).join('')}</div>` : `<p class="muted">No other ${esc(chip)} laptops listed right now.</p>`;
  const overviewTab = section('receipt', '#4cc9ff', 'What you’d pay', pay)
    + section('trophy', '#3df5a7', `Why this score <em class="mono t-good">${score}/100</em>`, why)
    + section('game', '#a58bff', 'Will it run?', willItRun(d))
    + section('cpu', '#2dd4bf', 'Running AI models', aiModels(d))
    + section('users', '#2dd4bf', `Against ${d.peers || 0} other ${esc(chip)} laptop${d.peers === 1 ? '' : 's'}`, market)
    + section('gpu', '#ff5d73', 'Same graphics chip elsewhere', same);
  const specsTab = section('gpu', '#4cc9ff', (d.laptopUsed ? 'Used or refurbished' : 'Gaming laptop') + ' specifications', `<div class="parts">${rows}</div>`)
    + section('bolt', '#ffb547', 'Before you buy', `<ul class="signs-list"><li class="muted">Laptop graphics run at different power limits: the same chip can be noticeably faster in a thicker laptop. Check the maximum graphics power (TGP) in the listing.</li><li class="${d.ramGb >= 16 ? 'good' : 'warn'}">${d.ram ? `${esc(d.ram)} of memory.` : 'Memory not stated: ask the seller.'} 16 GB or more suits current games.</li><li class="${(d.stGb || 0) >= 1000 ? 'good' : 'warn'}">${storageName(d) ? `${esc(storageName(d))} of storage.` : 'Storage not stated: ask the seller.'} 1 TB or more holds several large games.</li>${d.laptopUsed ? '<li class="warn">Used or refurbished: check the battery health, the condition notes and the return policy.</li>' : ''}</ul>`);
  const tabs = [['overview', 'Overview'], ['parts', 'Specs'], ['history', 'Price history']];
  if (mode === 'static') return `${hero}<nav class="bd-tabs is-static" aria-label="Sections">${tabs.map(t => `<a href="#${t[0]}">${t[1]}</a>`).join('')}</nav><div id="overview" class="bd-pane">${overviewTab}</div><h2 id="parts" class="pane-h">Specs</h2><div class="bd-pane">${specsTab}</div><h2 id="history" class="pane-h">Price history</h2><div class="bd-pane">${historyTab(d)}</div>`;
  const body = tab === 'parts' ? specsTab : tab === 'history' ? historyTab(d) : overviewTab;
  return `${hero}<div class="bd-tabs" role="tablist" aria-label="Breakdown sections">${tabs.map(t => `<button type="button" role="tab" id="tab-${t[0]}" aria-controls="bd-pane" aria-selected="${t[0] === tab}" data-tab="${t[0]}">${t[1]}</button>`).join('')}</div><div class="bd-pane" id="bd-pane" role="tabpanel" aria-labelledby="tab-${tab}">${body}</div>`;
}

export function breakdown(d, ctx, { mode = 'panel', tab = 'overview', listingCheck = false } = {}) {
  if (d.sec === 'laptop') return laptopBreakdown(d, ctx, { mode, tab, listingCheck });
  if (d.sec === 'nogpu' || d.sec === 'vague') return extraBreakdown(d, mode);
  const colour = gpuColour(d.g), over = d.diy != null ? d.paid - d.diy : null, score = d.rs?.[0] ?? d.sc;
  const partScores = [['Market',d.rs?.[2]],['Speed',d.rs?.[3]],['Parts',d.rs?.[4]],['Build',d.rs?.[5]]];
  const hero = `${lrWarn(d)}<div class="bd-hero" style="--gpu:${colour}"><div class="bd-photo">${photo(d)}</div><div class="bd-main">
<b class="bd-price mono">${money(d.p)}</b>${condBadge(d)}${d.sellerCount ? `<span class="seller-rating-breakdown">${d.sellerPct.toFixed(1)}% positive · ${d.sellerCount.toLocaleString('en-AU')} ratings</span>` : ''}${d.med && d.paid < d.med ? `<span class="under">${money(d.med - d.paid)} under the typical ${esc(d.g)} PC</span>` : ''}
<div class="bd-scoreline"><span class="score-dial" style="--score:${score}"><b>${score}</b><small>${esc(d.rs?.[1]||'Score')}</small></span><div class="bd-scoreparts">${partScores.map(([name,value])=>`<div><span>${name}</span><b>${value==null?'—':value}</b><i><em style="width:${value??0}%"></em></i></div>`).join('')}</div></div>
<div class="kpis"><div><b class="mono t-good">${score}</b><small>Rigwatch score</small></div><div><b class="mono">${d.vpk.toFixed(1)}</b><small>Perf per $1k</small></div><div><b class="mono t-amber">${over == null ? '—' : (over >= 0 ? '+' : '−') + money(Math.abs(over))}</b><small>vs buying parts</small></div></div>
${altLine(d)}<div class="bd-actions">${d.url ? `<a class="btn btn-primary" href="${esc(d.url)}" target="_blank" rel="${REL}">${d.rt ? 'View at ' + esc(d.rt) : 'View on eBay'} ${icon('out', 14)}</a>` : ''}${listingCheck ? '' : `<button class="btn" type="button" data-watch="${esc(d.id)}" aria-pressed="false">${icon('star', 14)}<span data-watch-label>Watch</span></button><button class="btn" type="button" data-compare="${esc(d.id)}" aria-pressed="false">${icon('compare', 14)}<span data-compare-label>Compare</span></button>`}${listingCheck ? `<button class="btn btn-discord" type="button" data-check-discord>${icon('chat', 14)}Copy for Discord</button><button class="btn" type="button" data-check-share>${icon('share', 14)}Share</button>` : `<button class="btn btn-discord" type="button" data-discord="${esc(d.slug)}">${icon('chat', 14)}Copy for Discord</button><button class="btn" type="button" data-share="${esc(d.slug)}">${icon('share', 14)}Share</button>`}</div>
</div></div>`;
  const tabs = [['overview', 'Overview'], ['parts', 'Parts'], ['history', 'Price history']];
  if (mode === 'static') {
    return `${hero}<nav class="bd-tabs is-static" aria-label="Sections">${tabs.map(t => `<a href="#${t[0]}">${t[1]}</a>`).join('')}</nav><div id="overview" class="bd-pane">${overview(d, ctx)}</div><h2 id="parts" class="pane-h">Parts</h2><div class="bd-pane">${partsTab(d)}</div><h2 id="history" class="pane-h">Price history</h2><div class="bd-pane">${historyTab(d)}</div>`;
  }
  const body = tab === 'parts' ? partsTab(d) : tab === 'history' ? historyTab(d) : overview(d, ctx);
  return `${hero}<div class="bd-tabs" role="tablist" aria-label="Breakdown sections">${tabs.map(t => `<button type="button" role="tab" id="tab-${t[0]}" aria-controls="bd-pane" aria-selected="${t[0] === tab}" data-tab="${t[0]}">${t[1]}</button>`).join('')}</div><div class="bd-pane" id="bd-pane" role="tabpanel" aria-labelledby="tab-${tab}">${body}</div>`;
}
