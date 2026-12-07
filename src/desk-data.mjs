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

export function compactDeals(items, places = []) {
  // Integrated graphics only (no graphics card) is not a gaming PC, so it never reaches the desk.
  const integrated = i => i.specs?.noGpu || /UHD|Iris|Vega|integrated|Radeon\s+Graphics/i.test(i.gpu || '');
  const live = items.filter(i => !i.excluded && i.gpu && !integrated(i) && !lowRam(i));
  const byVpk = [...live].sort((a, b) => (b.valuePer1k || 0) - (a.valuePer1k || 0));
  const rankOf = new Map(byVpk.map((x, n) => [x.id, n]));
  return live.map(i => compactDeal(i, live, rankOf.get(i.id) ?? 0, places));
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
