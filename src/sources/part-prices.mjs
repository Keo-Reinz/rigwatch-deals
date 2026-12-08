import { ebayBrowseClient } from './ebay.mjs';
import { readJson, writeJson } from '../util.mjs';
import { GPUS, CPUS, gpuPriceKey, typicalGpuPrice } from '../analysis/parts-data.mjs';
import { exactPartKey, catalogueComponent } from '../analysis/parts-match.mjs';
import { parseSpecs } from '../analysis/specs.mjs';

export const PART_PRICE_INTERVAL = 20 * 60 * 60 * 1000;
export const PART_PRICE_CALL_CAP = 60;
const EXCLUDED = /\b(?:laptop|bundle|for parts|used|refurbished|mining|cooler only|bracket|box only)\b/i;
const MORE_THAN_ONE_MODEL = /(?:\/|\bor\b|\bvs\.?\b|\bwith\s+(?:an?\s+)?(?:rtx|gtx|rx|arc|ryzen|core\s+i))/i;
const GPU_MODEL = /\b(?:rtx|gtx)\s*\d{4}(?:\s*(?:ti|super))?|\brx\s*\d{3,4}(?:\s*(?:xtx|xt|gre))?|\barc\s*[ab]\d{3}\b/gi;
const CPU_MODEL = /\b(?:ryzen\s*[3579]\s+\d{4}[a-z0-9]*|core\s+i[3579][ -]?\d{4,5}[a-z]*|core\s+ultra\s+[579]\s+\d{3,4}[a-z]*)\b/gi;

export function cleanPartTitle(title) {
  return !EXCLUDED.test(title) && !MORE_THAN_ONE_MODEL.test(title)
    && [...String(title).matchAll(GPU_MODEL)].length < 2
    && [...String(title).matchAll(CPU_MODEL)].length < 2;
}

export function withinSanityRange(price, fallback) {
  return Number.isFinite(price) && Number.isFinite(fallback) && price >= fallback * 0.5 && price <= fallback * 1.6;
}

export function makeTargets(deals = []) {
  const targets = new Map();
  const add = (kind, key, label, fallback, category) => {
    const id = `${kind}:${key}`;
    if (key && fallback > 0 && !targets.has(id)) targets.set(id, { id, kind, key, label, fallback, category });
  };
  // Catalogue order is the site's curated frequency order; include the leading 25 and current deal models.
  for (const [key, part] of Object.entries(GPUS).slice(0, 25)) add('gpu', gpuPriceKey(key, part.vram), part.name, typicalGpuPrice(key, part.vram), '27386');
  for (const [key, part] of Object.entries(CPUS).slice(0, 25)) add('cpu', key, part.name, part.price, '164');
  for (const deal of deals) {
    const specs = deal.specs || parseSpecs({ title: deal.title, condition: deal.condition, itemSpecifics: deal.itemSpecifics });
    const gpu = specs.gpu?.key;
    if (gpu && GPUS[gpu]) add('gpu', gpuPriceKey(gpu, specs.gpu.vram), specs.gpu.name, typicalGpuPrice(gpu, specs.gpu.vram), '27386');
    const cpu = specs.cpu?.key;
    if (cpu && CPUS[cpu]) add('cpu', cpu, CPUS[cpu].name, CPUS[cpu].price, '164');
  }
  for (const [gb, label] of [[16,'16 GB desktop memory'],[32,'32 GB desktop memory'],[64,'64 GB desktop memory']]) add('ram', `size-${gb}`, label, gb * 9, '170083');
  for (const [gb, label] of [[500,'500 GB NVMe SSD'],[1000,'1 TB NVMe SSD'],[2000,'2 TB NVMe SSD']]) add('ssd', `size-${gb}`, label, gb / 1000 * 120, '175669');
  return [...targets.values()];
}

