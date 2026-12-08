// Ported from the Rigwatch app repository/server/engine/parts-match.mjs, version 0.1.0-beta.19.
import { CPUS, GPUS, LIVE_PRICE_AGE, OTHER_PART_PRICES, cpuPriceKey, gpuPriceKey, typicalGpuPrice } from './parts-data.mjs';
import { findCooler, findMotherboard, findPsu, findRam, findStorage, partFormFactor } from './specs.mjs';

const clean = text => String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const uncertain = /\bor (?:equivalent|similar|better)\b|\bmay vary\b|\bsubject to (?:change|availability)\b/i;
const laptopMemory = /\b(?:so[ -]?dimm|rdimm|registered|load[ -]?reduced)\b/i;
const accessories = /\b(?:mounting kit|mounting bracket|replacement (?:fan|cable)|case accessor(?:y|ies)|dust filter|riser cable|power supply (?:adapter|cable)|thermal (?:paste|compound)|upgrade kit|water[ -]?block|pump[ /-]reservoir)\b/i;
const isGb = gb => Number.isFinite(gb) && gb >= 4 && gb <= 256;
const sortedTokens = text => clean(text).split(' ').sort().join(' ');

const CORE_FIELDS = {
  ram: ['type', 'gb', 'sticks', 'band'],
  ssd: ['gb', 'generation', 'dram'],
  psu: ['watts', 'rating', 'brand', 'series', 'formFactor'],
  motherboard: ['chipset', 'formFactor'],
  case: ['formFactor'],
  cooler: ['type', 'size'],
};
export const COMPONENT_KINDS = Object.keys(CORE_FIELDS);

function speedBand(type, speed) {
  if (!speed) return null;
  const bands = type === 'DDR4' ? [2666, 3000, 3200, 3600, 4000] : [4800, 5600, 6000, 6600, 7200, 8000];
  return bands.findLast(min => speed >= min) ?? 0;
}

export function caseFormFactor(title = '') {
  return partFormFactor(title) || (/\b(?:full|mid)[ -]?tower\b/i.test(title) ? 'ATX'
    : /\bmini[ -]?tower\b/i.test(title) ? 'Micro-ATX' : null);
}

function comparable(kind, part, title) {
  if (!part || accessories.test(title || '')) return null;
  switch (kind) {
    case 'ram':
      return isGb(part.gb) && !laptopMemory.test(title || '') ? {
        gb: part.gb, type: part.type, sticks: part.sticks, band: speedBand(part.type, part.speed),
      } : null;
    case 'ssd':
      return part.kind === 'nvme' && !/\b(?:external|enclosure|adapter|heatsink for)\b/i.test(title || '')
        ? { gb: part.gb, generation: part.generation ?? null, dram: part.dram ?? null } : null;
    case 'psu':
      return { watts: part.watts, rating: clean(part.rating) || null,
        brand: clean(part.brand).replace(/^super flower$/, 'superflower') || null, series: clean(part.series) || null,
        formFactor: title?.match(/\b(SFX-L|SFX|TFX|Flex ATX)\b/i)?.[1].toUpperCase() ?? 'ATX' };
    case 'motherboard':
      return { chipset: part.chipset, formFactor: part.formFactor };
    case 'case':
      return { formFactor: caseFormFactor(title) };
    case 'cooler':
      return part.type === 'stock' ? null : { type: part.type, size: part.type === 'aio' ? part.size ?? null : null };
    default:
      return null;
  }
}

export function componentPriceKey(kind, attributes) {
  return attributes ? CORE_FIELDS[kind].map(field => attributes[field] ?? '?').join('/') : null;
}

function modelTokens(title) {
  return clean(title.replace(/wi[ -]?fi/gi, 'wifi').replace(/g[ .-]?skill/gi, 'gskill')
    .replace(/western digital/gi, 'wd')
    .replace(/\b(?:(?:micro|mini|extended|e|m|u)[ -]?)?(?:atx|itx)\b/gi, ' ')
    .replace(/\b(?:amd am[45]|intel lga\s*\d+)\b/gi, ' ')
    .replace(/\b(?:motherboard|mainboard|desktop|gaming|mother board)\b/gi, ' '));
}

