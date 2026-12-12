// Compact, public deal records for the deal desk (home page, breakdown panel and deal pages).
// Everything here is derived from scored listings. No seller fields are ever included.
import { compactDeal, cpuFamily } from './analysis/compact-deal.mjs';
export { cpuFamily };

const band = b => (Array.isArray(b) ? `${b[0]}–${b[1]}` : '');
const pct = (n, of) => (of > 0 ? Math.round((n / of) * 100) : 50);
const storageText = specs => {
  const s = specs?.storage || [];
  if (!s.length) return '';
  return s.map(x => `${x.gb >= 1000 ? +(x.gb / 1000).toFixed(1) + ' TB' : x.gb + ' GB'} ${x.kind === 'hdd' ? 'hard drive' : (x.kind || '').toUpperCase()}`.trim()).join(' + ');
};

// Fewer than 16 GB of memory can't run current games well, so those listings are hidden from the desk.
export const MIN_RAM_GB = 16;
const lowRam = i => { const gb = i.specs?.ram?.gb || i.ram || 0; return gb > 0 && gb < MIN_RAM_GB; };
export const hiddenLowRam = items => items.filter(i => !i.excluded && lowRam(i)).length;

export { compactDeal };

// section 'full' (new and open box) or 'used' (used and refurbished, scored only against each other).
export function compactDeals(items, places = [], section = 'full', peers = []) {
  // Integrated graphics only (no graphics card) is not a gaming PC, so it never reaches the desk.
  const integrated = i => i.specs?.noGpu || /UHD|Iris|Vega|integrated|Radeon\s+Graphics|Radeon\s*\d{3}M\b|Radeon\s*8\d{3}S\b/i.test(i.gpu || '');
  const qualifies = i => !i.excluded && (i.section || 'full') === section && i.gpu && !integrated(i) && (section === 'laptop' || !lowRam(i));
  const live = items.filter(qualifies), market = [...live, ...peers.filter(qualifies)];
  const byVpk = [...market].sort((a, b) => (b.valuePer1k || 0) - (a.valuePer1k || 0));
  const rankOf = new Map(byVpk.map((x, n) => [x.id, n]));
  return live.map(i => ({ ...compactDeal(i, market, rankOf.get(i.id) ?? 0, places), ...(section === 'used' ? { sec: 'used' } : section === 'laptop' ? { sec: 'laptop', laptopUsed: !!i.specs?.laptop?.used, screenInches: i.specs?.laptop?.screenInches || null, refreshHz: i.specs?.laptop?.refreshHz || null, resolution: i.specs?.laptop?.resolution || null, weightKg: i.specs?.laptop?.weightKg || null } : {}) }));
}

// The two other catalogue tabs: PCs with no graphics card and PCs whose listing doesn't name the main parts.
// They come from the same reliable sellers but are never scored, picked or shown on the radar or guide pages.
const BUILT_IN_TIER = ig => /8\d{3}S/i.test(ig) ? 'strong' : /(?:7[68]0|8[89]0|680)M/i.test(ig) ? 'light' : 'basic';
export function compactExtras(items, places = []) {
  const integrated = i => i.specs?.noGpu || /UHD|Iris|Vega|integrated|Radeon\s+Graphics|Radeon\s*\d{3}M\b|Radeon\s*8\d{3}S\b/i.test(i.gpu || '');
  const extra = items.filter(i => !i.excluded && !lowRam(i) && (['nogpu', 'vague'].includes(i.section) || (['full', 'used'].includes(i.section || 'full') && i.gpu && integrated(i))));
  return extra.map(i => {
    const sec = i.section === 'vague' ? 'vague' : 'nogpu';
    const d = compactDeal({ ...i, score: 0 }, [i], 0, places);
    const title = i.title || '';
    const missing = [];
    if (sec === 'vague') {
      if (!i.gpu) missing.push('graphics card model');
      if (!(i.specs?.cpu || i.cpu)) missing.push('processor model');
      else if (!i.specs?.cpu && /model not listed/.test(d.c)) missing.push('processor model');
      if (!d.ramGb) missing.push('memory');
      if (!d.stGb) missing.push('storage');
    }
    const hint = /nvidia|geforce/i.test(title) ? 'NVIDIA graphics, model not named' : /\bradeon\b|\bamd\s+rx\b/i.test(title) ? 'AMD Radeon graphics, model not named' : 'Graphics card not named';
    const ig = i.igpu || (sec === 'nogpu' && /integrated|UHD|Iris|Vega|Radeon/i.test(i.gpu || '') ? i.gpu : null);
    // Unscored tabs carry no quality, game, warning or option-list data, which keeps /desk.json small.
    return { ...d, sec, rs: null, sc: 0, top: 100, vpk: 0, same: [], peers: 0, med: 0, q: [], qs: '', flags: [], games: [], parts: [],
      ...(d.options ? { options: { count: d.options.count, chosen: d.options.chosen, others: [], titleMismatch: false } } : {}),
      g: sec === 'nogpu' ? (i.byoGpu ? 'No graphics card (add your own)' : ig && !/integrated|on-?board/i.test(ig) ? 'Built-in ' + ig.replace(/^AMD\s+/i, '').replace(/\s+Graphics$/i, ' graphics') : 'Built-in graphics') : (i.gpu || hint),
      ...(sec === 'nogpu' ? { igTier: i.byoGpu ? 'none' : BUILT_IN_TIER(ig || '') } : {}), miss: missing };
  });
}

export function deskSummary(deals, refreshedAt) {
  const byScore = [...deals].sort((a, b) => b.sc - a.sc || a.p - b.p);
  const best = byScore[0];
  const budget = byScore.find(d => d.p < 1600) || byScore.find(d => d.p < 2000);
  const qhd = byScore.find(d => d.gp >= 44 && (d.vr || 0) >= 12 && d.id !== best?.id);
  const tiers = {};
  for (const d of deals) tiers[d.g] = (tiers[d.g] || 0) + 1;
  return {
    refreshedAt, count: deals.length, stores: deals.filter(d => d.known).length,
    under2k: deals.filter(d => d.p < 2000).length, drops: deals.filter(d => d.drop > 0).length,
    picks: [
      best && { key: 'best', label: 'Best deal', sub: 'Most gaming performance per dollar', id: best.id },
      budget && { key: 'budget', label: budget.p < 1600 ? 'Best under $1,600' : 'Best under $2,000', sub: 'Cheapest PC worth buying', id: budget.id },
      qhd && { key: 'qhd', label: 'Best for 1440p', sub: `${qhd.g}${qhd.vr ? ' ' + qhd.vr + ' GB' : ''} for higher resolutions`, id: qhd.id }
    ].filter(Boolean),
    lead: [...deals].sort((a, b) => b.vpk - a.vpk).slice(0, 6).map(d => d.id),
    tick: [...deals].sort((a, b) => new Date(b.created || 0) - new Date(a.created || 0)).slice(0, 10).map(d => d.id),
    tiers
  };
}