export function matchesPartTarget(target, item) {
  const title = String(item.title || '');
  if (!cleanPartTitle(title)) return null;
  const specs = parseSpecs({ title, itemSpecifics: item.localizedAspects?.map(x => ({ name: x.name, value: x.value })) || [] });
  if (target.kind === 'gpu') {
    if (specs.gpu?.key !== target.key?.split('/')[0]) return null;
    return exactPartKey('gpu', title, specs.gpu, target.key);
  }
  if (target.kind === 'cpu') {
    if (specs.cpu?.key !== target.key) return null;
    return exactPartKey('cpu', title, specs.cpu, target.key);
  }
  const component = catalogueComponent(target.kind, title);
  if (!component) return null;
  const wanted = Number(target.key.split('-')[1]);
  if (component.attributes.gb !== wanted) return null;
  return component.exactKey;
}

export const choosePartTargets = (targets, cursor = 0, max = PART_PRICE_CALL_CAP) => Array.from({ length: Math.min(max, targets.length) }, (_, i) => targets[(cursor + i) % targets.length]);

export async function collectPartPrices({ deals = [], now = Date.now(), fixture = !process.env.EBAY_CLIENT_ID || !process.env.EBAY_CLIENT_SECRET, read = readJson, write = writeJson, clientFactory = ebayBrowseClient } = {}) {
  const prior = await read('data/part-prices.json').catch(() => ({ checkedAt: null, cursor: 0, exact: {} }));
  if (fixture) return await read('fixtures/part-prices.json').catch(() => ({ checkedAt: new Date(now).toISOString(), exact: {} }));
  if (prior.checkedAt && now - new Date(prior.checkedAt).getTime() < PART_PRICE_INTERVAL) return prior;
  const targets = makeTargets(deals);
  const selected = choosePartTargets(targets, prior.cursor, PART_PRICE_CALL_CAP);
  const client = await clientFactory({ maxCalls: PART_PRICE_CALL_CAP });
  const exact = structuredClone(prior.exact || {});
  const counts = { calls: 0, seen: 0, accepted: 0, reliable: 0, sanityRejected: 0 };
  const stores = await read('config/sellers.json').catch(() => ({ sellers: [] }));
  const approved = new Set((stores.sellers || []).filter(x => !String(x.username).startsWith('TODO_')).map(x => String(x.username).toLowerCase()));
  for (const target of selected) {
    const params = new URLSearchParams({ q: target.label, limit: '50', sort: 'price', category_ids: target.category,
      filter: 'priceCurrency:AUD,conditions:{NEW},buyingOptions:{FIXED_PRICE},itemLocationCountry:AU' });
    const result = await client.search(params);
    counts.calls++; counts.seen += (result.itemSummaries || []).length;
    const byKey = new Map();
    for (const item of result.itemSummaries || []) {
      const seller = item.seller || {};
      const reliable = approved.has(String(seller.username || '').toLowerCase()) || (Number(String(seller.feedbackPercentage || '').replace('%','')) >= 98 && Number(seller.feedbackScore) >= 20);
      if (!reliable) continue;
      counts.reliable++;
      const price = Number(item.price?.value);
      if (!withinSanityRange(price, target.fallback)) { counts.sanityRejected++; continue; }
      const exactKey = matchesPartTarget(target, item);
      if (!exactKey) continue;
      const offers = byKey.get(exactKey) || []; offers.push(price); byKey.set(exactKey, offers); counts.accepted++;
    }
    // Prices are grouped by the exact matching model key, with no listing or seller details retained.
    for (const [key, prices] of byKey) {
      if (prices.length < 2) continue;
      exact[target.kind] ||= {};
      exact[target.kind][key] = { prices: prices.sort((a,b)=>a-b).slice(0,3), seen: prices.length, checkedAt: new Date(now).toISOString() };
    }
  }
  const next = { checkedAt: new Date(now).toISOString(), cursor: (prior.cursor + selected.length) % targets.length, exact };
  await write('data/part-prices.json', next);
  console.log(`Part prices: ${JSON.stringify(counts)}; next cursor ${next.cursor}/${targets.length}`);
  return next;
}

export function livePriceShape(data = {}) {
  const live = { exact: {} };
  for (const [kind, entries] of Object.entries(data.exact || {})) {
    live.exact[kind] = {};
    for (const [key, record] of Object.entries(entries || {})) {
      live.exact[kind][key] = { offers: (record.prices || []).map(price => ({ price, seenAt: new Date(record.checkedAt || data.checkedAt).getTime(), retailerName: 'eBay (new)' })) };
    }
  }
  return live;
}