const boardBrands = /\b(asus|asrock|gigabyte|msi|biostar)\b/;
const videoBrands = /\b(asus|asrock|gigabyte|msi|sapphire|xfx|zotac|palit|gainward|pny|powercolor|inno3d|galax|sparkle|acer)\b/;
const coolerBrands = /\b(arctic|cooler master|corsair|deepcool|id cooling|noctua|nzxt|thermalright|thermaltake|lian li|be quiet|antec|msi|asus|tryx|ek|silverstone)\b/;

// Unstated timing and colour may vary within an otherwise identified RAM kit.
export function ramModelAliases(key) {
  const words = key.split('/');
  const base = words.slice(0, -2).join('/');
  const [timing, colour] = words.slice(-2);
  return [...new Set([key, base + '/' + timing + '/', base + '//' + colour, base + '//'])];
}

export function exactPartKey(kind, title, part, priceKey) {
  if (!title || uncertain.test(title)) return null;
  const words = modelTokens(title);
  if (kind === 'cpu') return priceKey && part?.brand ? clean(part.brand + ' ' + part.name) : null;
  if (kind === 'gpu') {
    if (!priceKey || !videoBrands.test(words)) return null;
    const variant = words.replace(/\b(?:geforce|radeon|graphics card|video card|o?\d{1,2} ?g(?:b|d)?|gddr\d+x?)\b/g, '')
      .replace(/\b(?:rtx|gtx|rx)\s*\d{4}\s*(?:ti|xtx|xt|super|gre)?|\barc\s*[ab]\d{3}\b/g, '');
    return clean(variant.replace(videoBrands, '')) ? priceKey + '/' + sortedTokens(variant) : null;
  }
  if (kind === 'psu') {
    if (!part?.brand || !part.series) return null;
    const suffix = words.match(/\b(?:shift|v[234]|20(?:19|21|23|24|25|26)|rii|r2)\b/g)?.join(' ') || '';
    return [clean(part.brand), clean(part.series), part.watts, suffix].join('/');
  }
  if (kind === 'motherboard') {
    if (!part?.chipset || !boardBrands.test(words)) return null;
    const key = clean(words.replace(/\b(?:am[45]|lga\s*\d+|chipset|socket|ddr5|amd|intel)\b/g, ''));
    return key.split(' ').length >= 3 ? sortedTokens(key) : null;
  }
  if (kind === 'ssd') {
    if (!part?.gb) return null;
    const match = words.match(/\b(samsung|wd(?: black| blue| green)?|sandisk|crucial|kingston|lexar|corsair|seagate|adata|xpg|team(?:group)?|sabrent|kioxia|pny|silicon power|patriot|gigabyte|msi|biwin)\b/);
    if (!match) return null;
    const series = words.match(/\b(?:\d{3} (?:pro|evo(?: plus)?|qvo)|sn\d{3,4}x?|kc\d{3,4}|nv[12345]|nm\d{3,4}(?: pro)?|nn\d{3,4}|t\d{3}(?: pro)?|p[1-5](?: plus)?|mp\d{3}(?: pro| core| elite)?|(?:gm|s|mte)\d{3,4}|firecuda \d{3,4}|exceria(?: plus| pro)?|rocket(?: [45](?: plus)?| q[45]?)?|legend \d{3}(?: gold)?|optimus(?: gx)?(?: pro)? (?:\d{3,4}[a-z]?)|spatium m\d{3}(?: pro)?)\b/)?.[0];
    return series ? [match[1].split(' ')[0], series, part.gb].join('/') : null;
  }
  if (kind === 'ram') {
    if (!part?.type || !part.gb || !part.speed || !part.sticks || laptopMemory.test(title)) return null;
    const match = words.match(/\b(kingston|corsair|gskill|team(?:group)?|klevv|crucial|adata|xpg|patriot|lexar|pny|v color|biwin)\b/);
    const series = words.match(/\b(?:fury beast|fury renegade|fury impact|vengeance(?: lpx)?|dominator(?: titanium| platinum)?|trident z5(?: neo)?|trident z(?: neo)?|ripjaws(?: [vs]| s5)?|flare x5|t force (?:delta|vulcan(?: z)?|xtreem)|cras (?:v|xr)|bolt v|ballistix|crucial pro|xpg lancer(?: blade)?|viper (?:venom|steel)|ares|thor(?: g2)?)\b/)?.[0];
    if (!match || !series) return null;
    const rgb = /\brgb\b/.test(words) ? 'rgb' : '';
    const timing = words.match(/\b(?:cl|c) ?(\d{2})\b/)?.[1] || '';
    const colour = words.match(/\b(black|white|grey|gray|silver)\b/)?.[1]?.replace('gray', 'grey') || '';
    return [match[1], series, part.type, part.gb, part.sticks, part.speed,
      rgb, timing, colour].join('/');
  }
  if (kind === 'cooler' && part && part.type !== 'stock' && coolerBrands.test(words)) {
    const model = clean(words.replace(/\b(?:cpu|processor|air|aio|liquid|water|cooler|cooling|heatsink|\d+ ?mm)\b/g, ''));
    return /\d|peerless assassin|phantom spirit/.test(model) ? [part.type, part.size || '', model].join('/') : null;
  }
  return null;
}

