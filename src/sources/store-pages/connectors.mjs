// Card and spec selectors adapted from Rigwatch's retailer connectors.
// Each parser returns facts only. Page markup and product descriptions stay in memory.
const entities = { amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>', ndash: '–', mdash: '—' };
const decode = value => String(value ?? '').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
  if (entity.startsWith('#')) {
    const code = /^#x/i.test(entity) ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : match;
  }
  return entities[entity.toLowerCase()] ?? match;
});
const line = html => decode(String(html ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const match = (html, pattern, group = 1) => html.match(pattern)?.[group] || '';
const money = value => Number(String(value ?? '').replace(/,/g, '').match(/\d+(?:\.\d{1,2})?/)?.[0]) || null;
const cards = (html, marker) => html.split(marker).slice(1);
const image = html => match(html, /<img\b[^>]*?\s(?:data-src|src)=["']([^"']+)["']/i);
const firstImage = value => [value].flat(2).map(i => typeof i === 'string' ? i : i?.contentUrl || i?.url).find(Boolean);
const absolute = (value, base) => {
  try { return value ? new URL(decode(value), base).href : ''; } catch { return ''; }
};
const availability = value => {
  const status = String(value ?? '').replace(/[\s_-]/g, '').toLowerCase();
  if (/outofstock|soldout|discontinued|notavailable|notinstock|unavailable|nostock/.test(status)) return 'out-of-stock';
  if (/preorder|backorder|incoming|specialorder|onorder/.test(status)) return 'preorder';
  if (/instock|limited|available|read(y|ytoship)|onlineonly|otherstore|transfer|builttoorder/.test(status)) return 'in-stock';
  return null;
};

const partLabels = [
  ['CPU', /^(?:cpu|processor(?: model)?)$/i],
  ['Graphics Card', /^(?:graphics(?: card)?|gpu|video card)$/i],
  ['Memory', /^(?:memory(?: \(ram\))?|ram|system memory)$/i],
  ['Storage', /^(?:storage|internal storage|ssd|primary storage|os drive|hard drive)$/i],
  ['Secondary Storage', /^secondary storage$/i],
  ['Power Supply', /^(?:power supply|psu)$/i],
  ['Motherboard', /^(?:motherboard|mainboard)$/i],
  ['CPU Cooler', /^(?:cpu cooler|cooler|cooling)$/i],
  ['Case', /^(?:case|chassis|pc case)$/i],
  ['Display Size', /^(?:display(?: size)?|screen(?: size)?)$/i],
  ['Refresh Rate', /^refresh rate$/i],
  ['Resolution', /^resolution$/i],
];
const option = /\b(?:optional|upgrade to|choose from|up to|add[- ]?on|or equivalent)\b/i;

function partPairs(pairs) {
  const parts = {};
  for (const [rawKey, rawValue] of pairs) {
    const key = line(rawKey).replace(/^(?:included|selected|base)\s+|:\s*$/gi, '');
    const label = partLabels.find(([, pattern]) => pattern.test(key))?.[0];
    const value = line(rawValue);
    if (label && value && value.length <= 180 && !option.test(value)) parts[label] ||= value;
  }
  return parts;
}

function specPairs(html) {
  const pairs = [];
  const base = html.replace(/<(script|style|select|template)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .split(/<h[1-6][^>]*>\s*(?:upgrades?|customi[sz]e|optional extras|related products|you may also like)\b/i)[0];
  for (const [, key, value] of base.matchAll(/<span class="specCardTitle">([^<]+)<\/span>[\s\S]{0,250}?<p class="specCardDesc">([\s\S]*?)<\/p>/gi)) pairs.push([key, value]);
  for (const [, row] of base.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)];
    if (cells.length >= 2 && !option.test(line(cells.slice(2).map(c => c[1]).join(' ')))) pairs.push([cells[0][1], cells[1][1]]);
  }
  for (const [, key, value] of base.matchAll(/<(?:strong|b)[^>]*>([A-Za-z /()-]{2,40}?)\s*:?\s*<\/(?:strong|b)>\s*:?\s*([^<]{3,180})/gi)) pairs.push([key, value]);
  return partPairs(pairs);
}

function jsonLd(html) {
  const objects = [];
  for (const [, block] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const values = [].concat(JSON.parse(block) || []);
      for (const value of values) {
        if (value && typeof value === 'object') objects.push(value, ...[].concat(value['@graph'] || []).filter(Boolean));
      }
    } catch { /* skip malformed structured data */ }
  }
  return objects;
}

