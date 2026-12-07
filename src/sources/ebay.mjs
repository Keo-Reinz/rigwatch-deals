import fs from 'node:fs/promises';
import { siteConfig } from '../util.mjs';

const API = 'https://api.ebay.com';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function request(url, headers, attempt = 0, options = {}) {
  if (options.budget) {
    if (options.budget.used >= options.budget.max) throw new Error(`eBay API call cap (${options.budget.max}) reached`);
    options.budget.used++;
  }
  const response = await fetch(url, { ...options, headers });
  if ((response.status === 429 || response.status >= 500) && attempt < 4) {
    await wait(Math.min(1000 * 2 ** attempt, 8000));
    return request(url, headers, attempt + 1, options);
  }
  if (!response.ok) {
    // eBay error bodies hold only an error code and description (never the credentials), so they are safe to log.
    const detail = (await response.text().catch(() => '')).slice(0, 300);
    throw new Error(`eBay API returned HTTP ${response.status} for ${new URL(url).pathname}: ${detail}`);
  }
  return response.json();
}

export async function fetchEbayItems({ fixture = !process.env.EBAY_CLIENT_ID || !process.env.EBAY_CLIENT_SECRET } = {}) {
  if (fixture) {
    return JSON.parse(await fs.readFile(new URL('../../fixtures/ebay-search.json', import.meta.url), 'utf8')).itemSummaries;
  }
  // Trim in case a pasted key picked up a stray space or newline.
  const credentials = Buffer.from(`${process.env.EBAY_CLIENT_ID.trim()}:${process.env.EBAY_CLIENT_SECRET.trim()}`).toString('base64');
  // Reserve up to 50 of the 150-call budget for per-item details.
  const budget = { used: 0, max: Math.min(100, siteConfig.maxCallsPerRun - 50) };
  const tokenResponse = await request(`${API}/identity/v1/oauth2/token`, {
    Authorization: `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded'
  }, 0, { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'https://api.ebay.com/oauth/api_scope' }), budget });
  const token = tokenResponse.access_token;
  const items = [];
  const headers = { Authorization: `Bearer ${token}`, 'X-EBAY-C-MARKETPLACE-ID': siteConfig.ebayMarketplace };
  if (process.env.EPN_CAMPAIGN_ID) headers['X-EBAY-C-ENDUSERCTX'] = `affiliateCampaignId=${process.env.EPN_CAMPAIGN_ID}`;
  // Page through each search until eBay has no more results or the call budget runs out.
  const totals = {};
  // Two passes: new listings (the proven NEW condition filter, which includes open box) and used or refurbished ones
  // (condition IDs 2000-3000; "for parts" is left out). Newest first keeps the pages stable while paging.
  const searches = [
    ...siteConfig.queries.map(q => ({ q, key: q, condition: 'conditions:{NEW}', price: '400..8000' })),
    ...(siteConfig.usedQueries || []).map(q => ({ q, key: `${q} (used)`, condition: 'conditionIds:{2000|2010|2020|2030|2500|3000}', price: '300..8000' }))
  ];
  for (const { q: query, key, condition, price } of searches) {
    // eBay serves at most 10,000 results per search.
    for (let offset = 0; offset < 9800 && budget.used < budget.max; offset += 200) {
      const params = new URLSearchParams({ q: query, limit: '200', offset: String(offset), sort: 'newlyListed', filter: `price:[${price}],priceCurrency:AUD,${condition},buyingOptions:{FIXED_PRICE},itemLocationCountry:AU` });
      if (!siteConfig.categoryId.startsWith('TODO_')) params.set('category_ids', siteConfig.categoryId);
      const result = await request(`${API}/buy/browse/v1/item_summary/search?${params}`, headers, 0, { budget });
      const page = result.itemSummaries || [];
      totals[key] = result.total ?? page.length;
      items.push(...page.map(item => ({ ...item, itemLocation: cleanItemLocation(item.itemLocation) })));
      if (page.length < 200 || offset + 200 >= (result.total || 0)) break;
    }
  }
  console.log(`eBay search totals: ${JSON.stringify(totals)}; calls used ${budget.used}`);
  return [...new Map(items.map(item => [item.itemId, item])).values()];
}

const cleanItemLocation = value => value && ({ city: String(value.city || ''), stateOrProvince: String(value.stateOrProvince || ''), postalCode: String(value.postalCode || ''), country: String(value.country || '') });
