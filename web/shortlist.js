// Watch list and compare pages. Everything is worked out in this browser from the public deal files.
import { offerPrice, esc, money, icon, photo, ring, gpuColour, dealHref, sellerButton, sellerLinkAttrs } from './desk-render.js';
import { compareIds, toggleCompare } from './compare-ui.js';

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
  try { all = (await ctx.loadAll()).filter(d => !d.lr); } catch { root.innerHTML = '<p class="muted">Live deal data is unavailable right now. Try again in a minute.</p>'; return; }
  byId = Object.fromEntries(all.map(d => [d.id, d])); bySlug = Object.fromEntries(all.map(d => [d.slug, d]));
  const aliases = new Map(all.filter(d => d.also).map(d => [d.also.id, d.id]));
  let movedWatch = false;
  for (const [old, id] of aliases) {
    if (!ctx.watches[old]) continue;
    ctx.watches[id] ||= ctx.watches[old];
    delete ctx.watches[old];
    movedWatch = true;
  }
  if (movedWatch) ctx.saveWatches();
  const saved = compareIds(), resolved = saved.map(id => aliases.get(id) || id);
  if (resolved.some((id, n) => id !== saved[n])) {
    localStorage.setItem('rw-compare', JSON.stringify([...new Set(resolved)]));
    ctx.sync();
  }
  const page = root.dataset.shortlist;
  const render = page === 'watch' ? () => renderWatch(root) : () => renderCompare(root);
  // A missing ID may be restricted. Keep it without disclosing the saved snapshot.
  const requested = new URLSearchParams(location.search).get('pcs')?.split(',') || [];
  const unresolved = page === 'watch' ? Object.keys(ctx.watches).some(id => !byId[id])
    : resolved.some(id => !byId[id]) || requested.some(slug => !bySlug[slug]);
  if (unresolved) {
    const gate = document.createElement('button');
    gate.className = 'btn';
    gate.textContent = 'Some PCs may have ended or have lower-rated sellers. Check hidden listings';
    root.before(gate);
    gate.onclick = async () => {
      if (ctx.access.active) ctx.hideRestricted();
      else {
        if (!confirm(ctx.sellerWarning)) return;
        gate.disabled = true;
        await ctx.access.accept();
        gate.disabled = false;
      }
      const visible = [...all, ...ctx.access.rows];
      byId = Object.fromEntries(visible.map(d => [d.id, d]));
      bySlug = Object.fromEntries(visible.map(d => [d.slug, d]));
      gate.textContent = ctx.access.active ? 'Hide lower-rated sellers' : 'Check hidden listings';
      render();
    };
  }
  // Re-draw after the shared watch and compare buttons (handled in desk.js) change the saved lists.
  root.addEventListener('click', e => { if (e.target.closest('[data-watch],[data-compare]')) setTimeout(render, 0); });
  render();
}

// ---------- shared bits ----------
const warning = d => d.lr ? '<strong class="lr-mark">Lower-rated seller</strong>' : '';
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
const miniRow = d => `<a class="row-link" href="${dealHref(d)}" data-open="${esc(d.slug)}"><span class="ellip">${esc(d.t)}</span><span class="muted small">score ${scoreOf(d)}</span><b class="mono">${offerPrice(d)}</b></a>`;
const empty = (title, text, picks) => `<section class="panel sl-empty" style="--acc:#3df5a7"><div class="sl-empty-ic">${icon('star', 26)}</div><h2>${title}</h2><p class="muted">${text}</p>${picks.length ? `<p class="eyebrow">Best deals right now</p><div class="sl-picks">${picks.map(miniRow).join('')}</div>` : ''}<a class="btn btn-accent" href="/pcs/#all">Browse all PCs</a></section>`;
const topPicks = () => all.filter(d => (d.sec || 'full') === 'full').sort((a, b) => scoreOf(b) - scoreOf(a) || a.p - b.p).slice(0, 4);