const type = (object, name) => [].concat(object?.['@type'] || []).includes(name);
function offerFacts(product) {
  const offers = [].concat(product.offers || []).flatMap(o => [o, ...[].concat(o?.offers || [])]).filter(Boolean);
  const offer = offers.find(o => o.price || o.lowPrice) || offers[0] || {};
  return {
    price: money(offer.price ?? offer.lowPrice),
    stock: availability(offer.availability),
    image: firstImage(product.image),
  };
}

function product(html) {
  const ld = jsonLd(html).find(o => type(o, 'Product')) || {};
  return { ...offerFacts(ld), parts: specPairs(html) };
}

function nextPage(html, url, param) {
  const target = new URL(url);
  const next = Number(target.searchParams.get(param) || 1) + 1;
  if (!new RegExp('[?&]' + param + '=' + next + '(?!\\d)', 'i').test(html)) return '';
  target.searchParams.set(param, String(next));
  return target.href;
}

// The categories on the shared Umart/MSY platform also contain business notebooks.
const gamingLaptop = title => /\b(?:RTX|GTX)\s*-?\s*\d{4}\b|\bRX\s*\d{4}[MS]\b|\bArc\s*[AB]\d{3}M\b/i.test(title)
  && /\b(?:laptop|notebook)\b/i.test(title);
const listing = (items, nextUrl = '') => ({ items, nextUrl });

function centrecom(html, url) {
  const items = [];
  for (const card of cards(html, /<div class="prbox_box"/i)) {
    const link = match(card, /<a href="([^"]+)" class="prbox_link"/i);
    if (!link) continue;
    const icons = [...card.matchAll(/prbox_icon prbox_(green|red|grey|orange|yellow)"><i class="fal fa-([a-z-]+)"/gi)];
    const stockIcons = icons.filter(i => /globe|store/.test(i[2]));
    const points = [...card.matchAll(/<li>([^<]{1,100})<\/li>/gi)].map(m => line(m[1]));
    const parts = partPairs([
      ['CPU', points.find(p => /\b(?:ryzen|core\s+(?:i[3579]|ultra)|i[3579]-\d)/i.test(p))],
      ['Graphics Card', points.find(p => /\b(?:RTX|GTX|RX|Arc)\s*-?\d/i.test(p))],
      ['Memory', points.find(p => /^\d{1,3}\s*GB(?:\s+(?:DDR[45]|RAM).*)?$/i.test(p))],
      ['Storage', points.find(p => /\b(?:SSD|NVMe|HDD)\b/i.test(p))],
    ]);
    items.push({
      url: link, title: line(match(card, /class="prbox_name">([\s\S]*?)<\/div>/i)),
      price: money(match(card, /class="saleprice">([^<]+)/i)), wasPrice: money(match(card, /class="wasprice">([^<]+)/i)),
      image: image(card), parts,
      stock: stockIcons.some(i => i[1] === 'green') ? 'in-stock' : stockIcons.length && stockIcons.every(i => i[1] === 'red') ? 'out-of-stock' : null,
    });
  }
  return listing(items, nextPage(html, url, 'pagenumber'));
}

function umartFamily(html, url, kind) {
  const items = [];
  for (const card of cards(html, /<div class="row goods-item"/i)) {
    const link = card.match(/<div class="goods_name">\s*<a href="([^"]+)"[^>]*title="([^"]*)"/i);
    if (!link) continue;
    const title = decode(link[2]).trim();
    if (/customi[sz]e your|system build|build it!|assembly service/i.test(title) || (kind === 'laptop' && !gamingLaptop(title))) continue;
    const price = money(match(card, /itemprop="price"\s+content="([^"]+)"/i));
    const save = money(match(card, /class="discount">\s*Save\s*\$?([\d,.]+)/i));
    const label = line(match(card, /class="goods_stock[^"]*">([\s\S]*?)<\/span>/i));
    items.push({
      url: link[1], title, price, wasPrice: save && price ? Math.round((price + save) * 100) / 100 : null,
      stock: availability(label) || availability(match(card, /itemprop="availability"\s+href="([^"]+)"/i)),
      image: image(card), configurable: /customi[sz]able/i.test(title),
    });
  }
  return listing(items, nextPage(html, url, 'page'));
}

function ple(html) {
  const encoded = match(html, /window\._initialDataContext\s*=\s*"([^"]+)"/);
  let data;
  try { data = JSON.parse(decodeURIComponent(encoded)); } catch { return listing([]); }
  const items = [];
  for (const entry of Object.values(data || {})) {
    const payload = entry?.data?.data;
    for (const item of payload?.Items || payload?.ItemList?.Items || []) {
      if (!item?.ItemUrl || item.HidePriceFromCategoryListing) continue;
      items.push({
        url: item.ItemUrl, title: decode(item.ItemDescription),
        price: money(item.CustomerPriceIncTax || item.RetailPriceIncTax), wasPrice: money(item.RRPPriceIncTax),
        stock: item.InStock === true ? 'in-stock' : item.InStock === false ? 'out-of-stock' : null,
        parts: partPairs((item.Attributes || []).map(a => [a.Key, a.Value])),
        image: firstImage(item.ImageUrl || item.Image || item.Images),
      });
    }
  }
  return listing(items);
}

function computerAlliance(html) {
  const items = [];
  for (const chunk of cards(html, /<div\b[^>]*class="ca_prodLoopContainer"/i)) {
    const card = chunk.split(/<\/li\s*>/i, 1)[0];
    const link = card.match(/<a href="([^"]+)" class="ca_loopProductTitle[^"]*">([\s\S]*?)<\/a>/i);
    const title = line(link?.[2]);
    if (!link || !/gaming\s*pc/i.test(title)) continue;
    const priceHtml = match(card, /<p\b[^>]*class="ca_loopPriceData"[^>]*>([\s\S]*?)<\/p>/i);
    const previous = match(priceHtml, /<del\b[^>]*>[\s\S]*?<bdi>([\s\S]*?)<\/bdi>/i);
    const current = match(priceHtml, /<ins\b[^>]*>([\s\S]*?)<\/ins>/i) || priceHtml.replace(/<del\b[^>]*>[\s\S]*?<\/del>/gi, '');
    items.push({
      url: link[1], title, price: money(line(match(current, /<bdi>([\s\S]*?)<\/bdi>/i))), wasPrice: money(line(previous)),
      stock: availability(line(match(card, /<span\b[^>]*class="[^"]*\bstock_tags\b[^"]*"[^>]*>([\s\S]*?)<\/span>/i))),
      image: image(card),
    });
  }
  return listing(items);
}

