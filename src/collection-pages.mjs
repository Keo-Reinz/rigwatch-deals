// Collection pages that answer one buying question each: "under $X" budgets, cities, and the verdict on each
// graphics card page. Every sentence is built from the current listings and our own price history, never written
// by an AI. A page only exists when it has enough live listings to be useful.
import { esc, money, dealHref } from '../web/desk-render.js';
import { card as deckCard } from './home-deck.mjs';

const rscore = d => d.rs?.[0] ?? d.sc ?? 0;
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const quantile = (xs, q) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * q)))] : 0; };
const round10 = n => Math.round(n / 10) * 10;
export const gpuSlug = g => encodeURIComponent(g.toLowerCase().replaceAll(' ', '-'));

// "Under $X" pages: cumulative budgets people search for. New PCs first, then used PCs (scored only against
// other used PCs, so the two lists are never ranked together).
export const UNDER = [800, 1000, 1200, 1800, 2500];
export const MIN_LISTINGS = 5;
export const underSlug = max => `under-${max}`;

// Major cities by centre point. A listing counts for a city when the seller is within RADIUS_KM of it.
export const CITIES = [
  ['sydney', 'Sydney', 'NSW', [-33.87, 151.21]], ['melbourne', 'Melbourne', 'VIC', [-37.81, 144.96]],
  ['brisbane', 'Brisbane', 'QLD', [-27.47, 153.03]], ['perth', 'Perth', 'WA', [-31.95, 115.86]],
  ['adelaide', 'Adelaide', 'SA', [-34.93, 138.6]], ['gold-coast', 'the Gold Coast', 'QLD', [-28.02, 153.4]],
  ['canberra', 'Canberra', 'ACT', [-35.28, 149.13]], ['newcastle', 'Newcastle', 'NSW', [-32.93, 151.78]],
  ['wollongong', 'Wollongong', 'NSW', [-34.42, 150.89]], ['geelong', 'Geelong', 'VIC', [-38.15, 144.36]],
  ['sunshine-coast', 'the Sunshine Coast', 'QLD', [-26.65, 153.07]], ['hobart', 'Hobart', 'TAS', [-42.88, 147.33]],
  ['townsville', 'Townsville', 'QLD', [-19.26, 146.82]], ['cairns', 'Cairns', 'QLD', [-16.92, 145.77]],
  ['darwin', 'Darwin', 'NT', [-12.46, 130.84]]
];
export const RADIUS_KM = 50;
export const CITY_MIN = 8;
export const km = (a, b) => { const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[0] + b[0]) / 2 * r), y = (b[0] - a[0]) * r; return Math.sqrt(x * x + y * y) * 6371; };
export const nearCity = (list, ll) => list.filter(d => Array.isArray(d.ll) && (d.llq === 'pc' || d.llq === 'town') && km(d.ll, ll) <= RADIUS_KM);
const an = g => /^(?:[AEIOU]|RTX|RX|R\d)/i.test(g) ? 'an' : 'a';
const plain = name => name.replace(/^the /, '');

export function cityLists(deals, used) {
  return CITIES.map(([slug, name, state, ll]) => ({ slug, name, state, fresh: nearCity(deals, ll), used: nearCity(used, ll) }))
    .filter(c => c.fresh.length + c.used.length >= CITY_MIN);
}

// A second grid under the main list, for used PCs. They keep their own score scale.
export function usedSection(used, heading, note) {
  if (!used.length) return '';
  const ordered = [...used].sort((a, b) => rscore(b) - rscore(a) || a.p - b.p), shown = ordered.slice(0, 24);
  const maxVpk = Math.max(1, ...ordered.map(d => +d.vpk || 0));
  return `<section class="deals is-list used-list" aria-label="${esc(heading)}"><div class="title-row"><div><h2>${esc(heading)}</h2></div><p class="muted">${esc(note)}</p></div><div class="grid">${shown.map((d, i) => deckCard(d, i, maxVpk)).join('')}</div>${ordered.length > shown.length ? `<p class="muted">${shown.length} of ${ordered.length} shown. <a href="/?sec=used#all">See every used PC</a>.</p>` : ''}</section>`;
}

// Links between the collection pages, so each one is reachable and visitors can move to a nearby budget or city.
export function browseLinks({ under = [], cities = [], current = '' }) {
  const link = (href, label) => href === current ? `<b>${esc(label)}</b>` : `<a href="${href}">${esc(label)}</a>`;
  const budgets = [...under.map(max => [`/budget/${underSlug(max)}/`, `Under ${money(max)}`]), ['/budget/under-1500/', 'Under $1,500'], ['/budget/1500-2000/', '$1,500–$2,000'], ['/budget/2000-3000/', '$2,000–$3,000'], ['/budget/3000-4000/', '$3,000–$4,000'], ['/budget/4000-plus/', '$4,000+']]
    .sort((a, b) => budgetOrder(a[0]) - budgetOrder(b[0]));
  return `<nav class="panel browse-links" aria-label="Browse by budget and city"><p><b>By budget:</b> ${budgets.map(([h, l]) => link(h, l)).join(' · ')}</p>${cities.length ? `<p><b>By city:</b> ${cities.map(c => link(`/city/${c.slug}/`, plain(c.name))).join(' · ')} · <a href="/city/">All cities</a></p>` : ''}</nav>`;
}
const budgetOrder = href => { const m = href.match(/under-(\d+)|(\d+)-(?:\d+|plus)/); return m ? +(m[1] || m[2]) + (m[1] ? 0 : 1) : 0; };

