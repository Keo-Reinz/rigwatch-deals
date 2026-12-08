import { normaliseItem } from './normalise.mjs';
import { FACTS_VERSION } from './analysis/listing-facts.mjs';

const newestFirst = (a, b) => Date.parse(b.itemCreationDate || 0) - Date.parse(a.itemCreationDate || 0);
const desktopGaming = item => /\b(?:gaming|desktop|tower|computer|PC)\b/i.test(item.title || '') && !/laptop|notebook|parts\s*only|bundle/i.test(item.title || '');
// Laptop titles that look like gaming laptops (a gaming word, a graphics name or a gaming range), worth fetching details for
// when the title doesn't name the graphics chip: the listing's details usually do.
const laptopGaming = item => /\b(?:gaming|rtx|gtx|geforce|radeon|rog|tuf|strix|zephyrus|scar|legion|loq|omen|victus|nitro|predator|helios|alienware|katana|cyborg|stealth|raider|vector|pulse|crosshair|sword|aorus|aero|blade|g15|g16)\b/i.test(item.title || '') && !/parts\s*only|for\s*parts|chromebook|macbook/i.test(item.title || '');
const variationId = id => String(id || '').match(/^v1\|[^|]+\|([^|]+)$/)?.[1] || '0';
const listingId = id => String(id || '').match(/^v1\|([^|]+)\|/)?.[1] || '';

export function selectDetailCandidates(items, cache = {}, limit = 300, now = new Date(), { laptop = false, perCall = 1 } = {}) {
  const unique = [...new Map(items.filter(x => x.itemId).map(x => [x.itemId, x])).values()];
  const needsDetails = item => !cache[item.itemId] || cache[item.itemId].factsVersion !== FACTS_VERSION || !cache[item.itemId].itemLocation; // itemLocation gives the town; older entries lack it
  const needsGroup = item => variationId(item.itemId) !== '0' && !cache.__groups?.[listingId(item.itemId)];
  const decorated = unique.map(item => ({ item, result: normaliseItem({ ...item, itemSpecifics: cache[item.itemId]?.localizedAspects?.map(x => ({ name:x.name, value:x.value })) || item.itemSpecifics || [], facts: cache[item.itemId]?.facts }, now) }));
  const eligible = decorated.filter(x => needsDetails(x.item) || needsGroup(x.item));
  // Full-spec listings get details first; vague and no-graphics-card listings (their own tabs) come after.
  const fullFirst = (a, b) => Number(a.result.section !== 'full') - Number(b.result.section !== 'full') || newestFirst(a.item, b.item);
  const kept = eligible.filter(x => !x.result.excluded).sort(fullFirst).map(x => x.item);
  const unclear = laptop ? ['laptop graphics not supported', 'CPU not stated', 'unknown GPU'] : ['CPU not stated', 'unknown GPU'];
  const rescue = eligible.filter(x => x.result.excludeReasons.length > 0 && x.result.excludeReasons.every(r => unclear.includes(r)) && (laptop ? laptopGaming(x.item) : desktopGaming(x.item)))
    .map(x => x.item).sort(newestFirst);
  const secondChance = rescue.filter(x => !kept.some(k => k.itemId === x.itemId));
  // Last: lower-rated sellers' listings whose title doesn't name the graphics card ("Aftershock PC - Custom Built").
  const lowReasons = [...unclear, 'seller below threshold'];
  const lowRated = eligible.filter(x => x.result.excludeReasons.includes('seller below threshold') && x.result.excludeReasons.every(r => lowReasons.includes(r))
    && !x.result.gpu && !secondChance.includes(x.item)).map(x => x.item)
    .sort((a, b) => { const g = laptop ? laptopGaming : desktopGaming; return Number(!g(a)) - Number(!g(b)) || Number(b.price?.value || 0) - Number(a.price?.value || 0); }); // dearest first: a missing card matters most there // gaming-titled first
  const ordered = [...kept, ...secondChance, ...lowRated];
  const selected = [];
  let calls = 0;
  for (const item of ordered) {
    const cost = Number(needsDetails(item)) / perCall + Number(needsGroup(item));
    if (calls + cost > Math.max(0, limit)) continue;
    selected.push(item); calls += cost;
  }
  const keptIds = new Set(kept.map(x => x.itemId));
  return { items: selected, calls, kept: selected.filter(x => keptIds.has(x.itemId)).length, secondChance: selected.filter(x => secondChance.includes(x)).length, lowRated: selected.filter(x => lowRated.includes(x)).length };
}

export const selectDetailIds = (items, cache, limit, now) => selectDetailCandidates(items, cache, limit, now).items.map(x => x.itemId);

export function pruneItemCache(cache, seenIds, now = new Date()) {
  const seen = seenIds instanceof Set ? seenIds : new Set(seenIds);
  const cutoff = now.getTime() - 7 * 86400000;
  const liveGroups = new Set([...seen].map(listingId).filter(Boolean));
  const entries = Object.fromEntries(Object.entries(cache).filter(([id, entry]) => id !== '__groups' && (seen.has(id) || (entry.lastSeen && Date.parse(entry.lastSeen) >= cutoff))));
  if (cache.__groups) entries.__groups = Object.fromEntries(Object.entries(cache.__groups).filter(([id, group]) => liveGroups.has(id) || Date.parse(group.fetchedAt || 0) >= cutoff));
  return entries;
}
