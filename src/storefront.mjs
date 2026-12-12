// Store-style home page: a rotating banner, big category tiles, a store carousel, product shelves,
// a trust strip, tools and a range explorer. Built from the same live data as the deal desk.
import { esc, money, icon, gpuColour, dealHref, hasListingPhoto, sellerChannel, sellerButton, sellerLinkAttrs, baseBuildNote } from '../web/desk-render.js';
import { shell, telegramButton } from './shell.mjs';
import { panelShell } from './home-deck.mjs';
import { GAME_REQS } from '../web/game-reqs.js';
import { gameSlug } from './game-pages.mjs';

const BAND = { Excellent: '#3df5a7', Good: '#4cc9ff', Fair: '#ffb547', Skip: '#6d7d90' };
const score = d => d.rs?.[0] ?? d.sc ?? 0;
const band = d => d.rs?.[1] || (score(d) >= 85 ? 'Excellent' : score(d) >= 70 ? 'Good' : score(d) >= 55 ? 'Fair' : 'Skip');
const bandC = d => BAND[band(d)] || BAND.Skip;
const byBest = (a, b) => score(b) - score(a) || a.p - b.p;
const best = list => [...list].sort(byBest)[0];
export const storeSlug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const gpuSlug = g => encodeURIComponent(g.toLowerCase().replaceAll(' ', '-'));
const usable = hasListingPhoto;
const shot = (d, eager = false) => usable(d)
  ? `<img src="${esc(d.img)}" alt="${esc(d.t)}" width="500" height="340" loading="lazy" ${eager ? 'fetchpriority="high"' : ''} decoding="async" referrerpolicy="no-referrer">`
  : `<img src="/assets/no-photo-${d?.sec === 'laptop' ? 'laptop' : 'desktop'}.webp" alt="" loading="lazy" decoding="async">`;
// Lowest price among scored listings (PCs without a graphics card or with vague specs would make "from" look cheaper than any gaming PC).
const minPrice = list => { const l = list.filter(d => d.sec !== 'nogpu' && d.sec !== 'vague'); return l.length ? money(Math.min(...l.map(d => d.p))) : ''; };
const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-AU')} ${n === 1 ? one : many}`;
const ring = (s, colour, cls = '') => `<span class="sf-ring ${cls}" style="--s:${s};--rc:${colour}" aria-label="Rigwatch Score ${s} out of 100"><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="bg" cx="22" cy="22" r="19"/><circle class="fg" cx="22" cy="22" r="19" pathLength="100"/></svg><b>${s}</b></span>`;
const specLine = d => [d.g + (d.vr ? ` ${d.vr} GB` : ''), d.c, d.ram].filter(Boolean).map(esc).join(' · ');
// Pick the best item from a list without reusing a photo already on the page.
function distinct(used) {
  return list => { const d = [...list].sort(byBest).find(x => !used.has(x.img) && usable(x)) || best(list); if (d?.img) used.add(d.img); return d; };
}

const ICON_PC = '<svg class="ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2"/><circle cx="12" cy="16" r="2.4"/><path d="M9 6.5h6M9 9.5h6"/></svg>';
const ICON_LAPTOP = '<svg class="ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4.5" width="16" height="11" rx="1.5"/><path d="M2 19.5h20l-1.6-3.5H3.6z"/></svg>';
const ICON_PLANE = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.5 3.5 2.8 10.7c-.9.4-.9 1.6 0 1.9l4.7 1.6 1.8 5.6c.2.7 1.1.9 1.6.4l2.7-2.6 4.8 3.5c.6.4 1.4.1 1.6-.6L22.9 4.8c.2-.9-.6-1.6-1.4-1.3Z"/><path d="m7.6 14.2 10.1-7.3-7.8 8.6"/></svg>';
const arrows = label => `<div class="sf-arrows"><button type="button" class="sf-arrow" data-rail-prev aria-label="Previous ${label}">${'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>'}</button><button type="button" class="sf-arrow" data-rail-next aria-label="Next ${label}">${'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>'}</button></div>`;
const head = (kick, title, sub = '', id = '') => `<header class="sf-head sf-rv"${id ? ` id="${id}"` : ''}><p class="sf-kick">${kick}</p><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</header>`;
// Only stores with listings on the site appear. Stores we can't list yet are never shown or promised.

