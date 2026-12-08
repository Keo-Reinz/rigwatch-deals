// Lower-rated sellers: listings whose only problem is the seller rule (98% positive from 20+ ratings).
// They are kept apart and only shown when a visitor switches them on, after a warning. A fixed safety floor
// applies whatever the visitor chooses: listings priced far below the typical PC with that graphics card, and
// new accounts (under 5 ratings) selling a PC of $3,000 or more, are never shown.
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

export function lowRatedSafe(item) {
  if ((item.checkThis || []).some(text => /far below|brand new at a very low price/i.test(text))) return false;
  if ((Number(item.sellerRatings) || 0) < 5 && item.price >= 3000) return false;
  return true;
}
