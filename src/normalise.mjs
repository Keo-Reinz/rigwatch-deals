import { normaliseState } from './locate.mjs';
import { GPUS } from './analysis/parts-data.mjs';

const GPU_PATTERNS = [
  ['RTX 5090', /RTX\s*5090/i], ['RTX 5080', /RTX\s*5080/i], ['RTX 5070 Ti', /RTX\s*5070\s*TI/i], ['RTX 5070', /RTX\s*5070(?!\s*TI)/i], ['RTX 5060 Ti', /RTX\s*5060\s*TI/i], ['RTX 5060', /RTX\s*5060(?!\s*TI)/i], ['RTX 5050', /RTX\s*5050/i],
  ['RX 9070 XT', /RX\s*9070\s*XT/i], ['RX 9070', /RX\s*9070(?!\s*XT)/i], ['RX 9060 XT', /RX\s*9060\s*XT/i],
  ...['4090','4080','4070 Ti','4070','4060 Ti','4060'].map(x => [`RTX ${x}`, new RegExp(`RTX\\s*${x.replace(' ', '\\s*')}`, 'i')]),
  ...['7900 XTX','7900 XT','7800 XT','7700 XT','7600'].map(x => [`RX ${x}`, new RegExp(`RX\\s*${x.replace(' ', '\\s*')}`, 'i')])
];
const amount = item => Number(item.price?.value || item.price || 0);