// ---------- banner ----------
function heroSlides({ deals, stores, pcsTotal, at, photos: usedPhotos }) {
  const pick = distinct(usedPhotos);
  const month = new Date(at || Date.now()), m = month.getUTCMonth(), day = month.getUTCDate();
  const boxing = m === 11 || (m === 0 && day <= 7);
  const top = pick(deals);
  const saver = [...deals].filter(d => d.med && d.med - d.p >= 100 && d.p >= d.med * 0.6 && score(d) >= 70 && d.id !== top?.id).sort((a, b) => (b.med - b.p) - (a.med - a.p))[0];
  const ai = deals.filter(d => (d.vr || 0) >= 16), aiPick = pick(ai);
  const vramRows = [[8, 'Up to 8 GB'], [12, '10 to 12 GB'], [16, '16 GB'], [20, '20 GB and up']].map(([v, label], k, arr) => {
    const n = deals.filter(d => { const x = d.vr || 0; return k === 0 ? x > 0 && x <= 8 : k === 3 ? x >= 20 : x > arr[k - 1][0] && x <= v; }).length;
    return [label, n, v >= 16];
  });
  const vramMax = Math.max(1, ...vramRows.map(r => r[1]));
  const slides = [];

  if (saver) {
    if (saver.img) usedPhotos.add(saver.img);
    const gap = saver.med - saver.p, typicalPct = Math.min(96, Math.max(30, saver.p / saver.med * 100));
    slides.push({ key: boxing ? 'Boxing Day' : 'Price check', c: '#ffb547', html: `
      <div class="sf-copy">
        <p class="sf-kick">${boxing ? 'Boxing Day · 26 December' : 'Price check'}</p>
        <h2 class="sf-title">Is that ${boxing ? 'sale ' : ''}price <em>actually good?</em></h2>
        <p class="sf-lede">Paste any gaming PC listing and its price. We compare it with today's prices for the same parts, right in your browser.</p>
        <div class="sf-ctas"><a class="btn btn-accent sf-cta" href="/check/">Check a price</a><a class="btn sf-cta-2" href="/boxing-day/">${boxing ? 'Boxing Day best buys' : 'Best-value PCs'}</a></div>
        <ul class="sf-facts"><li><b>${pcsTotal.toLocaleString('en-AU')}</b> PCs tracked today</li><li><b>Free</b> no sign-up</li><li>Nothing leaves your browser</li></ul>
      </div>
      <div class="sf-visual" data-tilt>
        <a class="sf-check" href="${dealHref(saver)}" data-open="${esc(saver.slug)}">
          <div class="sf-check-shot">${shot(saver, true)}${ring(score(saver), bandC(saver))}<span class="sf-check-tag">${esc(saver.g)}</span></div>
          <div class="sf-check-body">
            <p class="sf-check-title">${esc(saver.t)}</p>
            <div class="sf-check-row"><span>Typical for this spec</span><b>${money(saver.med)}</b></div>
            <div class="sf-check-row is-now"><span>Listed today</span><b>${money(saver.p)}</b></div>
            <div class="sf-check-bar" aria-hidden="true"><i style="--w:${typicalPct.toFixed(1)}%"></i><em></em></div>
            <div class="sf-check-save"><span>Under typical by</span><b data-count-to="${Math.round(gap)}" data-prefix="$">${money(gap)}</b></div>
          </div>
        </a>
      </div>` });
  }

  if (top) {
    const s = score(top), c = gpuColour(top.g);
    slides.push({ key: "Today's best", c, html: `
      <div class="sf-copy">
        <p class="sf-kick">Today's best deal · Rigwatch Score ${s}</p>
        <h2 class="sf-title">${esc(top.g)} gaming PC <em>for ${money(top.p)}</em></h2>
        <p class="sf-lede">${esc(top.rs?.[6] || 'The highest-scoring gaming PC for sale in Australia right now.')}</p>
        <div class="sf-ctas"><a class="btn btn-accent sf-cta" href="${dealHref(top)}" data-open="${esc(top.slug)}">See the full breakdown</a><a class="btn sf-cta-2" href="/pcs/#all">All ${plural(pcsTotal, 'PC')}</a></div>
        <ul class="sf-facts">${[top.c, top.ram, top.storage].filter(Boolean).slice(0, 3).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      </div>
      <div class="sf-visual" data-tilt>
        <a class="sf-feature" href="${dealHref(top)}" data-open="${esc(top.slug)}" style="--gc:${c}">
          <div class="sf-feature-shot">${shot(top)}</div>
          <div class="sf-dial" style="--s:${s};--rc:${bandC(top)}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="bg" cx="60" cy="60" r="52"/><circle class="fg" cx="60" cy="60" r="52" pathLength="100"/></svg><b data-count-to="${s}">${s}</b><small>${esc(band(top))}</small></div>
          <span class="sf-float f1">${icon('gpu', 13)}${esc(top.g)}</span><span class="sf-float f2">${icon('tag', 13)}${top.med && top.med > top.p ? `${money(top.med - top.p)} under typical` : esc(top.seller || 'eBay seller')}</span>
        </a>
      </div>` });
  }

  const liveStores = stores.filter(s => s.live);
  if (liveStores.length) {
    slides.push({ key: 'Stores', c: '#4cc9ff', html: `
      <div class="sf-copy">
        <p class="sf-kick">${plural(liveStores.length, 'source')} · checked every 45 minutes</p>
        <h2 class="sf-title">Every eBay seller. <em>One score.</em></h2>
        <p class="sf-lede">Gaming PCs from independent eBay sellers and Australian PC stores like ${esc(liveStores.filter(s => s.name !== 'eBay').map(s => s.name).slice(0, 3).join(', '))}, all scored the same way.</p>
        <div class="sf-ctas"><a class="btn btn-accent sf-cta" href="#stores">Shop by store</a><a class="btn sf-cta-2" href="/pcs/#score">How the score works</a></div>
        <ul class="sf-facts">${liveStores.slice(0, 3).map(s => `<li><b>${(s.pcsN + s.lapsN).toLocaleString('en-AU')}</b> ${esc(s.name)}</li>`).join('')}</ul>
      </div>
      <div class="sf-visual">
        <div class="sf-sources">${liveStores.slice(0, 4).map((s, k) => `<a class="sf-source" href="${s.pcs.length ? s.pcsHref : s.lapsHref}" style="--k:${k};--c:${s.c}">${shot(pick([...s.pcs, ...s.laps]))}<span><b>${esc(s.name)}</b><small>${plural(s.pcsN + s.lapsN, 'listing')}</small></span></a>`).join('')}</div>
      </div>` });
  }

  if (ai.length >= 5 && aiPick) {
    slides.push({ key: 'AI models', c: '#a58bff', html: `
      <div class="sf-copy">
        <p class="sf-kick">${plural(ai.length, 'PC')} with 16 GB or more graphics memory</p>
        <h2 class="sf-title">PCs for running <em>AI models</em> at home</h2>
        <p class="sf-lede">Graphics memory decides which AI models fit on a PC. We show it on every listing and score every PC on the same scale.</p>
        <div class="sf-ctas"><a class="btn btn-accent sf-cta" href="/pcs-for-ai-models/">PCs for running AI models</a><a class="btn sf-cta-2" href="${dealHref(aiPick)}" data-open="${esc(aiPick.slug)}">Best one today</a></div>
        <ul class="sf-facts"><li><b>${ai.length}</b> with 16 GB+</li><li><b>${deals.filter(d => (d.vr || 0) >= 24).length}</b> with 24 GB+</li></ul>
      </div>
      <div class="sf-visual">
        <div class="sf-vram"><p class="sf-vram-h">Graphics memory in today's ${plural(deals.length, 'PC')}</p>${vramRows.map(([label, n, hi], k) => `<div class="sf-vram-row${hi ? ' hi' : ''}" style="--k:${k}"><span>${label}</span><i><b style="--w:${(n / vramMax * 100).toFixed(1)}%"></b></i><em data-count-to="${n}">${n}</em></div>`).join('')}
          <a class="sf-vram-pick" href="${dealHref(aiPick)}" data-open="${esc(aiPick.slug)}">${shot(aiPick)}<span><small>Best 16 GB+ PC today</small><b>${esc(aiPick.g)}${aiPick.vr ? ` ${aiPick.vr} GB` : ''} · ${money(aiPick.p)}</b></span>${ring(score(aiPick), bandC(aiPick))}</a>
        </div>
      </div>` });
  }
  return slides;
}

