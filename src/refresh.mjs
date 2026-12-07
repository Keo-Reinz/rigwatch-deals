import { fetchEbayItems } from './sources/ebay.mjs';
import { normaliseItems, normaliseItem } from './normalise.mjs';
import { scoreDeals } from './scorer.mjs';
import { updateHistory } from './history.mjs';
import { readJson, writeJson, siteConfig } from './util.mjs';
import { fetchItemDetails } from './sources/item-details.mjs';
import { selectDetailCandidates, pruneItemCache } from './refresh-selection.mjs';
import { applyVariation, listingId } from './options.mjs';
import { resolveLocation } from './locate.mjs';

const now = new Date();
const previous = await readJson('data/deals.json').catch(() => ({ items: [], refreshedAt: null, failures: [] }));
try {
  let raw = await fetchEbayItems();
  const cache = await readJson('data/items-cache.json').catch(() => ({}));
  const sellersConfig = await readJson('config/sellers.json');
  const known = new Map(sellersConfig.sellers.filter(s => !s.username.startsWith('TODO_')).map(s => [s.username.toLowerCase(), s.store]));
  const searchable = raw.map(item => ({ ...item, _fakeStore: item._fakeStore || known.get(String(item.seller?.username || '').toLowerCase()) || '' }));
  const candidates = selectDetailCandidates(searchable, cache, siteConfig.maxDetailCallsPerRun ?? 300, now);
  const detailResult = await fetchItemDetails(candidates.items.map(x => x.itemId), { cache, maxCalls: siteConfig.maxDetailCallsPerRun ?? 300 });
  const seenIds = new Set(raw.map(x => x.itemId).filter(Boolean));
  for (const entry of Object.values(detailResult.cache)) if (!entry.lastSeen) entry.lastSeen = now.toISOString().slice(0, 10);
  for (const id of seenIds) if (detailResult.cache[id]) detailResult.cache[id].lastSeen = now.toISOString().slice(0, 10);
  const prunedCache = pruneItemCache(detailResult.cache, seenIds, now);
  await writeJson('data/items-cache.json', prunedCache);
  raw = raw.map(item => {
    const detail = prunedCache[item.itemId];
    const group = prunedCache.__groups?.[listingId(item.itemId)];
    const chosen = applyVariation({ ...item, ...(detail || {}) }, group);
    if (!detail && chosen === item) return item;
    if (!detail && chosen !== item) return chosen;
    const aspects = detail.localizedAspects || [];
    const enriched = chosen.variationAspects ? chosen : { ...chosen, itemSpecifics: aspects.map(x => ({ name: x.name, value: x.value })), facts: detail.facts, condition: detail.condition || item.condition };
    return { ...enriched, facts: chosen.facts || detail.facts, condition: detail.condition || item.condition };
  });
  const decorated = raw.map(item => ({ ...item, _fakeStore: item._fakeStore || known.get(String(item.seller?.username || '').toLowerCase()) || '' }));
  const placeRows = await readJson('web/au-places.json').catch(() => []);
  const locationCounts = decorated.reduce((counts, item) => {
    const loc = item.itemLocation || {};
    counts.postcode += Number(!!loc.postalCode); counts.townAndState += Number(!!loc.city && !!loc.stateOrProvince);
    counts.resolved += Number(!!resolveLocation({ city: loc.city, stateOrProvince: loc.stateOrProvince, postalCode: loc.postalCode }, placeRows).ll);
    return counts;
  }, { postcode: 0, townAndState: 0, resolved: 0 });
  console.log(`Listing location counts: ${JSON.stringify(locationCounts)}`);
  const normal = normaliseItems(decorated, now);
  const fetchedKept = detailResult.fetchedIds.filter(id => candidates.items.slice(0, candidates.kept).some(x => x.itemId === id)).length;
  console.log(`Details: fetched ${detailResult.fetched} and ${detailResult.fetchedGroups} option groups in ${detailResult.calls} calls (kept ${fetchedKept}, second chance ${detailResult.fetched - fetchedKept}); cache size ${Object.keys(prunedCache).length - 1}`);
  // Counts only (no listing or member data): why listings were left out.
  const why = {};
  for (const item of decorated) for (const r of normaliseItem(item, now).excludeReasons) why[r] = (why[r] || 0) + 1;
  const sections = {}; for (const item of normal) sections[item.section] = (sections[item.section] || 0) + 1;
  // Counts only: what happened to the full-spec PCs listed after the previous refresh.
  {
    const rawById = new Map(decorated.map(item => [item.itemId, item])), keptIds = new Set(normal.map(item => item.id));
    const dayAgo = now.getTime() - 86400000;
    const recentIds = new Set((await readJson('data/history.json').catch(() => [])).filter(row => Date.parse(row.date) >= dayAgo).map(row => row.id));
    const before = [...new Map([...(previous.items || []).filter(item => (item.section || 'full') === 'full'), ...[...recentIds].map(id => ({ id }))].map(item => [item.id, item])).values()];
    const fate = { kept: 0, notReturned: 0, droppedAsRepeat: 0, excluded: {} };
    for (const item of before) {
      const raw = rawById.get(item.id);
      if (!raw) { fate.notReturned++; continue; }
      if (keptIds.has(item.id)) { fate.kept++; continue; }
      const reasons = normaliseItem(raw, now).excludeReasons;
      if (!reasons.length) fate.droppedAsRepeat++;
      for (const r of reasons) fate.excluded[r] = (fate.excluded[r] || 0) + 1;
    }
    console.log(`PCs listed in the last day (${before.length}): ${JSON.stringify(fate)}`);
  }
  console.log(`Fetched ${raw.length} listings; kept ${normal.length} ${JSON.stringify(sections)}. Left out: ${JSON.stringify(why)}`);
  const history = await readJson('data/history.json').catch(() => []);
  const deals = scoreDeals(normal, history, now);
  await writeJson('data/history.json', updateHistory(history, deals, now));
  await writeJson('data/deals.json', { refreshedAt: now.toISOString(), fixtureMode: !process.env.EBAY_CLIENT_ID || !process.env.EBAY_CLIENT_SECRET, failures: [], items: deals });
  console.log(`Refreshed ${deals.length} eligible deals.`);
} catch (error) {
  if (!previous.items?.length) throw error;
  previous.failures = [...(previous.failures || []), { at: now.toISOString(), message: error.message }].slice(-20);
  await writeJson('data/deals.json', previous);
  console.error(`Refresh failed; kept ${previous.items.length} last-good deals: ${error.message}`);
}
