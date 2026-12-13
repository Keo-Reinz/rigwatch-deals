import { sellerIssues, validAmount, offerFilter } from './seller-check.mjs';
import { normaliseState } from './locate.mjs';
import { GPUS } from './analysis/parts-data.mjs';

const GPU_PATTERNS = [
  ['RTX 5090', /RTX\s*5090/i], ['RTX 5080', /RTX\s*5080/i], ['RTX 5070 Ti', /RTX\s*5070\s*TI/i], ['RTX 5070', /RTX\s*5070(?!\s*TI)/i], ['RTX 5060 Ti', /RTX\s*5060\s*TI/i], ['RTX 5060', /RTX\s*5060(?!\s*TI)/i], ['RTX 5050', /RTX\s*5050/i],
  ['RX 9070 XT', /RX\s*9070\s*XT/i], ['RX 9070', /RX\s*9070(?!\s*XT)/i], ['RX 9060 XT', /RX\s*9060\s*XT/i],
  ...['4090','4080','4070 Ti','4070','4060 Ti','4060'].map(x => [`RTX ${x}`, new RegExp(`RTX\\s*${x.replace(' ', '\\s*')}`, 'i')]),
  ...['7900 XTX','7900 XT','7800 XT','7700 XT','7600'].map(x => [`RX ${x}`, new RegExp(`RX\\s*${x.replace(' ', '\\s*')}`, 'i')])
];
const decimal = value => typeof value === 'number' || (typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value)) ? Number(value) : NaN;

// Laptop titles often write memory and storage as "16GB/512GB", "16GB 1TB", "32GB LPDDR5" or a bare "32GB".
// Used only when the normal parser found nothing. A size straight after a graphics chip ("RTX 5070 Ti 12GB") is graphics memory.
const RAM_SIZES = new Set([8, 12, 16, 24, 32, 48, 64, 96, 128]);
const toGb = (n, unit) => Math.round(Number(n) * (/t/i.test(unit) ? 1000 : 1));
export function laptopMemory(text = '') {
  const t = String(text).replace(/ /g, ' ');
  let ram = null, storage = null;
  const afterGpu = index => /(?:RTX|GTX|RX|Arc)\s*\d{3,4}\s*(?:Ti|XT|Super|S)?\s*(?:Laptop\s*GPU\s*)?,?\s*$/i.test(t.slice(Math.max(0, index - 26), index));
  // "16GB/512GB", "16GB 1TB": memory then storage. Straight after a graphics chip, only a size above 16 GB can be memory.
  for (const pair of t.matchAll(/(?<![\w.])(\d{1,3})\s*GB\s*(?:RAM\s*)?(?:[/|+,]\s*|\s+)(\d{3,4}\s*GB|\d(?:\.\d)?\s*TB)\b/gi)) {
    if (!RAM_SIZES.has(+pair[1])) continue;
    ram = +pair[1]; const m = pair[2].match(/([\d.]+)\s*(GB|TB)/i); storage = toGb(m[1], m[2]); break;
  }
  if (!ram) {
    const stated = t.match(/\bRAM\s*(?:Size\s*:?|:)\s*(\d{1,3})\s*GB\b/i) || t.match(/\b(\d{1,3})\s*GB\s*(?:LP)?DDR\d/i) || t.match(/\b(?:LP)?DDR\d[xX]?\s*(\d{1,3})\s*GB\b/i) || t.match(/\b(\d{1,3})\s*GB\s*(?:RAM|memory)\b/i);
    if (stated && RAM_SIZES.has(+stated[1])) ram = +stated[1];
  }
  if (!ram) {
    for (const m of t.matchAll(/(?<![\w.])(\d{1,3})\s*GB\b(?!\s*(?:GDDR|VRAM|graphics|video))/gi)) {
      if (RAM_SIZES.has(+m[1]) && (!afterGpu(m.index) || +m[1] > 16)) { ram = +m[1]; break; }
    }
  }
  if (!storage) {
    const cap = t.match(/\b(?:SSD|Storage|Hard\s*Drive)\s*Capacity\s*:?\s*(\d+(?:\.\d)?)\s*(GB|TB)\b/i) || t.match(/\b(\d(?:\.\d)?)\s*(TB)\b/i) || t.match(/\b(256|512|1000|2000|4000)\s*(GB)\b/i);
    if (cap) storage = toGb(cap[1], cap[2]);
  }
  return { ram, storage };
}

