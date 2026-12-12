// /pcs-for-ai-models/: listed PCs grouped by graphics memory, the number that decides which AI models fit.
import { AI_REQS, aiCheck } from '../web/ai-reqs.js';
import { card, esc, money } from '../web/desk-render.js';
import { shell } from './shell.mjs';

export const AI_PAGE_URL = '/pcs-for-ai-models/';
const monthOf = iso => new Date(iso || Date.now()).toLocaleDateString('en-AU', { month: 'long', year: 'numeric', timeZone: 'Australia/Sydney' });
const jsonLd = obj => `<script type="application/ld+json">${JSON.stringify(obj).replaceAll('<', '\\u003c')}</script>`;
const byPrice = (a, b) => a.p - b.p || b.sc - a.sc;

// Graphics memory tiers, highest first. Each PC lands in the highest tier it reaches.
const TIERS = [
  { min: 24, title: '24 GB or more graphics memory', sub: 'Runs 27–32B chat models and both image tools at full speed.' },
  { min: 16, title: '16 GB graphics memory', sub: 'Runs 12–14B chat models and FLUX at full speed. Larger models run slowly.' },
  { min: 12, title: '12 GB graphics memory', sub: 'Runs 12–14B chat models and FLUX at full speed, with little room to spare.' },
  { min: 8, title: '8 GB graphics memory', sub: 'Runs small 8B chat models and SDXL. Bigger models run slowly or not at all.' },
];

const jobsTable = () => {
  const head = TIERS.map(t => `<th>${t.min} GB${t.min === 24 ? '+' : ''}</th>`).join('');
  const label = { fast: '<span class="pill p-good">Fast</span>', slow: '<span class="pill p-weak">Slow</span>', no: '<span class="pill p-bad">No</span>' };
  const rows = AI_REQS.map(job => `<tr><td><b>${esc(job.name)}</b><br><small class="muted">${esc(job.eg)}</small></td>${TIERS.map(t => `<td>${label[aiCheck({ vram: t.min, ram: 32, nvidia: true }, job).level]}</td>`).join('')}</tr>`).join('');
  return `<div class="table-wrap"><table class="games ai-jobs"><thead><tr><th>Job</th>${head}</tr></thead><tbody>${rows}</tbody></table></div><p class="muted small">Assumes 32 GB of system memory. "Slow" means the model is split between graphics and system memory, which runs several times slower. Chat sizes are 4-bit models as downloaded in Ollama.</p>`;
};

export function aiModelsPage({ deals, summary, base }) {
  const month = monthOf(summary.refreshedAt);
  const known = deals.filter(d => d.vr >= 8);
  const groups = TIERS.map((t, i) => ({ ...t, list: known.filter(d => d.vr >= t.min && (i === 0 || d.vr < TIERS[i - 1].min)).sort(byPrice) }));
  const g16 = known.filter(d => d.vr >= 16).sort(byPrice), g24 = groups[0].list, g12 = known.filter(d => d.vr >= 12).sort(byPrice);
  const nvidia16 = g16.filter(d => /^(RTX|GTX)\b/.test(d.g));
  const faq = [
    ['How much graphics memory do I need to run AI models?', `Graphics memory decides which models fit. 8 GB runs small 8B chat models, 12–16 GB runs 12–14B models and FLUX image generation, and 24 GB or more runs 27–32B models at full speed.`],
    ['What is the cheapest PC here for running AI models?', g16[0] ? `The cheapest PC with 16 GB of graphics memory is ${money(g16[0].p)} (${g16[0].g}). ${g12[0] && g12[0] !== g16[0] ? `With 12 GB, the cheapest is ${money(g12[0].p)} (${g12[0].g}).` : ''}` : g12[0] ? `The cheapest PC with 12 GB of graphics memory is ${money(g12[0].p)} (${g12[0].g}).` : 'No current listing has 12 GB or more of graphics memory.'],
    ['Can I run a 70B model on one of these PCs?', 'Not at full speed: a 4-bit 70B model needs about 43 GB, more than any single gaming graphics card. With 24–32 GB of graphics memory and 64 GB of system memory it runs, but slowly.'],
    ['NVIDIA or AMD for AI models?', `NVIDIA cards work with every common AI tool out of the box. AMD cards run chat models well in Ollama and LM Studio, but image tools need extra setup. ${nvidia16[0] ? `The cheapest NVIDIA PC with 16 GB or more is ${money(nvidia16[0].p)} (${nvidia16[0].g}).` : ''}`],
  ];
  const sections = groups.map(g => `<section class="deals is-list game-deals"><h2 class="pane-h">${esc(g.title)} <small>(${g.list.length})</small></h2><p class="muted">${esc(g.sub)}</p><div class="grid">${g.list.slice(0, 12).map(card).join('') || '<p class="muted">No PCs in this group right now.</p>'}</div>${g.list.length > 12 ? `<a class="btn more" href="/pcs/?vram=${g.min}#all">See every PC with ${g.min} GB or more</a>` : ''}</section>`).join('');
  const lead = g16[0]
    ? `${g12.length} PCs on eBay Australia have 12 GB or more of graphics memory, enough for mid-size AI chat models and FLUX. The cheapest with 16 GB is ${money(g16[0].p)}.`
    : `${g12.length} PCs on eBay Australia have 12 GB or more of graphics memory.`;
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/pcs/">All deals</a> › PCs for running AI models</nav>
<section class="title-row"><div><p class="eyebrow live"><i></i>${g24.length} with 24 GB+ · ${g16.length} with 16 GB+ · ${g12.length} with 12 GB+</p><h1>Best PCs for running AI models in Australia</h1></div><p class="muted">${esc(lead)}</p></section>
<section class="panel"><h2>What each amount of graphics memory runs</h2><p>Running AI models on your own PC, with tools like Ollama, LM Studio or ComfyUI, depends mostly on graphics memory. A model that fits runs fast; one that doesn’t either runs slowly from system memory or not at all.</p>${jobsTable()}</section>
${sections}
<section class="panel faq game-faq"><p class="eyebrow">Questions</p>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
${jsonLd({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })}`;
  return shell({ title: `Best PCs for running AI models in Australia (${month})`, body, base, path: AI_PAGE_URL,
    description: `Gaming PCs on eBay Australia grouped by graphics memory for running AI models locally. ${g16[0] ? `16 GB from ${money(g16[0].p)}.` : ''} Updated every 45 minutes.`, refreshedAt: summary.refreshedAt, bodyClass: 'is-list' });
}
