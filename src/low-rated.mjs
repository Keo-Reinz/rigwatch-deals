// Lower-rated sellers: listings whose only problem is the seller rule (98% positive from 20+ ratings).
// They are kept apart and only shown when a visitor switches them on, after a warning. Listings with the most
// common scam signs (priced far below similar PCs, or a new account selling an expensive PC) are still listed, but
// carry a red high-risk notice on the card, the breakdown and the deal page.
import { normaliseItem } from './normalise.mjs';

const SELLER_ONLY = n => n.excludeReasons.length === 1 && n.excludeReasons[0] === 'seller below threshold';

export function lowRatedListings(decorated, kept, now = new Date()) {
  const seen = new Set(), items = [];
  for (const i of kept) { seen.add(i.id); seen.add(`${String(i.title).toLowerCase().replace(/\s+/g, ' ')}|${i.price}`); }
  for (const raw of decorated) {
    const n = normaliseItem(raw, now);
    if (!SELLER_ONLY(n)) continue;
    const key = `${n.title.toLowerCase().replace(/\s+/g, ' ')}|${n.price}`;
    if (seen.has(n.id) || seen.has(key)) continue;
    seen.add(n.id); seen.add(key);
    items.push({ ...n, excluded: false, excludeReasons: [], lowRated: true });
  }
  return items;
}

// High-risk notices for a lower-rated listing: short label for cards, full sentence for the breakdown.
export function lowRatedRisk(item) {
  const risks = [];
  if ((item.checkThis || []).some(text => /far below|brand new at a very low price/i.test(text))) risks.push(['Price far below similar PCs', 'The price is far below similar PCs. An unusually low price is the most common sign of a scam listing.']);
  if ((Number(item.sellerRatings) || 0) < 5 && item.price >= 3000) risks.push(['New seller, expensive PC', 'A new account with under 5 ratings is selling an expensive PC. Check the seller’s history and ask questions through eBay before you buy.']);
  return risks;
}