export function normaliseItem(item, now = new Date()) {
  const facts = item.facts || extractListingFacts({ title: item.title || '', localizedAspects: item.itemSpecifics || [], description: '' });
  const parsed = parseSpecs({ ...item, facts });
  const title = item.title || '';
  const details = `${title} ${(item.itemSpecifics || []).map(s => `${s.name} ${s.value}`).join(' ')}`;
  const gpu = parsed.gpu?.name || GPU_PATTERNS.find(([, pattern]) => pattern.test(details))?.[0] || null;
  const ram = item.variationAspects ? parsed.ram?.gb || 0 : Number(details.match(/(\d{1,3})\s*GB\s*(?:DDR\d|RAM|memory)/i)?.[1] || details.match(/(\d{1,3})\s*GB\s*RAM/i)?.[1] || parsed.ram?.gb || 0);
  const storageTb = item.variationAspects ? (parsed.storageTotalGB || 0) / 1000 : Number(details.match(/(\d+(?:\.\d+)?)\s*TB\s*(?:SSD|NVME|HDD|storage)/i)?.[1] || 0);
  const storageGb = item.variationAspects ? 0 : Number(details.match(/(\d{3,4})\s*GB\s*(?:SSD|NVME|storage)/i)?.[1] || 0);
  const cpu = item.variationAspects ? parsed.cpu?.name || '' : details.match(/\b(Ryzen\s*[3579]\s*\d{4,5}X?3?D?|Core\s+Ultra\s+[579]\s+\d{3}[A-Z]*|i[3579][\s-]?\d{4,5}[A-Z]*)\b/i)?.[0] || '';
  // Quality gate on the processor: old or unstated CPUs are how many listings pad a current GPU into a weak PC.
  const oldCpu = item.variationAspects ? /\b(?:[4-9]th|1[01]th)\s*gen|\bi[3579][\s-]?(?:[4-9]\d{3}|1[01]\d{3})\b|ryzen\s*[3579]\s*[1-4]\d{3}\b/i.test(parsed.cpu?.name || '')
    : /\bquad\b|\b(?:[4-9]th|1[01]th)\s*gen|\bi[3579][\s-]?(?:[4-9]\d{3}|1[01]\d{3})\b|ryzen\s*[3579]\s*[1-4]\d{3}\b/i.test(details)
      || /\b(?:[4-9]th|1[01]th)\s*gen|\bi[3579][\s-]?(?:[4-9]\d{3}|1[01]\d{3})\b|ryzen\s*[3579]\s*[1-4]\d{3}\b/i.test(parsed.cpu?.name || '');
  const modernCpu = /core\s+ultra|\b1[2-4]th\s*gen|\bi[3579][\s-]?1[2-4]\d{3}/i.test(details) || !!parsed.cpu;
  // A processor family without the model ("Ryzen 5", "Core i7") is accepted only alongside a 2020-or-newer graphics card.
  // The card then shows "Ryzen 5 (model not listed)" and the parts score counts it as not stated.
  const familyOnly = !modernCpu && /\b(?:ryzen\s*[579]|core\s*i[579]|core\s*ultra\s*[579])\b/i.test(details) && (GPUS[parsed.gpu?.key]?.year || 0) >= 2020;
  const knownBuilder = /lenovo|legion|\bloq\b|\bhp\b|omen|victus|dell|alienware|asus|\brog\b|\bmsi\b|gigabyte|aorus|acer|predator|nitro|centre com|aftershock|\bple\b/i.test(details);
  // No eBay member data is kept: known stores show their store name, everyone else shows a generic label.
  const seller = 'eBay seller';
  const percentage = Number(String(item.seller?.feedbackPercentage || '0').replace('%', ''));
  const feedbackCount = Number(item.seller?.feedbackScore || 0);
  const store = item._fakeStore || '';
  const rawImage = item.image?.imageUrl || item.image || null;
  const image = typeof rawImage === 'string' && /^https:\/\/i\.ebayimg\.com\//i.test(rawImage)
    ? rawImage.replace(/s-l\d+(?=\.)/i, 's-l500') : null;
  const shippingValue = Number(item.shippingOptions?.[0]?.shippingCost?.value);
  const lower = title.toLowerCase();
  const condition = item.condition || '';
  const date = item.itemCreationDate || now.toISOString();
  const reasons = [];
  if (item.itemLocation?.country && String(item.itemLocation.country).toUpperCase() !== 'AU') reasons.push('Ships from overseas');
  if (/laptop|notebook|parts\s*only|for parts|monitor|bundle|pre.?order/i.test(title)) reasons.push('excluded title');
  if (/used|refurbished|open box/i.test(condition)) reasons.push('not new');
  // Mini PCs built on laptop chips (HX processors, NUC, ZBOX) have laptop graphics, which are far slower than the desktop card of the same name.
  if (/\b\d{3,4}HX(?:3D)?\b|\bNUC\b|\bRNUC|\bZBOX\b/i.test(title)) reasons.push('laptop parts');
  // Business workstations (HP Z, Pro Tower, Altos and similar) aren't gaming PCs and skew the "similar PCs" prices.
  if (/\bHP\s*Z\d|\bZ\d\s*G\d|\bZ\d\s*Tower|Pro\s*Tower|EliteDesk|\bDell\s*Pro\b|OptiPlex|Precision|ThinkStation|ThinkCentre|\bAltos\b|BrainSphere|Workstation/i.test(title)) reasons.push('workstation');
  if (/pre.?order/i.test(title) && !/\b20\d{2}-\d{2}-\d{2}\b/.test(title)) reasons.push('pre-order date missing');
  if (amount(item) < 800 || amount(item) > 6000) reasons.push('outside price range');
  if (!gpu) reasons.push('unknown GPU');
  if (oldCpu) reasons.push('old CPU');
  else if (!modernCpu && !familyOnly && !knownBuilder && !item._fakeStore) reasons.push('CPU not stated');
  if (!store && !(percentage >= 98 && feedbackCount >= 100)) reasons.push('seller below threshold');
  const itemLocation = item.itemLocation || {};
  const location = { city: String(itemLocation.city || '').trim(), state: normaliseState(itemLocation.stateOrProvince), postcode: String(itemLocation.postalCode || '').trim() };
  return {
    id: item.itemId || item.id || '', title, price: amount(item), currency: item.price?.currency || 'AUD', seller,
    image, shipping: Number.isFinite(shippingValue) ? shippingValue : null,
    ...(percentage >= 98 && feedbackCount >= 100 ? { sellerLabel: 'Established seller' } : {}), sellerFeedbackPercentage: Number.isFinite(percentage) ? percentage : 0, sellerRatings: Number.isFinite(feedbackCount) ? feedbackCount : 0,
    location, store, gpu, ram: ram || parsed.ram?.gb || 0,
    storageTb: storageTb || storageGb / 1000 || (parsed.storageTotalGB || 0) / 1000, cpu: cpu || parsed.cpu?.name || '',
    ...(item.options ? { options: item.options } : {}),
    specs: parsed,
    formFactor: /mini.?itx|small form factor|sff/i.test(details) ? 'Small form factor' : /tower/i.test(details) ? 'Tower' : '',
    checkedAt: now.toISOString(), createdAt: date,
    url: variationUrl(item.itemAffiliateWebUrl || item.itemWebUrl || '', item.itemId), excluded: reasons.length > 0, excludeReasons: reasons,
    drops: false, score: 0
  };
}

export function normaliseItems(items, now) {
  // Drop exact repeats: the same listing, or the same title at the same price listed several times.
  const seen = new Set();
  return items.map(item => normaliseItem(item, now)).filter(item => {
    if (item.excluded) return false;
    const hasVariation = /\|[^|]+\|[^|]+$/.test(item.id) && !item.id.endsWith('|0');
    const keys = [item.id, hasVariation ? '' : item.url.split('?')[0], hasVariation ? '' : `${item.title.toLowerCase().replace(/\s+/g, ' ')}|${item.price}`].filter(Boolean);
    if (keys.some(key => seen.has(key))) return false;
    keys.forEach(key => seen.add(key));
    return true;
  });
}
import { parseSpecs } from './analysis/specs.mjs';
import { extractListingFacts } from './analysis/listing-facts.mjs';
import { variationUrl } from './options.mjs';