const evaRoles = { cpu: 'CPU', coo: 'CPU Cooler', ram: 'Memory', gfx: 'Graphics Card', hdd1: 'Storage', hdd2: 'Secondary Storage', psu: 'Power Supply', mb: 'Motherboard', cas: 'Case' };
function evatech(html, pageUrl) {
  const items = [];
  for (const chunk of cards(html, /<div\b[^>]*\bclass=["'][^"']*\bprebuilt_container\b[^"']*["'][^>]*>/i)) {
    const card = chunk.split(/<\/a\s*>/i, 1)[0];
    const url = absolute(match(card, /<a\b[^>]*?\shref=["']([^"']+)["']/i), pageUrl);
    if (!url || !/^\/custom-pc\/\d+\/?$/.test(new URL(url).pathname)) continue;
    const titleBlock = match(card, /<div\b[^>]*class=["']prebuilt_title["'][^>]*>([\s\S]*?)<\/div>/i);
    const title = line(match(titleBlock, /<h2\b[^>]*>([\s\S]*?)<\/h2>/i));
    const shown = line(match(card, /<div\b[^>]*class=["']prodprice["'][^>]*>([\s\S]*?)<\/div>/i));
    if (!title || !/^\$\s*\d[\d,]*(?:\.\d{2})?$/.test(shown)) continue;
    const pairs = [...card.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(([, row]) => [
      evaRoles[match(row, /<span\b[^>]*\bid=["']([a-z0-9]+)["']/i)],
      match(row, /<div\b[^>]*class=["']box["'][^>]*>\s*<div\b[^>]*>([\s\S]*?)<\/div>/i),
    ]);
    items.push({ url, title, price: money(shown), stock: /out of stock|sold out/i.test(line(card)) ? 'out-of-stock' : 'in-stock', image: image(card), parts: partPairs(pairs) });
  }
  return listing(items);
}

function aftershock(html) {
  const items = [];
  for (const block of jsonLd(html).filter(o => type(o, 'ItemList'))) {
    for (const entry of block.itemListElement || []) {
      const p = entry?.item || entry;
      if (!p?.url || !p.name) continue;
      const title = decode(p.name).replace(/\s+/g, ' ').trim();
      const bits = title.split(' / ').slice(1).join(' / ').split('|');
      const parts = partPairs([
        ['Graphics Card', bits.find(s => /\b(?:RTX|GTX|RX|Arc)\b/i.test(s))],
        ['CPU', bits.find(s => /\b(?:R[3579]|Ryzen|Ultra|i[3579]|Core)\b/i.test(s))],
        ['Memory', bits.find(s => /\bGB\s*RAM\b/i.test(s))?.replace(/\s+WH$/i, '')],
      ]);
      items.push({ ...offerFacts(p), url: p.url, title: title.replace(/\s+WH$/i, ' White'), parts });
    }
  }
  return listing(items);
}

const shopifyStock = card => /sold.out|out.of.stock/i.test(line(card)) ? 'out-of-stock' : 'in-stock';
function radium(html) {
  const items = [];
  for (const chunk of cards(html, /<div class="rad-product-card">/i)) {
    const card = chunk.split('</product-item>', 1)[0];
    const url = match(card, /href="(\/products\/[^"?#]+)"/i);
    const name = line(match(card, /class="visually-hidden">([^<]+?)\s*—\s*<\/span>View Build/i) || match(card, /<img\b[^>]+\balt="([^"]+)"/i));
    if (!url || !name || /gift card|mouse|keyboard/i.test(name)) continue;
    const parts = partPairs([...card.matchAll(/class="product-spec-item"[^>]*>\s*<img\b[^>]*\balt="(GPU|CPU|RAM|Storage)"[^>]*>\s*<span[^>]*>([\s\S]*?)<\/span>/gi)].map(([, key, value]) => [key, value]));
    const price = match(card, /price--highlight">\s*<span class="visually-hidden">[^<]*<\/span>\s*([^<]+)/i) || match(card, /class="price[^"]*">\s*(?:<span class="visually-hidden">[^<]*<\/span>)?\s*(\$[\d,.]+)/i);
    items.push({ url, title: 'Radium ' + name, price: money(price),
      wasPrice: money(match(card, /price--compare">\s*<span class="visually-hidden">[^<]*<\/span>\s*([^<]+)/i)),
      parts, stock: shopifyStock(card), image: image(card), configurable: true });
  }
  return listing(items);
}

function nebula(html) {
  const items = [];
  for (const card of cards(html, /<li class="gpc-cards__item"/i)) {
    const link = card.match(/<a class="gpc-card__link" href="([^"]+)">([\s\S]*?)<\/a>/i);
    if (!link) continue;
    const subtitle = line(match(card, /class="gpc-card__sub">([\s\S]*?)<\/p>/i));
    const features = [...card.matchAll(/class="gpc-card__feature">[\s\S]*?<span>([^<]+)<\/span>/gi)].map(m => line(m[1]));
    const parts = partPairs([
      ['CPU', features.find(s => /\b(?:Ryzen|Core|i[3579]-)\b/i.test(s))],
      ['Graphics Card', features.find(s => /\b(?:RTX|GTX|RX|Arc)\b/i.test(s))],
      ['Memory', features.find(s => /\b(?:DDR[45]|RAM)\b/i.test(s))],
      ['Storage', features.find(s => /\b(?:SSD|NVMe)\b/i.test(s))],
    ]);
    items.push({ url: link[1], title: 'Nebula ' + line(link[2]) + (subtitle ? ' (' + subtitle + ')' : ''),
      price: money(match(card, /class="gpc-card__now">([^<]+)/i)), wasPrice: money(match(card, /class="gpc-card__was">([^<]+)/i)),
      parts, stock: shopifyStock(card), image: image(card), configurable: true });
  }
  return listing(items);
}

function shopifyProduct(html) {
  const facts = product(html);
  const description = match(html, /<div[^>]+class="[^"]*(?:product__description|product-description|rte|product-single__description)[^"]*"[^>]*>([\s\S]{0,12000}?)<\/div>/i);
  const lines = description.replace(/<\/(?:p|li)>|<br\s*\/?>/gi, '\n').split('\n').map(line);
  const pairs = lines.map(value => value.match(/^([A-Za-z ()]+):\s*(.+)$/)?.slice(1)).filter(Boolean);
  return { ...facts, parts: { ...partPairs(pairs), ...facts.parts } };
}

function umartProduct(html) {
  const facts = product(html);
  return {
    ...facts,
    image: facts.image || match(html, /itemprop="image"\s+content="([^"]+)"/i),
    stock: facts.stock || availability(match(html, /itemprop="availability"\s+href="([^"]+)"/i)),
  };
}

const connector = (parseListing, parseProduct = product) => ({ parseListing, parseProduct });
const umart = connector(umartFamily, umartProduct);
export const connectors = {
  centrecom: connector(centrecom), ple: connector(ple), evatech: connector(evatech),
  umart, msy: umart, computeralliance: connector(computerAlliance), aftershock: connector(aftershock),
  radium: connector(radium, shopifyProduct), nebula: connector(nebula, shopifyProduct),
};