function hero(slides) {
  return `<section class="sf-hero" data-hero aria-roledescription="carousel" aria-label="Featured deals">
  <div class="sf-slides">${slides.map((s, k) => `<article class="sf-slide${k === 0 ? ' is-on' : ''}" data-slide id="slide-${k}" style="--c:${s.c}" role="tabpanel" aria-roledescription="slide" aria-label="${k + 1} of ${slides.length}: ${esc(s.key)}"${k ? ' aria-hidden="true"' : ''}>
    <div class="sf-aurora" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="wrap sf-slide-in">${s.html}</div>
  </article>`).join('')}</div>
  <div class="wrap sf-hero-nav"><div class="sf-tabs" role="tablist" aria-label="Featured">${slides.map((s, k) => `<button type="button" role="tab" data-go="${k}" aria-controls="slide-${k}" aria-selected="${k === 0}" style="--c:${s.c}"><span>${String(k + 1).padStart(2, '0')}</span><b>${esc(s.key)}</b><i><em></em></i></button>`).join('')}</div>
  <div class="sf-hero-ctrl"><button type="button" class="sf-arrow" data-hero-prev aria-label="Previous">${'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>'}</button><button type="button" class="sf-arrow" data-hero-pause aria-label="Pause the banner" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect class="p1" x="6" y="5" width="4" height="14" rx="1"/><rect class="p2" x="14" y="5" width="4" height="14" rx="1"/><path class="pl" d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.7l-10-6.6A1 1 0 0 0 8 5.5Z"/></svg></button><button type="button" class="sf-arrow" data-hero-next aria-label="Next">${'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>'}</button></div></div>
</section>`;
}

