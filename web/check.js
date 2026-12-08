import './desk.js'; // shared top bar: theme, menu, watch and compare counts, breakdown panel
import { parseSpecs } from './analysis/specs.mjs';
import { analyseDeal } from './analysis/analysis.mjs';
import { scamCheck } from './analysis/scam-check.mjs';
import { compactDeal } from './analysis/compact-deal.mjs';
import { breakdown, card, money, icon } from './desk-render.js';

const $ = selector => document.querySelector(selector);
const form = $('#check-form'), titleInput = $('#check-title'), priceInput = $('#check-price'), shipInput = $('#check-shipping');
const output = $('#check-result');
let dealsPromise;
const loadDeals = () => dealsPromise ||= fetch('/desk.json').then(response => {
  if (!response.ok) throw new Error('Live deal data is unavailable right now.');
  return response.json();
});

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b), mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
function esc(text) {
  return String(text ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}
function verdictFor(score, price, typical, hasGpu, gpu = 'graphics card') {
  if (!hasGpu) return { label: "Can't judge", kind: 'unknown', reason: 'We need the graphics card model to compare gaming performance and current prices.' };
  if (typical > 0 && price > typical * 1.15) return { label: 'Overpriced', kind: 'overpriced', reason: `This is more than 15% above the typical price of a ${gpu} PC on Rigwatch.` };
  if (score >= 85 && typical > 0 && price < typical) return { label: 'Great deal', kind: 'great', reason: 'It scores strongly for gaming performance per dollar and costs less than the typical price for this graphics card.' };
  if (score >= 65 && score <= 84) return { label: 'Fair price', kind: 'fair', reason: 'Its performance per dollar sits in the middle of the deals we track.' };
  if (score < 65) return { label: 'Overpriced', kind: 'overpriced', reason: 'It offers less gaming performance per dollar than most deals we track.' };
  return { label: 'Fair price', kind: 'fair', reason: typical > 0 ? `It is close to the typical price for this graphics card (${money(typical)}).` : 'There are not enough matching live deals to compare its typical price.' };
}
function makeReport({ title, price, shipping }, deals) {
  const specs = parseSpecs({ title });
  const gpu = specs.gpu?.name || null;
  const gpuDeals = gpu ? deals.filter(deal => deal.g === gpu) : [];
  const typical = median(gpuDeals.map(deal => deal.p));
  const item = { id: 'check-listing', title, price, shipping, specs, gpu, ram: specs.ram?.gb || 0, storageTb: (specs.storageTotalGB || 0) / 1000 };
  const analysis = analyseDeal(item, typical);
  const bestVpk = Math.max(1, ...deals.map(deal => deal.vpk || 0));
  const score = analysis.valuePer1k == null ? 0 : Math.max(0, Math.min(100, Math.round(analysis.valuePer1k / bestVpk * 100)));
  const scored = { ...item, score, valuePer1k: analysis.valuePer1k || 0, medianPrice: typical, flags: analysis.flags, diyEstimate: analysis.diyEstimate, priceHistory: [price] };
  const market = deals.map(deal => ({ id: deal.id, gpu: deal.g, price: deal.p, score: deal.sc, valuePer1k: deal.vpk }));
  const live = [...market, scored];
  const rank = [...live].sort((a, b) => (b.valuePer1k || 0) - (a.valuePer1k || 0)).findIndex(deal => deal.id === scored.id);
  const compact = compactDeal(scored, live, Math.max(0, rank));
  // Headline with the same deal score the breakdown and every listing on the site show.
  const shown = gpu ? (compact.rs?.[0] ?? score) : score;
  compact.sc = shown;
  const verdict = verdictFor(shown, price, typical, !!gpu, gpu);
  if (gpu) verdict.reason = verdict.reason.replace('this graphics card', gpu).replace('this graphics card', gpu).replace('the GPU price', `${gpu} price`);
  const caution = scamCheck(item, typical);
  const better = gpu ? deals.filter(deal => deal.gp >= (specs.gpu?.perf || 0) && deal.sc > shown && deal.p >= price * .85 && deal.p <= price * 1.15)
    .sort((a, b) => b.sc - a.sc || a.p - b.p).slice(0, 3) : [];
  return { specs, gpu, typical, score: shown, item: compact, verdict, caution, better, deals };
}
function understood(specs, gpu) {
  const parts = [gpu, specs.cpu?.name, specs.ram?.gb ? `${specs.ram.gb} GB${specs.ram.type ? ' ' + specs.ram.type : ''}` : null,
    specs.storageTotalGB ? `${specs.storageTotalGB >= 1000 ? +(specs.storageTotalGB / 1000).toFixed(1) + ' TB' : specs.storageTotalGB + ' GB'} SSD` : null].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'No components were recognised yet.';
}
function renderReport(report, source) {
  const { item, verdict, caution, better, deals, gpu, score, typical, specs } = report;
  const why = gpu ? verdict.reason : 'Add the graphics card model to compare this PC with current gaming deals.';
  const parts = understood(specs, gpu);
  const byId = Object.fromEntries(deals.map(deal => [deal.id, deal]));
  const cautions = caution.length ? `<ul>${caution.map(text => `<li>${esc(text)}</li>`).join('')}</ul>` : '<p>No specific listing cautions were triggered. Check that the parts and condition match the seller’s description.</p>';
  const related = better.length ? `<section class="check-better panel" style="--acc:#3df5a7"><h2>Better deals right now</h2><p>Higher score, similar price and the same or stronger graphics card.</p><div class="grid">${better.map(card).join('')}</div></section>`
    : `<section class="check-better panel" style="--acc:#3df5a7"><h2>Better deals right now</h2><p>${gpu ? 'No higher scoring deal with the same or stronger graphics card is within 15% of this price right now.' : 'Add a graphics card model to find comparable deals.'}</p></section>`;
  output.innerHTML = `<div class="check-report" data-verdict="${esc(verdict.label)}" data-score="${score}" data-title="${esc(source.title)}">
<section class="check-verdict is-${verdict.kind}"><span class="verdict-icon">${icon(verdict.kind === 'great' ? 'shield' : verdict.kind === 'overpriced' ? 'tag' : 'radar', 22)}</span><div><h2>${esc(verdict.label)}</h2><p>${esc(why)}</p></div><span class="mono">${gpu ? `Score ${score}/100` : 'Score unavailable'}</span></section>
<section class="check-understood panel" style="--acc:#4cc9ff"><h2>We found</h2><p>${esc(parts)}${parts === 'No components were recognised yet.' ? '' : ' · '}<span class="muted">${gpu ? 'Paste more of the description if parts are missing.' : 'This check needs the graphics card model. Paste more of the description if parts are missing.'}</span></p>${!gpu ? `<p class="check-parsed">Parsed parts: ${esc([specs.cpu?.name, specs.ram?.gb ? `${specs.ram.gb} GB RAM` : '', specs.storageTotalGB ? `${specs.storageTotalGB} GB storage` : ''].filter(Boolean).join(' · ') || 'none recognised')}</p>` : ''}</section>
<section class="check-cautions panel" style="--acc:#ffb547"><h2>Check this</h2>${cautions}</section>
<section class="check-breakdown panel" style="--acc:#a58bff">${breakdown(item, { byId, listingCheck: true }, { mode: 'panel', listingCheck: true })}</section>${related}
<div class="check-report-foot"><button class="btn" type="button" data-check-another>Check another</button></div><p class="sr-only" role="status" data-check-status></p></div>`;
  output.hidden = false;
  output.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}
function reportUrl(source) {
  const url = new URL('/check/', location.origin);
  url.searchParams.set('t', source.title.slice(0, 600)); url.searchParams.set('p', String(source.price));
  if (source.shipping != null && source.shipping !== '') url.searchParams.set('s', String(source.shipping));
  return url.href;
}
async function clipboard(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
async function run(source, { updateUrl = true } = {}) {
  if (!source.title.trim() || !Number.isFinite(source.price) || source.price <= 0) return;
  try {
    const deals = await loadDeals(), input = { ...source, title: source.title.trim().slice(0, 600) };
    titleInput.value = input.title; priceInput.value = input.price; shipInput.value = input.shipping;
    renderReport(makeReport(input, deals), input);
    if (updateUrl) history.replaceState(history.state, '', reportUrl(input));
  } catch (error) {
    output.innerHTML = `<section class="panel check-understood"><h2>Couldn’t load current deals</h2><p>${esc(error.message || 'Please try again.')}</p></section>`;
    output.hidden = false;
  }
}
function readForm() { return { title: titleInput.value.slice(0, 600), price: Number(priceInput.value), shipping: shipInput.value === '' ? null : Number(shipInput.value) }; }
form.addEventListener('submit', event => { event.preventDefault(); run(readForm()); });
output.addEventListener('click', async event => {
  if (event.target.closest('[data-check-another]')) { output.hidden = true; titleInput.focus(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const source = readForm(), url = reportUrl(source), report = $('.check-report', output), status = $('[data-check-status]', output);
  if (event.target.closest('[data-check-share]')) {
    if (navigator.share) { try { await navigator.share({ title: 'Rigwatch check', url }); } catch {} }
    else status.textContent = await clipboard(url) ? 'Link copied.' : url;
  }
  if (event.target.closest('[data-check-discord]')) {
    const text = `Rigwatch check: ${report.dataset.verdict} · score ${report.dataset.score} · ${report.dataset.title} ${url}`;
    status.textContent = await clipboard(text) ? 'Copied. Paste it into Discord.' : text;
  }
});
const params = new URLSearchParams(location.search), sharedTitle = params.get('t');
if (sharedTitle != null && params.has('p')) {
  titleInput.value = sharedTitle.slice(0, 600); priceInput.value = params.get('p'); shipInput.value = params.get('s') || '';
  run(readForm(), { updateUrl: false });
}
// Example listings fill the form and run the check, so first-time visitors see what a report looks like.
form.addEventListener('click', event => {
  const b = event.target.closest('[data-example]'); if (!b) return;
  titleInput.value = b.dataset.example; priceInput.value = b.dataset.examplePrice; shipInput.value = '';
  run(readForm());
});
