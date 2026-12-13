import { catalogPages } from './catalog-pages.mjs';
import { catalogOrder } from '../web/catalog.js';
import { GAME_REQS, gameCheck, pcFromDeal } from '../web/game-reqs.js';
import { offerPrice, card, esc, money } from '../web/desk-render.js';
import { shell } from './shell.mjs';
import { catalogSection, panelShell } from './home-deck.mjs';

export const gameSlug = name => name.toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

const monthOf = iso => new Date(iso || Date.now()).toLocaleDateString('en-AU', { month: 'long', year: 'numeric', timeZone: 'Australia/Sydney' });
const reqs = game => `<dl class="game-req-list"><div><dt>Minimum</dt><dd>${esc(game.min.gpuText)} graphics · ${esc(game.min.cpuText)} processor · ${game.min.ram} GB RAM</dd></div>${game.rec ? `<div><dt>Recommended</dt><dd>${esc(game.rec.gpuText)} graphics · ${esc(game.rec.cpuText)} processor · ${game.rec.ram} GB RAM</dd></div>` : ''}${game.note ? `<div><dt>Note</dt><dd>${esc(game.note)}</dd></div>` : ''}</dl>`;
const jsonLd = obj => `<script type="application/ld+json">${JSON.stringify(obj).replaceAll('<', '\\u003c')}</script>`;
const meetsRec = result => result.level === 'above' || result.level === 'rec';
const byPrice = (a, b) => a.p - b.p || b.sc - a.sc;
const byScore = (a, b) => b.sc - a.sc || a.p - b.p;

function classify(game, deals) {
  const recommended = [], minimum = [];
  for (const deal of deals) {
    const result = gameCheck(pcFromDeal(deal), game);
    if (meetsRec(result)) recommended.push(deal);
    else if (result.level === 'min') minimum.push(deal);
  }
  return { recommended, minimum };
}