export function catalogueComponent(kind, title) {
  const parsers = {
    ram: () => findRam('', title),
    ssd: () => findStorage('', [title])[0],
    psu: () => findPsu('', title),
    motherboard: () => findMotherboard('', title),
    case: () => true,
    cooler: () => findCooler('', title),
  };
  const part = parsers[kind]?.();
  const attributes = comparable(kind, part, title);
  if (!attributes || (kind === 'ram' && (!attributes.type || !attributes.sticks || attributes.band == null))
    || (kind === 'case' && (!attributes.formFactor || !/\b(?:case|chassis|tower)\b/i.test(title)))
    || (kind === 'cooler' && part.type === 'aio' && (!part.size || !/\b(?:aio|cooler|all.in.one)\b/i.test(title)))) return null;
  return { key: componentPriceKey(kind, attributes), attributes, exactKey: exactPartKey(kind, title, part) };
}

export function offerIdentity(offer) {
  const shared = ['umart', 'msy'].includes(offer.retailer);
  const sku = offer.sku || (shared && offer.url?.match(/-(\d+)\/?$/)?.[1]);
  return shared && sku ? 'umart-msy:' + String(sku).trim().toLowerCase() : offer.url;
}

export function cheapestOffers(offers, now) {
  const unique = new Map();
  const sorted = offers.filter(offer => Number.isFinite(offer.price) && offer.price > 0 && offer.seenAt + LIVE_PRICE_AGE > now)
    .sort((a, b) => a.price - b.price || b.seenAt - a.seenAt);
  for (const offer of sorted) {
    const id = offerIdentity(offer) || `price:${offer.seenAt}:${offer.price}:${unique.size}`;
    if (!unique.has(id)) unique.set(id, offer);
  }
  return [...unique.values()].slice(0, 3);
}