// ---------- category tiles ----------
// Each tile's count is the full number its page tracks (lower-rated sellers included), so it matches that page.
function doors({ deals, used, laptops, pick, pcsTotal, usedTotal }) {
  const under = [...deals, ...used].filter(d => d.p < 1500);
  const list = [
    ['Gaming PCs', 'New prebuilts, best first', deals, '/pcs/#all', '#3df5a7', pcsTotal],
    ['Gaming laptops', 'Scored against the same graphics chip', laptops, '/laptops/', '#4cc9ff', laptops.length],
    ['Used & refurbished', 'Cheaper, with extra checks', used, '/pcs/?sec=used#all', '#ffb547', usedTotal],
    ['Under $1,500', 'The best value at a budget price', under, '/budget/under-1500/', '#a58bff', under.length],
  ].filter(([, , l]) => l.length);
  return `<section class="wrap sf-doors" aria-label="Shop by type">${list.map(([name, sub, l, href, c, n], k) => {
    const d = pick(l), tag = k === 0 ? `Top score ${score(best(l))}` : `From ${minPrice(l)}`;
    return `<a class="sf-door sf-rv" href="${href}" style="--c:${c};--i:${k}">
      ${shot(d)}<span class="sf-ribbon">${tag}</span>
      <span class="sf-door-label"><small>${plural(n, 'listing')}</small><b>${name}</b><em>${sub}</em></span><span class="sf-door-go" aria-hidden="true">${'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'}</span>
    </a>`;
  }).join('')}</section>`;
}

// ---------- stores ----------
function storeCards(stores, pick) {
  const live = stores.filter(s => s.live).map((s, k) => {
    const photos = [];
    const p1 = s.pcs.length ? pick(s.pcs) : null, p2 = s.laps.length ? pick(s.laps) : null;
    for (const d of [p1, p2, s.pcs.length > 1 ? pick(s.pcs) : null, s.laps.length > 1 ? pick(s.laps) : null]) if (d && photos.length < 3 && !photos.includes(d)) photos.push(d);
    const top = best([...s.pcs, ...s.laps]);
    const btn = (kind, list, n, href) => n
      ? `<a class="sf-sbtn" href="${href}">${kind === 'PCs' ? ICON_PC : ICON_LAPTOP}<span><b>${kind}</b><small>${n.toLocaleString('en-AU')}${list.length ? ` · ${minPrice(list)}+` : ''}</small></span></a>`
      : `<span class="sf-sbtn is-off">${kind === 'PCs' ? ICON_PC : ICON_LAPTOP}<span><b>${kind}</b><small>None today</small></span></span>`;
    return `<article class="sf-store" style="--c:${s.c};--i:${k}">
      <div class="sf-store-top n${photos.length}">${photos.map(d => shot(d)).join('')}<span class="sf-chan">${esc(s.channel)}</span><h3 class="sf-word">${esc(s.name)}</h3></div>
      <div class="sf-store-body">
        <ul class="sf-ticks"><li>${icon('check', 14)}${esc(s.line)}</li>${top ? `<li>${icon('trophy', 14)}Best score today: <b>${score(top)}</b></li>` : ''}</ul>
        <div class="sf-sbtns">${btn('PCs', s.pcs, s.pcsN, s.pcsHref)}${btn('Laptops', s.laps, s.lapsN, s.lapsHref)}</div>
      </div>
    </article>`;
  });
  return live.join('');
}

