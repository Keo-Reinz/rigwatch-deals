// Ported and adapted from Rigwatch source/server/engine/analysis.mjs, version 0.1.0-beta.19.
// Keeps gameScore, diyEstimate, flagsFor and valuePer1k; app-only ranking flows are omitted.
import { GPUS, CPUS } from './parts-data.mjs';
import { matchParts } from './parts-match.mjs';
import { ratePartQuality } from './part-quality-core.mjs';
import { performanceBands } from './performance-core.mjs';

export function gameScore(specs) {
  if (specs.noGpu || specs.suspect) return null;
  const gpu = specs.gpu?.perf;
  const cpu = specs.cpu?.perf;
  if (!gpu) return null;
  if (!cpu) return Math.round(gpu * 0.92 * 10) / 10;
  const needed = gpu * 0.75 + 12;
  const factor = Math.min(1, 0.72 + 0.28 * (cpu / needed));
  return Math.round(gpu * factor * 10) / 10;
}

export function diyEstimate(specs, overrides = {}, live = {}, now = Date.now()) {
  if (!specs?.gpu || !specs?.cpu) return null;
  return matchParts(specs, live, overrides, now);
}

export function valuePer1k(specs, price) {
  const score = gameScore(specs);
  return score != null && price > 0 ? score * 1000 / price : null;
}

export function flagsFor(listing, specs, quality = ratePartQuality(specs)) {
  const flags = [];
  const add = (level, code, text) => flags.push({ level, code, text });
  if (specs.noGpu || !specs.gpu) add('warn', 'no-gpu', 'Graphics card is not clearly stated; check this listing.');
  if (!specs.cpu) add('warn', 'no-cpu', 'Processor is not stated; check this listing.');
  for (const area of quality.areas || []) {
    if (!area.code || area.rating === 'unknown') continue;
    const level = area.rating === 'weak' ? 'warn' : area.rating === 'good' ? 'good' : 'info';
    add(level, area.code, area.reason);
  }
  if (specs.cpu?.perf && specs.gpu?.perf && specs.cpu.perf < specs.gpu.perf * 0.58) {
    add('warn', 'cpu-bottleneck', 'The processor may hold back this graphics card in some games.');
  }
  const psu = specs.psu;
  if (psu?.brand && /^(?:Raidmax|Aerocool|Segotep|1st Player|Darkflash|Gamdias|Kolink|Zalman)$/i.test(psu.brand)) {
    add('warn', 'budget-psu', 'This is a budget power supply brand; check the exact model and protections.');
  }
  if (!specs.storage?.length || specs.storage.every(x => x.kind === 'hdd')) {
    add('warn', 'slow-storage', specs.storage?.length ? 'Only a hard drive is listed; games will load more slowly than from an SSD.' : 'Storage type is not stated; check that it is an SSD.');
  }
  if (specs.motherboard && /^(?:A320|A520|A620|H610|H810)/i.test(specs.motherboard.chipset || specs.motherboard.name || '')) {
    add('info', 'budget-board', 'The listed motherboard is an entry-level chipset.');
  }
  if (specs.gpu?.key && /^(?:rtx [23]|gtx|rx [56]|rx 7)/i.test(specs.gpu.key)) {
    add('info', 'older-gpu', 'This is an older graphics generation; compare its price with newer options.');
  }
  if (listing.price > 0 && specs.gpu?.key) {
    const tier = GPUS[specs.gpu.key];
    if (tier && listing.price > tier.price * 4.2) add('warn', 'price-vs-tier', 'The price is high for this graphics tier; compare similar PCs and check this listing.');
  }
  if (specs.cpu?.name && /x3d/i.test(specs.cpu.name)) add('good', 'x3d', 'X3D processor is a strong fit for gaming.');
  return flags;
}

export function analyseDeal(item, tierMedian = 0, livePrices = {}, now = Date.now()) {
  const specs = item.specs || {};
  const score = gameScore(specs);
  const quality = ratePartQuality(specs);
  const flags = flagsFor(item, specs, quality);
  const parts = diyEstimate(specs, {}, livePrices, now);
  const performance = performanceBands(specs);
  const perf = performance?.bands || performance;
  const reasons = [];
  const money = n => '$' + Math.round(n).toLocaleString('en-AU');
  if (tierMedian && item.price < tierMedian * 0.9) reasons.push(`${money(tierMedian - item.price)} below the typical ${item.gpu} PC here (${money(tierMedian)}).`);
  else if (tierMedian && item.price > tierMedian * 1.4) reasons.push(`${money(item.price - tierMedian)} above the typical ${item.gpu} PC here (${money(tierMedian)}).`);
  const cheapForTier = tierMedian && item.price < tierMedian;
  for (const flag of flags) {
    if (reasons.length >= 4) break;
    // A PC already cheaper than most of its tier shouldn't also be told its price is high.
    if (flag.code === 'price-vs-tier' && cheapForTier) continue;
    if (flag.level === 'good' || flag.level === 'warn') reasons.push(flag.text);
  }
  if (!reasons.length) reasons.push('Price and available listing details are included in this comparison.');
  const diy = parts?.total ?? null;
  return { score, gameScore: score, valuePerDollar: score && item.price ? score / item.price : 0,
    valuePer1k: valuePer1k(specs, item.price), reasons: reasons.slice(0, 4), flags: cheapForTier ? flags.filter(f => f.code !== 'price-vs-tier') : flags, quality,
    diyEstimate: diy == null ? null : { ...parts, difference: item.price - diy }, performance: perf };
}
