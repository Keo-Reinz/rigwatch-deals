// Pure compact deal projection shared by the build and the browser listing check.
import { ratePartQuality } from './part-quality-core.mjs';
import { performanceBands } from './performance-core.mjs';
import { rigScore } from './rig-score.mjs';
import { GPUS } from './parts-data.mjs';

// "RTX 3060 8GB" when the listing is the slower memory version of a card.
const gpuLabel = x => { const g = x.specs?.gpu; return (x.gpu || '') + (g?.key && GPUS[g.key]?.variants?.[g.vram] ? ` ${g.vram}GB` : ''); };
import { resolveLocation } from '../locate.mjs';

const FAMILY_PERF = { 'Ryzen 3': 45, 'Ryzen 5': 60, 'Ryzen 7': 70, 'Ryzen 9': 84, 'Core i3': 45, 'Core i5': 60, 'Core i7': 72, 'Core i9': 84, 'Core Ultra 5': 64, 'Core Ultra 7': 76, 'Core Ultra 9': 86 };
const band = b => Array.isArray(b) ? `${b[0]}–${b[1]}` : '';
const pct = (n, of) => of > 0 ? Math.round(n / of * 100) : 50;
const slug = id => String(id).replace(/^v1\|/, '').replace(/\|0$/, '').replace(/[^A-Za-z0-9]+/g, '-');
const storageText = specs => (specs?.storage || []).map(x => `${x.gb >= 1000 ? +(x.gb / 1000).toFixed(1) + ' TB' : x.gb + ' GB'} ${x.kind === 'hdd' ? 'hard drive' : (x.kind || '').toUpperCase()}`.trim()).join(' + ');

export function cpuFamily(title = '') {
  const t = String(title);
  let m = t.match(/\bultra\s*([579])\b/i);
  if (m) return `Core Ultra ${m[1]}`;
  m = t.match(/\b(?:core\s*)?i([3579])\b(?:[\s-]*(\d{1,2})(?:th|st|nd|rd)?\s*gen)?/i);
  if (m) return `Core i${m[1]}${m[2] ? ' ' + m[2] + 'th gen' : ''}`;
  m = t.match(/\b(?:ryzen\s*|r)([3579])\b/i);
  return m ? `Ryzen ${m[1]}` : null;
}

