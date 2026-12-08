import { parseSpecs } from './analysis/specs.mjs';
import { GPUS } from './analysis/parts-data.mjs';
import { analyseDeal } from './analysis/analysis.mjs';
import { partQuality } from './analysis/part-quality.mjs';
import { scamCheck } from './analysis/scam-check.mjs';
import { performanceHint } from './analysis/performance.mjs';
import { newPcComparison } from './analysis/condition-checks.mjs';

const median = values => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

// A listing's model with memory and storage sizes removed, so storage variants of one PC group together.
export function modelKey(title = '') {
  return String(title).toLowerCase()
    .replace(/\b\d+\s*(?:gb|tb)\b(?:\s*(?:ddr\d|ram|ssd|hdd|nvme|m\.2))*/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

// Big-brand prebuilt lines: one seller often lists dozens of variants of the same line. Each line counts
// once (at its median) in a graphics card's "typical price", so a single line can't swamp that market.
// Part makers (MSI, ASUS ROG/TUF, Corsair, NZXT, Sapphire Nitro) are left out: custom builds name them as parts.
const LINES = /\b(alienware|dell|omen|victus|legion|loq|ideacentre|predator|cyberpower(?:pc)?|ibuypower|skytech|aftershock|techfast|lvlup|allied)\b/;
export function productLine(title = '') {
  const m = String(title).toLowerCase().match(LINES);
  return m ? m[1].replace(/pc$/, '') : null;
}

// Used and refurbished PCs are priced against each other, never against new ones.
// A slower memory version of a card ("RTX 3060 8GB") is priced against the same version only.
const variantOf = row => { const g = row.specs?.gpu; return g?.key && GPUS[g.key]?.variants?.[g.vram] ? ` ${g.vram}GB` : ''; };
const priceGroup = row => `${row.section === 'laptop' ? 'laptop|' : ''}${row.gpu}${variantOf(row)}${row.section === 'used' || row.specs?.laptop?.used ? '|used' : ''}`;

export function scoreDeals(items, history = [], now = new Date(), livePrices = {}) {
  const since30 = now.getTime() - 30 * 86400000;
  // "Typical price" per graphics card: PCs listed right now, each model counted once at its cheapest price
  // (the same PC in eight storage variants would otherwise count eight times), and each big-brand line counts
  // once at its median. History fills in thin groups.
  const tierPrices = new Map();
  const cheapestByModel = new Map();
  for (const row of items) {
    const paid = Number(row.price) + (Number.isFinite(Number(row.shipping)) ? Number(row.shipping) : 0);
    if (!row.gpu || !(paid > 0)) continue;
    const key = `${priceGroup(row)}|${modelKey(row.title)}`;
    const seen = cheapestByModel.get(key);
    if (!seen || paid < seen.price) cheapestByModel.set(key, { gpu: priceGroup(row), price: paid, line: productLine(row.title) });
  }
  const byLine = new Map();
  for (const [key, { gpu, price, line }] of cheapestByModel) {
    const lineKey = line ? `${gpu}|line:${line}` : key;
    const entry = byLine.get(lineKey) || { gpu, prices: [] };
    entry.prices.push(price); byLine.set(lineKey, entry);
  }
  for (const { gpu, prices } of byLine.values()) {
    const values = tierPrices.get(gpu) || [];
    values.push(median(prices)); tierPrices.set(gpu, values);
  }
  const historyByGpu = new Map();
  for (const row of history) {
    if (row.gpu && Number(row.totalPrice ?? row.price) > 0 && new Date(row.checkedAt || row.date).getTime() >= since30) {
      const byId = historyByGpu.get(row.gpu) || new Map();
      byId.set(row.id || row.title, Number(row.totalPrice ?? row.price)); historyByGpu.set(row.gpu, byId);
    }
  }
  for (const [gpu, byId] of historyByGpu) {
    if ((tierPrices.get(gpu) || []).length < 4) tierPrices.set(gpu, [...(tierPrices.get(gpu) || []), ...byId.values()]);
  }
  const recent = new Map();
  for (const entry of history) {
    if (new Date(entry.date || entry.checkedAt).getTime() < now.getTime() - 90 * 86400000) continue;
    const values = recent.get(entry.id) || [];
    values.push(Number(entry.price)); recent.set(entry.id, values);
  }
  const prepared = items.map(item => {
    const totalPrice = Number(item.price) + (Number.isFinite(Number(item.shipping)) ? Number(item.shipping) : 0);
    const specs = item.specs?.gpu?.key ? item.specs : parseSpecs({ title: item.title, condition: item.condition, itemSpecifics: item.itemSpecifics });
    specs.gpu ||= parseSpecs({ title: item.gpu || item.title }).gpu;
    const detail = { ...item, specs, gpu: specs.gpu?.name || item.gpu, ram: specs.ram?.gb || item.ram || 0,
      storageTb: (specs.storageTotalGB || item.storageTb * 1000 || 0) / 1000, cpu: specs.cpu?.name || item.cpu || '' };
    const tierMedian = median(tierPrices.get(priceGroup(detail)) || []);
    const analysis = detail.section === 'laptop'
      ? { score: detail.specs?.gpu?.perf || 0, gameScore: detail.specs?.gpu?.perf || 0, valuePer1k: (detail.specs?.gpu?.perf || 0) * 1000 / Math.max(1, totalPrice), reasons: ['Compared with laptops using the same graphics chip.'], flags: [detail.ram < 16 ? { level: 'warn', text: '8 GB or less memory can limit current games.' } : null, detail.specs?.storageTotalGB <= 512 ? { level: 'info', text: '512 GB or less storage may fill quickly.' } : null, detail.specs?.laptop?.refreshHz === 60 ? { level: 'info', text: 'A 60 Hz screen shows fewer frames than a high refresh rate gaming display.' } : null, detail.specs?.laptop?.singleChannel ? { level: 'warn', text: 'Single-channel memory can reduce gaming performance.' } : null, detail.specs?.laptop?.oldCpu ? { level: 'warn', text: 'The processor is an older model; check its performance with this graphics chip.' } : null].filter(Boolean), diyEstimate: null }
      : analyseDeal({ ...detail, price: totalPrice }, tierMedian, livePrices, now.getTime());
    return { ...detail, totalPrice, analysis, medianPrice: Math.round(tierMedian), _value: analysis.valuePer1k ?? 0 };
  });
  const best = Math.max(1, ...prepared.filter(x => x.section !== 'used' && x.section !== 'laptop').map(x => x._value)); // new PCs set the 100 mark
  const bestLaptop = Math.max(1, ...prepared.filter(x => x.section === 'laptop' && !x.specs?.laptop?.used).map(x => x._value));
  const bestUsedLaptop = Math.max(1, ...prepared.filter(x => x.section === 'laptop' && x.specs?.laptop?.used).map(x => x._value));
  return prepared.map(item => {
    const prior = recent.get(item.id) || [];
    const lowest = prior.length ? Math.min(...prior) : Infinity;
    const points = [...prior, Number(item.price)].filter(Number.isFinite);
    const qualityChips = partQuality(item.specs);
    const reasons = item.analysis.reasons;
    const flags = item.analysis.flags;
    const diy = item.analysis.diyEstimate;
    const safe = { ...item };
    for (const key of ['sellerFeedback','sellerFeedbackCount','sellerUsername','seller','_value','analysis']) delete safe[key];
    // Missing feedback is unknown. Only refresh-time evidence may create an established-seller label.
    const sellerLabel = item.sellerLabel === 'Established seller' ? item.sellerLabel : undefined;
    delete safe.sellerLabel;
    return { ...safe, ...(sellerLabel ? { sellerLabel } : {}), score: Math.max(0, Math.min(100, Math.round(item._value / (item.section === 'laptop' ? (item.specs?.laptop?.used ? bestUsedLaptop : bestLaptop) : best) * 100))), gameScore: item.analysis.gameScore,
      valuePer1k: item._value, reasons, flags, chips: qualityChips, checkThis: scamCheck({ ...item, specs: item.specs }, item.medianPrice),
      performanceHint: performanceHint(item.specs), newPcComparison: newPcComparison(item, prepared), diyEstimate: diy,
      priceHistory: points.slice(-12), lowestSeen: points.length ? Math.min(...points) : item.price,
      drops: lowest < Infinity && item.price < lowest * 0.95,
      dropPercent: lowest < Infinity ? Math.max(0, Math.round((1 - item.price / lowest) * 100)) : 0,
      dropAmount: lowest < Infinity ? Math.max(0, Math.round(lowest - item.price)) : 0,
    };
  }).sort((a, b) => b.score - a.score || a.price - b.price);
}

export { median };

// Extra listings (store feeds, lower-rated sellers) scored alongside the main PCs; only the extra rows come back,
// so the main PCs' scores never change.
export function scoreAlongside(extra, base, history = [], now = new Date(), livePrices = {}) {
  if (!extra.length) return [];
  const ids = new Set(extra.map(i => i.id));
  const main = base.filter(i => !i.retail && !i.lowRated && !ids.has(i.id));
  return scoreDeals([...main, ...extra], history, now, livePrices).filter(i => ids.has(i.id));
}
