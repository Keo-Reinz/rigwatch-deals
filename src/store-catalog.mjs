import { allowedUrl } from './sources/store-feeds.mjs';

// Keep feed and eBay spellings grouped under the same existing store route.
export function identifyEbayStores(items, stores) {
  const byName = new Map(stores.map(store => [store.ebayName || store.name, store]));
  return items.map(item => {
    const store = byName.get(item.store);
    return { ...item, channel: 'ebay', affiliate: true, known: !!item.store,
      ...(item.store ? { seller: store?.name || item.store, store: store?.name || item.store, storeSlug: store?.slug } : {}) };
  });
}

export function feedStoreItems(items, stores) {
  const byId = new Map(stores.map(store => [store.id, store]));
  return items.flatMap(item => {
    const store = byId.get(item.retail);
    const url = store && allowedUrl(item.url, store.linkHosts);
    if (!url) return [];
    return [{ ...item, url, image: allowedUrl(item.image, store.imageHosts) || null,
      store: store.name, seller: store.name, channel: 'web', affiliate: true, known: true }];
  });
}

function fingerprint(item) {
  const { cpu, gpu, ram, storage } = item.specs || {};
  const model = cpu?.name?.toLowerCase().replace(/^(?:amd|intel)\s+/, '').replace(/[^a-z0-9]/g, '');
  const graphics = gpu?.key || gpu?.name;
  const memory = ram?.gb || item.ram;
  const sizes = storage?.map(drive => drive.gb).sort((a, b) => a - b);
  if (!model || cpu?.unknown || !graphics || !memory || !sizes?.length || !sizes.every(n => n > 0)) return null;
  return JSON.stringify([item.store, item.section, item.cond || 'New', !!item.specs.laptop?.used, graphics, model, memory, sizes]);
}

// Match once across channels using stated parts, closest price first when there are several candidates.
// Each surviving card keeps its scores, with the other offer on the breakdown.
export function mergeStoreOffers(cards, originals) {
  const byId = new Map(originals.map(item => [item.id, item]));
  const groups = new Map();
  for (const card of cards) {
    if (!card.known || !card.url || card.lr) continue;
    const key = fingerprint(byId.get(card.id) || {});
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, { web: [], ebay: [] });
    groups.get(key)[card.channel]?.push(card);
  }
  const hidden = new Set(), kept = new Map();
  for (const { web, ebay } of groups.values()) {
    const pairs = web.flatMap(a => ebay.filter(b => Math.max(a.p, b.p) <= 1.15 * Math.min(a.p, b.p)
      && a.p > 0 && b.p > 0 && (!a.vr || !b.vr || a.vr === b.vr)).map(b => [a, b]));
    pairs.sort(([a, b], [c, d]) => Math.abs(a.p - b.p) - Math.abs(c.p - d.p));
    for (const [webOffer, ebayOffer] of pairs) {
      if ([webOffer, ebayOffer].some(d => kept.has(d.id) || hidden.has(d.id))) continue;
      const [winner, other] = webOffer.p < ebayOffer.p ? [webOffer, ebayOffer] : [ebayOffer, webOffer];
      const { id, slug, url, p, ship, channel, seller, affiliate, configurable } = other;
      const borrowed = winner.channel === 'web' && !winner.img && /^https:\/\/i\.ebayimg\.com\//i.test(other.img || '');
      kept.set(winner.id, {
        ...winner, img: borrowed ? other.img : winner.img,
        also: { id, slug, url, p, ship, channel, seller, affiliate, configurable },
      });
      hidden.add(id);
    }
  }
  return cards.filter(d => !hidden.has(d.id)).map(d => kept.get(d.id) || d);
}

export function activeStoreImageHosts(cards, stores) {
  const active = new Set(cards.filter(d => d.channel === 'web').map(d => d.storeId));
  return [...new Set(stores.filter(s => active.has(s.id) && s.enabled !== false && s.photos !== false)
    .flatMap(s => s.imageHosts))];
}
