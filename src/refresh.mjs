import { fetchEbayItems } from './sources/ebay.mjs';
import { normaliseItems, normaliseItem } from './normalise.mjs';
import { scoreDeals, scoreAlongside } from './scorer.mjs';
import { lowRatedListings, lowRatedSafe } from './low-rated.mjs';
import { updateHistory } from './history.mjs';
import { readJson, writeJson, siteConfig } from './util.mjs';
import { fetchItemDetails } from './sources/item-details.mjs';
import { selectDetailCandidates, pruneItemCache } from './refresh-selection.mjs';
import { applyVariation, listingId } from './options.mjs';
import { resolveLocation } from './locate.mjs';
import { collectPartPrices, livePriceShape } from './sources/part-prices.mjs';

const now = new Date();
const previous = await readJson('data/deals.json').catch(() => ({ items: [], refreshedAt: null, failures: [] }));
try {
  let raw = await fetchEbayItems();
  const cache = await readJson('data/items-cache.json').catch(() => ({}));
  const sellersConfig = await readJson('config/sellers.json');
  const known = new Map(sellersConfig.sellers.filter(s => !s.username.startsWith('TODO_')).map(s => [s.username.toLowerCase(), s.store]));
  const searchable = raw.map(item => ({ ...item, _fakeStore: item._fakeStore || known.get(String(item.seller?.username || '').toLowerCase()) || '' }));
  const laptopRows = searchable.filter(x => /\b(?:laptop|notebook)\b/i.test(x.title || ''));
  const desktopRows = searchable.filter(x => !/\b(?:laptop|notebook)\b/i.test(x.title || ''));
  // Detail requests read up to 20 listings each. Desktops first (up to 20 requests, so vague-title listings get their
  // descriptions read), laptops get the rest, including gaming laptops whose title doesn't name the graphics chip.
  const detailMax = siteConfig.maxDetailCallsPerRun ?? 28;
  // eBay's getItems (20 per call) is a limited-release method; turn on only once the app is approved for it.
  const batchDetails = siteConfig.batchDetails === true, perCall = batchDetails ? 20 : 1;
  const desktopCandidates = selectDetailCandidates(desktopRows, cache, Math.min(20, detailMax), now, { perCall });
  const laptopCandidates = selectDetailCandidates(laptopRows, cache, Math.max(0, detailMax - Math.ceil(desktopCandidates.calls)), now, { laptop: true, perCall });
  const candidates = { items: [...desktopCandidates.items, ...laptopCandidates.items], kept: desktopCandidates.kept + laptopCandidates.kept, lowRated: desktopCandidates.lowRated + laptopCandidates.lowRated };
  const detailResult = await fetchItemDetails(candidates.items.map(x => x.itemId), { cache, maxCalls: siteConfig.maxDetailCallsPerRun ?? 300, batch: batchDetails });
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
  console.log(`Details: fetched ${detailResult.fetched} (${detailResult.fetchedIds.filter(id => laptopRows.some(x => x.itemId === id)).length} laptops) and ${detailResult.fetchedGroups} option groups in ${detailResult.calls} calls (kept ${fetchedKept}, second chance or lower-rated ${detailResult.fetched - fetchedKept}; lower-rated picked ${candidates.lowRated}); cache size ${Object.keys(prunedCache).length - 1}`);
  // Counts only (no listing or member data): why listings were left out.
  // Counts only: which graphics the laptops we can't score name (or don't), so the laptop table can grow.
  {
    const chips = {};
    const chipOf = text => (text.match(/\b(?:RTX|GTX|MX)\s*-?\s*[A-Z]?\d{3,4}\s*(?:Ti|Super)?|\bRX\s*\d{4}[MS]?\b|\bRadeon\s*(?:RX\s*)?\d{3,4}[MS]?\b|\bArc\s*[AB]?\d{3}[MV]?\b|\bIris\s*Xe\b|\bUHD\b|\bRTX\s*A\d{3,4}\b|\bQuadro\b/i)?.[0] || 'no graphics named').replace(/\s+/g, ' ').toUpperCase();
    for (const item of decorated) {
      const n = normaliseItem(item, now);
      if (!n.excludeReasons.includes('laptop graphics not supported')) continue;
      const text = `${item.title || ''} ${(item.itemSpecifics || []).map(s => `${s.name} ${s.value}`).join(' ')}`;
      const chip = chipOf(text); chips[chip] = (chips[chip] || 0) + 1;
    }
    console.log(`Laptop graphics left out: ${JSON.stringify(Object.fromEntries(Object.entries(chips).sort((a, b) => b[1] - a[1]).slice(0, 40)))}`);
  }
  const why = {};
  for (const item of decorated) for (const r of normaliseItem(item, now).excludeReasons) why[r] = (why[r] || 0) + 1;
  const sections = {}; for (const item of normal) sections[item.section] = (sections[item.section] || 0) + 1;
  // Counts only (no seller identity): how many more PCs each seller cut-off would let in, by tab.
  // Only listings whose sole problem is the seller rule are counted, repeats removed.
  {
    const cutoffs = [[98, 100], [98, 50], [98, 20], [97, 100], [97, 50], [97, 30], [96, 30], [95, 20], [95, 10], [90, 10], [0, 0]];
    const seen = new Set(normal.map(item => item.id));
    const sellerOnly = decorated.map(item => ({ item, n: normaliseItem(item, now) }))
      .filter(({ n }) => n.excludeReasons.length === 1 && n.excludeReasons[0] === 'seller below threshold')
      .filter(({ item, n }) => { const key = `${n.title.toLowerCase().replace(/\s+/g, ' ')}|${n.price}`; if (seen.has(n.id) || seen.has(key)) return false; seen.add(n.id); seen.add(key); return true; });
    const extra = {};
    for (const [pct, count] of cutoffs) {
      const passing = sellerOnly.filter(({ n }) => n.sellerFeedbackPercentage >= pct && n.sellerRatings >= count);
      const bySection = {}; for (const { n } of passing) bySection[n.section] = (bySection[n.section] || 0) + 1;
      extra[`${pct}%/${count}+`] = { total: passing.length, ...bySection };
    }
    console.log(`Seller cut-offs, extra PCs each would add: ${JSON.stringify(extra)}`);
  }
  console.log(`Fetched ${raw.length} listings; kept ${normal.length} ${JSON.stringify(sections)}. Left out: ${JSON.stringify(why)}`);
  const history = await readJson('data/history.json').catch(() => []);
  const priceData = await collectPartPrices({ deals: normal, now: now.getTime() }).catch(async error => {
    console.error(`Part price refresh skipped: ${error.message}`);
    return await readJson('data/part-prices.json').catch(() => readJson('fixtures/part-prices.json').catch(() => ({ exact: {} })));
  });
  const deals = scoreDeals(normal, history, now, livePriceShape(priceData));
  await writeJson('data/history.json', updateHistory(history, deals, now));
  await writeJson('data/deals.json', { refreshedAt: now.toISOString(), fixtureMode: !process.env.EBAY_CLIENT_ID || !process.env.EBAY_CLIENT_SECRET, failures: [], items: deals });
  console.log(`Refreshed ${deals.length} eligible deals.`);
  // Lower-rated sellers: shown only when a visitor switches them on. A failure here never affects the main deals.
  try {
    const low = lowRatedListings(decorated, normal, now);
    const scoredLow = scoreAlongside(low, deals, history, now, livePriceShape(priceData)).filter(lowRatedSafe);
    await writeJson('data/lowrated.json', { refreshedAt: now.toISOString(), items: scoredLow });
    console.log(`Lower-rated sellers: ${scoredLow.length} listings kept, ${low.length - scoredLow.length} left out by the safety floor.`);
  } catch (error) { console.error(`Lower-rated listings skipped: ${error.message}`); }
} catch (error) {
  if (!previous.items?.length) throw error;
  previous.failures = [...(previous.failures || []), { at: now.toISOString(), message: error.message }].slice(-20);
  await writeJson('data/deals.json', previous);
  console.error(`Refresh failed; kept ${previous.items.length} last-good deals: ${error.message}`);
}
