// One-off diagnosis: how many PC listings eBay Australia holds versus what the refresh searches reach.
// Logs counts and category names only (no seller names, no titles beyond a short sample, no description text).
// Run from the "Trace a search" workflow with mode "coverage".
import { ebayBrowseClient } from '../src/sources/ebay.mjs';

const client = await ebayBrowseClient({ maxCalls: 40 });
const NEW = 'conditions:{NEW}', USED = 'conditionIds:{2000|2010|2020|2030|2500|3000}';
const base = (price, cond) => `price:[${price}],priceCurrency:AUD,${cond ? cond + ',' : ''}buyingOptions:{FIXED_PRICE},itemLocationCountry:AU`;
async function total(label, params) {
  const res = await client.search(new URLSearchParams({ limit: '1', ...params }));
  console.log(`${label}: ${res.total ?? 0}`);
  return res;
}
// 1. The whole desktop category, by condition and price band.
for (const [cl, cond] of [['new', NEW], ['used', USED]]) for (const price of ['300..8000', '8000..40000']) {
  await total(`category 179, ${cl}, $${price}`, { category_ids: '179', filter: base(price, cond) });
}
// 2. Which categories hold "gaming pc" and graphics-card PCs across the whole site.
for (const q of ['gaming pc', 'rtx pc', '5090', '4090 pc', 'gaming computer']) {
  const res = await total(`all categories "${q}" $300..40000`, { q, filter: base('300..40000'), fieldgroups: 'CATEGORY_REFINEMENTS' });
  const cats = (res.refinement?.categoryDistributions || []).slice(0, 8).map(c => `${c.categoryId} ${c.categoryName} ${c.matchCount}`);
  console.log(`  categories: ${cats.join('; ')}`);
}
// 3. Desktop category with a discrete graphics card named in the GPU item specific, versus with none filled in.
const probe = await client.search(new URLSearchParams({ category_ids: '179', limit: '1', fieldgroups: 'ASPECT_REFINEMENTS', filter: base('300..40000') }));
const gpu = (probe.refinement?.aspectDistributions || []).find(a => a.localizedAspectName === 'GPU');
const values = gpu?.aspectValueDistributions || [];
const discrete = values.filter(v => /\b(?:RTX|GTX|GeForce|Radeon\s*RX|RX\s*\d{3,4}|Arc\s*[AB]\d{3})/i.test(v.localizedAspectValue || ''));
console.log(`category 179 total $300..40000: ${probe.total}; GPU item specific values ${values.length}, discrete ${discrete.length}, listings with a discrete card ${discrete.reduce((s, v) => s + (v.matchCount || 0), 0)}`);
console.log(`  top GPU values: ${values.slice(0, 25).map(v => `${v.localizedAspectValue} ${v.matchCount}`).join('; ')}`);
// 4. Title words used by PCs that our queries may not cover, inside the desktop category.
for (const q of ['pc', 'computer', 'desktop', 'tower', 'ryzen', 'intel', 'nvidia', '5090', '4090', 'x3d', 'build', 'rig']) {
  for (const [cl, cond] of [['new', NEW], ['used', USED]]) await total(`category 179 "${q}" ${cl} $300..40000`, { q, category_ids: '179', filter: base('300..40000', cond) });
}
console.log(`calls used ${client.budget.used}`);
