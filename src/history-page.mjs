import { DROP_WINDOW, isDrop } from './history.mjs';
// History: a log of what changed on eBay Australia, worked out from the price history saved every refresh.
// New listings, price drops and rises, and listings that stopped appearing (sold, ended or no longer meeting our checks).
import { icon } from '../web/desk-render.js';
import { historyRow } from '../web/history-render.js';
import { shell } from './shell.mjs';
import { panelShell } from './home-deck.mjs';

const DAY = 86400000;
const BULK = 60; // more new or vanished listings than this in one refresh means we changed our search or checks, not the market

// Events, newest first: [type, time, id, title, gpu, oldPrice, newPrice]. type: n new, d drop, u rise, r gone, b bulk add.
export function historyEvents(history, now = new Date(), days = 7, max = 3000) {
  const runs = [...new Set(history.map(r => r.date))].sort();
  if (runs.length < 2) return [];
  const first = runs[0], last = runs.at(-1), next = new Map(runs.map((d, i) => [d, runs[i + 1]]));
  const since = new Date(now.getTime() - days * DAY).toISOString();
  const byId = new Map();
  for (const r of history) (byId.get(r.id) || byId.set(r.id, []).get(r.id)).push(r);
  const events = [], newPerRun = new Map(), gonePerRun = new Map();
  for (const [id, rows] of byId) {
    rows.sort((a, b) => a.date.localeCompare(b.date));
    const price = r => Number(r.totalPrice ?? r.price);
    if (rows[0].date > first) newPerRun.set(rows[0].date, [...(newPerRun.get(rows[0].date) || []), rows[0]]);
    for (let i = 1; i < rows.length; i++) {
      const a = price(rows[i - 1]), b = price(rows[i]);
      if (Math.abs(a - b) < 1) continue;
      const time = Date.parse(rows[i].date);
      let low = Infinity;
      for (let j = i - 1; j >= 0 && Date.parse(rows[j].date) >= time - DROP_WINDOW; j--) {
        if (Date.parse(rows[j].date) < time) low = Math.min(low, price(rows[j]));
      }
      const type = b > a ? 'u' : isDrop(b, low) ? 'd' : 'c';
      events.push([type, rows[i].date, id, rows[i].title, rows[i].gpu, a, b]);
    }
    const end = rows.at(-1);
    if (end.date < last) { const at = next.get(end.date) || last; gonePerRun.set(at, [...(gonePerRun.get(at) || []), ['r', at, id, end.title, end.gpu, price(end), null]]); }
  }
  for (const [date, rows] of newPerRun) {
    if (rows.length > BULK) events.push(['b', date, '', `${rows.length} listings added when we widened our search`, '', null, null]);
    else for (const r of rows) events.push(['n', date, r.id, r.title, r.gpu, null, Number(r.totalPrice ?? r.price)]);
  }
  for (const [date, rows] of gonePerRun) {
    if (rows.length > BULK) events.push(['b', date, '', `${rows.length} listings left out when we changed our checks`, '', null, null]);
    else events.push(...rows);
  }
  return events.filter(e => e[1] >= since).sort((a, b) => b[1].localeCompare(a[1])).slice(0, max);
}

// Recent events for the live notices: [type, date, id, title, gpu, oldPrice, newPrice, slug, live, score, photo].
// Bulk rows (search changes) are left out; so are listings that were never shown on the site.
export function liveEvents(events, byId, since) {
  return events.filter(e => e[1] >= since && e[0] !== 'b' && e[0] !== 'c' && e[2]).map(e => {
    const d = byId.get(e[2]);
    if (!d && e[0] !== 'r') return null;
    return [e[0], e[1], e[2], String(e[3] || '').slice(0, 90), e[4] || '', e[5], e[6], d?.slug || slugOf(e[2]), !!d, d ? (d.rs?.[0] ?? (d.sc || null)) : null, d?.img || null, ...(d?.ship === null ? [true] : [])];
  }).filter(Boolean).slice(0, 150);
}
const slugOf = id => String(id).replace(/^v1\|/, '').replace(/\|0$/, '').replace(/[^A-Za-z0-9]+/g, '-'); // same as render.mjs dealSlug

export function historyPage({ events, live, base, summary = {} }) {
  const dayAgo = new Date(Date.now() - DAY).toISOString();
  const recent = events.filter(e => e[1] >= dayAgo), count = t => recent.filter(e => e[0] === t).length;
  const all = t => events.filter(e => e[0] === t).length;
  const tiles = [['n', 'New listings'], ['d', 'Price drops'], ['u', 'Price rises'], ['r', 'No longer listed']]
    .map(([t, label]) => `<div class="hx-tile hx-${t}"><b>${count(t)}</b><span>${label}</span><small>${all(t)} this week</small></div>`).join('');
  const filters = [['', 'Everything', events.length], ['n', 'New listings', all('n')], ['d', 'Price drops', all('d')], ['u', 'Price rises', all('u')], ['r', 'No longer listed', all('r')]]
    .map(([t, label, n]) => `<button type="button" data-hx-filter="${t}" aria-pressed="${t === '' ? 'true' : 'false'}">${label} <small>${n}</small></button>`).join('');
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/pcs/">All deals</a></nav>
<section class="title-row"><div><p class="eyebrow">${icon('clock', 13)} Updated every 45 minutes</p><h1>Listing history</h1></div><p class="muted">Every change we’ve seen on eBay Australia over the past week: new gaming PCs and laptops, price drops and rises, and listings that stopped appearing. “No longer listed” usually means sold or ended, but it can also mean the listing changed and no longer passes our checks.</p></section>
<section class="hx" id="history"><h2 class="sr-only">Last 24 hours</h2><div class="hx-tiles">${tiles}</div>
<div class="hx-tools"><div class="hx-filters" role="group" aria-label="Show">${filters}</div><label class="hx-search"><span class="sr-only">Search the history</span><input id="hxQuery" type="search" placeholder="Search titles, e.g. 4070 or Lenovo" autocomplete="off"></label></div>
<ol class="hx-list" id="hxList">${events.slice(0, 60).map(e => historyRow(e, live[e[2]] || '')).join('')}</ol>
<p class="hx-empty" id="hxEmpty" hidden>Nothing matches. Try another search.</p>
<div class="more-row"><button type="button" class="btn" id="hxMore"${events.length > 60 ? '' : ' hidden'}>Show more</button></div>
<p class="muted hx-note">Prices include delivery. Lower-rated sellers and Australian retailers aren’t included. Older history is kept for each PC on its own page.</p></section>
<script type="module" src="/history-page.js"></script>${panelShell()}`;
  return shell({ title: 'Gaming PC listing history', body, base, path: '/history/', description: 'New gaming PC listings, price drops, price rises and sold or ended listings on eBay Australia over the past week, updated every 45 minutes.', script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-list is-history' });
}
