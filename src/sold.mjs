// Sold archive: PCs that stopped appearing on eBay (sold, or ended by the seller). Each keeps only our own summary
// (title, parts we read, last price, our score), never photos, descriptions or seller details.
// It holds the newest 1,000 for at most 30 days; older ones are deleted on every refresh and their pages disappear.
const DAY = 86400000;
export const SOLD_DAYS = 30, SOLD_MAX = 1000;
// More PCs than this vanishing in one refresh means a search or check changed (or eBay had a hiccup), not real sales.
export const SOLD_BULK = 150;

export function soldSnapshot(d) {
  return { id: d.id, slug: d.slug, t: String(d.t || '').slice(0, 140), g: d.g || '', vr: d.vr || null, c: d.c || '', ram: d.ram || '', storage: d.storage || '',
    p: d.p, ship: d.ship, sc: d.rs?.[0] ?? d.sc ?? null, band: d.rs?.[1] || '', med: d.med || null, diy: d.diy || null, sec: d.sec || '' };
}

export function updateSold(prev = {}, liveDeals = [], now = new Date()) {
  const at = new Date(now).toISOString(), cutoff = new Date(now).getTime() - SOLD_DAYS * DAY;
  const live = Object.fromEntries(liveDeals.map(d => [d.id, soldSnapshot(d)]));
  const gone = Object.values(prev.live || {}).filter(s => s?.id && !live[s.id]);
  const fresh = gone.length > SOLD_BULK ? [] : gone.map(s => ({ ...s, gone: at }));
  const seen = new Set(), sold = [];
  for (const s of [...fresh, ...(prev.sold || [])]) {
    if (!s?.id || seen.has(s.id) || live[s.id] || Date.parse(s.gone) < cutoff) continue;
    seen.add(s.id); sold.push(s);
  }
  sold.sort((a, b) => String(b.gone).localeCompare(String(a.gone)));
  return { at, live, sold: sold.slice(0, SOLD_MAX), skipped: gone.length > SOLD_BULK ? gone.length : 0 };
}

// The live PCs closest to a sold one: same graphics card at the nearest price, then similar speed and price.
export function closestLive(s, deals, n = 4) {
  const pool = deals.filter(d => d.id !== s.id && d.sec !== 'nogpu' && d.sec !== 'vague' && (s.sec === 'laptop') === (d.sec === 'laptop'));
  const near = d => Math.abs(d.p - s.p) / Math.max(1, s.p);
  const same = pool.filter(d => s.g && d.g === s.g).sort((a, b) => near(a) - near(b));
  const rest = pool.filter(d => !same.includes(d) && near(d) <= 0.25).sort((a, b) => (b.rs?.[0] ?? b.sc ?? 0) - (a.rs?.[0] ?? a.sc ?? 0));
  return [...same, ...rest].slice(0, n);
}
