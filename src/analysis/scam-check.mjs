// Ported and adapted from Rigwatch source/server/engine/scam-check.mjs, version 0.1.0-beta.19.
// Only listing-backed, eBay-relevant checks are retained; private seller and photo signals are omitted.
import { GPUS, GPU_TIERS } from './parts-data.mjs';
export function scamGpuTier(gpu) {
  const key = typeof gpu === 'string' ? gpu.toLowerCase() : '';
  const perf = GPUS[key]?.perf;
  return perf == null ? null : GPU_TIERS.find(tier => perf >= tier.min && perf < tier.max);
}
export function scamCheck(item, tierMedian = 0) {
  const signs = [];
  const specs = item.specs || {};
  const add = text => { if (!signs.includes(text)) signs.push(text); };
  if (tierMedian > 0 && item.price < tierMedian * 0.55) add('Price is far below this GPU tier’s observed median; check this listing carefully.');
  if (specs.gpu?.name && !new RegExp(specs.gpu.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(item.title || '')) add('The parsed graphics card does not match the title; check this listing.');
  if (!specs.cpu || !specs.ram?.gb || !specs.storage?.length) add('One or more key parts are not stated; check this with the seller.');
  if (/\b(?:used|refurbished|renewed|open[ -]?box)\b/i.test(item.title || '') && specs.condition === 'new') add('The title mentions used or refurbished wording; check this condition.');
  if (/brand new|factory sealed/i.test(item.title || '') && tierMedian > 0 && item.price < tierMedian * 0.55) add('The listing claims brand new at a very low price; check this carefully.');
  if (item.createdAt && item.price < tierMedian * 0.75 && Date.now() - new Date(item.createdAt).getTime() < 86400000) add('This is a recently listed PC at a low price; check the listing details.');
  return signs;
}