// One long bar under the store cards: every source in one list, with each source's share of today's listings.
function combinedBar(stores, pcs, laps, pcsTotal) {
  const mix = stores.filter(s => s.pcsN + s.lapsN).map(s => ({ ...s, n: s.pcsN + s.lapsN }));
  const total = mix.reduce((t, s) => t + s.n, 0) || 1;
  const names = mix.map(s => s.name === 'eBay' ? 'eBay sellers' : s.name);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] || 'every source';
  const btn = (kind, n, from, href) => `<a class="sf-sbtn" href="${href}">${kind === 'PCs' ? ICON_PC : ICON_LAPTOP}<span><b>All ${kind === 'PCs' ? 'PCs' : 'laptops'}</b><small>${n} · ${from}+</small></span></a>`;
  return `<div class="sf-all sf-rv" style="--c:#3df5a7">
    <div class="sf-all-copy"><p class="sf-kick">Every seller, combined</p><h3>${plural(pcsTotal, 'PC')} and ${plural(laps.length, 'laptop')}, <span class="dim">one list.</span></h3><p>${esc(list)} side by side, ranked by the same score. Filter by store any time. Lower-rated sellers stay hidden until you choose to see them.</p></div>
    <div class="sf-all-mix" aria-label="Where today's listings come from"><div class="sf-all-bar" aria-hidden="true">${mix.map((s, k) => `<i style="--w:${(s.n / total * 100).toFixed(2)}%;--c:${s.c};--k:${k}"></i>`).join('')}</div>
      <ul>${mix.map(s => `<li style="--c:${s.c}"><i></i>${esc(s.name === 'eBay' ? 'eBay sellers' : s.name)} <b>${s.n.toLocaleString('en-AU')}</b></li>`).join('')}</ul></div>
    <div class="sf-sbtns sf-all-btns">${btn('PCs', pcsTotal.toLocaleString('en-AU'), minPrice(pcs), '/pcs/#all')}${btn('Laptops', laps.length, minPrice(laps), '/laptops/')}</div>
  </div>`;
}

// ---------- product shelf ----------
function prodCard(d, label = '') {
  const s = score(d), gap = d.med ? d.med - d.p : 0, gc = gpuColour(d.g);
  return `<article class="sf-prod" style="--gc:${gc};--bc:${bandC(d)}">
    <a class="sf-prod-shot" href="${dealHref(d)}" data-open="${esc(d.slug)}" tabindex="-1" aria-hidden="true">${shot(d)}${ring(s, bandC(d))}${label ? `<span class="sf-prod-label">${esc(label)}</span>` : ''}${d.known ? `<span class="sf-prod-src">${icon('store', 11)}${esc(sellerChannel(d))}</span>` : ''}</a>
    <div class="sf-prod-body">
      <p class="sf-prod-spec"><i style="background:${gc}"></i>${specLine(d)}</p>
      <h3><a href="${dealHref(d)}" data-open="${esc(d.slug)}">${esc(d.t)}</a></h3>
      <div class="sf-prod-price"><b>${money(d.p)}</b>${d.cond ? `<span class="sf-cond">${esc(d.cond)}</span>` : ''}</div>
      <p class="sf-prod-save ${gap >= 25 ? 'good' : gap <= -25 ? 'bad' : ''}">${gap >= 25 ? `${money(gap)} under typical (${money(d.med)})` : gap <= -25 ? `${money(-gap)} over typical (${money(d.med)})` : d.med ? 'About the typical price' : esc(band(d))}</p>
      ${baseBuildNote(d)}<div class="sf-prod-foot"><a class="sf-go" href="${dealHref(d)}" data-open="${esc(d.slug)}">Full breakdown<span aria-hidden="true">→</span></a>${d.url ? `<a class="sf-out" href="${esc(d.url)}" target="_blank" ${sellerLinkAttrs(d)} aria-label="${esc(sellerButton(d))}">${icon('out', 15)}</a>` : ''}</div>
    </div>
  </article>`;
}

