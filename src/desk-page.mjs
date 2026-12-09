// Deal desk pages: home, deal file and filtered lists. Rendered at build time so they work with JavaScript off.
import { esc, money, icon, card, breakdown, gpuColour, dealHref } from '../web/desk-render.js';
import { shell } from './shell.mjs';
import { homeDeck, panelShell, card as deckCard, PAGE } from './home-deck.mjs';

const gpuSlug = g => encodeURIComponent(g.toLowerCase().replaceAll(' ', '-'));

export function ticker(deals, summary, byId) {
  const items = summary.tick.map(id => byId[id]).filter(Boolean);
  if (!items.length) return '';
  const one = items.map(d => `<a href="${dealHref(d)}" data-open="${esc(d.slug)}"><b>NEW</b> ${esc(d.t.length > 58 ? d.t.slice(0, 56) + '…' : d.t)} <em>${money(d.p)}</em></a>`).join('');
  return `<div class="ticker" aria-label="Newest listings"><div class="ticker-track">${one}<span aria-hidden="true" class="ticker-dup">${one.replaceAll('<a ', '<a tabindex="-1" ')}</span></div></div>`;
}

export function homeDesk(deals, summary, base, extras = []) {
  const body = homeDeck(deals, summary, base, extras, ticker(deals, summary, Object.fromEntries(deals.map(d => [d.id, d]))));
  return shell({ title: 'Australian gaming PC deals, scored', body, base, path: '/', script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-home' });
}

// On phones the seller button sits far down the page, so a slim bar keeps price and button in reach.
const BUY_REL = 'sponsored nofollow noopener';
function buyBar(d) {
  if (!d.url) return '';
  const where = d.rt ? 'View at ' + esc(d.rt) : 'View on eBay';
  return `<div class="buy-bar" role="region" aria-label="Buy"><span class="buy-bar-price"><b>${money(d.p)}</b>${(d.rs?.[0] ?? d.sc) ? `<small>Rigwatch Score ${d.rs?.[0] ?? d.sc}/100</small>` : ''}</span><a class="btn btn-primary" href="${esc(d.url)}" target="_blank" rel="${BUY_REL}">${where} ${icon('out', 14)}</a></div>`;
}

export function dealDesk(d, deals, summary, base) {
  const byId = Object.fromEntries(deals.map(x => [x.id, x]));
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">All deals</a> / ${d.rt ? '<a href="/retailers/">Australian retailers</a>' : d.lr ? '<a href="/#all">Lower-rated sellers</a>' : d.sec === 'laptop' ? '<a href="/laptops/">Gaming laptops</a>' : d.sec ? `<a href="/?sec=${d.sec}#all">${d.sec === 'nogpu' ? 'PCs without a graphics card' : d.sec === 'used' ? 'Used and refurbished PCs' : 'PCs with vague specs'}</a>` : `<a href="/gpu/${gpuSlug(d.g)}/">${esc(d.g)} PCs</a>`}</nav>
<article class="deal-file panel" style="--acc:${gpuColour(d.g)}"><p class="eyebrow">${icon(d.known ? 'store' : 'tag', 13)} ${esc(d.seller)} · ${d.rt ? 'Australian retailer' : 'eBay Australia'}</p><h1>${esc(d.t)}</h1>${breakdown(d, { byId }, { mode: 'static' })}</article>${buyBar(d)}${panelShell()}`;
  return shell({ title: d.t, body, base, path: dealHref(d), noindex: !!d.lr, description: d.lr ? `${d.t}: ${money(d.p)} from a lower-rated eBay seller. Check the seller carefully and pay only through eBay checkout.` : d.sec && d.sec !== 'used' ? `${d.t}: ${money(d.p)} from a reliable Australian eBay seller. ${d.sec === 'nogpu' ? 'No graphics card included.' : 'The listing doesn’t name every main part.'}` : `${d.t}: ${money(d.p)}, Rigwatch Score ${d.rs?.[0] ?? d.sc}/100. ${d.sec === 'laptop' ? 'Laptop specifications and comparison with the same graphics chip.' : `What you get, what the parts would cost and how it compares with other ${d.g} PCs in Australia.`}`, script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-deal' });
}

const monthOf = iso => new Date(iso || Date.now()).toLocaleDateString('en-AU', { month: 'long', year: 'numeric', timeZone: 'Australia/Sydney' });
const dayOf = iso => new Date(iso || Date.now()).toLocaleString('en-AU', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Australia/Sydney' });
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const absUrl = (base, path) => `${base.replace(/\/$/, '')}${path}`;
const jsonLd = obj => `<script type="application/ld+json">${JSON.stringify(obj).replaceAll('<', '\\u003c')}</script>`;

// A short, data-driven buying verdict plus FAQ for a list page. Every number comes from the current listings.
// The number in each card's ring: the Rigwatch Score, or the value score when a PC has none.
const rscore = d => d.rs?.[0] ?? d.sc ?? 0;
function guide(list, label, summary, base, extraFaq = [], source = 'on eBay Australia') {
  if (!list.length) return { html: '', faq: [] };
  const byScore = [...list].sort((a, b) => rscore(b) - rscore(a) || a.p - b.p), top = byScore[0];
  const lap = list.every(d => d.sec === 'laptop'), noun = lap ? 'laptop' : 'PC', chip = g => lap ? String(g).replace(/ Laptop GPU$/, '') : g;
  const worth = list.filter(d => rscore(d) >= 70).sort((a, b) => a.p - b.p)[0] || [...list].sort((a, b) => a.p - b.p)[0];
  const counts = {}; for (const d of list) counts[d.g] = (counts[d.g] || 0) + 1;
  const common = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g, n]) => `${g} (${n})`).join(', ');
  const game = name => top.games.find(g => g[0] === name);
  const cp = game('Cyberpunk 2077'), fn = game('Fortnite');
  const gaps = list.filter(d => d.diy).map(d => d.p - d.diy), gap = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;
  const topLine = `Right now the best value ${label} ${source} is the ${top.t} at ${money(top.p)}. It has a Rigwatch Score of ${rscore(top)}/100${top.med && top.p < top.med ? `, and it costs ${money(top.med - top.p)} less than the typical ${chip(top.g)} ${noun}` : ''}.`;
  const paras = [topLine,
    worth && worth.id !== top.id ? `The cheapest one that still scores well is the ${worth.t} at ${money(worth.p)} (Rigwatch Score ${rscore(worth)}).` : '',
    `Across ${list.length} ${noun}${list.length === 1 ? '' : 's'} the middle price is ${money(median(list.map(d => d.p)))}.${Object.keys(counts).length > 1 ? ` The most common graphics ${lap ? 'chips' : 'cards'} are ${common}.` : ''}`,
    cp || fn ? `With the top pick, expect roughly ${[cp ? `${cp[1]} FPS in Cyberpunk 2077 at 1080p` : '', fn ? `${fn[2]} FPS in Fortnite at 1440p` : ''].filter(Boolean).join(' and ')} (rough estimates at high settings).` : ''
  ].filter(Boolean);
  const faq = [
    [`What is the best gaming PC ${label} in Australia right now?`, topLine],
    ['How does Rigwatch score these PCs?', 'The deal score compares each PC’s gaming performance per dollar with the best PC on the site, which scores 100. We also check the price against other PCs with the same graphics card, estimate what the parts would cost, and flag weak spots such as a small drive or an unnamed power supply.'],
    ['Is it cheaper to build the PC yourself?', gap == null ? 'We estimate parts prices for each PC on its breakdown page.' : gap > 0 ? `On average these PCs cost about ${money(gap)} more than buying the same parts. That pays for assembly, testing, Windows and the seller’s warranty.` : `On average these PCs cost about ${money(-gap)} less than buying the same parts, which is unusually good value.`],
    ['How often is this list updated?', `Every 30 minutes, automatically. It was last checked on ${dayOf(summary.refreshedAt)} (Sydney time).`],
    ...extraFaq
  ];
  const html = `<section class="panel guide" style="--acc:#3df5a7"><p class="eyebrow">${icon('trophy', 13)} Our verdict · ${esc(monthOf(summary.refreshedAt))}</p>${paras.map(p => `<p>${esc(p)}</p>`).join('')}
<div class="guide-cols"><div><h2>Check before you buy</h2><ul class="signs-list">${lap ? '<li class="good">At least 16 GB of memory.</li><li class="good">A 1 TB solid-state drive, or room to add a second drive.</li><li class="warn">The maximum graphics power (TGP) is stated: the same chip runs faster at higher power.</li><li class="warn">For used laptops: battery health and condition notes.</li>' : '<li class="good">At least 16 GB of memory. We hide PCs with less.</li><li class="good">A 1 TB solid-state drive, or room in the budget to add one.</li><li class="warn">The power supply brand and wattage are named in the listing.</li><li class="warn">The warranty length is stated.</li>'}</ul></div>
<div><h2>Top pick</h2><a class="row-link" href="${dealHref(top)}" data-open="${esc(top.slug)}"><span class="ellip">${esc(top.t)}</span><span class="muted small">score ${rscore(top)}</span><b class="mono t-good">${money(top.p)}</b></a>${worth && worth.id !== top.id ? `<h2>Cheapest worth a look</h2><a class="row-link" href="${dealHref(worth)}" data-open="${esc(worth.slug)}"><span class="ellip">${esc(worth.t)}</span><span class="muted small">score ${rscore(worth)}</span><b class="mono">${money(worth.p)}</b></a>` : ''}</div></div></section>`;
  return { html, faq };
}
const faqHtml = faq => faq.length ? `<section class="panel faq" style="--acc:#a58bff"><p class="eyebrow">${icon('chat', 13)} Questions</p>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>` : '';
const schema = (list, faq, base, title) => jsonLd({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'ItemList', name: title, itemListElement: list.slice(0, 10).map((d, n) => ({ '@type': 'ListItem', position: n + 1, url: absUrl(base, dealHref(d)), name: d.t })) },
  ...(faq.length ? [{ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] : [])
] });

export function listDesk({ title, intro, list, deals, summary, base, path, label = 'gaming PC', heading, sortBySavings = false, source = 'eBay Australia', top = '', after = '', extraFaq = [], countLabel = '', noGuide = false }) {
  const ordered = [...list].sort(sortBySavings ? (a, b) => (a.vsDiy ?? Infinity) - (b.vsDiy ?? Infinity) : (a, b) => rscore(b) - rscore(a) || a.p - b.p);
  const g = noGuide ? { html: '', faq: extraFaq } : guide(ordered, label, summary, base, extraFaq, source === 'eBay Australia' ? 'on eBay Australia' : `from ${source}`);
  const laptopControls = path.startsWith('/laptops/') ? `<section class="panel laptop-filters"><label>Graphics chip <select data-laptop-filter="gpu"><option value="">Any chip</option>${[...new Set(list.map(d=>d.g))].map(g=>`<option>${esc(g)}</option>`).join('')}</select></label><label>Price up to <select data-laptop-filter="price"><option value="">Any price</option><option value="1500">$1,500</option><option value="2500">$2,500</option></select></label><label>Screen size <select data-laptop-filter="screen"><option value="">Any size</option><option value="15">15 inch or smaller</option><option value="16">16 inch or larger</option></select></label><label>Condition <select data-laptop-filter="condition"><option value="">New and used</option><option value="new">New</option><option value="used">Used or refurbished</option></select></label></section>` : '';
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">All deals</a></nav><section class="title-row"><div><p class="eyebrow live"><i></i>${countLabel || `${ordered.length} ${path.startsWith('/laptops/') ? 'laptop' : 'PC'}${ordered.length === 1 ? '' : 's'}`} · ${esc(source)} · updated every 30 minutes</p><h1>${esc(heading || title)}</h1></div><p class="muted">${esc(intro)}</p></section>
${top}${g.html}${laptopControls}${!ordered.length && after ? '' : `<section class="deals is-list" aria-label="Deals"><div class="grid" id="deal-grid">${ordered.map((d, i) => deckCard(d, i, Math.max(1, ...ordered.map(x => +x.vpk || 0)))).join('') || '<p class="muted">No PCs here right now. Deals are checked every 30 minutes.</p>'}</div>
${ordered.length > PAGE ? `<div class="more-row list-more" data-list-more data-page="${PAGE}"><button type="button" class="btn" data-list-more-btn>Show ${PAGE} more</button><small data-list-count>${PAGE} of ${ordered.length} shown</small></div>` : ''}</section>`}${after}${faqHtml(g.faq)}${ordered.length ? schema(ordered, g.faq, base, title) : ''}${panelShell()}`;
  return shell({ title, body, base, path, description: intro, script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-list' });
}

// Price history in data/history.json starts on this date.
const TRACKING_SINCE = '2026-12-05T10:52:00Z';
// Boxing Day tracker. Every number comes from our own price checks (each PC's price history), never a seller's "was" price.
export function boxingDayDesk({ deals, summary, base, bands }) {
  const now = new Date(summary.refreshedAt || Date.now());
  const year = now.getMonth() === 0 && now.getDate() <= 7 ? now.getFullYear() - 1 : now.getFullYear();
  const day = new Date(Date.UTC(year, 11, 26));
  const daysTo = Math.ceil((day - now) / 864e5);
  const status = daysTo > 1 ? `${daysTo} days to Boxing Day` : daysTo === 1 ? 'Boxing Day is tomorrow' : daysTo > -12 ? 'Boxing Day sales are on' : `Boxing Day ${year} is over`;
  const ordered = [...deals].sort((a, b) => b.sc - a.sc || a.p - b.p);
  const perBand = bands.map(([slug, label, low, high]) => [slug, label, ordered.find(d => d.p >= low && d.p < high)]).filter(b => b[2]);
  // Price drops measured by us: current price against the highest price we've recorded for that PC.
  const dropOf = d => { const h = (d.hist || []).filter(Number.isFinite); const hi = h.length ? Math.max(...h) : d.p; return { amt: Math.max(0, hi - d.p), pct: hi ? (hi - d.p) / hi * 100 : 0, lowest: h.length > 1 && d.p <= Math.min(...h) }; };
  const drops = deals.map(d => ({ d, ...dropOf(d) })).filter(x => x.amt >= 20).sort((a, b) => b.pct - a.pct);
  // Typical price per graphics card: the first price we recorded for each PC against its price today.
  const byGpu = new Map();
  for (const d of deals) { if (!d.g || !d.hist?.length) continue; const r = byGpu.get(d.g) || { first: [], now: [] }; r.first.push(d.hist[0]); r.now.push(d.p); byGpu.set(d.g, r); }
  const tracked = [...byGpu.entries()].filter(([, r]) => r.now.length >= 4).map(([g, r]) => ({ g, n: r.now.length, first: median(r.first), now: median(r.now) })).sort((a, b) => b.n - a.n).slice(0, 10).sort((a, b) => a.now - b.now);
  const since = new Date(summary.trackingSince || TRACKING_SINCE);
  const sinceText = since ? since.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', timeZone: 'Australia/Sydney' }) : 'early December';
  const change = r => { const pct = r.first ? (r.now - r.first) / r.first * 100 : 0; return Math.abs(pct) < 0.5 ? '<span class="muted">no change</span>' : pct < 0 ? `<span class="t-good">down ${Math.abs(pct).toFixed(1)}%</span>` : `<span class="t-amber">up ${pct.toFixed(1)}%</span>`; };
  const extra = [['When do Boxing Day PC sales start in Australia?', 'Many Australian stores start their sales on Christmas Day or the morning of 26 December, and some run early "Boxing Day" prices through mid-December. This page tracks prices every 30 minutes, so drops show up within hours.'],
    ['How do I know a Boxing Day discount is real?', 'Ignore the "was" price. Compare the price with what the same PC cost earlier in December, with other PCs that have the same graphics card, and with what the parts would cost. This page shows all three, and our score never uses the seller’s "was" price.']];
  const g = guide(ordered, 'gaming PC', summary, base, extra);
  const title = `Boxing Day gaming PC deals ${year} (Australia)`;
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">All deals</a></nav><section class="title-row"><div><p class="eyebrow live"><i></i>Boxing Day ${year} tracker · updated every 30 minutes</p><h1>Boxing Day gaming PC deals <span>${year}</span></h1></div><p class="muted">Boxing Day is the biggest PC sale of the year. We record the price of every new prebuilt gaming PC on eBay Australia every 30 minutes, so you can see which "sale" prices are really lower.</p></section>
<section class="bd-count" aria-label="Countdown"><div><b class="mono">${esc(status)}</b><span>${daysTo > 0 ? `Friday 26 December ${year}` : 'Prices are checked every 30 minutes'}</span></div><div><b class="mono">${deals.length}</b><span>PCs tracked right now</span></div><div><b class="mono">${drops.length}</b><span>price drops we've recorded</span></div><div><b class="mono">${esc(sinceText)}</b><span>tracking prices since</span></div></section>
${g.html}
<section class="panel" style="--acc:#3df5a7"><p class="eyebrow">${icon('chart', 13)} Is it really cheaper? Typical prices by graphics card</p><p class="muted small">The middle price of PCs with each graphics card, when we first recorded them and today. A real Boxing Day sale shows up here as a drop.</p>${tracked.length ? `<div class="table-wrap"><table class="games bd-track"><thead><tr><th>Graphics card</th><th>PCs</th><th>First recorded</th><th>Today</th><th>Change</th></tr></thead><tbody>${tracked.map(r => `<tr><td><a href="/gpu/${encodeURIComponent(r.g.toLowerCase().replaceAll(' ', '-'))}/">${esc(r.g)}</a></td><td class="mono">${r.n}</td><td class="mono">${money(r.first)}</td><td class="mono">${money(r.now)}</td><td class="mono">${change(r)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Not enough price history yet.</p>'}</section>
<section class="panel" style="--acc:#ffb547"><p class="eyebrow">${icon('tag', 13)} Price drops we've recorded</p>${drops.length ? `<div class="rows">${drops.slice(0, 12).map(x => `<a class="row-link" href="${dealHref(x.d)}" data-open="${esc(x.d.slug)}"><span class="ellip">${esc(x.d.t)}</span><span class="t-good small mono">down ${money(x.amt)} (${x.pct.toFixed(0)}%)${x.lowest ? ' · lowest we\'ve seen' : ''}</span><b class="mono">${money(x.d.p)}</b></a>`).join('')}</div>` : `<p class="muted">No price drops yet. We've recorded every PC's price since ${esc(sinceText)}, so any cut before or on Boxing Day will show here within 30 minutes. Tap the star on a PC to watch it and see its drop on your next visit.</p>`}</section>
<section class="panel" style="--acc:#a58bff"><p class="eyebrow">${icon('shield', 13)} Spotting a fake discount</p><ul class="signs-list"><li class="warn">The "was" price is often a price the PC never sold at. Check the price we recorded earlier in December instead.</li><li class="warn">A big percentage off can still be above the typical price for that graphics card. Compare it with the table above.</li><li class="good">A genuine deal costs less than its parts, or close to it. Every PC here shows its parts value.</li></ul></section>
<section class="panel" style="--acc:#4cc9ff"><p class="eyebrow">${icon('trophy', 13)} Best deal at every budget</p><div class="grid">${perBand.map(([slug, label, d]) => `<div class="band-pick"><a class="band-h" href="/budget/${slug}/">${esc(label)} →</a>${card(d)}</div>`).join('')}</div></section>
<section class="deals is-list" aria-label="Top deals"><h2 class="pane-h">Top ${Math.min(12, ordered.length)} deals right now</h2><div class="grid" id="deal-grid">${ordered.slice(0, 12).map(card).join('')}</div><a class="btn more" href="/#all">See all ${deals.length} PCs</a></section>
${faqHtml(g.faq)}${schema(ordered, g.faq, base, title)}${panelShell()}`;
  return shell({ title, body, base, path: '/boxing-day/', description: `Boxing Day ${year} gaming PC deals in Australia, with real price drops measured every 30 minutes. See which sale prices are actually lower before you buy.`, script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-list' });
}

// Watch list and compare: the page is a frame, and web/shortlist.js fills it from this browser's saved lists.
export function shortlistPage(kind, base, summary = {}) {
  const watch = kind === 'watch';
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">All deals</a></nav>
<section class="title-row"><div><p class="eyebrow">${icon(watch ? 'star' : 'compare', 13)} Saved in this browser · no account</p><h1>${watch ? 'Your watch list' : 'Compare PCs'}</h1></div><p class="muted">${watch ? 'See how the PCs you starred have moved in price, set a target price for each one, and find similar PCs if one sells.' : 'Put up to three PCs side by side. We mark the strongest value in every row and pick a winner. Share the comparison with one link.'}</p></section>
<div class="shortlist" data-shortlist="${watch ? 'watch' : 'compare'}"><noscript><p class="muted">This page needs JavaScript, because your list is saved in your browser.</p></noscript></div>${panelShell()}`;
  return shell({ title: watch ? 'Watch list' : 'Compare gaming PCs', body, base, path: watch ? '/watchlist/' : '/compare/', description: watch ? 'Track price changes on gaming PCs you are watching and set target prices. Saved in your browser, no account needed.' : 'Compare up to three Australian gaming PCs side by side: price, deal score, parts, game frame rates and weak spots.', script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-list is-shortlist' });
}

export function checkPage(base) {
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">All deals</a></nav>
<section class="title-row"><div><p class="eyebrow">${icon('shield', 13)} Browser-only check</p><h1>Check a listing</h1></div><p class="muted">Paste a gaming PC listing and compare its price and parts with live deals on Rigwatch.</p></section>
<form class="check-form panel" id="check-form" style="--acc:#4cc9ff"><label for="check-title">Listing title or description</label><textarea id="check-title" name="t" rows="4" maxlength="600" placeholder="e.g. Ryzen 7 7800X3D RTX 5070 32GB DDR5 1TB NVMe Gaming PC"></textarea><div class="check-fields"><label>Price in AUD<input id="check-price" name="p" inputmode="decimal" type="number" min="1" step="1" required placeholder="2499"></label><label>Postage (optional)<input id="check-shipping" name="s" inputmode="decimal" type="number" min="0" step="1" placeholder="0"></label></div><div class="check-examples"><span class="muted small">Try an example:</span><button type="button" class="since-chip" data-example="Gaming PC Ryzen 7 7800X3D RTX 5070 12GB 32GB DDR5 2TB NVMe 850W Gold Windows 11" data-example-price="2899">RTX 5070 at $2,899</button><button type="button" class="since-chip" data-example="Budget Gaming PC Intel i5 12400F RTX 5060 8GB 16GB DDR4 1TB SSD WiFi" data-example-price="1499">RTX 5060 at $1,499</button><button type="button" class="since-chip" data-example="RGB Gaming Computer RTX 4060 i7 16GB 512GB Win 11" data-example-price="1999">Vague listing at $1,999</button></div><div class="check-form-foot"><p class="muted small">We never see what you paste. The check runs in your browser.</p><button class="btn btn-primary" type="submit">${icon('radar', 15)}Check this PC</button></div></form>
<section id="check-result" aria-live="polite" hidden></section>${panelShell()}
<section class="check-how" aria-label="What the check looks at">
<div class="panel" style="--acc:#3df5a7"><p class="eyebrow">${icon('chart', 13)} Price</p><h2>Is it priced fairly?</h2><p class="muted">We compare the price with every live PC that has the same graphics card, and score its gaming speed per dollar against all of them.</p></div>
<div class="panel" style="--acc:#a58bff"><p class="eyebrow">${icon('wrench', 13)} Parts</p><h2>What is actually inside?</h2><p class="muted">We read the graphics card, processor, memory, storage and power supply from the text, and flag anything the listing leaves out.</p></div>
<div class="panel" style="--acc:#ffb547"><p class="eyebrow">${icon('shield', 13)} Warning signs</p><h2>Anything suspicious?</h2><p class="muted">We look for the common signs of a risky listing, such as a price far below the parts or an unnamed power supply, and show better live deals.</p></div>
</section>`;
  return shell({ title: 'Check a gaming PC listing', body, base, path: '/check/', description: 'Check a gaming PC listing against live Australian deals. Your listing details stay in your browser.', script: '/check.js', bodyClass: 'is-check' });
}
