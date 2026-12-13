import { boxingDate, boxingAnswer } from './boxing-day.mjs';
// Deal desk pages: home, deal file and filtered lists. Rendered at build time so they work with JavaScript off.
import { offerPrice, esc, money, icon, card, breakdown, gpuColour, dealHref, sellerChannel, sellerButton, sellerLinkAttrs } from '../web/desk-render.js';
import { shell, telegramButton } from './shell.mjs';
import { homeDeck, panelShell, catalogSection } from './home-deck.mjs';

const gpuSlug = g => encodeURIComponent(g.toLowerCase().replaceAll(' ', '-'));

export function ticker(deals, summary, byId) {
  const items = summary.tick.map(id => byId[id]).filter(d => d && !d.lr);
  if (!items.length) return '';
  const one = items.map(d => `<a href="${dealHref(d)}" data-open="${esc(d.slug)}"><b>NEW</b> ${esc(d.t.length > 58 ? d.t.slice(0, 56) + '…' : d.t)} <em>${offerPrice(d)}</em></a>`).join('');
  return `<div class="ticker" aria-label="Newest listings"><div class="ticker-track">${one}<span aria-hidden="true" class="ticker-dup">${one.replaceAll('<a ', '<a tabindex="-1" ')}</span></div></div>`;
}