function offersFor(live, kind, key, attributes, exactKey, now) {
  const pairs = Object.entries(attributes || {}).filter(([, value]) => value != null);
  if (exactKey) {
    const candidates = live.exact?.[kind]?.[exactKey]?.offers || [];
    const exact = cheapestOffers(candidates.filter(offer => pairs.every(([field, value]) =>
      offer.attributes?.[field] == null || offer.attributes[field] === value)), now);
    if (exact.length) return { offers: exact, match: 'exact model', confidence: 'high' };
  }
  const direct = key && live[kind]?.[key];
  const entries = attributes && pairs.length ? Object.values(live[kind] || {}).filter(entry =>
    pairs.every(([field, value]) => entry.attributes?.[field] === value))
    : direct ? [direct] : [];
  const offers = cheapestOffers(entries.flatMap(entry => entry.offers ?? [entry]), now);
  if (offers.length && kind === 'cpu') return { offers, match: 'exact model', confidence: 'high' };
  const complete = kind === 'psu' ? attributes?.rating != null
    : kind === 'cooler' ? attributes?.type === 'air' || attributes?.size != null
      : kind === 'ssd' ? attributes?.generation != null
        : !attributes || pairs.length === Object.keys(attributes).length;
  return { offers, match: offers.length ? (kind === 'case' ? 'similar case' : 'similar part') : null,
    confidence: offers.length && complete ? 'medium' : 'low' };
}

function liveSource(offer, now) {
  const minutes = Math.max(0, Math.floor((now - offer.seenAt) / 60000));
  const age = minutes < 1 ? 'just now' : minutes < 60 ? minutes + ' min ago'
    : minutes < 1440 ? Math.floor(minutes / 60) + ' h ago' : Math.floor(minutes / 1440) + ' d ago';
  return 'live · ' + offer.retailerName + ' · ' + age;
}

const cents = amount => Math.round(amount * 100) / 100;

