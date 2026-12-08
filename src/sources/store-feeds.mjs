// Store product feeds from affiliate networks (Awin, Commission Factory). These are the only way store
// listings reach the site: official feeds the stores give approved affiliates, never scraping.
// Each feed's address is private and comes from an environment variable named in config/stores.json.
// Feed rows become eBay-shaped items so the same parser and scorer handle them; description text is
// used only to read the parts and is never stored.
import zlib from 'node:zlib';

const lower = value => String(value ?? '').toLowerCase();

// ---------- reading a feed file ----------

// Feeds arrive as plain text, gzip, or a zip holding one file.
export function feedText(buffer) {
  const bytes = Buffer.from(buffer);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) return zlib.gunzipSync(bytes).toString('utf8');
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    // First entry of a zip file: local header is 30 bytes, then the name and extra field.
    const method = bytes.readUInt16LE(8), size = bytes.readUInt32LE(18);
    const nameLength = bytes.readUInt16LE(26), extraLength = bytes.readUInt16LE(28);
    const start = 30 + nameLength + extraLength;
    // Size can be 0 when the zip writer put it after the data; inflate then stops at the end of the stream.
    const body = size ? bytes.subarray(start, start + size) : bytes.subarray(start);
    if (method === 0) return body.toString('utf8');
    if (method === 8) return zlib.inflateRawSync(body).toString('utf8');
    throw new Error(`Unsupported zip compression (${method})`);
  }
  return bytes.toString('utf8').replace(/^﻿/, '');
}

// Comma, tab, pipe or semicolon separated values, with quoted fields (RFC 4180).
export function parseDelimited(text) {
  const lineEnd = text.search(/\r?\n/), firstLine = lineEnd < 0 ? text : text.slice(0, lineEnd);
  const delimiter = [',', '\t', '|', ';'].map(d => [d, firstLine.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === delimiter) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(x => x !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); if (row.some(x => x !== '')) rows.push(row); }
  const [head = [], ...body] = rows;
  const keys = head.map(h => h.trim());
  return body.map(r => Object.fromEntries(keys.map((k, n) => [k, (r[n] ?? '').trim()])));
}

const decodeXml = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&').trim();

// Simple XML feeds: one element per product with one child element per field.
function parseXml(text) {
  const tag = ['product', 'item', 'entry', 'offer'].find(t => new RegExp(`<${t}[\\s>]`, 'i').test(text));
  if (!tag) return [];
  return [...text.matchAll(new RegExp(`<${tag}[\\s>][\\s\\S]*?</${tag}>`, 'gi'))].map(m => {
    const row = {};
    for (const f of m[0].matchAll(/<([\w:.-]+)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g)) if (!(f[1].toLowerCase() === tag)) row[f[1]] = decodeXml(f[2]);
    return row;
  });
}

export function feedRows(text) {
  const t = text.trim();
  if (t.startsWith('<')) return parseXml(t);
  if (t.startsWith('[') || t.startsWith('{')) {
    const json = JSON.parse(t);
    return Array.isArray(json) ? json : json.products || json.items || json.data || [];
  }
  return parseDelimited(t);
}

// ---------- turning a row into a listing ----------

// Field names differ between networks and between feed settings, so each value has a list of likely names.
const FIELDS = {
  id: ['aw_product_id', 'merchant_product_id', 'product_id', 'productid', 'id', 'sku', 'code'],
  title: ['product_name', 'productname', 'name', 'title'],
  price: ['search_price', 'store_price', 'display_price', 'sale_price', 'saleprice', 'price', 'price_inc_gst'],
  url: ['aw_deep_link', 'deeplink', 'deep_link', 'trackingurl', 'tracking_url', 'affiliate_url', 'link', 'url', 'producturl', 'product_url'],
  image: ['merchant_image_url', 'large_image', 'aw_image_url', 'image_url', 'imageurl', 'image', 'image_link'],
  category: ['merchant_category', 'category_name', 'categoryname', 'category', 'product_type', 'producttype'],
  brand: ['brand_name', 'brand', 'manufacturer'],
  specs: ['specifications', 'specification', 'specs', 'product_short_description', 'short_description', 'description', 'long_description'],
  stock: ['in_stock', 'instock', 'stock_status', 'availability', 'stock'],
  shipping: ['delivery_cost', 'shipping_cost', 'shipping', 'delivery'],
  condition: ['condition', 'product_condition'],
  currency: ['currency']
};
export function field(row, name) {
  const keys = Object.keys(row);
  for (const alias of FIELDS[name]) {
    const key = keys.find(k => k.toLowerCase().replace(/\s+/g, '_') === alias);
    if (key && String(row[key]).trim() !== '') return String(row[key]).trim();
  }
  return '';
}