function shelves({ deals, used, laptops }) {
  const taken = new Set();
  const take = list => { const d = [...list].filter(x => !taken.has(x.id)).sort(byBest)[0]; if (d) taken.add(d.id); return d; };
  const budget = [['Under $1,500', 0, 1500], ['$1,500 to $2,000', 1500, 2000], ['$2,000 to $3,000', 2000, 3000], ['$3,000 to $4,000', 3000, 4000], ['Over $4,000', 4000, Infinity]]
    .map(([label, lo, hi]) => [label, take(deals.filter(d => d.p >= lo && d.p < hi))]).filter(([, d]) => d);
  const savings = [...deals].filter(d => d.med && score(d) >= 60).sort((a, b) => (b.med - b.p) - (a.med - a.p)).slice(0, 10);
  const speed = [...deals].sort((a, b) => (+b.vpk || 0) - (+a.vpk || 0)).slice(0, 10);
  const laps = [...laptops].sort(byBest).slice(0, 10), usd = [...used].sort(byBest).slice(0, 10);
  const tabs = [
    ['budget', 'Best for your budget', budget.map(([l, d]) => prodCard(d, l)), '/pcs/#all'],
    ['savings', 'Biggest savings', savings.map(d => prodCard(d)), '/pcs/?sort=under#all'],
    ['speed', 'Most speed per dollar', speed.map(d => prodCard(d)), '/pcs/#board'],
    ['laptops', 'Gaming laptops', laps.map(d => prodCard(d)), '/laptops/'],
    ['used', 'Used & refurbished', usd.map(d => prodCard(d)), '/pcs/?sec=used#all'],
  ].filter(t => t[2].length);
  return `<div class="sf-shelf-tabs sf-rv" role="tablist" aria-label="Deal shelves">${tabs.map(([k, label], n) => `<button type="button" role="tab" id="tab-${k}" aria-controls="shelf-${k}" aria-selected="${n === 0}" data-shelf="${k}">${label}</button>`).join('')}<span class="sf-tab-ink" aria-hidden="true"></span></div>
  ${tabs.map(([k, label, cards, more], n) => `<div class="sf-shelf" id="shelf-${k}" role="tabpanel" aria-labelledby="tab-${k}"${n ? ' hidden' : ''} data-rail-wrap>
    <div class="sf-rail" data-rail>${cards.join('')}<a class="sf-more-card" href="${more}"><b>See more</b><small>${esc(label)}</small><span aria-hidden="true">→</span></a></div>${arrows(label)}
  </div>`).join('')}`;
}

// ---------- trust strip ----------
function trust(total, gpus) {
  const items = [
    [total, '', 'PCs and laptops scored today'],
    [45, ' min', 'between checks, all day'],
    [98, '%+', 'positive feedback needed, or a seller is hidden'],
    [gpus, '', 'graphics cards tracked, each with its own typical price'],
    [0, '', 'paid placements. No store can buy a better score'],
  ];
  return `<section class="sf-trust" aria-label="Why Rigwatch"><div class="wrap">${head('Independent · Australian · no sign-up', 'Why people check Rigwatch <span class="dim">before they buy.</span>')}
  <div class="sf-medals">${items.map(([n, suf, label], k) => `<div class="sf-medal sf-rv" style="--i:${k}"><div class="sf-medal-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" pathLength="100"/></svg><b><span data-count-to="${n}">${n}</span>${suf}</b></div><p>${label}</p></div>`).join('')}</div></div></section>`;
}