// ---------- watch list ----------
let watchSort = 'change';
function renderWatch(root) {
  const watches = ctx.watches, entries = Object.entries(watches);
  if (!entries.length) {
    root.innerHTML = empty('Nothing on your watch list yet', 'Tap the star on any PC to watch it. We show how its price moves, and you can set a target price so the Watch list count lights up when it gets there.', topPicks());
    ctx.sync(); return;
  }
  const live = [], ended = [], hidden = [];
  for (const [id, w] of entries) { const d = byId[id]; if (d) live.push({ id, w, d, change: w.price ? d.p - w.price : 0 }); else if (soldById?.[id] && !w.lr) ended.push({ id, w }); else hidden.push(id); }
  // This browser keeps its own copy of every watched PC, so a sold one stays in the history here with no time limit.
  let changed = false;
  for (const { w, d } of live) { const last = { p: d.p, c: d.c || '', ram: d.ram || '', storage: d.storage || '', sc: scoreOf(d), seen: new Date().toISOString() }; if (!w.last || w.last.p !== last.p || !w.t) changed = true; Object.assign(w, { lr: !!d.lr, t: d.t.slice(0, 140), g: d.g || '', slug: d.slug, last }); delete w.gone; }
  if (hidden.length && !soldById) { loadSold().then(() => renderWatch(root)); }
  if (soldById) for (const { id, w } of ended) if (!w.gone) { w.gone = soldById?.[id]?.gone || new Date().toISOString(); changed = true; }
  if (changed) ctx.saveWatches();
  const sorters = { change: (a, b) => a.change - b.change, price: (a, b) => a.d.p - b.d.p, score: (a, b) => scoreOf(b.d) - scoreOf(a.d), newest: (a, b) => String(b.w.date).localeCompare(String(a.w.date)) };
  live.sort(sorters[watchSort] || sorters.change);
  const dropped = live.filter(x => x.d.drops && x.change < 0), saved = dropped.reduce((s, x) => s - x.change, 0);
  const hits = live.filter(x => x.w.target > 0 && x.d.p <= x.w.target);
  const stat = (n, label, cls = '') => `<div class="sl-stat ${cls}"><b>${n}</b><span>${label}</span></div>`;
  root.innerHTML = `<div class="sl-stats">${stat(live.length, live.length === 1 ? 'PC watched' : 'PCs watched')}${stat(dropped.length ? money(saved) : '$0', dropped.length ? `in price drops across ${dropped.length} PC${dropped.length === 1 ? '' : 's'}` : 'in price drops so far', dropped.length ? 'is-good' : '')}${stat(hits.length, hits.length === 1 ? 'at or under your target' : 'at or under your targets', hits.length ? 'is-good' : '')}${stat(ended.length, ended.length === 1 ? 'listing ended' : 'listings ended', ended.length ? 'is-warn' : '')}</div>
<div class="sl-toolbar"><label>Sort <select data-sl-sort><option value="change">Biggest decrease since saving</option><option value="price">Cheapest</option><option value="score">Best score</option><option value="newest">Recently added</option></select></label><p class="muted small">Prices are checked every 45 minutes. Set a target price and the Watch list count turns green when a PC reaches it.</p><button class="btn btn-ghost" type="button" data-sl-export title="Download every PC on your watch list, including ones no longer listed, as a spreadsheet file">${icon('out', 13)} Save my history</button></div>
${hidden.map(id => `<p>Unavailable or hidden listing <button class="btn" data-forget="${esc(id)}">Remove</button></p>`).join('')}
<div class="sl-list">${live.map(watchRow).join('')}</div>
${ended.length ? `<section class="sl-ended" aria-label="No longer listed"><div class="sl-ended-h"><h2>No longer listed</h2><p class="muted small">Kept in this browser until you remove them.</p></div>${ended.map(endedRow).join('')}</section>` : ''}`;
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
  const changeCell = !w.price ? '<span class="sl-chip">Not recorded</span>' : change < 0 ? `<span class="sl-chip is-down">▼ ${money(-change)}</span>` : change > 0 ? `<span class="sl-chip is-up">▲ ${money(change)}</span>` : '<span class="sl-chip">No change</span>';
  const pts = (d.hist || []).filter(n => n > 0), moved = new Set(pts).size > 1;
  const low = d.low && d.low < d.p ? money(d.low) : 'This price';
  const specs = [d.g && `${d.g}${d.vr ? ` ${d.vr} GB` : ''}`, d.c, d.ram, d.sec === 'laptop' && d.screenInches ? `${d.screenInches}″ screen` : d.storage].filter(Boolean);
  return `<article class="sl-row${hit ? ' is-hit' : ''}" data-deal data-id="${esc(id)}" data-price="${d.p}" style="--gpu:${gpuColour(d.g)}">
<a class="sl-photo" href="${dealHref(d)}" data-open="${esc(d.slug)}" tabindex="-1" aria-hidden="true">${photo(d, 320, 240)}<span class="sl-photo-score">${ring(scoreOf(d), 50)}</span></a>
<div class="sl-main">${warning(d)}
<div class="sl-title"><h3><a href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t)}</a></h3>${bandOf(d) ? `<span class="band-badge band-${esc(bandOf(d).toLowerCase())}">${esc(bandOf(d))}</span>` : ''}</div>
${specs.length ? `<ul class="sl-specs">${specs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<dl class="sl-prices"><div class="is-now"><dt>Price now</dt><dd class="mono">${offerPrice(d)}</dd></div><div><dt>When you saved it</dt><dd>${w.price ? `<span class="mono">${money(w.price)}</span><small>${esc(day(w.date))}</small>` : '<span class="muted">Not recorded</span>'}</dd></div><div><dt>Change</dt><dd>${changeCell}</dd></div><div><dt>14-day low</dt><dd>${moved ? spark(pts, 70, 22) : ''}<span class="mono">${low}</span></dd></div></dl>
<div class="sl-foot"><label class="sl-target">${icon('bell', 14)}Alert me at <span class="sl-input"><span>$</span><input type="number" inputmode="numeric" min="1" step="10" placeholder="${Math.round(d.p * .9 / 10) * 10}" value="${w.target || ''}" data-target="${esc(id)}" aria-label="Target price for ${esc(d.t)}"></span></label>${hit ? `<span class="sl-hit">${icon('check', 14)} At or under your target</span>` : gap > 0 ? `<span class="muted small">${money(gap)} to go</span>` : '<span class="muted small">The Watch list count turns green when it gets there.</span>'}</div>
</div>
<div class="sl-actions"><a class="btn btn-accent" href="${esc(d.url)}" target="_blank" ${sellerLinkAttrs(d)}>${esc(sellerButton(d))} ${icon('out', 13)}</a><a class="btn btn-ghost" href="${dealHref(d)}" data-open="${esc(d.slug)}">Full breakdown</a><button class="btn btn-ghost" type="button" data-compare="${esc(id)}" aria-pressed="false"><span data-compare-label>Compare</span></button><button class="sl-remove" type="button" data-watch="${esc(id)}" aria-pressed="true" aria-label="Stop watching ${esc(d.t)}">${icon('x', 13)} Stop watching</button></div>
</article>`;
}
function endedRow({ id, w }) {
  const alts = w.g ? similar(w.g, w.last?.p ?? w.price, new Set([id])) : [];
  const last = w.last?.p ?? w.price, page = soldById?.[id]?.slug, spec = [w.g, w.last?.c, w.last?.ram, w.last?.storage].filter(Boolean);
  const title = esc(w.t || 'A PC you watched');
  return `<article class="sl-gone">
<div class="sl-gone-head"><div><span class="sl-chip is-warn">${icon('clock', 12)} No longer listed${w.gone ? ` since ${esc(day(w.gone))}` : ''}</span><h3>${page ? `<a href="/deal/${esc(page)}/">${title}</a>` : title}</h3>${spec.length ? `<ul class="sl-specs">${spec.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<p class="muted small">${last ? `Last seen at <b class="mono">${money(last)}</b>` : 'Listing ended'}${w.last?.sc != null ? ` · score ${w.last.sc}` : ''}. Sold, or ended by the seller.</p></div><button class="sl-remove" type="button" data-forget="${esc(id)}">${icon('x', 13)} Remove</button></div>
${alts.length ? `<p class="sl-alts-h">Similar ${esc(w.g)} PCs for sale now</p><div class="sl-alts">${alts.map(d => `<a class="sl-alt" href="${dealHref(d)}" data-open="${esc(d.slug)}"><span class="sl-alt-t">${esc(d.t)}</span><span class="sl-alt-m"><b class="mono">${offerPrice(d)}</b><small>score ${scoreOf(d)}</small></span></a>`).join('')}</div>` : ''}
</article>`;
}

// "Save my history": a spreadsheet (CSV) of every watched PC, made and downloaded in this browser. Nothing is sent anywhere.
function exportHistory(live, ended) {
  const cell = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };
  const date = iso => iso ? new Date(iso).toLocaleDateString('en-CA') : '';
  const rows = [['Status', 'Title', 'Graphics card', 'Processor', 'Memory', 'Storage', 'Price when saved', 'Latest price', 'Rigwatch Score', 'Target price', 'Saved on', 'No longer listed since', 'Rigwatch page']];
  for (const { id, w, d } of live) rows.push([d.lr ? 'Lower-rated seller' : 'For sale', d.t, d.g, d.c, d.ram, d.storage, w.price, d.p, scoreOf(d), w.target, date(w.date), '', location.origin + dealHref(d)]);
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
    ['Price', d => `<b class="mono">${offerPrice(d)}</b>${d.ship ? `<small class="muted">incl. ${money(d.ship)} postage</small>` : ''}`, d => -d.p],
    ['Deal score', d => `${ring(scoreOf(d), 44)}<small class="muted">${esc(bandOf(d))}</small>`, d => scoreOf(d)],
    ['Speed per $1,000', d => `<b class="mono">${(d.vpk || 0).toFixed(1)}</b><span class="sl-bar"><i style="width:${Math.min(100, (d.vpk || 0) / Math.max(...list.map(x => x.vpk || 0), 1) * 100)}%"></i></span>`, d => d.vpk || 0],
    ['Compared with similar PCs', d => d.med ? (d.p < d.med ? `<span class="t-good">${money(d.med - d.p)} under</span> the typical ${esc(d.g)} ${d.sec === 'laptop' ? 'laptop' : 'PC'}` : `${money(d.p - d.med)} over the typical ${esc(d.g)} ${d.sec === 'laptop' ? 'laptop' : 'PC'}`) + `<small class="muted">${Math.round(Math.abs(d.med - d.p) / d.med * 100)}% ${d.p < d.med ? 'below' : 'above'} its typical price of ${money(d.med)}</small>` : '<span class="muted">Not enough similar listings</span>', d => d.med ? (d.med - d.p) / d.med : null],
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
// Best value: the highest Rigwatch Score, but scores within 2 points are a tie, settled by gaming speed per dollar.
export function bestPick(list) {
  list = list.filter(d => !d.lr);
  if (list.length < 2) return null;
  const top = Math.max(...list.map(scoreOf));
  return list.filter(d => scoreOf(d) >= top - 2).sort((a, b) => (b.vpk || 0) - (a.vpk || 0) || a.p - b.p)[0];
}
function pickReason(best, list) {
  const tie = list.some(d => d !== best && Math.abs(scoreOf(d) - scoreOf(best)) <= 2);
  const bits = [];
  const slowest = [...list].filter(d => d !== best).sort((a, b) => (a.vpk || 0) - (b.vpk || 0))[0];
  const more = slowest?.vpk ? Math.round(((best.vpk || 0) / slowest.vpk - 1) * 100) : 0;
  if (more >= 5) bits.push(`${more}% more gaming speed per dollar than the weakest pick here`);
  if (best.vsDiy != null && best.vsDiy < 0) bits.push(`${money(-best.vsDiy)} less than buying its parts`);
  if (tie) bits.push('the scores are within 2 points, so speed per dollar decides');
  return bits.length ? `, ${bits.join('; ')}` : '';
}
function verdict(list) {
  list = list.filter(d => !d.lr);
  if (list.length < 2) return '';
  const best = bestPick(list);
  const fastest = [...list].sort((a, b) => (b.gp || 0) - (a.gp || 0))[0], cheapest = [...list].sort((a, b) => a.p - b.p)[0];
  const name = d => `<a href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t.length > 70 ? d.t.slice(0, 68) + '…' : d.t)}</a>`;
  const lines = [`<li><b>Best value:</b> ${name(best)}, score ${scoreOf(best)}${pickReason(best, list)}.</li>`];
  if (fastest !== best) lines.push(`<li><b>Fastest graphics:</b> ${name(fastest)} (${esc(fastest.g)}), for ${money(fastest.p - best.p)} ${fastest.p >= best.p ? 'more' : 'less'} than the best value pick.</li>`);
  if (cheapest !== best && cheapest !== fastest) lines.push(`<li><b>Cheapest:</b> ${name(cheapest)} at ${offerPrice(cheapest)}.</li>`);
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
  const pick = bestPick(list);
  const head = list.map(d => `<th scope="col" class="sl-col${d === pick ? ' is-pick' : ''}" style="--gpu:${gpuColour(d.g)}">${warning(d)}${d === pick ? '<span class="sl-pick">Best value</span>' : ''}<a class="sl-col-photo" href="${dealHref(d)}" data-open="${esc(d.slug)}" tabindex="-1" aria-hidden="true">${photo(d, 320, 220)}<span class="sl-photo-score">${ring(scoreOf(d), 44)}</span></a><a class="sl-col-title" href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t)}</a><p class="sl-col-price"><b class="mono">${offerPrice(d)}</b><small>${esc(d.g || '')}</small></p><div class="sl-col-act"><a class="btn btn-accent" href="${esc(d.url)}" target="_blank" ${sellerLinkAttrs(d)}>${esc(sellerButton(d))} ${icon('out', 12)}</a>${viewingShared ? '' : `<button class="icon-btn" type="button" data-compare="${esc(d.id)}" aria-label="Remove ${esc(d.t)} from compare" title="Remove from compare">${icon('x', 14)}</button>`}</div></th>`).join('') + (cols > list.length ? `<th scope="col" class="sl-col is-add">${adder(list)}</th>` : '');
  const body = rows.map(([label, cell, rank]) => {
    if (!cell) return `<tr class="sl-group"><th colspan="${cols + 1}">${esc(label)}</th></tr>`;
    const values = rank ? list.map(d => d.lr ? null : rank(d)) : [], valid = values.filter(v => v != null);
    const top = valid.length > 1 && new Set(valid).size > 1 ? Math.max(...valid) : null;
    return `<tr><th scope="row">${esc(label)}</th>${list.map((d, i) => `<td class="${[top != null && values[i] === top ? 'is-best' : '', d === pick ? 'is-pick' : ''].join(' ').trim()}">${cell(d)}${top != null && values[i] === top ? '<span class="sl-best">✓ Best</span>' : ''}</td>`).join('')}${cols > list.length ? '<td></td>' : ''}</tr>`;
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
    out.innerHTML = hits.length ? hits.map(d => `<button type="button" role="option" data-add="${esc(d.id)}"><span class="ellip">${esc(d.t)}</span><small class="muted">${esc(d.g)} · score ${scoreOf(d)}</small><b class="mono">${offerPrice(d)}</b></button>`).join('') : '<p class="muted small">No matching PCs.</p>';
  };
  input.addEventListener('input', show);
  out.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (!b) return; toggleCompare(b.dataset.add); ctx.toast('Added to compare'); renderCompare(root); $('#slAdd', root)?.focus(); });
}