// Text for an "under $X" page. The first paragraph answers the question directly.
export function underIntro(max, fresh, used) {
  const parts = [];
  parts.push(fresh.length ? `${fresh.length} new gaming PC${fresh.length === 1 ? '' : 's'} under ${money(max)} from Australian sellers on eBay${used.length ? `, plus ${used.length} used or refurbished` : ''}. Best value first, checked every 45 minutes.` : `No new gaming PCs are listed under ${money(max)} right now, so this page shows ${used.length} used and refurbished PCs instead, checked every 45 minutes.`);
  return parts.join(' ');
}

export function underAdvice(max, fresh, used) {
  const all = [...fresh, ...used];
  const best = [...fresh].sort((a, b) => rscore(b) - rscore(a) || a.p - b.p)[0], bestUsed = [...used].sort((a, b) => rscore(b) - rscore(a) || a.p - b.p)[0];
  const cards = {}; for (const d of all) cards[d.g] = (cards[d.g] || 0) + 1;
  const common = Object.entries(cards).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);
  const lines = [];
  if (best) lines.push(`Best new PC under ${money(max)}: the ${best.t} at ${money(best.p)}, with ${best.g === 'Graphics not stated' ? 'an unnamed graphics card' : `${an(best.g)} ${best.g}`} (Rigwatch Score ${rscore(best)}/100).`);
  if (bestUsed) lines.push(`Best used PC under ${money(max)}: the ${bestUsed.t} at ${money(bestUsed.p)}, with ${bestUsed.g === 'Graphics not stated' ? 'an unnamed graphics card' : `${an(bestUsed.g)} ${bestUsed.g}`} (Rigwatch Score ${rscore(bestUsed)}/100 among used PCs).`);
  if (common.length) lines.push(`The most common graphics cards at this budget are ${common.join(', ')}.`);
  if (max <= 1200) lines.push(fresh.length < 5 ? `At this budget most good-value PCs are used. Buy through eBay checkout so you're covered by the eBay Money Back Guarantee, and check the photos match the parts listed.` : `At this budget expect 1080p gaming at medium to high settings. Leave room for a bigger drive if the PC comes with 512 GB.`);
  else if (max <= 1800) lines.push('At this budget a good PC plays current games well at 1080p and many at 1440p with lower settings.');
  else lines.push('At this budget look for 1440p-ready cards with at least 12 GB of video memory.');
  return lines;
}

export function cityIntro(c) {
  return `Gaming PCs from sellers based within ${RADIUS_KM} km of ${plain(c.name)}: ${c.fresh.length} new${c.used.length ? ` and ${c.used.length} used or refurbished` : ''}. A nearby seller usually means faster delivery, and some offer local pickup (check the listing). Checked every 45 minutes.`;
}

export function cityAdvice(c) {
  const all = [...c.fresh, ...c.used], lines = [];
  const best = [...c.fresh].sort((a, b) => rscore(b) - rscore(a) || a.p - b.p)[0], bestUsed = [...c.used].sort((a, b) => rscore(b) - rscore(a) || a.p - b.p)[0];
  const suburbs = {}; for (const d of all) { const s = String(d.loc || '').split(',')[0].trim(); if (s) suburbs[s] = (suburbs[s] || 0) + 1; }
  const top = Object.entries(suburbs).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([s]) => s);
  if (best) lines.push(`Best new PC near ${plain(c.name)}: the ${best.t} at ${money(best.p)}, sold from ${best.loc} (Rigwatch Score ${rscore(best)}/100).`);
  if (bestUsed) lines.push(`Best used PC near ${plain(c.name)}: the ${bestUsed.t} at ${money(bestUsed.p)}, sold from ${bestUsed.loc} (Rigwatch Score ${rscore(bestUsed)}/100 among used PCs).`);
  lines.push(`Prices here run from ${money(Math.min(...all.map(d => d.p)))} to ${money(Math.max(...all.map(d => d.p)))}, with a middle price of ${money(median(all.map(d => d.p)))}.`);
  if (top.length > 1) lines.push(`Most of these sellers are in ${top.join(', ')}.`);
  lines.push('If you pick up in person, still pay through eBay checkout so the eBay Money Back Guarantee covers you, and test the PC before you leave.');
  return lines;
}

