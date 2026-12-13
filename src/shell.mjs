export const disclosure = 'We may earn a commission from eBay links and links from affiliate feeds, at no extra cost to you. We earn nothing from plain links to store websites. Payment never changes a score.';
// Page shell shared by every page: metadata, header, footer and background.
import { esc, icon, sprite } from '../web/desk-render.js';

export const BUILD = Date.now().toString(36);
const nextCheck = refreshedAt => refreshedAt
  ? { text: 'Checked recently', sub: 'checked every 45 minutes' }
  : { text: 'Deals are checked every 45 minutes', sub: '' };

/** The top bar on every page (the home page's design). On the home page its links jump within the page. */
// The build shares the latest check time and the newest-listings ticker, so every page's top bar shows them.
const shared = { refreshedAt: null, ticker: '', telegram: '' };
export const setTopBar = ({ refreshedAt = null, ticker = '', storePhotos = false, telegram = '' } = {}) => Object.assign(shared, { refreshedAt, ticker, storePhotos, telegram });
// Deal alerts on Telegram. Hidden until config/site.json has a telegramUrl (an https://t.me/ link).
export const telegramButton = (where = '') => /^https:\/\/t\.me\/[A-Za-z0-9_]+\/?$/.test(shared.telegram || '') ? `<a class="btn tg-btn${where ? ' ' + where : ''}" href="${esc(shared.telegram)}" target="_blank" rel="noopener">Get deal alerts on Telegram</a>` : '';

export function topHeader({ refreshedAt = null, ticker = '', home = false } = {}) {
  refreshedAt ||= shared.refreshedAt; ticker ||= shared.ticker;
  const checked = refreshedAt ? new Date(refreshedAt).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Australia/Sydney' }) : 'not checked yet';
  const to = id => home ? `#${id}` : `/pcs/#${id}`;
  return `<header class="top" id="top"><div class="hdr">
  <a class="brand" href="/" aria-label="Rigwatch Deals home"><span class="brand-mark">R</span>Rigwatch <b>Deals</b></a>
  <form class="search" id="search" action="${to('all')}" role="search"><label class="sr-only" for="query">Search PCs</label>${icon('search', 16)}<input id="query" type="search" name="q" autocomplete="off" placeholder="Try 5070 under 3500 or x3d 32gb" aria-label="Search PCs"><kbd>/</kbd></form>
  <div class="status"><span class="pulse"></span><span><b>Checked ${esc(checked)}</b><small>next check within 45 minutes</small></span></div>
  <nav class="nav site-nav" id="site-nav" aria-label="Main navigation">
    <a class="btn btn-accent" href="${to('all')}">Find a PC</a><a href="/laptops/">Laptops</a><a href="${to('score')}">How we score</a><a href="/map/">Map</a><a href="/history/">History</a><a href="/check/">Check a listing</a>
    <a href="/compare/">Compare <span class="count" id="compare-count">0</span></a><a href="/watchlist/">Watch list <span class="count" id="watch-count">0</span></a>
    <button class="icon-btn" type="button" data-theme-toggle aria-label="Switch light or dark theme">${icon('moon', 15)}</button>
  </nav><button class="menu-btn icon-btn" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Menu" data-menu><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
</div>${ticker}</header>`;
}

// Every page except the map shares the home page's moving background (the map fills the screen itself).
function standardHeader({ ticker = '', fresh, motion = true }) {
  return `${motion ? '<canvas id="bg" aria-hidden="true"></canvas><div class="bg-grid" aria-hidden="true"></div><div class="bg-grain" aria-hidden="true"></div>' : ''}
${topHeader({ refreshedAt: fresh.at, ticker })}`;
}

function standardFooter() {
  return `<footer class="site-footer wrap"><div><p><b>Affiliate disclosure:</b> ${disclosure}</p><p>No accounts, cookies or trackers. We only count presses of each listing's seller button, with nothing about you. Your watch list, compare list and theme stay in your browser. Listing photos load from eBay${shared.storePhotos ? ' and Australian stores' : ''}.</p></div>
<nav aria-label="More pages"><a href="/laptops/">Laptops</a><a href="/boxing-day/">Boxing Day deals</a><a href="/cheaper-than-building/">Cheaper than building</a><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/calculators/">Calculators</a><a href="/budget/under-1000/">Under $1,000</a><a href="/budget/under-1500/">Under $1,500</a><a href="/budget/1500-2000/">$1,500–$2,000</a><a href="/budget/2000-3000/">$2,000–$3,000</a><a href="/budget/3000-4000/">$3,000–$4,000</a><a href="/gpu/rtx-5060/">RTX 5060 PCs</a><a href="/gpu/rtx-5070/">RTX 5070 PCs</a><a href="/city/">By city</a><a href="/games/">Gaming PCs by game</a><a href="/pcs-for-ai-models/">PCs for running AI models</a><a href="/guide/">Find me a PC</a><a href="/check/">Check a listing</a></nav>${telegramButton('tg-foot')}</footer>`;
}