// ---------- tools ----------
function tools(topScore) {
  return `<div class="sf-tools">
    <a class="sf-tool sf-rv" href="/guide/" style="--c:#3df5a7;--i:0"><div class="sf-tool-viz v-guide" aria-hidden="true"><span style="--k:0">Up to $2,500</span><span style="--k:1">1440p</span><span style="--k:2">144 Hz</span><span style="--k:3">Shooters</span><b style="--k:4">3 picks, with downsides</b></div><h3>Find me a PC</h3><p>Pick a budget, your screen and the games you play. Get three picks, each with its honest downsides.</p><span class="sf-tool-go">Start<span aria-hidden="true">→</span></span></a>
    <a class="sf-tool sf-rv" href="/check/" style="--c:#ffb547;--i:1"><div class="sf-tool-viz v-check" aria-hidden="true"><div class="v-listing"><i></i><span><em></em><em></em></span></div>${ring(Math.min(99, topScore), '#ffb547', 'v-ring')}<b>$240 under typical</b></div><h3>Check a listing</h3><p>Paste any gaming PC listing and its price. We compare the price and parts with today's live deals.</p><span class="sf-tool-go">Check a price<span aria-hidden="true">→</span></span></a>
    <a class="sf-tool sf-rv" href="/compare/" style="--c:#4cc9ff;--i:2"><div class="sf-tool-viz v-compare" aria-hidden="true">${[['Graphics', 82, 64], ['Processor', 70, 76], ['Memory', 60, 60], ['Value', 88, 58]].map(([l, a, b], k) => `<div style="--k:${k}"><span>${l}</span><i><b style="--w:${a}%"></b></i><i class="b"><b style="--w:${b}%"></b></i></div>`).join('')}</div><h3>Compare PCs</h3><p>Put up to three PCs side by side and see which parts you are really paying for.</p><span class="sf-tool-go">Compare<span aria-hidden="true">→</span></span></a>
  </div>`;
}

// ---------- range ----------
function range({ deals, used, summary, cities, unders }) {
  const tiers = Object.entries(summary.tiers || {}).sort((a, b) => b[1] - a[1]).slice(0, 15);
  const chip = (href, label, n, dot = '') => `<a class="sf-chip" href="${href}">${dot ? `<i style="background:${dot}"></i>` : ''}<span>${esc(label)}</span>${n != null ? `<em>${n}</em>` : ''}</a>`;
  const budgets = [['/budget/under-1000/', 'Under $1,000', 0, 1000], ['/budget/under-1500/', 'Under $1,500', 0, 1500], ['/budget/1500-2000/', '$1,500 to $2,000', 1500, 2000], ['/budget/2000-3000/', '$2,000 to $3,000', 2000, 3000], ['/budget/3000-4000/', '$3,000 to $4,000', 3000, 4000], ['/budget/4000-plus/', 'Over $4,000', 4000, Infinity]]
    .filter(([href]) => !href.includes('under-') || unders.includes(+href.match(/under-(\d+)/)[1]))
    .map(([href, label, lo, hi]) => chip(href, label, deals.filter(d => d.p >= lo && d.p < hi).length));
  const panels = [
    ['gpu', 'Graphics card', tiers.map(([g, n]) => chip(`/gpu/${gpuSlug(g)}/`, g, n, gpuColour(g))).join('')],
    ['game', 'Game', GAME_REQS.map(g => chip(`/games/${gameSlug(g.name)}/`, g.name)).join('')],
    ['budget', 'Budget', budgets.join('')],
    ['city', 'City', cities.map(c => chip(`/city/${c.slug}/`, c.name.replace(/^the /, ''), c.fresh.length + c.used.length)).join('') + chip('/map/', 'Deal map')],
  ].filter(p => p[2]);
  return `<div class="sf-range-tabs sf-rv" role="tablist" aria-label="Browse by">${panels.map(([k, label], n) => `<button type="button" role="tab" id="rtab-${k}" aria-controls="range-${k}" aria-selected="${n === 0}" data-range="${k}">${label}</button>`).join('')}</div>
  ${panels.map(([k, , html], n) => `<div class="sf-range" id="range-${k}" role="tabpanel" aria-labelledby="rtab-${k}"${n ? ' hidden' : ''}>${html}</div>`).join('')}`;
}