const money = value => { const n = Number(String(value).replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? n : 0; };

// A link or photo is only kept on https, at one of the store's own domains (or a subdomain of one).
export function allowedUrl(value, hosts = []) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return '';
    const host = url.hostname.toLowerCase();
    return hosts.some(h => host === h || host.endsWith('.' + h)) ? url.toString() : '';
  } catch { return ''; }
}

const DISCRETE_GPU = /\b(?:RTX|GTX)\s?-?\d{4}|\bRX\s?-?\d{4}|\bArc\s?[AB]\d{3}\b/i;
const LAPTOP = /\b(?:laptop|notebook)s?\b/i;
const DESKTOP = /\b(?:gaming\s*(?:pc|desktop|computer|system|rig)s?|desktop(?:\s*pc)?s?|pre-?built|tower\s*pc|computer\s*system)\b/i;
const NOT_A_PC = /\b(?:graphics\s*card|video\s*card|gpu\s*only|motherboard|monitor|keyboard|mouse|headset|controller|case\s*only|power\s*supply|cooler|warranty|upgrade|bundle\s*add)\b/i;

// Why a feed row isn't listed (counts only are logged), or null when it is a gaming PC or laptop.
export function skipReason(row) {
  const title = field(row, 'title'), category = field(row, 'category'), both = `${title} ${category}`;
  if (!title || !field(row, 'url')) return 'missing title or link';
  if (!money(field(row, 'price'))) return 'missing price';
  const currency = field(row, 'currency');
  if (currency && currency.toUpperCase() !== 'AUD') return 'not in AUD';
  const stock = lower(field(row, 'stock'));
  if (stock && /^(?:0|no|false|n)$|out\s*of\s*stock|sold\s*out|discontinued|pre-?order/.test(stock)) return 'out of stock';
  if (NOT_A_PC.test(title) && !LAPTOP.test(title) && !DESKTOP.test(title)) return 'not a PC';
  if (!LAPTOP.test(both) && !DESKTOP.test(both)) return 'not a PC';
  if (!DISCRETE_GPU.test(`${title} ${field(row, 'specs')}`)) return 'no graphics card named';
  return null;
}

export function feedItem(row, store, now = new Date()) {
  const title = field(row, 'title'), category = field(row, 'category');
  const specsText = field(row, 'specs').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 2000);
  const condition = lower(field(row, 'condition'));
  const shipping = field(row, 'shipping');
  return {
    itemId: `${store.id}-${String(field(row, 'id') || title).replace(/[^A-Za-z0-9]+/g, '-').slice(0, 60)}`,
    title,
    price: { value: money(field(row, 'price')), currency: 'AUD' },
    image: { imageUrl: field(row, 'image') },
    itemAffiliateWebUrl: field(row, 'url'),
    condition: /refurb/.test(condition) ? 'Refurbished' : /used|pre-?owned/.test(condition) ? 'Used' : 'New',
    conditionId: /refurb/.test(condition) ? 2000 : /used|pre-?owned/.test(condition) ? 3000 : 1000,
    itemLocation: { country: 'AU' },
    shippingOptions: shipping !== '' ? [{ shippingCost: { value: String(money(shipping)) } }] : [],
    // Read for parts only; normaliseItem never copies item specifics into what is stored.
    itemSpecifics: [field(row, 'brand') && { name: 'Brand', value: field(row, 'brand') }, category && { name: 'Category', value: category }, specsText && { name: 'Specifications', value: specsText }].filter(Boolean),
    itemCreationDate: now.toISOString(),
    _fakeStore: store.name,
    _rigwatchCategory: LAPTOP.test(`${title} ${category}`) ? 'laptop' : 'desktop',
    _retail: store.id
  };
}

// After normaliseItem: swap in the store's own link and photo (normaliseItem only keeps eBay ones).
export function finishRetail(normal, raw, store) {
  return {
    ...normal,
    retail: store.id, store: store.name, sellerLabel: undefined,
    url: allowedUrl(raw.itemAffiliateWebUrl, store.linkHosts),
    image: allowedUrl(raw.image?.imageUrl, store.imageHosts) || null
  };
}

export async function fetchStoreFeed(store, env = process.env, fetcher = fetch) {
  const address = env[store.feedEnv];
  if (!address) return { store, rows: [], skipped: 'no feed address' };
  const response = await fetcher(address, { headers: { 'user-agent': 'RigwatchDeals/1.0 (+https://rigwatchdeals.com.au)' } });
  if (!response.ok) throw new Error(`${store.name} feed returned ${response.status}`);
  const rows = feedRows(feedText(Buffer.from(await response.arrayBuffer())));
  return { store, rows };
}