export function homeDesk(deals, summary, base, extras = [], path = '/', pagination) {
  const body = homeDeck(deals, summary, base, extras, ticker(deals, summary, Object.fromEntries(deals.map(d => [d.id, d]))), pagination);
  return shell({ title: 'Australian gaming PC deals, scored', body, base, path, pagination, script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-home' });
}

// On phones the seller button sits far down the page, so a slim bar keeps price and button in reach.
function buyBar(d) {
  if (!d.url) return '';
  const where = esc(sellerButton(d));
  return `<div class="buy-bar" role="region" aria-label="Buy"><span class="buy-bar-price"><b>${offerPrice(d)}</b>${(d.rs?.[0] ?? d.sc) ? `<small>Rigwatch Score ${d.rs?.[0] ?? d.sc}/100</small>` : ''}</span><a class="btn btn-primary" href="${esc(d.url)}" target="_blank" ${sellerLinkAttrs(d)}>${where} ${icon('out', 14)}</a></div>`;
}

export function dealDesk(d, deals, summary, base) {
  if (d.lr) return shell({ title: 'Lower-rated seller', noindex: true, base, path: dealHref(d), script: '/desk.js',
    description: 'Read the seller warning before viewing this listing.', bodyClass: 'is-deal',
    body: `<section class="lr-alert"><div><h1>Lower-rated seller</h1><p>This seller falls below 98% positive feedback or has fewer than 20 ratings. Scams are more common with these sellers. Pay only through eBay checkout. Never pay by bank transfer or gift card.</p>
    <a class="btn" href="/pcs/">Back to reliable sellers</a> <button type="button" class="btn" data-lr-detail="${esc(d.slug)}" disabled>Show this listing</button></div></section>
    <article class="deal-file panel" data-lr-content hidden></article>${panelShell()}` });
  const byId = Object.fromEntries(deals.map(x => [x.id, x]));
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/pcs/">All deals</a> / ${d.sec === 'laptop' ? '<a href="/laptops/">Gaming laptops</a>' : d.sec ? `<a href="/pcs/?sec=${d.sec}#all">${d.sec === 'nogpu' ? 'PCs without a graphics card' : d.sec === 'used' ? 'Used and refurbished PCs' : 'PCs with vague specs'}</a>` : `<a href="/gpu/${gpuSlug(d.g)}/">${esc(d.g)} PCs</a>`}</nav>
<article class="deal-file panel" style="--acc:${gpuColour(d.g)}"><p class="eyebrow">${icon(d.known ? 'store' : 'tag', 13)} ${esc(sellerChannel(d))}</p><h1>${esc(d.t)}</h1>${breakdown(d, { byId }, { mode: 'static' })}</article>${buyBar(d)}${panelShell()}`;
  return shell({ title: d.t, body, base, path: dealHref(d), description: ['nogpu', 'vague'].includes(d.sec) ? `${d.t}: ${offerPrice(d)} from a reliable Australian eBay seller. ${d.sec === 'nogpu' ? 'No graphics card included.' : 'The listing doesn’t name every main part.'}` : `${d.t}: ${offerPrice(d)}, Rigwatch Score ${d.rs?.[0] ?? d.sc}/100. ${d.sec === 'laptop' ? 'Laptop specifications and comparison with the same graphics chip.' : `What you get, what the parts would cost and how it compares with other ${d.g} PCs in Australia.`}`, script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-deal' });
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
  const topLine = `Right now the best value ${label} ${source} is the ${top.t} at ${offerPrice(top)}. It has a Rigwatch Score of ${rscore(top)}/100${top.med && top.p < top.med ? `, and it costs ${money(top.med - top.p)} less than the typical ${chip(top.g)} ${noun}` : ''}.`;
  const paras = [topLine,
    worth && worth.id !== top.id ? `The cheapest one that still scores well is the ${worth.t} at ${offerPrice(worth)} (Rigwatch Score ${rscore(worth)}).` : '',
    `Across ${list.length} ${noun}${list.length === 1 ? '' : 's'} the middle price is ${money(median(list.map(d => d.p)))}.${Object.keys(counts).length > 1 ? ` The most common graphics ${lap ? 'chips' : 'cards'} are ${common}.` : ''}`,
    cp || fn ? `With the top pick, expect roughly ${[cp ? `${cp[1]} FPS in Cyberpunk 2077 at 1080p` : '', fn ? `${fn[2]} FPS in Fortnite at 1440p` : ''].filter(Boolean).join(' and ')} (rough estimates at high settings).` : ''
  ].filter(Boolean);
  const faq = [
    [`What is the best gaming PC ${label} in Australia right now?`, topLine],
    ['How does Rigwatch score these PCs?', 'The deal score compares each PC’s gaming performance per dollar with the best PC on the site, which scores 100. We also check the price against other PCs with the same graphics card, estimate what the parts would cost, and flag weak spots such as a small drive or an unnamed power supply.'],
    ['Is it cheaper to build the PC yourself?', gap == null ? 'We estimate parts prices for each PC on its breakdown page.' : gap > 0 ? `On average these PCs cost about ${money(gap)} more than buying the same parts. That pays for assembly, testing, Windows and the seller’s warranty.` : `On average these PCs cost about ${money(-gap)} less than buying the same parts, which is unusually good value.`],
    ['How often is this list updated?', `Every 45 minutes, automatically. It was last checked on ${dayOf(summary.refreshedAt)} (Sydney time).`],
    ...extraFaq
  ];
  const html = `<section class="panel guide" style="--acc:#3df5a7"><p class="eyebrow">${icon('trophy', 13)} Our verdict · ${esc(monthOf(summary.refreshedAt))}</p>${paras.map(p => `<p>${esc(p)}</p>`).join('')}
<div class="guide-cols"><div><h2>Check before you buy</h2><ul class="signs-list">${lap ? '<li class="good">At least 16 GB of memory.</li><li class="good">A 1 TB solid-state drive, or room to add a second drive.</li><li class="warn">The maximum graphics power (TGP) is stated: the same chip runs faster at higher power.</li><li class="warn">For used laptops: battery health and condition notes.</li>' : '<li class="good">At least 16 GB of memory. We hide PCs with less.</li><li class="good">A 1 TB solid-state drive, or room in the budget to add one.</li><li class="warn">The power supply brand and wattage are named in the listing.</li><li class="warn">The warranty length is stated.</li>'}</ul></div>
<div><h2>Top pick</h2><a class="row-link" href="${dealHref(top)}" data-open="${esc(top.slug)}"><span class="ellip">${esc(top.t)}</span><span class="muted small">score ${rscore(top)}</span><b class="mono t-good">${offerPrice(top)}</b></a>${worth && worth.id !== top.id ? `<h2>Cheapest worth a look</h2><a class="row-link" href="${dealHref(worth)}" data-open="${esc(worth.slug)}"><span class="ellip">${esc(worth.t)}</span><span class="muted small">score ${rscore(worth)}</span><b class="mono">${offerPrice(worth)}</b></a>` : ''}</div></div></section>`;
  return { html, faq };
}
const faqHtml = faq => faq.length ? `<section class="panel faq" style="--acc:#a58bff"><p class="eyebrow">${icon('chat', 13)} Questions</p>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>` : '';
const schema = (list, faq, base, title) => jsonLd({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'ItemList', name: title, itemListElement: list.slice(0, 10).map((d, n) => ({ '@type': 'ListItem', position: n + 1, url: absUrl(base, dealHref(d)), name: d.t })) },
  ...(faq.length ? [{ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] : [])
] });

export function listDesk({ title, intro, list, used = [], extras = [], kind = 'pc', summary, base, path, label = 'gaming PC', heading, sortBySavings = false, source = 'Australian stores and eBay', top = '', after = '', extraFaq = [], countLabel = '', noGuide = false, noindex = false, pagination }) {
  const ordered = [...list, ...used].sort(sortBySavings ? (a, b) => (a.vsDiy ?? Infinity) - (b.vsDiy ?? Infinity) : (a, b) => rscore(b) - rscore(a) || a.p - b.p);
  const g = noGuide ? { html: '', faq: extraFaq } : guide(ordered, label, summary, base, extraFaq, source === 'eBay Australia' ? 'on eBay Australia' : 'from ' + source);
  const isUsed = d => d.sec === 'used' || d.laptopUsed;
  const full = ordered.filter(d => !isUsed(d)), secondHand = ordered.filter(isUsed);
  const catalog = catalogSection({ kind, pagination, full, used: secondHand, extras, summary, sortBySavings, showSources: !path.startsWith('/store/') });
  const parent = path.startsWith('/city/') && path !== '/city/' ? '<a href="/city/">Gaming PCs by city</a> / ' : path.startsWith('/laptops/') && path !== '/laptops/' ? '<a href="/laptops/">Gaming laptops</a> / ' : '';
  const noun = kind === 'laptop' ? 'laptop' : 'PC';
  const total = ordered.length + extras.length;
  const count = countLabel || total + ' ' + noun + (total === 1 ? '' : 's');
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/pcs/">All deals</a> / ${parent}${esc(heading || title)}</nav><section class="title-row"><div><p class="eyebrow live"><i></i>${count} · ${esc(source)} · updated every 45 minutes</p><h1>${esc(heading || title)}</h1></div><p class="muted">${esc(intro)}</p></section>
${top}${g.html}${catalog}${after}${faqHtml(g.faq)}${ordered.length ? schema(pagination?.visible || ordered, g.faq, base, title) : ''}${panelShell()}`;
  return shell({ title, body, base, path, pagination, description: intro, script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-list', noindex });
}

// Boxing Day page: which sale prices are actually good. eBay sellers rarely cut prices, so this page compares
// every price with the typical price for its graphics card and the cost of its parts, never a seller's "was" price.
export function boxingDayDesk({ deals, summary, base, bands }) {
  const now = new Date(summary.refreshedAt || Date.now());
  const { year, status } = boxingDate(now);
  const checked = now.toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Australia/Sydney' });
  deals = deals.filter(d => !d.lr);
  const boxingCard = d => card({ ...d, boxingAnswer: boxingAnswer(d), diy: null, vsDiy: null });
  const ordered = [...deals].sort((a, b) => b.sc - a.sc || a.p - b.p);
  const perBand = bands.map(([slug, label, low, high]) => [slug, label, ordered.find(d => d.p >= low && d.p < high)]).filter(b => b[2]);
  const lows = deals.filter(d => d.drops);
  const good = deals.filter(d => boxingAnswer(d) === 'Good price compared with similar PCs');
  // What a good price looks like for each graphics card: the typical (middle) price and the cheapest quarter.
  const byGpu = new Map();
  for (const d of deals) if (d.g) byGpu.set(d.g, [...(byGpu.get(d.g) || []), d.p]);
  const quarter = xs => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 4)]; };
  const prices = [...byGpu.entries()].filter(([, ps]) => ps.length >= 4).map(([g, ps]) => ({ g, n: ps.length, mid: median(ps), good: quarter(ps), low: Math.min(...ps) })).sort((a, b) => b.n - a.n).slice(0, 12).sort((a, b) => a.mid - b.mid);
  const faq = [['What counts as a 14-day low?', 'We compare each listing with its lowest recorded price over the previous 14 days. It must be at least 5% cheaper. Prices include known delivery costs.'],
    ['How do you compare similar PCs?', 'We look for prices below the typical price for the same graphics card, with at least three other listings. This comparison does not prove a sale discount.']];
  const title = `Boxing Day gaming PC deals ${year}: which are good (Australia)`;
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/pcs/">All deals</a> / Boxing Day ${year}</nav><section class="title-row"><div><p class="eyebrow live"><i></i>Boxing Day ${year} · updated every 45 minutes</p><h1>Boxing Day gaming PC deals <span>${year}</span></h1></div><p class="muted">A "sale" price isn’t always a good price. Compare current prices from eBay and Australian stores. Prices include delivery when we know the cost.</p></section>
<section class="bd-count" aria-label="At a glance"><div><b class="mono">${esc(status)}</b><span>26 December ${year}</span></div><div><b class="mono">${deals.length}</b><span>new PCs checked</span></div><div><b class="mono">${lows.length}</b><span>at a verified 14-day low</span></div><div><b class="mono">${good.length}</b><span>good prices compared with similar PCs</span></div></section>
<p>Checked ${esc(checked)} Sydney time. We only mark a new low when the price is at least 5% below the previous 14-day low.</p>
<section class="panel bd-check" style="--acc:#4cc9ff"><div><p class="eyebrow">${icon('shield', 13)} Found a sale price in a store?</p><h2>Check whether it’s actually good</h2><p class="muted">Paste the PC’s specs and sale price from any store. We compare it with every live PC that has the same graphics card and estimate what its parts are worth. Nothing you paste leaves your browser.</p></div><a class="btn btn-primary" href="/check/">Check a sale price</a></section>
${telegramButton('tg-panel')}
<section class="panel" style="--acc:#3df5a7"><p class="eyebrow">${icon('chart', 13)} What a good price looks like, by graphics card</p><p class="muted small">From the new PCs we track. A sale price under the “good price” column is in the cheapest quarter for that graphics card.</p>${prices.length ? `<div class="table-wrap"><table class="games bd-track"><thead><tr><th>Graphics card</th><th>PCs</th><th>Typical price</th><th>Good price is under</th><th>Cheapest now</th></tr></thead><tbody>${prices.map(r => `<tr><td><a href="/gpu/${gpuSlug(r.g)}/">${esc(r.g)}</a></td><td class="mono">${r.n}</td><td class="mono">${money(r.mid)}</td><td class="mono t-good">${money(r.good)}</td><td class="mono">${money(r.low)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Not enough PCs listed yet.</p>'}</section>
<section class="panel" style="--acc:#a58bff"><p class="eyebrow">${icon('shield', 13)} Spotting a fake discount</p><ul class="signs-list"><li class="warn">The "was" price is often a price the PC never sold at. Compare with the typical price for its graphics card instead.</li><li class="warn">A big percentage off can still be above the typical price. Check the table above.</li></ul></section>
<section class="panel" style="--acc:#4cc9ff"><p class="eyebrow">${icon('trophy', 13)} Best deal at every budget</p><div class="grid">${perBand.map(([slug, label, d]) => `<div class="band-pick"><a class="band-h" href="/budget/${slug}/">${esc(label)} →</a>${boxingCard(d)}</div>`).join('')}</div></section>
<section class="deals is-list" aria-label="Top deals"><h2 class="pane-h">Top ${Math.min(12, ordered.length)} deals right now</h2><div class="grid" id="deal-grid">${ordered.slice(0, 12).map(boxingCard).join('')}</div><a class="btn more" href="/pcs/#all">See all ${deals.length} PCs</a></section>
${faqHtml(faq)}${schema(ordered, faq, base, title)}${panelShell()}`;
  return shell({ title, body, base, path: '/boxing-day/', description: `Boxing Day ${year} gaming PC deals in Australia: which sale prices are actually good, typical prices by graphics card, and a free price check.`, script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-list' });
}

// A PC that's no longer listed: what it was, and the closest PCs still for sale. Kept out of Google; deleted after 30 days.
export function soldDesk(s, matches, summary, base, gpuPages = new Set()) {
  const when = new Date(s.gone).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', timeZone: 'Australia/Sydney' });
  const noun = s.sec === 'laptop' ? 'laptop' : 'PC';
  const specs = [['Graphics', s.g ? `${s.g}${s.vr ? ` ${s.vr} GB` : ''}` : ''], ['Processor', s.c], ['Memory', s.ram], ['Storage', s.storage]].filter(r => r[1]);
  const facts = [`Last seen at <b>${offerPrice(s)}</b>`, s.sc != null ? `Rigwatch Score <b>${s.sc}/100</b>${s.band ? ` (${esc(s.band)})` : ''}` : '', s.med ? `typical ${esc(s.g)} ${noun} then: ${money(s.med)}` : '', s.diy ? `parts about ${money(s.diy)}` : ''].filter(Boolean);
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/pcs/">All deals</a>${gpuPages.has(s.g) && s.sec !== 'laptop' ? ` / <a href="/gpu/${gpuSlug(s.g)}/">${esc(s.g)} PCs</a>` : ''}</nav>
<article class="panel sold-file" style="--acc:#ffb547"><p class="eyebrow">${icon('clock', 13)} No longer listed · since ${esc(when)}</p><h1>${esc(s.t)}</h1><p class="muted">This ${noun} stopped appearing on eBay Australia around ${esc(when)}. It was sold, the seller ended the listing, or it no longer meets our checks. ${facts.join(' · ')}.</p>${specs.length ? `<dl class="sold-specs">${specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}</article>
<section class="deals is-list" aria-label="Closest PCs for sale"><h2 class="pane-h">${matches.length ? `Closest ${noun}s for sale right now` : `No similar ${noun}s for sale right now`}</h2>${matches.length ? `<div class="grid" id="deal-grid">${matches.map(card).join('')}</div>` : ''}<a class="btn more" href="${s.sec === 'laptop' ? '/laptops/' : gpuPages.has(s.g) ? `/gpu/${gpuSlug(s.g)}/` : '/pcs/#all'}">${s.sec === 'laptop' ? 'See all gaming laptops' : gpuPages.has(s.g) ? `See all ${esc(s.g)} PCs` : 'See all PCs'}</a></section>${panelShell()}`;
  return shell({ title: `No longer listed: ${s.t}`, body, base, path: `/deal/${s.slug}/`, noindex: true, description: `This ${noun} is no longer listed. See the closest ${noun}s for sale in Australia right now.`, script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-list' });
}

// Watch list and compare: the page is a frame, and web/shortlist.js fills it from this browser's saved lists.
export function shortlistPage(kind, base, summary = {}) {
  const watch = kind === 'watch';
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/pcs/">All deals</a></nav>
<section class="title-row"><div><p class="eyebrow">${icon(watch ? 'star' : 'compare', 13)} Saved in this browser · no account</p><h1>${watch ? 'Your watch list' : 'Compare PCs'}</h1></div><p class="muted">${watch ? 'See how the PCs you starred have moved in price, set a target price for each one, and find similar PCs if one sells.' : 'Put up to three PCs side by side. We mark the strongest value in every row and pick a winner. Share the comparison with one link.'}</p></section>
<div class="shortlist" data-shortlist="${watch ? 'watch' : 'compare'}"><noscript><p class="muted">This page needs JavaScript, because your list is saved in your browser.</p></noscript></div>${panelShell()}`;
  return shell({ title: watch ? 'Watch list' : 'Compare gaming PCs', body, base, path: watch ? '/watchlist/' : '/compare/', description: watch ? 'Track price changes on gaming PCs you are watching and set target prices. Saved in your browser, no account needed.' : 'Compare up to three Australian gaming PCs side by side: price, deal score, parts, game frame rates and weak spots.', script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-list is-shortlist' });
}

export function checkPage(base) {
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/pcs/">All deals</a></nav>
<section class="title-row"><div><p class="eyebrow">${icon('shield', 13)} Browser-only check</p><h1>Check a listing</h1></div><p class="muted">Paste a gaming PC listing and compare its price and parts with live deals on Rigwatch.</p></section>
<form class="check-form panel" id="check-form" autocomplete="off" style="--acc:#4cc9ff"><label for="check-title">Listing title or description</label><textarea id="check-title" rows="4" maxlength="600" placeholder="e.g. Ryzen 7 7800X3D RTX 5070 32GB DDR5 1TB NVMe Gaming PC"></textarea><div class="check-fields"><label>Price in AUD<input id="check-price" inputmode="decimal" type="number" min="1" step="1" required placeholder="2499"></label><label>Postage (optional)<input id="check-shipping" inputmode="decimal" type="number" min="0" step="1" placeholder="0"></label></div><div class="check-examples"><span class="muted small">Try an example:</span><button type="button" class="since-chip" data-example="Gaming PC Ryzen 7 7800X3D RTX 5070 12GB 32GB DDR5 2TB NVMe 850W Gold Windows 11" data-example-price="2899">RTX 5070 at $2,899</button><button type="button" class="since-chip" data-example="Budget Gaming PC Intel i5 12400F RTX 5060 8GB 16GB DDR4 1TB SSD WiFi" data-example-price="1499">RTX 5060 at $1,499</button><button type="button" class="since-chip" data-example="RGB Gaming Computer RTX 4060 i7 16GB 512GB Win 11" data-example-price="1999">Vague listing at $1,999</button></div><div class="check-form-foot"><p class="muted small">We never see what you paste. The check runs in your browser.</p><button class="btn btn-primary" type="submit" disabled>${icon('radar', 15)}Check this PC</button></div></form>
<section id="check-result" aria-live="polite" hidden></section>${panelShell()}
<section class="check-how" aria-label="What the check looks at">
<div class="panel" style="--acc:#3df5a7"><p class="eyebrow">${icon('chart', 13)} Price</p><h2>Is it priced fairly?</h2><p class="muted">We compare the price with every live PC that has the same graphics card, and score its gaming speed per dollar against all of them.</p></div>
<div class="panel" style="--acc:#a58bff"><p class="eyebrow">${icon('wrench', 13)} Parts</p><h2>What is actually inside?</h2><p class="muted">We read the graphics card, processor, memory, storage and power supply from the text, and flag anything the listing leaves out.</p></div>
<div class="panel" style="--acc:#ffb547"><p class="eyebrow">${icon('shield', 13)} Warning signs</p><h2>Anything suspicious?</h2><p class="muted">We look for the common signs of a risky listing, such as a price far below the parts or an unnamed power supply, and show better live deals.</p></div>
</section>`;
  return shell({ title: 'Check a gaming PC listing', body, base, path: '/check/', description: 'Check a gaming PC listing against live Australian deals. Your listing details stay in your browser.', script: '/check.js', bodyClass: 'is-check' });
}
