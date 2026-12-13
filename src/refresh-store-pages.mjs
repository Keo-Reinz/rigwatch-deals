import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { root, readJson } from './util.mjs';
import { normaliseItem } from './normalise.mjs';
import { allowedUrl, finishRetail } from './sources/store-feeds.mjs';
import { connectors } from './sources/store-pages/connectors.mjs';
import { politeStoreReader, StoreReadError } from './sources/store-pages/fetcher.mjs';

export const STORE_PAGES_FILE = 'data/store-pages.json';
const HOUR = 60 * 60 * 1000;
const DETAIL_LIMIT = 6;
const PAGE_LIMIT = 4;
const time = value => Date.parse(value) || 0;
const iso = now => new Date(now).toISOString();
const available = stock => !['out-of-stock', 'preorder'].includes(stock);

function productUrl(value, base, store) {
  try {
    const url = new URL(value, base);
    url.hash = '';
    for (const key of url.searchParams.keys().toArray()) {
      if (/^utm_|^(?:gclid|fbclid)$/i.test(key)) url.searchParams.delete(key);
    }
    return value && allowedUrl(url.href, store.linkHosts);
  } catch { return ''; }
}

function photoUrl(value, base, store) {
  if (!store.photos || !value) return '';
  try { return allowedUrl(new URL(value, base).href, store.imageHosts); } catch { return ''; }
}

function listingRow(item, base, kind, store) {
  const url = productUrl(item.url, base, store);
  const title = item.title?.trim();
  const price = Number(item.price);
  if (!url || !title || !Number.isFinite(price) || price <= 0) return null;
  return {
    url, title, price, wasPrice: item.wasPrice > price ? item.wasPrice : null,
    stock: item.stock || null, image: photoUrl(item.image, base, store),
    parts: item.parts || {}, kind, configurable: !!item.configurable,
  };
}

// A missing category or changed layout keeps the previous good observations until expiry.
// A robots exclusion skips that URL. All other read errors stop this store for the run.
async function category(get, store, job) {
  let page;
  try { page = await get(job.url, store); }
  catch (error) {
    if (error.kind === 'robots') return null;
    throw error;
  }
  if (page.gone) return null;
  const parsed = connectors[store.id].parseListing(page.body, page.url, job.kind);
  return {
    parsed: parsed.items.length,
    items: parsed.items.map(item => listingRow(item, page.url, job.kind, store)).filter(Boolean),
    next: parsed.nextUrl && { url: parsed.nextUrl, kind: job.kind, depth: job.depth + 1 },
  };
}

function observe(products, item, now) {
  const old = products[item.url];
  const detail = old?.row.title === item.title ? old.detail : null;
  products[item.url] = { row: item, detail, seenAt: iso(now), firstSeenAt: old?.firstSeenAt || old?.seenAt || iso(now) };
}

async function readStore(get, store, products, now, dryRun = false) {
  const jobs = ['pc', 'laptop'].flatMap(kind => (store[kind] || []).map(url => ({ kind, url, depth: 1 })));
  const found = new Map();
  const visited = new Set();
  const counts = { pages: 0, parsed: 0, available: 0, details: 0, skipped: 0 };
  for (const job of jobs) {
    if (visited.has(job.url)) continue;
    visited.add(job.url);
    const page = await category(get, store, job);
    if (page) {
      counts.pages++;
      counts.parsed += page.parsed;
      for (const item of page.items) {
        const prior = found.get(item.url);
        if (prior && available(item.stock) && (item.kind !== 'laptop' || !available(prior.stock))) continue;
        found.set(item.url, item);
        if (!dryRun) observe(products, item, now());
      }
      if (page.next && job.depth < PAGE_LIMIT) jobs.push(page.next);
    } else counts.skipped++;
    if (dryRun) break;
  }
  counts.available = [...found.values()].filter(item => available(item.stock)).length;
  if (dryRun) return counts;

  for (const item of found.values()) {
    if (counts.details >= DETAIL_LIMIT) break;
    if (!available(item.stock) || products[item.url].detail) continue;
    counts.details++;
    let page;
    try { page = await get(item.url, store); }
    catch (error) {
      if (error.kind !== 'robots') throw error;
      // Cache the skip for this title so blocked details never crowd out other products.
      products[item.url].detail = {};
      continue;
    }
    if (page.gone) {
      products[item.url].detail = { stock: 'out-of-stock' };
      continue;
    }
    const detail = connectors[store.id].parseProduct(page.body);
    products[item.url].detail = {
      parts: detail.parts,
      image: photoUrl(detail.image, page.url, store),
      // Listing stock, when present, is read again on every refresh.
      stock: detail.stock || null,
    };
    if (!available(detail.stock)) products[item.url].row.stock = detail.stock;
  }
  return counts;
}

