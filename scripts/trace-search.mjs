// One-off diagnosis: search eBay Australia the way a shopper would and show, for each PC found, which category and
// buying option it uses and why our pipeline would keep or leave it out. Logs listing facts only (no seller names,
// no description text). Run from the "Trace a search" workflow: node scripts/trace-search.mjs "3090 pc" "3090"
import { ebayBrowseClient } from '../src/sources/ebay.mjs';
import { fetchItemDetails } from '../src/sources/item-details.mjs';
import { normaliseItem } from '../src/normalise.mjs';

const queries = process.argv.slice(2).length ? process.argv.slice(2) : ['3090 pc'];
const client = await ebayBrowseClient({ maxCalls: 20 });
const seen = new Map();
for (const q of queries) {
  for (const extra of [{}, { category_ids: '179' }]) {
    const params = new URLSearchParams({ q, limit: '200', ...extra, filter: 'price:[300..40000],priceCurrency:AUD,itemLocationCountry:AU' });
    const res = await client.search(params);
    const items = res.itemSummaries || [];
    console.log(`Search "${q}"${extra.category_ids ? ' in category 179' : ' in all categories'}: ${res.total ?? 0} total, ${items.length} read`);
    for (const it of items) if (!seen.has(it.itemId)) seen.set(it.itemId, it);
  }
}
const cats = {};
for (const it of seen.values()) for (const c of it.categories || []) if (c === it.categories[0]) { const k = `${c.categoryId} ${c.categoryName}`; cats[k] = (cats[k] || 0) + 1; }
console.log('Leaf categories of results:', JSON.stringify(cats));
const desktops = [...seen.values()].filter(it => /\b(pc|desktop|computer|tower|build)\b/i.test(it.title || '') && !/\blaptop|notebook\b/i.test(it.title || ''));
const details = await fetchItemDetails(desktops.slice(0, 60).map(x => x.itemId), { cache: {}, maxCalls: 60 });
const now = new Date();
for (const it of desktops) {
  const d = details.cache[it.itemId];
  const merged = d ? { ...it, itemSpecifics: (d.localizedAspects || []).map(x => ({ name: x.name, value: x.value })), facts: d.facts, condition: d.condition || it.condition } : it;
  const n = normaliseItem(merged, now);
  console.log([
    String(it.title || '').slice(0, 70), `$${it.price?.value}`, (it.buyingOptions || []).join('+'), `cat ${(it.categories || [])[0]?.categoryId}`,
    it.condition, `seller ${it.seller?.feedbackPercentage}%/${it.seller?.feedbackScore}`, `gpu ${n.gpu || "-"} (desc ${JSON.stringify(d?.facts?.gpu || null)})`, `cpu ${n.cpu || "-"}`,
    `section ${n.section}`, n.excludeReasons.length ? `OUT: ${n.excludeReasons.join(', ')}` : 'KEPT', d ? 'details read' : 'no details'
  ].join(' | '));
}