/** The store-style home page. `stores` lists live store names found in the data (official eBay shops). */
export function storefrontPage({ deals, used, laptops, extras = [], lowRated = [], summary, base, path = '/', cities = [], unders = [], noindex = false }) {
  const usedPhotos = new Set(), pick = distinct(usedPhotos);
  const desktops = [...deals, ...used], allPcs = [...desktops, ...extras];
  // Counts are everything tracked, as on the PC catalog ("N total listings tracked"): lower-rated sellers are
  // counted even though their listings stay hidden until a visitor chooses to see them. Photos and prices come
  // only from listings shown by default.
  const pcsTotal = allPcs.length + lowRated.length, usedTotal = used.length + lowRated.filter(d => d.sec === 'used').length;
  const storeNames = [...new Set([...allPcs, ...laptops].filter(d => d.known && d.seller).map(d => d.seller))].sort();
  const colours = ['#3df5a7', '#a58bff', '#ffb547', '#ff5d73', '#2dd4bf'];
  const ebayPcs = allPcs.filter(d => !d.known), ebayLaps = laptops.filter(d => !d.known);
  const stores = [
    { name: 'eBay', live: true, c: '#4cc9ff', channel: 'eBay marketplace', line: 'Independent sellers, 98%+ feedback shown first', pcs: ebayPcs, laps: ebayLaps,
      pcsN: ebayPcs.length + lowRated.filter(d => !d.known).length, lapsN: ebayLaps.length, pcsHref: '/pcs/?src=ebay#all', lapsHref: '/laptops/?src=ebay' },
    ...storeNames.map((name, k) => {
      const pcs = allPcs.filter(d => d.known && d.seller === name), laps = laptops.filter(d => d.known && d.seller === name);
      const channels = new Set([...pcs, ...laps].flatMap(d => [d.channel || 'ebay', d.also?.channel]));
      const channel = channels.has('web') ? (channels.has('ebay') ? 'Website and eBay shop' : 'Store website') : 'Official eBay shop';
      const slug = (pcs[0] || laps[0]).storeSlug || storeSlug(name);
      return { name, live: true, c: colours[k % colours.length], channel, line: `Straight from ${name}`, pcs, laps, pcsN: pcs.length, lapsN: laps.length,
        pcsHref: `/store/${slug}/`, lapsHref: `/store/${slug}/laptops/` };
    }),
  ];
  const all = pcsTotal + laptops.length;
  const slides = heroSlides({ deals, stores, pcsTotal, at: summary.refreshedAt, photos: usedPhotos });
  const body = `<script>document.documentElement.dataset.sf='1'</script><h1 class="sr-only">Australian gaming PC deals on eBay, scored</h1>
${hero(slides)}
${doors({ deals, used, laptops, pick, pcsTotal, usedTotal })}
<section class="wrap sf-sec" aria-labelledby="stores-h">${head(plural(stores.length, 'source'), 'Shop by seller. <span class="dim">Same score everywhere.</span>', 'Most listings are sold on eBay Australia, by independent sellers or by stores through their official eBay shops. A few stores’ own websites are included where their terms allow it. Every PC and laptop gets the same 100-point score.', 'stores')}
  <div class="sf-rail-wrap" data-rail-wrap><div class="sf-rail sf-stores" data-rail>${storeCards(stores, pick)}</div>${arrows('stores')}</div>
  ${combinedBar(stores, allPcs, laptops, pcsTotal)}
  <p class="sf-store-note sf-rv">Run an Australian PC store? If you sell on eBay, your PCs may already be here. Listing your own website is free with your OK. <a href="/about/#stores">How stores join</a></p>
</section>
<section class="wrap sf-sec" aria-label="Today's deals">${head('Updated every 45 minutes', 'Ready to buy <span class="dim">today.</span>')}${shelves({ deals, used, laptops })}</section>
${trust(all, Object.keys(summary.tiers || {}).length)}
<section class="wrap sf-sec" aria-label="Tools">${head('Free tools', 'Do the homework <span class="dim">in a minute.</span>')}${tools(score(best(deals) || {}))}
  ${telegramButton() ? `<div class="sf-alerts sf-rv"><span class="sf-alerts-ico">${ICON_PLANE}</span><div><b>Get the best new deals on Telegram</b><small>Up to three new top deals a day, plus a best-value pick each evening. No account needed to read.</small></div>${telegramButton('sf-alerts-btn')}</div>` : ''}
</section>
<section class="wrap sf-sec sf-range-sec" aria-label="Browse the range">${head('Explore the range', 'Find it <span class="dim">your way.</span>')}${range({ deals, used, summary, cities, unders })}</section>
${panelShell()}`;
  return shell({ title: 'Australian gaming PC deals on eBay, scored', body, base, path, noindex, wide: true,
    description: 'Gaming PCs and laptops on eBay Australia, from independent sellers and official store shops, scored out of 100 on value and checked every 45 minutes.',
    script: '/storefront.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-list is-store' });
}
