// The full map page: the map fills the screen, with filters floating on the left and the PCs in view on the right.
import { esc } from '../web/desk-render.js';
import { shell } from './shell.mjs';
import { panelShell } from './home-deck.mjs';

export function mapPage({ deals = [], extras = [], used = [], laptops = [], summary = {}, base }) {
  const all = [...deals, ...used, ...extras, ...laptops];
  const placed = all.filter(d => d.ll).length;
  const suburbs = new Set(all.filter(d => d.ll).map(d => d.ll.join())).size;
  const count = (sec) => all.filter(d => (d.sec || 'full') === sec).length;
  const secs = [['', 'All', all.length], ['full', 'Full specs', count('full')], ['used', 'Used & refurbished', count('used')], ['nogpu', 'No graphics card', count('nogpu')], ['vague', 'Vague specs', count('vague')], ['laptop', 'Laptops', count('laptop')]];
  const gpus = [...all.filter(d => !d.sec || d.sec === 'used' || d.sec === 'laptop').reduce((m, d) => m.set(d.g, (m.get(d.g) || 0) + 1), new Map())]
    .filter(([g]) => g && !/not stated/i.test(g)).sort((a, b) => b[1] - a[1]);
  const body = `<div class="mpg" id="mapPage">
  <div class="map-stage mpg-map" id="mpMap" aria-label="Map"></div>
  <button type="button" class="mpg-chip" id="mpFiltersBtn" aria-controls="mpSide" aria-expanded="false">Filters</button>
  <aside class="mpg-side mpg-float" id="mpSide" aria-label="Map filters">
    <header class="mpg-head"><h1>Gaming PCs and laptops for sale near you</h1><p>${placed} of ${all.length} PCs and laptops on the map, in ${suburbs} suburbs. Updated every 30 minutes.</p><button type="button" class="mpg-x" id="mpSideClose" aria-label="Close filters">×</button></header>
    <form class="mpg-go" id="mpGoForm" autocomplete="off"><label for="mpGo">Go to a suburb or postcode</label><div class="mpg-go-row"><input id="mpGo" type="search" list="mpPlaces" placeholder="e.g. Parramatta or 4000"><button type="submit">Go</button></div><datalist id="mpPlaces"></datalist>
      <button type="button" class="mpg-near" id="mpNear">Use my location</button><small id="mpGoStatus" aria-live="polite">Your location stays in your browser.</small></form>
    <fieldset class="mpg-secs"><legend>Show</legend>${secs.map(([v, label, n]) => `<button type="button" data-sec="${v}" aria-pressed="${v === '' ? 'true' : 'false'}">${esc(label)}<b>${n}</b></button>`).join('')}</fieldset>
    <label class="mpg-field">Graphics card<select id="mpGpu"><option value="">Any graphics card</option>${gpus.map(([g, n]) => `<option value="${esc(g)}">${esc(g)} (${n})</option>`).join('')}</select></label>
    <label class="mpg-field">Price up to<select id="mpMax"><option value="">Any price</option>${[1000, 1500, 2000, 2500, 3000, 4000, 6000].map(n => `<option value="${n}">$${n.toLocaleString('en-AU')}</option>`).join('')}</select></label>
    <p class="mpg-note">${all.length - placed} PCs only give a state, not a suburb: they show as a “+N” count on their state.</p>
    <p class="mpg-note"><b>Affiliate disclosure:</b> we may earn a commission when you buy through links on this site, at no extra cost to you. It never changes a score.</p>
  </aside>
  <section class="mpg-list mpg-float" id="mpList" aria-label="PCs on the map"><header><button type="button" class="mpg-grab" id="mpGrab" aria-label="Show more of the list" aria-expanded="false"></button><div><b id="mpCount">Loading the map…</b><button type="button" id="mpBack" hidden>← Everything in view</button></div><label class="sr-only" for="mpSort">Sort</label><select id="mpSort"><option value="best">Best first</option><option value="price">Lowest price</option><option value="new">Newest</option></select></header><ol id="mpRows"></ol><p class="mpg-more" id="mpMore" hidden></p></section>
</div>
<script type="module" src="/map-page.js"></script>
${panelShell()}`;
  return shell({ title: 'Map of gaming PCs and laptops for sale in Australia', body, base, path: '/map/', script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-list is-map-page',
    description: `See ${all.length} gaming PCs and laptops for sale across Australia on one map, from reliable eBay sellers. Zoom into your suburb, filter by graphics card and price, and open any PC for a full breakdown.` });
}
