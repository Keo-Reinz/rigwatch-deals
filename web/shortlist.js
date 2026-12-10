// Watch list and compare pages. Everything is worked out in this browser from the public deal files.
import { esc, money, icon, photo, ring, gpuColour, dealHref } from './desk-render.js';
import { compareIds, toggleCompare } from './compare-ui.js';

const REL = 'sponsored nofollow noopener';
const $ = (s, r = document) => r.querySelector(s);
const day = iso => { const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }); };
const num = s => { const m = String(s ?? '').replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? +m[0] : null; };
const sameKind = (a, b) => (a.sec || 'full') === (b.sec || 'full') || (a.sec !== 'laptop' && b.sec !== 'laptop' && a.sec !== 'used' && b.sec !== 'used');

let ctx, all = [], byId = {}, bySlug = {}, soldById = null;
// Our sold archive (last 30 days): when each watched PC stopped appearing, and whether its "no longer listed" page still exists.
const loadSold = () => soldById ? Promise.resolve(soldById) : fetch('/sold.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : []).catch(() => []).then(list => (soldById = Object.fromEntries((list || []).map(x => [x.id, x]))));

export async function init(c) {
  ctx = c;
  const root = $('[data-shortlist]');
  root.innerHTML = '<p class="muted sl-loading">Loading the latest prices…</p>';
  try { all = await ctx.loadAll(); } catch { root.innerHTML = '<p class="muted">Live deal data is unavailable right now. Try again in a minute.</p>'; return; }
  byId = Object.fromEntries(all.map(d => [d.id, d])); bySlug = Object.fromEntries(all.map(d => [d.slug, d]));
  const page = root.dataset.shortlist;
  const render = page === 'watch' ? () => renderWatch(root) : () => renderCompare(root);
  // Re-draw after the shared watch and compare buttons (handled in desk.js) change the saved lists.
  root.addEventListener('click', e => { if (e.target.closest('[data-watch],[data-compare]')) setTimeout(render, 0); });
  render();
}

// ---------- shared bits ----------
const scoreOf = d => d.rs?.[0] ?? d.sc ?? 0;
const bandOf = d => d.rs?.[1] || '';
const specLine = d => [d.g && `${d.g}${d.vr ? ` ${d.vr} GB` : ''}`, d.c, d.ram, d.sec === 'laptop' && d.screenInches ? `${d.screenInches}″ ${d.refreshHz ? d.refreshHz + ' Hz' : ''}`.trim() : d.storage].filter(Boolean).join(' · ');
function spark(hist, w = 132, h = 34) {
  const xs = (hist || []).filter(n => n > 0); if (xs.length < 2) return '';
  const lo = Math.min(...xs), hi = Math.max(...xs), span = hi - lo || 1;
  const pts = xs.map((v, i) => `${(i / (xs.length - 1) * (w - 4) + 2).toFixed(1)},${(h - 4 - (v - lo) / span * (h - 8)).toFixed(1)}`);
  const trend = xs.at(-1) < xs[0] ? 'down' : xs.at(-1) > xs[0] ? 'up' : 'flat';
  return `<svg class="sl-spark is-${trend}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Price over the last ${xs.length} checks: ${money(xs[0])} to ${money(xs.at(-1))}"><polyline points="${pts.join(' ')}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${pts.at(-1).split(',')[0]}" cy="${pts.at(-1).split(',')[1]}" r="2.6" fill="currentColor"/></svg>`;
}
function similar(g, price, exclude = new Set(), n = 3) {
  return all.filter(d => d.g && d.g === g && !exclude.has(d.id) && d.sec !== 'nogpu' && d.sec !== 'vague')
    .sort((a, b) => Math.abs(a.p - (price || a.p)) - Math.abs(b.p - (price || b.p)) || scoreOf(b) - scoreOf(a)).slice(0, n);
}
const miniRow = d => `<a class="row-link" href="${dealHref(d)}" data-open="${esc(d.slug)}"><span class="ellip">${esc(d.t)}</span><span class="muted small">score ${scoreOf(d)}</span><b class="mono">${money(d.p)}</b></a>`;
const empty = (title, text, picks) => `<section class="panel sl-empty" style="--acc:#3df5a7"><div class="sl-empty-ic">${icon('star', 26)}</div><h2>${title}</h2><p class="muted">${text}</p>${picks.length ? `<p class="eyebrow">Best deals right now</p><div class="sl-picks">${picks.map(miniRow).join('')}</div>` : ''}<a class="btn btn-accent" href="/#all">Browse all PCs</a></section>`;
const topPicks = () => all.filter(d => (d.sec || 'full') === 'full').sort((a, b) => scoreOf(b) - scoreOf(a) || a.p - b.p).slice(0, 4);

// ---------- watch list ----------
let watchSort = 'change';
function renderWatch(root) {
  const watches = ctx.watches, entries = Object.entries(watches);
  if (!entries.length) {
    root.innerHTML = empty('Nothing on your watch list yet', 'Tap the star on any PC to watch it. We show how its price moves, and you can set a target price so the Watch list count lights up when it gets there.', topPicks());
    ctx.sync(); return;
  }
  const live = [], ended = [];
  for (const [id, w] of entries) { const d = byId[id]; if (d) live.push({ id, w, d, change: w.price ? d.p - w.price : 0 }); else ended.push({ id, w }); }
  // This browser keeps its own copy of every watched PC, so a sold one stays in the history here with no time limit.
  let changed = false;
  for (const { w, d } of live) { const last = { p: d.p, c: d.c || '', ram: d.ram || '', storage: d.storage || '', sc: scoreOf(d), seen: new Date().toISOString() }; if (!w.last || w.last.p !== last.p || !w.t) changed = true; Object.assign(w, { t: d.t.slice(0, 140), g: d.g || '', slug: d.slug, last }); delete w.gone; }
  if (ended.length && !soldById) { loadSold().then(() => renderWatch(root)); }
  if (soldById) for (const { id, w } of ended) if (!w.gone) { w.gone = soldById?.[id]?.gone || new Date().toISOString(); changed = true; }
  if (changed) ctx.saveWatches();
  const sorters = { change: (a, b) => a.change - b.change, price: (a, b) => a.d.p - b.d.p, score: (a, b) => scoreOf(b.d) - scoreOf(a.d), newest: (a, b) => String(b.w.date).localeCompare(String(a.w.date)) };
  live.sort(sorters[watchSort] || sorters.change);
  const dropped = live.filter(x => x.change < 0), saved = dropped.reduce((s, x) => s - x.change, 0);
  const hits = live.filter(x => x.w.target > 0 && x.d.p <= x.w.target);
  const stat = (n, label, cls = '') => `<div class="sl-stat ${cls}"><b>${n}</b><span>${label}</span></div>`;
  root.innerHTML = `<div class="sl-stats">${stat(live.length, live.length === 1 ? 'PC watched' : 'PCs watched')}${stat(dropped.length ? money(saved) : '$0', dropped.length ? `in price drops across ${dropped.length} PC${dropped.length === 1 ? '' : 's'}` : 'in price drops so far', dropped.length ? 'is-good' : '')}${stat(hits.length, hits.length === 1 ? 'at or under your target' : 'at or under your targets', hits.length ? 'is-good' : '')}${stat(ended.length, ended.length === 1 ? 'listing ended' : 'listings ended', ended.length ? 'is-warn' : '')}</div>
<div class="sl-toolbar"><label>Sort <select data-sl-sort><option value="change">Biggest price drop</option><option value="price">Cheapest</option><option value="score">Best score</option><option value="newest">Recently added</option></select></label><p class="muted small">Prices are checked every 45 minutes. Set a target price and the Watch list count turns green when a PC reaches it.</p><button class="btn btn-ghost" type="button" data-sl-export title="Download every PC on your watch list, including ones no longer listed, as a spreadsheet file">${icon('out', 13)} Save my history</button></div>
<div class="sl-list">${live.map(watchRow).join('')}</div>
${ended.length ? `<section class="panel sl-ended" style="--acc:#ffb547"><p class="eyebrow">${icon('clock', 13)} No longer listed · kept in this browser until you remove them</p>${ended.map(endedRow).join('')}</section>` : ''}`;
  $('[data-sl-sort]', root).value = watchSort;
  $('[data-sl-sort]', root).onchange = e => { watchSort = e.target.value; renderWatch(root); };
  root.querySelectorAll('[data-target]').forEach(input => {
    input.onchange = () => { const w = ctx.watches[input.dataset.target]; if (!w) return; const v = Math.round(+input.value); if (v > 0) w.target = v; else delete w.target; ctx.saveWatches(); ctx.toast(v > 0 ? `Target set: ${money(v)}` : 'Target removed'); renderWatch(root); };
  });
  $('[data-sl-export]', root).onclick = () => { exportHistory(live, ended); ctx.toast('Saved your watch list history'); };
  root.querySelectorAll('[data-forget]').forEach(b => { b.onclick = () => { delete ctx.watches[b.dataset.forget]; ctx.saveWatches(); renderWatch(root); }; });
  ctx.sync();
}
function watchRow({ id, w, d, change }) {
  const hit = w.target > 0 && d.p <= w.target, gap = w.target > 0 && !hit ? d.p - w.target : 0;
  const changeChip = !w.price ? '<span class="sl-chip">Saved before prices were recorded</span>' : change < 0 ? `<span class="sl-chip is-down">▼ ${money(-change)} since you saved it</span>` : change > 0 ? `<span class="sl-chip is-up">▲ ${money(change)} since you saved it</span>` : '<span class="sl-chip">No change since you saved it</span>';
  const low = d.low && d.low < d.p ? `<small class="muted">Lowest we've seen: ${money(d.low)}</small>` : d.low ? '<small class="muted">This is the lowest price we\'ve seen</small>' : '';
  return `<article class="sl-row${hit ? ' is-hit' : ''}" data-deal data-id="${esc(id)}" data-price="${d.p}" style="--gpu:${gpuColour(d.g)}">
<a class="sl-photo" href="${dealHref(d)}" data-open="${esc(d.slug)}" tabindex="-1" aria-hidden="true">${photo(d, 240, 170)}</a>
<div class="sl-main"><p class="eyebrow">${esc(specLine(d))}</p><h3><a href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t)}</a></h3>
<div class="sl-price"><b class="mono">${money(d.p)}</b>${changeChip}${w.price ? `<small class="muted">Saved ${esc(day(w.date))} at ${money(w.price)}</small>` : ''}</div>
<div class="sl-trend">${spark(d.hist)}${low}</div>
<div class="sl-target"><label>${icon('bell', 14)}Target price <span class="sl-input"><span>$</span><input type="number" inputmode="numeric" min="1" step="10" placeholder="${Math.round(d.p * .9 / 10) * 10}" value="${w.target || ''}" data-target="${esc(id)}" aria-label="Target price for ${esc(d.t)}"></span></label>${hit ? `<span class="sl-hit">${icon('check', 14)}At or under your target</span>` : gap > 0 ? `<span class="muted small">${money(gap)} to go</span>` : ''}</div></div>
<div class="sl-side">${ring(scoreOf(d), 58)}<span class="band-badge band-${esc(bandOf(d).toLowerCase())}">${esc(bandOf(d) || 'Unrated')}</span>
<div class="sl-actions"><a class="btn btn-ghost" href="${dealHref(d)}" data-open="${esc(d.slug)}">Breakdown</a><a class="btn btn-accent" href="${esc(d.url)}" target="_blank" rel="${REL}">${d.rt ? 'View at ' + esc(d.rt) : 'View on eBay'} ${icon('out', 13)}</a>
<button class="btn btn-ghost" type="button" data-compare="${esc(id)}" aria-pressed="false"><span data-compare-label>Compare</span></button><button class="btn btn-ghost sl-remove" type="button" data-watch="${esc(id)}" aria-pressed="true" aria-label="Stop watching ${esc(d.t)}">${icon('x', 13)}<span>Remove</span></button></div></div>
</article>`;
}
function endedRow({ id, w }) {
  const alts = w.g ? similar(w.g, w.price, new Set([id])) : [];
  const last = w.last?.p ?? w.price, page = soldById?.[id]?.slug, spec = [w.g, w.last?.c, w.last?.ram, w.last?.storage].filter(Boolean).join(' · ');
  return `<div class="sl-ended-row"><div><b>${page ? `<a href="/deal/${esc(page)}/">${esc(w.t || 'A PC you watched')}</a>` : esc(w.t || 'A PC you watched')}</b>${spec ? `<p class="muted small">${esc(spec)}</p>` : ''}<p class="muted small">${last ? `Last seen at ${money(last)}` : 'Listing ended'}${w.last?.sc != null ? ` · score ${w.last.sc}` : ''}${w.gone ? ` · no longer listed since ${esc(day(w.gone))}` : ''}. Sold or removed by the seller.</p>${alts.length ? `<p class="eyebrow">Similar ${esc(w.g)} PCs right now</p>${alts.map(miniRow).join('')}` : ''}</div><button class="btn btn-ghost" type="button" data-forget="${esc(id)}">Remove</button></div>`;
}

// "Save my history": a spreadsheet (CSV) of every watched PC, made and downloaded in this browser. Nothing is sent anywhere.
function exportHistory(live, ended) {
  const cell = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };
  const date = iso => iso ? new Date(iso).toLocaleDateString('en-CA') : '';
  const rows = [['Status', 'Title', 'Graphics card', 'Processor', 'Memory', 'Storage', 'Price when saved', 'Latest price', 'Rigwatch Score', 'Target price', 'Saved on', 'No longer listed since', 'Rigwatch page']];
  for (const { id, w, d } of live) rows.push(['For sale', d.t, d.g, d.c, d.ram, d.storage, w.price, d.p, scoreOf(d), w.target, date(w.date), '', location.origin + dealHref(d)]);
  for (const { id, w } of ended) rows.push(['No longer listed', w.t, w.g, w.last?.c, w.last?.ram, w.last?.storage, w.price, w.last?.p ?? w.price, w.last?.sc, w.target, date(w.date), date(w.gone), soldById?.[id]?.slug ? location.origin + '/deal/' + soldById[id].slug + '/' : '']);
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `rigwatch-watch-list-${new Date().toLocaleDateString('en-CA')}.csv` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- compare ----------
const sharedIds = () => {
  const p = new URLSearchParams(location.search).get('pcs'); if (!p) return null;
  return p.split(',').map(s => bySlug[s.trim()]?.id).filter(Boolean).slice(0, 3);
};
function rowsFor(list) {
  const games = [...new Set(list.flatMap(d => (d.games || []).map(g => g[0])))]; // a PC without estimates shows a dash
  const fps = (d, name, i) => (d.games || []).find(g => g[0] === name)?.[i];
  const weak = d => (d.q || []).filter(q => q[1] === 'weak');
  return [
    ['Value'],
    ['Price', d => `<b class="mono">${money(d.p)}</b>${d.ship ? `<small class="muted">incl. ${money(d.ship)} postage</small>` : ''}`, d => -d.p],
    ['Deal score', d => `${ring(scoreOf(d), 44)}<small class="muted">${esc(bandOf(d))}</small>`, d => scoreOf(d)],
    ['Speed per $1,000', d => `<b class="mono">${(d.vpk || 0).toFixed(1)}</b><span class="sl-bar"><i style="width:${Math.min(100, (d.vpk || 0) / Math.max(...list.map(x => x.vpk || 0), 1) * 100)}%"></i></span>`, d => d.vpk || 0],
    ['Compared with similar PCs', d => d.med ? (d.p < d.med ? `<span class="t-good">${money(d.med - d.p)} under</span> the typical ${esc(d.g)} ${d.sec === 'laptop' ? 'laptop' : 'PC'}` : `${money(d.p - d.med)} over the typical ${esc(d.g)} ${d.sec === 'laptop' ? 'laptop' : 'PC'}`) : '<span class="muted">Not enough similar listings</span>', d => d.med ? (d.med - d.p) / d.med : null],
    ['Compared with building it', d => d.vsDiy == null ? '<span class="muted">No parts estimate</span>' : d.vsDiy < 0 ? `<span class="t-good">Saves ${money(-d.vsDiy)}</span>` : `${money(d.vsDiy)} more`, d => d.vsDiy == null ? null : -d.vsDiy],
    ['Parts'],
    ['Graphics', d => `${esc(d.g || 'Not stated')}${d.vr ? ` <small class="muted">${d.vr} GB</small>` : ''}`, d => d.gp || null],
    ['Processor', d => esc(d.c || 'Not stated'), d => d.cp || null],
    ['Memory', d => esc(d.ram || 'Not stated'), d => d.ramGb || null],
    ['Storage', d => esc(d.storage || 'Not stated'), null],
    ['Power supply', d => esc(d.psu || 'Not stated'), null],
    ['Motherboard', d => esc(d.board || 'Not stated'), null],
    ...(list.some(d => d.sec === 'laptop') ? [['Screen', d => d.screenInches ? `${d.screenInches}″${d.refreshHz ? ` · ${d.refreshHz} Hz` : ''}${d.resolution ? ` · ${esc(d.resolution)}` : ''}` : '<span class="muted">Not stated</span>', d => d.refreshHz || null], ['Weight', d => d.weightKg ? `${d.weightKg} kg` : '<span class="muted">Not stated</span>', d => d.weightKg ? -d.weightKg : null]] : []),
    ['Warranty', d => esc(d.warranty || 'Not stated'), null],
    ...(games.length ? [['Games (rough FPS, 1080p · 1440p)'], ...games.map(name => [name, d => `<span class="mono">${esc(fps(d, name, 1) || '–')}</span> <span class="muted">·</span> <span class="mono">${esc(fps(d, name, 2) || '–')}</span>`, d => num(fps(d, name, 1))])] : []),
    ['Watch outs'],
    ['Weak spots', d => weak(d).length ? `<ul class="sl-weak">${weak(d).map(q => `<li>${esc(q[2])}</li>`).join('')}</ul>` : '<span class="t-good">None found</span>', d => -weak(d).length],
    ['Seller', d => `${esc(d.seller || 'eBay seller')}${d.sellerCount ? `<small class="muted">${d.sellerPct.toFixed(1)}% positive · ${d.sellerCount.toLocaleString('en-AU')} ratings</small>` : ''}${d.loc ? `<small class="muted">${esc(d.loc)}</small>` : ''}`, null]
  ];
}
function verdict(list) {
  if (list.length < 2) return '';
  const best = [...list].sort((a, b) => scoreOf(b) - scoreOf(a) || a.p - b.p)[0];
  const others = list.filter(d => d !== best), worst = [...others].sort((a, b) => (a.vpk || 0) - (b.vpk || 0))[0];
  const more = worst?.vpk ? Math.round(((best.vpk || 0) / worst.vpk - 1) * 100) : 0;
  const fastest = [...list].sort((a, b) => (b.gp || 0) - (a.gp || 0))[0], cheapest = [...list].sort((a, b) => a.p - b.p)[0];
  const name = d => `<a href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t.length > 70 ? d.t.slice(0, 68) + '…' : d.t)}</a>`;
  const lines = [`<li><b>Best value:</b> ${name(best)}, score ${scoreOf(best)}${more >= 5 ? `, with ${more}% more gaming speed per dollar than the weakest pick here` : ''}.</li>`];
  if (fastest !== best) lines.push(`<li><b>Fastest graphics:</b> ${name(fastest)} (${esc(fastest.g)}), for ${money(fastest.p - best.p)} ${fastest.p >= best.p ? 'more' : 'less'} than the best value pick.</li>`);
  if (cheapest !== best && cheapest !== fastest) lines.push(`<li><b>Cheapest:</b> ${name(cheapest)} at ${money(cheapest.p)}.</li>`);
  return `<section class="panel sl-verdict" style="--acc:#3df5a7"><p class="eyebrow">${icon('trophy', 13)} Our pick</p><ul>${lines.join('')}</ul></section>`;
}
function renderCompare(root) {
  const shared = sharedIds(), mine = compareIds().filter(id => byId[id]), ids = shared?.length ? shared : mine;
  const list = ids.map(id => byId[id]).filter(Boolean);
  const viewingShared = !!shared?.length && shared.join() !== mine.join();
  if (!list.length) {
    root.innerHTML = empty('Pick up to three PCs to compare', 'Use Compare on any PC card, or search below. Your shortlist stays in this browser.', []) .replace('<a class="btn btn-accent"', `${adder(list)}<a class="btn btn-accent"`);
    wireAdder(root, list); ctx.sync(); return;
  }
  const rows = rowsFor(list), cols = list.length + (list.length < 3 && !viewingShared ? 1 : 0);
  const head = list.map(d => `<th scope="col" class="sl-col" style="--gpu:${gpuColour(d.g)}"><a class="sl-col-photo" href="${dealHref(d)}" data-open="${esc(d.slug)}" tabindex="-1" aria-hidden="true">${photo(d, 240, 160)}</a><a class="sl-col-title" href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t)}</a><div class="sl-col-act"><a class="btn btn-accent" href="${esc(d.url)}" target="_blank" rel="${REL}">eBay ${icon('out', 12)}</a>${viewingShared ? '' : `<button class="icon-btn" type="button" data-compare="${esc(d.id)}" aria-label="Remove ${esc(d.t)} from compare">${icon('x', 14)}</button>`}</div></th>`).join('') + (cols > list.length ? `<th scope="col" class="sl-col is-add">${adder(list)}</th>` : '');
  const body = rows.map(([label, cell, rank]) => {
    if (!cell) return `<tr class="sl-group"><th colspan="${cols + 1}">${esc(label)}</th></tr>`;
    const values = rank ? list.map(rank) : [], valid = values.filter(v => v != null);
    const top = valid.length > 1 && new Set(valid).size > 1 ? Math.max(...valid) : null;
    return `<tr><th scope="row">${esc(label)}</th>${list.map((d, i) => `<td class="${top != null && values[i] === top ? 'is-best' : ''}">${cell(d)}${top != null && values[i] === top ? '<span class="sl-best">Best</span>' : ''}</td>`).join('')}${cols > list.length ? '<td></td>' : ''}</tr>`;
  }).join('');
  root.innerHTML = `${viewingShared ? `<div class="panel sl-shared" style="--acc:#4cc9ff"><p>${icon('link', 14)} Someone shared this comparison with you.</p><button class="btn btn-accent" type="button" data-keep>Save to my compare list</button></div>` : ''}${verdict(list)}
<div class="sl-toolbar"><p class="muted small">${list.length} of 3 PCs. "Best" marks the strongest value in each row.</p><div class="sl-tools">${list.length > 1 ? `<button class="btn btn-ghost" type="button" data-share-compare>${icon('link', 14)}Share this comparison</button>` : ''}${viewingShared ? '' : '<button class="btn btn-ghost" type="button" data-clear>Clear all</button>'}</div></div>
<div class="table-wrap sl-table-wrap"><table class="sl-table" style="--cols:${cols}"><thead><tr><th class="sl-corner" scope="col"><span class="sr-only">Detail</span></th>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  wireAdder(root, list);
  $('[data-share-compare]', root)?.addEventListener('click', async () => {
    const url = `${location.origin}/compare/?pcs=${list.map(d => d.slug).join(',')}`;
    if (navigator.share) { try { await navigator.share({ title: 'Gaming PC comparison', url }); return; } catch {} }
    ctx.toast(await ctx.copy(url) ? 'Comparison link copied' : url);
  });
  $('[data-clear]', root)?.addEventListener('click', () => { localStorage.setItem('rw-compare', '[]'); renderCompare(root); });
  $('[data-keep]', root)?.addEventListener('click', () => { localStorage.setItem('rw-compare', JSON.stringify(list.map(d => d.id))); history.replaceState(null, '', '/compare/'); ctx.toast('Saved to your compare list'); renderCompare(root); });
  ctx.sync();
}
function adder(list) {
  return `<div class="sl-add"><label for="slAdd">${icon('plus', 14)} Add a PC</label><input id="slAdd" type="search" autocomplete="off" placeholder="${list[0] ? `e.g. ${esc(list[0].g)} or a price like 2000` : 'e.g. RTX 5070 or 7800X3D'}" aria-describedby="slAddHelp"><small id="slAddHelp" class="muted">Search by graphics card, processor, or a price.</small><div class="sl-add-results" role="listbox" aria-label="Matching PCs"></div></div>`;
}
function wireAdder(root, list) {
  const input = $('#slAdd', root), out = $('.sl-add-results', root); if (!input) return;
  const have = new Set(list.map(d => d.id));
  const show = () => {
    const q = input.value.trim().toLowerCase(); if (q.length < 2) { out.innerHTML = ''; return; }
    const price = /^\$?\d{3,5}$/.test(q.replace(/,/g, '')) ? +q.replace(/[$,]/g, '') : null;
    const words = q.split(/\s+/).filter(Boolean);
    const hits = all.filter(d => !have.has(d.id) && d.sec !== 'nogpu' && d.sec !== 'vague' && (!list[0] || sameKind(d, list[0])) && (price ? Math.abs(d.p - price) <= price * .12 : words.every(w => `${d.t} ${d.g} ${d.c}`.toLowerCase().includes(w))))
      .sort((a, b) => scoreOf(b) - scoreOf(a)).slice(0, 6);
    out.innerHTML = hits.length ? hits.map(d => `<button type="button" role="option" data-add="${esc(d.id)}"><span class="ellip">${esc(d.t)}</span><small class="muted">${esc(d.g)} · score ${scoreOf(d)}</small><b class="mono">${money(d.p)}</b></button>`).join('') : '<p class="muted small">No matching PCs.</p>';
  };
  input.addEventListener('input', show);
  out.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (!b) return; toggleCompare(b.dataset.add); ctx.toast('Added to compare'); renderCompare(root); $('#slAdd', root)?.focus(); });
}