export function currentStoreProducts(state, now = Date.now()) {
  return Object.fromEntries(Object.entries(state?.products || {}).filter(([, product]) => now - time(product.seenAt) < 24 * HOUR));
}

export async function refreshStorePages(stores, previous, { now = Date.now, get, report = console.log } = {}) {
  const deadline = now() + 10 * 60 * 1000;
  get ||= politeStoreReader({ now, deadline });
  const next = { stores: {} };
  for (const store of stores.filter(s => s.enabled)) {
    const last = previous?.stores?.[store.id];
    next.stores[store.id] = { ...last, products: currentStoreProducts(last, now()) };
  }
  const oldest = stores.filter(s => s.enabled).sort((a, b) => time(next.stores[a.id].attemptedAt) - time(next.stores[b.id].attemptedAt));
  for (const store of oldest) {
    if (now() >= deadline) break;
    const state = next.stores[store.id];
    if (now() - time(state.attemptedAt) < store.minHours * HOUR || time(state.retryAt) > now()) continue;
    state.attemptedAt = iso(now());
    delete state.retryAt;
    try {
      const counts = await readStore(get, store, state.products, now);
      report(store.name + ': ' + JSON.stringify(counts));
    } catch (error) {
      if (error.retryAt) state.retryAt = iso(error.retryAt);
      report(store.name + ': ' + (error.kind ? error.kind + ' — ' + error.message : 'parser failed'));
    }
  }
  for (const state of Object.values(next.stores)) state.products = currentStoreProducts(state, now());
  return next;
}

export function storePageItems(stores, state, now = new Date()) {
  const items = [];
  for (const store of stores.filter(s => s.enabled)) {
    for (const { row, detail, seenAt, firstSeenAt } of Object.values(currentStoreProducts(state?.stores?.[store.id], +now))) {
      const url = productUrl(row.url, row.url, store);
      const stock = row.stock || detail?.stock || null;
      if (!url || !available(stock)) continue;
      const target = new URL(url);
      target.searchParams.set('utm_source', 'rigwatchdeals');
      target.searchParams.set('utm_medium', 'referral');
      const raw = {
        itemId: 'web-' + createHash('sha256').update(url).digest('hex').slice(0, 12),
        title: row.title, price: { value: row.price, currency: 'AUD' },
        image: { imageUrl: photoUrl(row.image || detail?.image, url, store) },
        itemAffiliateWebUrl: target.href,
        itemLocation: { country: 'AU', city: store.pickup?.suburb, stateOrProvince: store.pickup?.state },
        itemSpecifics: Object.entries({ ...detail?.parts, ...row.parts }).map(([name, value]) => ({ name, value })),
        itemCreationDate: firstSeenAt || seenAt, condition: 'New', _fakeStore: store.name,
        _rigwatchCategory: row.kind === 'laptop' ? 'laptop' : 'desktop',
      };
      const normal = normaliseItem(raw, new Date(seenAt), 'website');
      if (normal.excluded || !['full', 'laptop'].includes(normal.section)) continue;
      items.push({
        ...finishRetail(normal, raw, store), affiliate: false, storeSlug: store.slug, stock,
        wasPrice: row.wasPrice, configurable: row.configurable,
      });
    }
  }
  return items;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { stores } = await readJson('config/store-pages.json');
  const args = process.argv.slice(2);
  if (args.length) {
    const store = stores.find(s => s.id === args[2]);
    if (args.length !== 3 || args[0] !== '--dry-run' || args[1] !== '--store' || !store?.enabled) {
      console.error('Usage: node src/refresh-store-pages.mjs --dry-run --store <enabled-store-id>');
      process.exitCode = 1;
    } else {
      try {
        console.log(JSON.stringify({ store: store.id, ...await readStore(politeStoreReader(), store, {}, Date.now, true) }));
      } catch (error) {
        console.log(JSON.stringify({ store: store.id, status: error instanceof StoreReadError ? error.kind : 'parser', message: error.message }));
        process.exitCode = 1;
      }
    }
  } else {
    const previous = await readJson(STORE_PAGES_FILE).catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    const state = await refreshStorePages(stores, previous);
    const file = path.join(root, STORE_PAGES_FILE);
    await fs.writeFile(file + '.tmp', JSON.stringify(state, null, 2) + '\n');
    await fs.rename(file + '.tmp', file);
  }
}