// Google shows about 60 characters of a title; the brand goes last and is left off when it would be cut.
export function pageTitle(title) {
  const branded = `${title} | Rigwatch Deals`;
  return title.includes('Rigwatch Deals') ? title : branded.length <= 60 ? branded : title;
}

const unescapeHtml = s => s.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

// BreadcrumbList structured data built from the page's visible <nav class="crumbs">, so the two never disagree.
export function breadcrumbLd(body, base, canonical) {
  const nav = String(body || '').match(/<nav class="crumbs"[^>]*>([\s\S]*?)<\/nav>/);
  if (!nav) return '';
  const root = base.replace(/\/$/, '');
  const items = [...nav[1].matchAll(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => ({ name: unescapeHtml(m[2]), url: m[1].startsWith('http') ? m[1] : root + m[1] }));
  const tail = unescapeHtml(nav[1].replace(/^[\s\S]*<\/a>/, '')).replace(/^[\s›/]+/, '');
  if (tail) items.push({ name: tail, url: canonical });
  if (items.length < 2) return '';
  const data = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.url })) };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

export function shell({ title, body, base, path = '/', description = 'Every new prebuilt gaming PC from Australian stores on eBay, scored on what you get for the money.', script = '/site.js', refreshedAt = null, ticker = '', bodyClass = '', noindex = false, wide = false, pagination }) {
  const canonical = `${base.replace(/\/$/, '')}${path}`;
  const fullTitle = pageTitle(pagination?.number > 1 ? `${title} · Page ${pagination.number}` : title);
  const links = ['prev','next'].map(rel => pagination?.[rel] ? `<link rel="${rel}" href="${esc(base.replace(/\/$/, '') + pagination[rel])}">` : '').join('');
  const crumbsLd = breadcrumbLd(body, base, canonical);
  const fresh = { ...nextCheck(refreshedAt), at: refreshedAt };
  const home = bodyClass.split(/\s+/).includes('is-home');
  const privacy = path === '/check/' ? `<meta name="referrer" content="no-referrer"><script>{const u=new URL(location.href);for(const k of ['t','p','s'])u.searchParams.delete(k);if(u.href!==location.href)history.replaceState(history.state,'',u)}</script>` : '';
  const meta = `<!doctype html><html lang="en-AU" data-theme="dark"><head><meta charset="utf-8">${privacy}<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(fullTitle)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(canonical)}">${links}${(refreshedAt || shared.refreshedAt) ? `<meta name="rw-at" content="${esc(refreshedAt || shared.refreshedAt)}">` : ''}${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:title" content="${esc(fullTitle)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website"><meta name="theme-color" content="#06080b">${crumbsLd}
<meta name="commission-factory-verification" content="fe9a944ae32b4d1f812ba58c92c50397"><link rel="icon" href="/favicon.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="stylesheet" href="/site.css?v=${BUILD}"><script src="/clicks.js?v=${BUILD}" defer></script><script type="module" src="/live.js?v=${BUILD}"></script>
<script>try{var t=JSON.parse(localStorage.getItem('rw-theme')||'null');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}document.addEventListener('error',function(e){var i=e.target;if(i&&i.tagName==='IMG'&&i.closest('.photo,.lb-ph,.ph,.sl-photo,.mpg-ph'))i.remove()},true)</script>
</head><body class="${esc(bodyClass)}">${sprite()}<a class="skip" href="#main">Skip to deals</a>`;
  if (home) {
    return `${meta}${body}
<script type="module" src="/desk.js?v=${BUILD}"></script><script type="module" src="/deck.js?v=${BUILD}"></script></body></html>`;
  }
  const motion = !bodyClass.split(/\s+/).includes('is-map-page');
  return `${meta}<div class="scroll-progress" aria-hidden="true"><i></i></div>${standardHeader({ title, ticker, fresh, motion })}
<main id="main" class="${wide ? 'sf-main' : 'wrap'}">${body}</main>${standardFooter()}
<script type="module" src="${esc(script)}?v=${BUILD}"></script>
${motion ? `<script type="module">if (!matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(() => import('/bg-shader.js?v=${BUILD}').then(m => m.initShader(document.querySelector('#bg'))));</script>` : ''}
</body></html>`;
}
