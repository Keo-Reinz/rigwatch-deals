// Store listings from affiliate product feeds (run after the eBay refresh).
// eBay stays the front of the site; these go on the separate Retailers tab, scored on the same scale:
// each store PC is scored alongside the current eBay PCs, but never changes the eBay scores.
// A store whose feed address isn't set is skipped quietly; a failing feed keeps its last good listings.
import { normaliseItem } from './normalise.mjs';
import { scoreDeals } from './scorer.mjs';
import { updateHistory } from './history.mjs';
import { readJson, writeJson } from './util.mjs';
import { fetchStoreFeed, skipReason, feedItem, finishRetail } from './sources/store-feeds.mjs';
import { livePriceShape } from './sources/part-prices.mjs';
import { pathToFileURL } from 'node:url';

export function retailListings(rows, store, now = new Date()) {
  const why = {}, items = [], seen = new Set();
  for (const row of rows) {
    const reason = skipReason(row);
    if (reason) { why[reason] = (why[reason] || 0) + 1; continue; }
    const raw = feedItem(row, store, now);
    const normal = normaliseItem(raw, now);
    if (normal.excluded) { for (const r of normal.excludeReasons) why[r] = (why[r] || 0) + 1; continue; }
    const item = finishRetail(normal, raw, store);
    if (!item.url) { why['link not on the store domain'] = (why['link not on the store domain'] || 0) + 1; continue; }
    const key = `${item.title.toLowerCase().replace(/\s+/g, ' ')}|${item.price}`;
    if (seen.has(item.id) || seen.has(key)) continue;
    seen.add(item.id); seen.add(key);
    items.push(item);
  }
  return { items, why };
}

// Score store PCs against the eBay PCs of the same graphics card; only the store rows are returned.
export function scoreRetail(retailItems, ebayItems, history, now, livePrices) {
  if (!retailItems.length) return [];
  const ebay = ebayItems.filter(i => !i.retail);
  return scoreDeals([...ebay, ...retailItems], history, now, livePrices).filter(i => i.retail);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const now = new Date();
  const stores = (await readJson('config/stores.json')).stores;
  const previous = await readJson('data/retail.json').catch(() => ({ items: [], stores: {} }));
  const ebay = (await readJson('data/deals.json').catch(() => ({ items: [] }))).items || [];
  const history = await readJson('data/history.json').catch(() => []);
  const retailHistory = await readJson('data/retail-history.json').catch(() => []);
  const livePrices = livePriceShape(await readJson('data/part-prices.json').catch(() => ({})));
  const all = [], status = {};
  for (const store of stores) {
    try {
      const feed = await fetchStoreFeed(store);
      if (feed.skipped) { status[store.id] = { skipped: feed.skipped }; continue; }
      const { items, why } = retailListings(feed.rows, store, now);
      console.log(`${store.name}: ${feed.rows.length} feed rows, kept ${items.length}. Left out: ${JSON.stringify(why)}`);
      status[store.id] = { rows: feed.rows.length, kept: items.length, checkedAt: now.toISOString() };
      all.push(...items);
    } catch (error) {
      // Last good listings are kept for up to a day, so a broken feed never shows stale store prices for long.
      const kept = (previous.items || []).filter(i => i.retail === store.id && now - new Date(i.checkedAt || 0) < 86400000);
      console.error(`${store.name} feed failed; kept ${kept.length} last-good listings: ${error.message}`);
      status[store.id] = { failed: error.message.slice(0, 200), at: now.toISOString(), kept: kept.length };
      all.push(...kept);
    }
  }
  // No store feed set up yet and nothing listed before: leave data/ untouched.
  if (Object.values(status).every(s => s.skipped) && !(previous.items || []).length) { console.log('No store feeds set up yet.'); process.exit(0); }
  const scored = scoreRetail(all, ebay, [...history, ...retailHistory], now, livePrices);
  if (scored.length) await writeJson('data/retail-history.json', updateHistory(retailHistory, scored, now));
  await writeJson('data/retail.json', { refreshedAt: now.toISOString(), stores: status, items: scored });
  console.log(`Store listings: ${scored.length}.`);
}
