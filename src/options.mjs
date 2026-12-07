import { parseSpecs } from './analysis/specs.mjs';
import { extractListingFacts } from './analysis/listing-facts.mjs';

export const variationId = id => String(id || '').match(/^v1\|[^|]+\|([^|]+)$/)?.[1] || '0';
export const listingId = id => String(id || '').match(/^v1\|([^|]+)\|/)?.[1] || '';

export function variationUrl(value, id) {
  if (!value || variationId(id) === '0') return value || '';
  try {
    const url = new URL(value);
    url.searchParams.set('var', variationId(id));
    return url.toString();
  } catch { return value; }
}

const aspectKey = name => /cpu|processor/i.test(name) ? 'cpu' : /gpu|graphic|video/i.test(name) ? 'gpu'
  : /memory|ram/i.test(name) ? 'ram' : /storage|ssd|drive|hdd/i.test(name) ? 'storage' : null;
const norm = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const sharedAspects = rows => {
  if (!rows.length) return [];
  const maps = rows.map(row => new Map((row.localizedAspects || []).map(x => [x.name.toLowerCase(), x])));
  return [...maps[0]].filter(([key, value]) => maps.every(map => norm(map.get(key)?.value) === norm(value.value))).map(([, value]) => value);
};

export function optionLabel(aspects = [], varying = []) {
  const specs = parseSpecs({ title: '', itemSpecifics: aspects });
  const parts = [];
  if (specs.gpu) parts.push(`${specs.gpu.name}${specs.gpu.vram ? ` ${specs.gpu.vram}GB` : ''}`);
  if (specs.cpu) parts.push(specs.cpu.name);
  if (specs.ram?.gb) parts.push(`${specs.ram.gb} GB`);
  if (specs.storageTotalGB) parts.push(`${specs.storageTotalGB >= 1000 ? +(specs.storageTotalGB / 1000).toFixed(1) + ' TB' : specs.storageTotalGB + ' GB'}`);
  // Add the values that differ between this listing's configurations, so each option reads differently.
  const seen = parts.join(' ').toLowerCase();
  for (const name of varying) {
    const value = String(aspects.find(x => x.name.toLowerCase() === name)?.value || '').trim();
    if (value && !seen.includes(value.toLowerCase()) && parts.length < 7) parts.push(value);
  }
  return parts.join(' · ') || aspects.slice(0, 2).map(x => String(x.value || '')).filter(Boolean).join(' · ') || 'Configuration';
}

export function applyVariation(item, group) {
  const id = variationId(item.itemId);
  if (id === '0' || !group?.items?.length) return item;
  const selected = group.items.find(x => variationId(x.itemId) === id);
  if (!selected) return item;
  const common = sharedAspects(group.items);
  const commonNames = new Set(common.map(x => x.name.toLowerCase()));
  const varying = [...new Set(group.items.flatMap(row => (row.localizedAspects || []).map(x => x.name.toLowerCase())))].filter(name => !commonNames.has(name));
  const aspects = [...selected.localizedAspects];
  for (const aspect of common) if (!aspects.some(x => x.name.toLowerCase() === aspect.name.toLowerCase())) aspects.push(aspect);
  const selectedUrl = variationUrl(item.itemAffiliateWebUrl || item.itemWebUrl || '', selected.itemId);
  const other = group.items.filter(x => x.itemId !== selected.itemId).slice(0, 12).map(row => {
    const own = [...row.localizedAspects];
    for (const aspect of common) if (!own.some(x => x.name.toLowerCase() === aspect.name.toLowerCase())) own.push(aspect);
    return [optionLabel(own, varying), Number(row.price?.value) || 0, variationUrl(item.itemAffiliateWebUrl || item.itemWebUrl || '', row.itemId)];
  });
  const titleSpecs = parseSpecs({ title: item.title || '' });
  const chosenSpecs = parseSpecs({ title: item.title || '', itemSpecifics: aspects, variationAspects: true });
  const facts = extractListingFacts({ localizedAspects: aspects });
  const titleFacts = extractListingFacts({ title: item.title || '' });
  for (const [key, value] of Object.entries(titleFacts)) if (facts[key] == null) facts[key] = value;
  const titleMismatch = Boolean((titleSpecs.gpu?.key && chosenSpecs.gpu?.key && titleSpecs.gpu.key !== chosenSpecs.gpu.key)
    || (titleSpecs.cpu?.key && chosenSpecs.cpu?.key && titleSpecs.cpu.key !== chosenSpecs.cpu.key));
  return { ...item, price: item.price || selected.price, itemAffiliateWebUrl: selectedUrl, itemWebUrl: variationUrl(item.itemWebUrl || '', selected.itemId),
    itemSpecifics: aspects, facts, variationAspects: true,
    options: { count: group.items.length, chosen: optionLabel(aspects, varying), others: other, titleMismatch } };
}
