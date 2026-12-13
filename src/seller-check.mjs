// Only trusted eBay offers set the reference price for either seller pool.
export const trustedSeller = i => i.sellerFeedbackPercentage >= 98 && i.sellerRatings >= 20;
export function validAmount(i) {
  const used = ['Used', 'Refurbished'].includes(i.cond);
  return i.currency === 'AUD' && Number.isFinite(i.price) && i.price >= (used ? 300 : 400) && i.price <= 40000 &&
    (i.shipping == null || (Number.isFinite(i.shipping) && i.shipping >= 0 && i.shipping <= 40000));
}
export function sellerIssues(i) {
  const issues = [];
  if (!validAmount(i)) issues.push('outside price range');
  if (!Number.isSafeInteger(i.sellerRatings) || i.sellerRatings < 0 || !Number.isFinite(i.sellerFeedbackPercentage) ||
      i.sellerFeedbackPercentage < 0 || i.sellerFeedbackPercentage > 100) issues.push('invalid feedback');
  if (i.sellerRatings < 5 && i.price + (i.shipping ?? 0) >= 3000) issues.push('new seller, expensive PC');
  if (!trustedSeller(i)) issues.push('seller below threshold');
  return issues;
}

const group = i => [i.section, i.gpu, i.specs?.gpu?.vram, i.specs?.laptop?.used].join('|');
export function offerFilter(main) {
  const groups = new Map();
  for (const i of main) {
    if (!i.gpu || i.excluded || i.lowRated || sellerIssues(i).length) continue;
    const key = group(i);
    if (!groups.has(key)) groups.set(key, new Map());
    const models = groups.get(key), model = i.title?.trim().toLowerCase() || i.id;
    models.set(model, Math.min(models.get(model) ?? Infinity, i.price + (i.shipping ?? 0)));
  }
  const floors = new Map();
  for (const [key, models] of groups) {
    if (models.size < 3) continue;
    const prices = [...models.values()].sort((a, b) => a - b);
    const mid = Math.floor(prices.length / 2);
    floors.set(key, 0.55 * (prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2));
  }
  return (i, lower = false) => {
    const issues = sellerIssues(i);
    return !i.excluded && (lower ? issues.length === 1 && issues[0] === 'seller below threshold' : !i.lowRated && !issues.length)
      && i.price + (i.shipping ?? 0) >= (floors.get(group(i)) || 0);
  };
}