function faqFor(game, recommended, minimum, commonGpu, budget = 1500) {
  const cheapest = [...recommended].sort(byPrice)[0];
  const common = commonGpu || 'RTX 5060';
  const commonDeal = [...recommended, ...minimum].find(d => d.g === common);
  const answers = [
    [`What PC do I need for ${game.name}?`, game.rec
      ? `The official recommended specs are ${game.rec.gpuText} graphics, ${game.rec.cpuText} processor and ${game.rec.ram} GB RAM. ${recommended.length ? `${recommended.length} current PCs meet those specs; the cheapest is ${offerPrice(cheapest)}.` : 'No current listing meets all of them.'}`
      : `The official page lists minimum specs only: ${game.min.gpuText} graphics, ${game.min.cpuText} processor and ${game.min.ram} GB RAM. ${recommended.length} current PCs meet those requirements.`],
    [`Can an ${common} run ${game.name}?`, commonDeal
      ? `Yes. We found a listed PC with an ${common} that ${meetsRec(gameCheck(pcFromDeal(commonDeal), game)) ? 'meets recommended specs' : 'meets minimum specs'} at ${offerPrice(commonDeal)}.`
      : `There is no current listing with an ${common} that meets the listed requirements.`],
    [`Is ${money(budget)} enough?`, cheapest && cheapest.p <= budget
      ? `Yes. The cheapest current PC that meets recommended specs is ${offerPrice(cheapest)}.`
      : `We ${cheapest ? `haven't found a PC that meets recommended specs for ${money(budget)}; the cheapest is ${offerPrice(cheapest)}` : 'haven’t found a current PC meeting the requirements'}. Minimum-only options are listed separately when available.`]
  ];
  return answers;
}

function faqHtml(faq) {
  return `<section class="panel faq game-faq"><p class="eyebrow">Questions</p>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;
}

function picksHtml(recommended, minimum, game) {
  const recCheap = [...recommended].sort(byPrice)[0];
  const recScore = [...recommended].sort(byScore)[0];
  const minCheap = [...minimum, ...recommended].sort(byPrice)[0];
  const pick = (label, deal, suffix = '') => deal
    ? `<a class="row-link" href="/deal/${esc(deal.slug)}/"><span>${label}: ${esc(deal.t)}</span><b class="mono">${offerPrice(deal)}${suffix}</b></a>`
    : `<p class="muted">${label}: no current match.</p>`;
  const levelName = game.rec ? 'recommended' : 'listed requirements';
  return `<section class="panel game-picks"><p class="eyebrow">Three picks</p>${pick(`Cheapest meeting ${levelName}`, recCheap)}${pick(`Best Rigwatch Score meeting ${levelName}`, recScore)}${pick('Cheapest meeting minimum', minCheap)}</section>`;
}

function minimumSection(list) {
  const shown = [...list].sort(byPrice).slice(0, 12);
  return `<section class="deals is-list game-deals"><h2 class="pane-h">Meets minimum only <small>(${list.length})</small></h2><div class="grid">${shown.map(card).join('') || '<p class="muted">No PCs match this tier right now.</p>'}</div></section>`;
}

function pageFor({ game, recommended, minimum, summary, base, month, commonGpu, budget = 1500, all = false, under = 0, pagination }) {
  const slug = gameSlug(game.name), path = pagination.path;
  const cap = under ? ` under ${money(under)}` : '';
  const count = recommended.length;
  const cheapest = [...recommended].sort(byPrice)[0];
  const title = all ? `Every PC that runs ${game.name}: all ${recommended.length} in Australia` : `Best PC for ${game.name}${cap} in Australia (${month})`;
  const description = all && cheapest ? `The full list of ${count} Australian eBay PCs that meet ${game.name} ${game.rec ? 'recommended specs' : 'requirements'}, sorted by Rigwatch Score, from ${offerPrice(cheapest)}.` : cheapest
    ? `${count} Australian eBay PCs${cap} currently meet ${game.name} ${game.rec ? 'recommended specs' : 'requirements'}. Cheapest: ${offerPrice(cheapest)}, checked every 45 minutes.`
    : `See Australian gaming PCs checked against the official ${game.name} requirements.`;
  const lead = cheapest
    ? `Right now ${count} PCs on eBay Australia meet ${game.name}’s ${game.rec ? 'recommended specs' : 'listed requirements'}. The cheapest is ${offerPrice(cheapest)} (${cheapest.g}, ${cheapest.c}).`
    : `No current PCs on eBay Australia meet ${game.name}’s ${game.rec ? 'recommended specs' : 'listed requirements'}. Listings update every 45 minutes.`;
  const faq = faqFor(game, recommended, minimum, commonGpu, budget);
  const official = `<section class="panel game-official"><h2>Official requirements</h2><p>These specifications come from the publisher’s official page. We compare the listed graphics card, processor and memory against these requirements.</p>${reqs(game)}<a href="${esc(game.src)}" target="_blank" rel="noopener">View publisher requirements</a></section>`;
  const breadcrumbs = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/pcs/">All deals</a> › <a href="/games/">Games</a> › ${under || all ? `<a href="/games/${slug}/">${esc(game.name)}</a> › ${all ? 'All PCs' : `Under ${money(under)}`}` : esc(game.name)}</nav>`;
  const recLabel = game.rec ? 'Meets recommended' : 'Meets listed requirements';
  const catalog = catalogSection({ full: recommended, summary, kicker: recLabel, pagination });
  const body = `${breadcrumbs}<section class="title-row"><div><p class="eyebrow live"><i></i>${recommended.length} meet ${game.rec ? 'recommended' : 'listed requirements'} · ${minimum.length} meet minimum only</p><h1>${all ? `Every PC that runs ${esc(game.name)}` : `Best PC for ${esc(game.name)}${esc(cap)} in Australia`}</h1></div><p class="muted">${esc(lead)}</p></section>${picksHtml(recommended, minimum, game)}${official}${catalog}${all ? '' : minimumSection(minimum)}${all ? '' : faqHtml(faq)}${all ? '' : jsonLd({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })}${panelShell()}`;
  return shell({ title, body, base, path, pagination, description, script: '/desk.js', refreshedAt: summary.refreshedAt, bodyClass: 'is-list' });
}

export function buildGamePages({ deals, summary, base }) {
  const month = monthOf(summary.refreshedAt);
  const gpuCounts = new Map();
  for (const d of deals) gpuCounts.set(d.g, (gpuCounts.get(d.g) || 0) + 1);
  const commonGpu = [...gpuCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] || 'RTX 5060';
  const pages = [];
  for (const game of GAME_REQS) {
    const slug = gameSlug(game.name), { recommended, minimum } = classify(game, deals);
    function add(suffix, list, options = {}) {
      const root = `/games/${slug}/${suffix}`;
      for (const pagination of catalogPages(root, catalogOrder(list))) {
        pages.push({
          file: pagination.path.slice(1) + 'index.html', url: pagination.path,
          index: pagination.number === 1 ? pagination.list : null,
          // Render as each page is written so the build never holds the whole game library in memory.
          get html() { return pageFor({ game, recommended: list, minimum, summary, base, month, commonGpu, pagination, ...options }); }
        });
      }
    }
    add('', recommended);
    if (recommended.length > 24) add('all/', recommended, { all: true });
    for (const cap of [1500, 2000]) {
      const under = recommended.filter(d => d.p < cap);
      if (under.length >= 3) add(`under-${cap}/`, under, { budget: cap, under: cap, minimum: [] });
    }
  }
  return pages;
}

export function gamesHub({ deals, summary, base }) {
  const month = monthOf(summary.refreshedAt);
  const rows = GAME_REQS.map(game => {
    const { recommended } = classify(game, deals);
    const cheapest = [...recommended].sort(byPrice)[0];
    return `<a class="game-tile" href="/games/${gameSlug(game.name)}/"><b>${esc(game.name)}</b><span>${recommended.length} PCs meet ${game.rec ? 'recommended specs' : 'the listed requirements'}</span><strong>${cheapest ? `From ${offerPrice(cheapest)}` : 'No current matches'}</strong></a>`;
  }).join('');
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/pcs/">All deals</a> › Games</nav><section class="title-row"><div><p class="eyebrow live"><i></i>${GAME_REQS.length} games · checked every 45 minutes</p><h1>Will it run? Gaming PCs by game</h1></div><p class="muted">${month} listings checked against each publisher’s official PC requirements.</p></section><div class="game-grid">${rows}</div>`;
  return shell({ title: 'Will it run? Gaming PCs by game', body, base, path: '/games/', description: 'Find Australian gaming PCs that meet official game requirements. Updated every 45 minutes.', refreshedAt: summary.refreshedAt, bodyClass: 'is-list' });
}

export function gamePageUrls(pages) { return ['/games/', ...pages.map(p => p.url)]; }