/** Compare a build with in-stock parts. Pass its effective price as specs.price. */
export function matchParts(specs, livePrices = {}, overrides = {}, now = Date.now()) {
  const other = overrides.other || {};
  const defaults = OTHER_PART_PRICES;
  const parts = [];
  let liveCount = 0;
  const listed = role => specs.components?.[role]?.[0];
  function add(kind, part, note, override, typical, parsed, key, title, stated = !!parsed) {
    const attributes = COMPONENT_KINDS.includes(kind) ? comparable(kind, parsed, title) : null;
    const exactKey = exactPartKey(kind, title, parsed, key);
    const result = offersFor(livePrices, kind, key, attributes, exactKey, now);
    const best = result.offers[0];
    const price = override ?? best?.price ?? typical;
    if (!Number.isFinite(price)) return;
    if (override == null && best) liveCount++;
    const factKey = kind === 'ssd' ? 'storage' : kind;
    parts.push({ part, price: cents(price), note, // Core parts show our exact reading (eBay's own fields are often vaguer, like "Intel Core i5 12th Gen.").
    name: stated ? (['gpu', 'cpu', 'ram', 'ssd'].includes(kind) ? note : (title || note)) : 'Not stated', stated,
      source: stated ? (parsed?.source || specs.listingSources?.[factKey] || null) : null,
      priceSource: override != null ? 'your price' : best ? liveSource(best, now) : 'typical price',
      priceSeenAt: best?.seenAt ?? null,
      ...result });
  }
  const gpu = specs.suspect || specs.noGpu ? null : specs.gpu;
  if (gpu?.key) {
    const key = gpuPriceKey(gpu.key, gpu.vram);
    const name = (GPUS[gpu.key]?.vramOptions || GPUS[gpu.key]?.variants) && gpu.vram ? gpu.name + ' ' + gpu.vram + ' GB' : gpu.name;
    add('gpu', 'Graphics card', name, overrides.gpu?.[key] ?? overrides.gpu?.[gpu.key], typicalGpuPrice(gpu.key, gpu.vram), gpu, key, listed('gpu'));
  }
  if (specs.cpu?.key) {
    const { cpu } = specs;
    add('cpu', 'Processor', cpu.name, overrides.cpu?.[cpu.key], CPUS[cpu.key]?.price, cpu, cpuPriceKey(cpu), listed('cpu') || cpu.name);
  }
  const ramType = specs.ram?.type || (['AM5', 'LGA1851'].includes(specs.cpu?.socket) ? 'DDR5' : 'DDR4');
  const ramGB = specs.ram?.gb || 16;
  const ramNote = specs.ram ? ramGB + ' GB ' + ramType : 'Not stated';
  const ramOverride = other.ramPerGB?.[ramType];
  add('ram', 'Memory', ramNote, ramOverride == null ? null : ramGB * ramOverride,
    ramGB * (defaults.ramPerGB[ramType] ?? 7), specs.ram && { ...specs.ram, type: ramType }, null, listed('ram'), !!specs.ram);

  const drives = specs.storage?.length ? specs.storage : [{ gb: 1000, kind: 'nvme', assumed: true }];
  for (const drive of drives) {
    const rate = drive.kind === 'hdd' ? 'hddPerTB' : 'ssdPerTB';
    const size = drive.gb >= 1000 ? drive.gb / 1000 + ' TB' : drive.gb + ' GB';
    const note = drive.assumed ? 'Not stated' : size + ' ' + drive.kind.toUpperCase();
    add('ssd', 'Storage', note, other[rate] == null ? null : drive.gb / 1000 * other[rate],
      drive.gb / 1000 * defaults[rate], drive.assumed ? null : drive, null, drive.listed, !drive.assumed);
  }

  const boardTier = specs.motherboard?.tier ?? (specs.cpu?.socket === 'AM4' ? 1 : 2);
  add('motherboard', 'Motherboard', specs.motherboard?.chipset || 'Not stated', other.motherboard?.[boardTier],
    defaults.motherboard[boardTier] ?? 180, specs.motherboard, null, listed('motherboard'), !!specs.motherboard);
  const watts = specs.psu?.watts || GPUS[gpu?.key]?.psu || 650;
  const grade = specs.psu?.budgetBrand ? 'budget' : /gold/i.test(specs.psu?.rating || '') ? 'gold'
    : /platinum|titanium/i.test(specs.psu?.rating || '') ? 'platinum' : 'bronze';
  const psuNote = specs.psu ? `${watts} W ${specs.psu.rating || ''}`.trim() : 'Not stated';
  const wattOverride = other.psuPerWatt?.[grade];
  add('psu', 'Power supply', psuNote, wattOverride == null ? null : Math.max(70, watts * wattOverride),
    Math.max(70, watts * defaults.psuPerWatt[grade]), specs.psu, null, listed('psu'), !!specs.psu);
  add('case', 'Case', specs.caseName || 'Not stated', other.case, defaults.case, true, null, specs.caseName, !!specs.caseName);
  const coolerType = specs.cooler?.type || 'air';
  const coolerNote = { aio: [specs.cooler?.size && specs.cooler.size + ' mm', 'AIO cooler'].filter(Boolean).join(' '),
    stock: 'Stock cooler', air: specs.cooler ? 'Air cooler' : 'Not stated' }[coolerType];
  add('cooler', 'CPU cooler', coolerNote, other.cooler?.[coolerType],
    defaults.cooler[coolerType] ?? 50, specs.cooler, null, listed('cooler'), !!specs.cooler);
  if (specs.os && specs.os !== 'none') add('windows', 'Windows licence', specs.os + ' OEM licence included', other.windows, defaults.windows,
    { source: specs.listingSources?.windows }, null, null, true);

  const total = cents(parts.reduce((sum, part) => sum + part.price, 0));
  const premium = buildPremium(specs.price, total, specs.suspect);
  return { total, parts, liveCount, ...premium, pcPrice: specs.price ?? null,
    confident: !!(gpu?.key && specs.cpu?.key && specs.ram && specs.storage?.length) };
}

export function buildPremium(price, total, suspect = false) {
  if (suspect || !Number.isFinite(price) || price <= 0) return { premium: null, premiumPct: null };
  return { premium: cents(price - total), premiumPct: total ? Math.round((price - total) / total * 100) : null };
}