// The verdict at the top of each graphics card page: best now and why, the typical price, what a fair price is,
// how prices moved since we started tracking, and how it compares with the next slower and faster cards.
export function gpuVerdict(gpu, deals, used = []) {
  const list = deals.filter(d => d.g === gpu);
  if (!list.length) return null;
  const best = [...list].sort((a, b) => rscore(b) - rscore(a) || a.p - b.p)[0];
  const prices = list.map(d => d.p), typical = median(prices);
  const lines = [], faq = [];
  if (list.length >= 3) {
    const lo = round10(quantile(prices, 0.25)), hi = round10(quantile(prices, 0.75));
    lines.push(`Typical price: ${money(typical)} across ${list.length} new ${gpu} PCs. Most sell for ${money(lo)} to ${money(hi)}.`);
    lines.push(`Fair price: under ${money(lo)} is a good deal for ${an(gpu)} ${gpu} PC with 16 GB of memory and a 1 TB drive. Above ${money(hi)}, check you're getting a better processor, more storage or a longer warranty.`);
    faq.push([`What is a fair price for ${an(gpu)} ${gpu} gaming PC in Australia?`, `Right now most new ${gpu} gaming PCs on eBay Australia sell for ${money(lo)} to ${money(hi)}, with a typical price of ${money(typical)}. Under ${money(lo)} is a good deal.`]);
  }
  // Trend from our own price checks: the first price we recorded for each PC against its price today.
  const tracked = list.filter(d => Array.isArray(d.hist) && d.hist.length > 1);
  if (tracked.length >= 3) {
    const first = median(tracked.map(d => d.hist[0])), now = median(tracked.map(d => d.p)), pct = first ? (now - first) / first * 100 : 0;
    lines.push(Math.abs(pct) < 1 ? `Price trend: steady since we started tracking these ${tracked.length} PCs.` : `Price trend: ${pct < 0 ? 'down' : 'up'} ${Math.abs(pct).toFixed(1)}% (${money(Math.abs(first - now))}) on the ${tracked.length} PCs we've tracked since they were listed.`);
  }
  // Neighbouring cards by typical gaming performance, with at least 3 listings each.
  const byCard = new Map();
  for (const d of deals) { if (!d.gp || /not stated/.test(d.g)) continue; const r = byCard.get(d.g) || []; r.push(d); byCard.set(d.g, r); }
  const stats = [...byCard.entries()].filter(([, r]) => r.length >= 3).map(([g, r]) => ({ g, gp: median(r.map(d => d.gp)), p: median(r.map(d => d.p)) }));
  const me = stats.find(s => s.g === gpu);
  if (me && me.gp) {
    const slower = stats.filter(s => s.gp < me.gp * 0.97).sort((a, b) => b.gp - a.gp)[0];
    const faster = stats.filter(s => s.gp > me.gp * 1.03).sort((a, b) => a.gp - b.gp)[0];
    const cmp = s => { const perf = Math.round((s.gp / me.gp - 1) * 100), cost = s.p - me.p; return `<a href="/gpu/${gpuSlug(s.g)}/">${esc(s.g)}</a> PCs are about ${Math.abs(perf)}% ${perf < 0 ? 'slower' : 'faster'} and typically cost ${money(Math.abs(cost))} ${cost < 0 ? 'less' : 'more'}`; };
    const parts = [slower && cmp(slower), faster && cmp(faster)].filter(Boolean);
    if (parts.length) lines.push({ html: `Compared with nearby cards: ${parts.join('; ')}.` });
  }
  const usedHere = used.filter(d => d.g === gpu);
  if (usedHere.length) lines.push({ html: `Also ${usedHere.length} used or refurbished ${esc(gpu)} PC${usedHere.length === 1 ? '' : 's'} from ${money(Math.min(...usedHere.map(d => d.p)))}: <a href="/?sec=used#all">see used PCs</a>.` });
  const html = `<section class="panel gpu-verdict"><h2>${esc(gpu)} price check</h2><ul>${lines.map(l => `<li>${typeof l === 'string' ? esc(l) : l.html}</li>`).join('')}</ul><p class="muted small">From the current listings and our own price checks. <a href="${dealHref(best)}" data-open="${esc(best.slug)}">Open the top pick</a>.</p></section>`;
  return { html, faq };
}

export function adviceHtml(title, lines) {
  return `<section class="panel gpu-verdict"><h2>${esc(title)}</h2><ul>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></section>`;
}

export function cityHub(cities) {
  return `<h1>Gaming PCs by city</h1><p>Gaming PCs from Australian eBay sellers near each city, within ${RADIUS_KM} km. A city gets a page once at least ${CITY_MIN} PCs are listed near it.</p><ul>${cities.map(c => `<li><a href="/city/${c.slug}/">Gaming PCs in ${esc(plain(c.name))}</a> (${c.fresh.length} new, ${c.used.length} used)</li>`).join('')}</ul><p>Or see every listing on the <a href="/map/">map</a>.</p>`;
}