// Fill a laptop's memory and storage from laptopMemory() only where the normal parser found none.
function laptopFill(parsed, details) {
  const lm = laptopMemory(details), out = {};
  if (!parsed.ram?.gb && lm.ram) out.ram = { gb: lm.ram };
  if (!parsed.storage?.length && lm.storage) { out.storage = [{ gb: lm.storage, kind: /nvme|m.2/i.test(details) ? 'nvme' : 'ssd', interface: null }]; out.storageTotalGB = lm.storage; }
  return out;
}

// A listing link is only kept when it is an https eBay address (defence in depth: it goes straight into href).
export function ebayLink(value) {
  try { const url = new URL(value); return url.protocol === 'https:' && /(^|\.)ebay\.com(\.au)?$/i.test(url.hostname) ? url.toString() : ''; } catch { return ''; }
}

export function normaliseItem(item, now = new Date(), source = 'ebay') {
  // Title and item specifics are re-read every time (so parser fixes reach cached listings); facts saved from an
  // earlier read of the description fill in on top, and win where both have a value.
  const fromSpecifics = extractListingFacts({ title: item.title || '', localizedAspects: item.itemSpecifics || [], description: '' });
  const facts = item.facts ? { ...fromSpecifics, ...Object.fromEntries(Object.entries(item.facts).filter(([, v]) => v != null)) } : fromSpecifics;
  const parsed = parseSpecs({ ...item, facts });
  const title = item.title || '';
  const details = `${title} ${(item.itemSpecifics || []).map(s => `${s.name} ${s.value}`).join(' ')}`;
  // Some sellers list desktops in eBay's laptop category ("G5 Intel i5 14600K GeForce RTX 5060 Gaming PC"): treat those as desktops.
  const desktopTitle = /\b(?:gaming\s*(?:pc|computer|desktop)|desktop|tower|mini\s*pc|pc\s*case|all[-\s]?in[-\s]?one)\b/i.test(title) && !/\b(?:laptop|notebook)\b/i.test(title);
  const isLaptop = item._rigwatchCategory === 'laptop' && !desktopTitle;
  // Laptop titles often pack memory and storage together ("16GB/512GB"): fill those the spec parser missed.
  if (isLaptop) Object.assign(parsed, laptopFill(parsed, details));
  const laptopGpu = isLaptop ? findLaptopGpu(details) : null;
  const namedGpu = parsed.gpu?.name || GPU_PATTERNS.find(([, pattern]) => pattern.test(details))?.[0] || null;
  // "Integrated graphics", "UHD", "Radeon 780M" and the like are built into the processor: not a graphics card.
  // A mini PC whose title names no card has built-in graphics too, whatever its item specifics compare it with.
  const builtIn = /integrated|\bUHD\b|\bIris\b|\bVega\b|Radeon\s+Graphics|Radeon\s*\d{3}M\b|Laptop GPU/i.test(namedGpu || '')
    || (/\bmini\s*pc\b/i.test(title) && !/\b(?:RTX|GTX|RX)\s?-?\d{3,4}/i.test(title));
  const gpu = isLaptop ? laptopGpu?.name || null : builtIn ? null : namedGpu;
  const ram = item.variationAspects ? parsed.ram?.gb || 0 : Number(details.match(/(\d{1,3})\s*GB\s*(?:DDR\d|RAM|memory)/i)?.[1] || details.match(/(\d{1,3})\s*GB\s*RAM/i)?.[1] || parsed.ram?.gb || 0);
  const storageTb = item.variationAspects ? (parsed.storageTotalGB || 0) / 1000 : Number(details.match(/(\d+(?:\.\d+)?)\s*TB\s*(?:SSD|NVME|HDD|storage)/i)?.[1] || 0);
  const storageGb = item.variationAspects ? 0 : Number(details.match(/(\d{3,4})\s*GB\s*(?:SSD|NVME|storage)/i)?.[1] || 0);
  const cpu = item.variationAspects ? parsed.cpu?.name || '' : details.match(/\b(Ryzen\s*[3579]\s*\d{4,5}X?3?D?|Core\s+Ultra\s+[579]\s+\d{3}[A-Z]*|i[3579][\s-]?\d{4,5}[A-Z]*)\b/i)?.[0] || '';
  // Quality gate on the processor: old or unstated CPUs are how many listings pad a current GPU into a weak PC.
  const oldCpu = item.variationAspects ? /\b(?:[4-9]th|1[01]th)\s*gen|\bi[3579][\s-]?(?:[4-9]\d{3}|1[01]\d{3})\b|ryzen\s*[3579]\s*[1-4]\d{3}\b/i.test(parsed.cpu?.name || '')
    : /\bquad\b|\b(?:[4-9]th|1[01]th)\s*gen|\bi[3579][\s-]?(?:[2-9]\d{3}|1[01]\d{3})[A-Z]*\b|ryzen\s*[3579]\s*[1-4]\d{3}[A-Z]*\b/i.test(details)
      || /\b(?:[4-9]th|1[01]th)\s*gen|\bi[3579][\s-]?(?:[4-9]\d{3}|1[01]\d{3})\b|ryzen\s*[3579]\s*[1-4]\d{3}\b/i.test(parsed.cpu?.name || '');
  const modernCpu = /core\s+ultra|\b1[2-4]th\s*gen|\bi[3579][\s-]?1[2-4]\d{3}/i.test(details) || !!parsed.cpu;
  // A processor family without the model ("Ryzen 5", "Core i7") is accepted only alongside a 2020-or-newer graphics card.
  // The card then shows "Ryzen 5 (model not listed)" and the parts score counts it as not stated.
  const familyOnly = !modernCpu && /\b(?:ryzen\s*[579]|core\s*i[579]|core\s*ultra\s*[579])\b/i.test(details) && (GPUS[parsed.gpu?.key]?.year || 0) >= 2020;
  const knownBuilder = /lenovo|legion|\bloq\b|\bhp\b|omen|victus|dell|alienware|asus|\brog\b|\bmsi\b|gigabyte|aorus|acer|predator|nitro|centre com|aftershock|\bple\b/i.test(details);
  // No eBay member data is kept: known stores show their store name, everyone else shows a generic label.
  const seller = 'eBay seller';
  const feedback = item.seller?.feedbackPercentage;
  const percentage = decimal(typeof feedback === 'string' ? feedback.replace(/%$/, '') : feedback);
  const feedbackCount = decimal(item.seller?.feedbackScore);
  const store = item._fakeStore || '';
  const rawImage = item.image?.imageUrl || item.image || null;
  const image = typeof rawImage === 'string' && /^https:\/\/i\.ebayimg\.com\//i.test(rawImage)
    ? rawImage.replace(/s-l\d+(?=\.)/i, 's-l500') : null;
  const postage = item.shippingOptions?.[0]?.shippingCost;
  const shipping = postage == null ? null : postage.currency && postage.currency !== 'AUD' ? NaN : decimal(postage.value);
  const lower = title.toLowerCase();
  const condition = item.condition || '';
  const date = item.itemCreationDate || now.toISOString();
  const reasons = [];
  if (isLaptop && !laptopGpu) reasons.push('laptop graphics not supported');
  if (isLaptop && /\b(?:chromebook|macbook|for parts|parts only|broken|not working)\b/i.test(details)) reasons.push('excluded laptop');
  if (item.itemLocation?.country && String(item.itemLocation.country).toUpperCase() !== 'AU') reasons.push('Ships from overseas');
  if ((!isLaptop && /laptop|notebook/i.test(title)) || /parts\s*only|for parts|monitor|bundle|pre.?order/i.test(title)) reasons.push('excluded title');
  // Condition: new and open box sit with the new PCs; refurbished and used PCs get their own scored tab.
  const conditionId = Number(item.conditionId || 0);
  const cond = conditionId >= 7000 || /for parts|not working/i.test(condition) ? 'For parts'
    : (conditionId >= 2000 && conditionId < 3000) || /refurb/i.test(condition) ? 'Refurbished'
    : conditionId >= 3000 || /\bused\b|pre-?owned/i.test(condition) ? 'Used'
    : conditionId === 1500 || conditionId === 1750 || /open\s*box|new\s*(?:-|:)?\s*other/i.test(condition) ? 'Open box' : 'New';
  if (cond === 'For parts') reasons.push('for parts');
  // Mini PCs built on laptop chips (HX processors, NUC, ZBOX) have laptop graphics, which are far slower than the desktop card of the same name.
  if (!isLaptop && /\b\d{3,4}HX(?:3D)?\b|\bNUC\b|\bRNUC|\bZBOX\b/i.test(title)) reasons.push('laptop parts');
  // Business workstations (HP Z, Pro Tower, Altos and similar) aren't gaming PCs and skew the "similar PCs" prices.
  if (/\bHP\s*Z\d|\bZ\d\s*G\d|\bZ\d\s*Tower|Pro\s*Tower|EliteDesk|\bDell\s*Pro\b|OptiPlex|Precision|ThinkStation|ThinkCentre|\bAltos\b|BrainSphere|Workstation/i.test(title)) reasons.push('workstation');
  // Professional and AI boxes: workstation cards (RTX A1000, RTX 4000 Ada, RTX PRO), RTX Spark machines, Xeon W and ECC builds.
  else if (/\bRTX\s*A\d{3,4}\b|\bRTX\s*\d{4}\s*Ada\b|\bRTX\s*PRO\b|\bRTX\s*Spark\b|\bN1X\b|AI\s*Supercomputer|\bDGX\b|\bZ\d\s*TWR\b|\bXeon\s*w\d|\bECC\b|\bLenovo\s*P\d\b/i.test(title)) reasons.push('workstation');
  if (/pre.?order/i.test(title) && !/\b20\d{2}-\d{2}-\d{2}\b/.test(title)) reasons.push('pre-order date missing');
  // Three catalogue sections, all from reliable sellers: full specs (scored and promoted), no graphics card
  // (built-in graphics or "bring your own card") and vague specs (graphics or processor model not named).
  // The last two only appear in their own tabs, never in picks, the radar or the guide pages.
  const gpuAspect = (item.itemSpecifics || []).filter(s => /gpu|graphics/i.test(s.name || '')).map(s => s.value).join(' ');
  const igpuMatch = `${title} ${gpuAspect}`.match(/\bRadeon\s*(?:\d{3}M|8\d{3}S)\b|\bRadeon\s+Graphics\b|\bVega\s*\d*\b|\bUHD\s*(?:Graphics)?\b|\bIris\s*Xe\b|\bIntel\s*(?:Arc\s*)?Graphics\b/i);
  const byoGpu = /\bBYO\b|\bno\s+(?:gpu|graphics\s+card)\b|without\s+(?:a\s+)?(?:gpu|graphics)|add\s+your\s+own\s+(?:gpu|graphics)/i.test(`${title} ${gpuAspect}`);
  const noCard = !gpu && !!(igpuMatch || byoGpu || /integrated|on-?board/i.test(gpuAspect) || /\bmini\s*pc\b/i.test(title));
  const cpuMissing = !modernCpu && !familyOnly && !knownBuilder && !item._fakeStore;
  const preOwned = cond === 'Used' || cond === 'Refurbished';
  const section = isLaptop && laptopGpu ? 'laptop' : noCard ? 'nogpu' : (!gpu || cpuMissing) ? 'vague' : preOwned ? 'used' : 'full';
  const igpu = igpuMatch ? igpuMatch[0].replace(/\s+/g, ' ').replace(/^(?:Intel\s*)?(?:Arc\s*)?Graphics$/i, 'Intel Graphics').trim() : null;
  if (/panel\s*pc|all.?in.?one|\bAIO\b|ProOne|Surface\s+Studio|\biMac\b|industrial|embedded/i.test(title)) reasons.push('excluded title');
  // Graphics card upgrade add-ons sold against a store's own builds aren't PCs.
  if (/graphics?\s+card\s+upgrade|\bupgrade\s+for\s+(?:our|your)\b|\bsystem\s+add\s/i.test(title)) reasons.push('excluded title');
  // Loose parts (a graphics card, memory, a motherboard, a case or a drive on its own) aren't PCs. A title that
  // names a processor, Windows or a PC is kept even when it also lists the card's memory type.
  const partTitle = /\bGDDR\d|\bgraphics\s+card\b|\bvideo\s+card\b|\bgpu\s+upgrade\b|\bmotherboard\b|\bL?RDIMM\b|\bserver\s+memory\b|\bopen\s+air\s+case\b|\bATX\s+case\b|^\W*(?:intel|samsung|crucial|wd|seagate|kingston)?\s*[\d.]+\s*TB\s+(?:NVMe\s+)?SSD\W*$/i;
  const wholePc = /\bryzen\b|\bcore\s*(?:i?\d|ultra)\b|\bi[3579][-\s]?\d{3,5}|\bi[3579]\b|\bultra\s*[579]\b|\bxeon\b|\bR[579][-\s]?\d{4}|\b\d{4,5}(?:KF|K|F|X3D|X)\b|\bwindows\b|\bwin\s?1[01]\b|\bW11\b|\bdesktop\b|\bPC\b|\bcomputer\b|\btower\b|\blaptop\b/i;
  if (partTitle.test(title) && !wholePc.test(title)) reasons.push('loose part');
  // Low-power chips (Intel N-series, Celeron, Pentium, Athlon) are office machines however they're titled.
  if (/\b(?:N(?:95|97|100|150|200|250|300|305|355)|Celeron|Pentium|Athlon)\b/i.test(details)) reasons.push('low-power CPU');
  // Network storage boxes and retro machines (Windows 98/XP era) aren't gaming PCs; nor are AMD A-series or FX chips.
  if (/\bNAS\b|\b\d-Bay\b|\bretro\s+gaming\b|\bwindows\s*(?:9[58]|xp|me)\b/i.test(title)) reasons.push('excluded title');
  if (/\bA(?:4|6|8|10|12)[\s-]\d{4}[A-Z]?\b|\bFX[\s-]?\d{4}\b/i.test(title)) reasons.push('old CPU');
  const amounts = { price: decimal(item.price?.value), currency: item.price?.currency, shipping, cond };
  if (source === 'feed' || source === 'website') {
    if (!validAmount(amounts)) reasons.push('outside price range');
  } else reasons.push(...sellerIssues({ ...amounts, sellerFeedbackPercentage: percentage, sellerRatings: feedbackCount }));
  // Listings found only by the whole-category sweep: keep the ones that look like gaming PCs (a graphics card, or a
  // gaming word in the title or item specifics) and leave office and business desktops out.
  if (item._wide && !isLaptop && !gpu && !WIDE_GAMING.test(details)) reasons.push('not a gaming PC');
  if (oldCpu) reasons.push('old CPU');
  const itemLocation = item.itemLocation || {};
  const location = { city: String(itemLocation.city || '').trim(), state: normaliseState(itemLocation.stateOrProvince), postcode: String(itemLocation.postalCode || '').trim() };
  return {
    id: item.itemId || item.id || '', title, source, ...amounts, seller, image,
    ...(percentage >= 98 && feedbackCount >= 100 ? { sellerLabel: 'Established seller' } : {}), sellerFeedbackPercentage: Number.isFinite(percentage) ? percentage : 0, sellerRatings: Number.isFinite(feedbackCount) ? feedbackCount : 0,
    location, store, gpu, section, ...(section === 'nogpu' ? { igpu, byoGpu } : {}), ram: ram || parsed.ram?.gb || 0,
    storageTb: storageTb || storageGb / 1000 || (parsed.storageTotalGB || 0) / 1000, cpu: cpu || parsed.cpu?.name || '',
    ...(item.options ? { options: item.options } : {}),
    specs: isLaptop ? { ...parsed, gpu: laptopGpu, laptop: { screenInches: Number(details.match(/\b(\d{2}(?:\.\d)?)\s*(?:inch|in\.?|\")/i)?.[1]) || null, refreshHz: Number(details.match(/\b(\d{2,3})\s*Hz\b/i)?.[1]) || null, resolution: details.match(/\b(3840\s*[xX?]\s*2160|2560\s*[x?]\s*1600|2560\s*[x?]\s*1440|1920\s*[x?]\s*1080|WQXGA|QHD|FHD|UHD)\b/i)?.[0] || null, weightKg: Number(details.match(/\b([0-5](?:\.\d+)?)\s*kg\b/i)?.[1]) || null, singleChannel: /\b(?:single[ -]channel|1\s*[x?]\s*\d+\s*GB)\b/i.test(details), oldCpu: oldCpu, used: preOwned } } : parsed,
    formFactor: /mini.?itx|small form factor|sff/i.test(details) ? 'Small form factor' : /tower/i.test(details) ? 'Tower' : '',
    checkedAt: now.toISOString(), createdAt: date,
    url: ebayLink(variationUrl(item.itemAffiliateWebUrl || item.itemWebUrl || '', item.itemId)), excluded: reasons.length > 0, excludeReasons: reasons,
    drops: false, score: 0
  };
}

const WIDE_GAMING = /\b(?:gaming|gamer|rtx|gtx|geforce|radeon\s*rx|rx\s*-?\d{3,4}|arc\s*[ab]\d{3}|custom(?:\s*built)?|prebuilt|pc\s*build|esports|streaming|x3d|rgb)\b/i;

export function normaliseItems(items, now) {
  // Drop exact repeats: the same listing, or the same title at the same price listed several times.
  const seen = new Set();
  const rows = items.map(item => normaliseItem(item, now));
  const allowed = offerFilter(rows);
  return rows.filter(item => {
    if (!allowed(item)) return false;
    const hasVariation = /\|[^|]+\|[^|]+$/.test(item.id) && !item.id.endsWith('|0');
    const keys = [item.id, hasVariation ? '' : item.url.split('?')[0], hasVariation ? '' : `${item.title.toLowerCase().replace(/\s+/g, ' ')}|${item.price}`].filter(Boolean);
    if (keys.some(key => seen.has(key))) return false;
    keys.forEach(key => seen.add(key));
    return true;
  });
}
import { parseSpecs, findLaptopGpu } from './analysis/specs.mjs';
import { extractListingFacts } from './analysis/listing-facts.mjs';
import { variationUrl } from './options.mjs';
