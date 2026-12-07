// Page shell shared by every page: metadata, header, footer and background.
import { esc, icon, sprite } from '../web/desk-render.js';

const BUILD = Date.now().toString(36);
const nextCheck = refreshedAt => refreshedAt
  ? { text: 'Checked recently', sub: 'checked every 30 minutes' }
  : { text: 'Deals are checked every 30 minutes', sub: '' };

function standardHeader({ title, ticker = '', fresh }) {
  return `<div class="wallpaper" aria-hidden="true"><div class="wallpaper-fallback"></div><canvas></canvas></div><div class="atmos" aria-hidden="true"></div>
<header class="site-header"><div class="hdr">
<a class="brand" href="/" aria-label="Rigwatch Deals home"><img src="/assets/logo.svg" alt="" width="36" height="36"><span>Rigwatch <em>Deals</em></span></a>
<form class="search" id="search" action="/" role="search"><label class="sr-only" for="query">Search deals</label>${icon('radar', 16)}<input id="query" name="q" type="search" autocomplete="off" placeholder="Try 5070 under 3500 or x3d 32gb"><kbd>/</kbd></form>
<div class="fresh" data-refreshed="${esc(fresh.at || '')}"><i class="fresh-dot"></i><span><b data-fresh-text>${esc(fresh.text)}</b><small data-fresh-sub>${esc(fresh.sub)}</small></span></div>
<button class="menu-btn icon-btn" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Menu" data-menu><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
<nav id="site-nav" class="site-nav"><a class="btn btn-primary" href="/guide/">Find me a PC</a><a class="btn btn-quiet" href="/map/">Map</a><a class="btn btn-quiet" href="/check/">Check a listing</a><a class="btn btn-quiet" href="/compare/">Compare <b class="count" id="compare-count">0</b></a><a class="btn btn-quiet" href="/watchlist/">${icon('star', 14)}Watch list <b class="count amber" id="watch-count">0</b></a><button class="icon-btn" type="button" data-theme-toggle aria-label="Switch light or dark theme">${icon('clock', 16)}</button></nav>
</div>${ticker}</header>`;
}

function standardFooter() {
  return `<footer class="site-footer wrap"><div><p><b>Affiliate disclosure:</b> We may earn a commission when you buy through links on this site, at no extra cost to you. It never changes a score.</p><p>No accounts, cookies, analytics or trackers. Your watch list, compare list and theme stay in your browser. Listing photos load from eBay.</p></div>
<nav aria-label="More pages"><a href="/boxing-day/">Boxing Day deals</a><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/calculators/">Calculators</a><a href="/budget/under-1500/">Under $1,500</a><a href="/budget/1500-2000/">$1,500–$2,000</a><a href="/budget/2000-3000/">$2,000–$3,000</a><a href="/budget/3000-4000/">$3,000–$4,000</a><a href="/gpu/rtx-5060/">RTX 5060 PCs</a><a href="/gpu/rtx-5070/">RTX 5070 PCs</a><a href="/games/">Gaming PCs by game</a><a href="/pcs-for-ai-models/">PCs for running AI models</a><a href="/guide/">Find me a PC</a><a href="/check/">Check a listing</a></nav></footer>`;
}

export function shell({ title, body, base, path = '/', description = 'Every new prebuilt gaming PC from Australian stores on eBay, scored on what you get for the money.', script = '/site.js', refreshedAt = null, ticker = '', bodyClass = '' }) {
  const canonical = `${base.replace(/\/$/, '')}${path}`;
  const fresh = { ...nextCheck(refreshedAt), at: refreshedAt };
  const home = bodyClass.split(/\s+/).includes('is-home');
  const meta = `<!doctype html><html lang="en-AU" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | Rigwatch Deals</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(canonical)}">
<meta property="og:title" content="${esc(title)} | Rigwatch Deals"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website"><meta name="theme-color" content="#06080b">
<link rel="icon" href="/favicon.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="stylesheet" href="/site.css?v=${BUILD}">
<script>try{var t=JSON.parse(localStorage.getItem('rw-theme')||'null');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}</script>
</head><body class="${esc(bodyClass)}">${sprite()}<a class="skip" href="#main">Skip to deals</a>`;
  if (home) {
    return `${meta}${body}
<script src="/vendor/gsap.min.js"></script><script src="/vendor/ScrollTrigger.min.js"></script><script src="/vendor/lenis.min.js"></script>
<script type="module" src="/desk.js?v=${BUILD}"></script><script type="module" src="/deck.js?v=${BUILD}"></script></body></html>`;
  }
  return `${meta}<div class="scroll-progress" aria-hidden="true"><i></i></div>${standardHeader({ title, ticker, fresh })}
<main id="main" class="wrap">${body}</main>${standardFooter()}
<script type="module" src="${esc(script)}?v=${BUILD}"></script>
<script type="module">import {createWallpaper} from '/wallpaper.js';if(!matchMedia('(prefers-reduced-motion: reduce)').matches)createWallpaper(document.querySelector('.wallpaper'))('aurora',42);</script>
</body></html>`;
}