export function compactDeal(i, live = [i], rank = 0, places = []) {
  const peers = live.filter(x => x.id !== i.id && gpuLabel(x) === gpuLabel(i) && (x.section === 'laptop') === (i.section === 'laptop') && (!!x.specs?.laptop?.used === !!i.specs?.laptop?.used));
  const paid = Number(i.totalPrice ?? (i.price + (Number.isFinite(Number(i.shipping)) ? Number(i.shipping) : 0)));
  const specs = i.specs || {}, quality = ratePartQuality(specs), games = performanceBands(specs)?.games || [];
  const diy = i.diyEstimate, ramGb = specs.ram?.gb || i.ram || 0;
  const fam = specs.cpu?.name ? null : cpuFamily(i.title);
  const known = quality.areas.length - (quality.unknownCount || 0);
  const statedParts = diy?.parts || [];
  const statedTotal = statedParts.filter(x => x.stated).reduce((n, x) => n + x.price, 0);
  const partsShare = diy?.total > 0 ? statedTotal / diy.total : 0;
  const location = resolveLocation(i.location || {}, places);
  const coreStated = !!(specs.gpu?.key && specs.cpu && specs.ram && specs.storage?.length);
  const partsStatedCount = Number(!!specs.gpu) + Number(!!specs.cpu) + Number(!!specs.ram) + Number(!!specs.storage?.length) + Number(!!specs.psu) + Number(!!specs.motherboard) + Number(!!specs.caseName) + Number(!!specs.cooler);
  const rs = rigScore({ price: paid, typical: i.medianPrice || 0, peers: peers.length, valuePer1k: i.valuePer1k || 0,
    partsTotal: diy?.total ?? null, partsShare, coreStated, weakSpots: quality.weakCount ? quality.weakCount : known >= 3 ? 0 : null, gpu: (i.section === 'used' ? 'used ' : '') + gpuLabel(i) });
  return {
    id: i.id, slug: slug(i.id), t: i.title, p: i.price, paid, ship: i.shipping ?? null, img: i.image || null, url: i.url ?? null,
    st: location.state, loc: location.city ? `${location.city}${location.state ? ', ' + location.state : ''}` : location.state, ll: location.ll ? location.ll.map(n => Math.round(n * 100) / 100) : null, llq: location.llq,
    sellerPct: Number(i.sellerFeedbackPercentage) || 0, sellerCount: Number(i.sellerRatings) || 0,
    seller: i.store || i.sellerLabel || 'eBay seller', known: !!i.store, ...(i.cond && i.cond !== 'New' ? { cond: i.cond } : {}),
    channel: i.channel || (i.retail ? 'web' : 'ebay'), affiliate: i.affiliate !== false,
    ...(i.storeSlug ? { storeSlug: i.storeSlug } : {}),
    ...(i.retail ? { storeId: i.retail } : {}),
    ...(i.configurable ? { configurable: true } : {}),
    ...(i.wasPrice ? { wasPrice: i.wasPrice } : {}),
    g: i.gpu || 'Graphics not stated', vr: specs.gpu?.vram || null, gp: specs.gpu?.perf || 0,
    c: specs.cpu?.name || i.cpu || (fam ? `${fam} (model not listed)` : 'Processor not stated'), cp: specs.cpu?.perf || (fam ? FAMILY_PERF[fam.replace(/ \d+th gen$/, '')] || 0 : 0), socket: specs.cpu?.socket || null,
    ram: ramGb ? `${ramGb} GB${specs.ram?.type ? ' ' + specs.ram.type : ''}` : '', ramGb,
    storage: storageText(specs), stGb: specs.storageTotalGB || Math.round((i.storageTb || 0) * 1000),
    psu: specs.psu?.name || (specs.psu?.watts ? specs.psu.watts + ' W' : null),
    board: specs.motherboard?.name || null, warranty: specs.warrantyYears ?? null,
    win: !!(specs.os || specs.windowsLicence) || /win(dows)?\s*1[01]/i.test(i.title),
    rs: i.section === 'laptop' ? null : rs ? [rs.score, rs.band, rs.parts.market, rs.parts.speed, rs.parts.parts, rs.parts.build, rs.reason] : null,
    sc: Math.round(i.score || 0), med: i.medianPrice || 0, vpk: Math.round((i.valuePer1k || 0) * 10) / 10,
    top: Math.max(1, Math.ceil((rank + 1) / Math.max(1, live.length) * 100)),
    diy: diy?.total != null ? Math.round(diy.total) : null,
    vsDiy: diy?.total != null ? Math.round(paid - diy.total) : null,
    diyLive: diy?.total > 0 ? Math.max(0, Math.min(1, statedParts.filter(x => String(x.priceSource || '').startsWith('live')).reduce((n,x) => n + x.price, 0) / diy.total)) : 0,
    diyDate: statedParts.some(x => x.priceSeenAt) ? new Date(Math.max(...statedParts.map(x => x.priceSeenAt || 0))).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Australia/Sydney' }) : null,
    parts: statedParts.map(x => [x.part, String(x.name || x.note || '').replace(/\s+/g, ' ').trim(), Math.round(x.price), !!x.stated, String(x.priceSource || '').startsWith('live')]),
    flags: (i.flags || []).map(f => [f.level, f.text]),
    q: quality.areas.map(a => [a.label, a.rating, a.reason, a.impact || '', a.fixCost || '']), qs: quality.summary || '', statedParts: partsStatedCount,
    games: games.map(x => [x.name, band(x.bands?.['1080p']), band(x.bands?.['1440p'])]),
    peers: peers.length, pRank: pct(peers.filter(x => Number(x.totalPrice ?? (x.price + (Number.isFinite(Number(x.shipping)) ? Number(x.shipping) : 0))) > paid).length, peers.length),
    vRank: pct(peers.filter(x => (x.valuePer1k || 0) < (i.valuePer1k || 0)).length, peers.length),
    sRank: pct(peers.filter(x => (x.score || 0) < (i.score || 0)).length, peers.length),
    same: [...peers].sort((a, b) => b.score - a.score || a.price - b.price).slice(0, 4).map(x => x.id),
    ...(i.options ? { options: { count: i.options.count, chosen: i.options.chosen, others: i.options.others || [], titleMismatch: !!i.options.titleMismatch } } : {}),
    hist: (i.priceHistory || [i.price]).map(Number), low: i.lowestSeen ?? i.price, drop: i.dropAmount || 0,
    created: i.createdAt || null, checked: i.checkedAt || null
  };
}
