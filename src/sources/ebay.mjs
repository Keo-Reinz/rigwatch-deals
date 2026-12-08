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

// A small Browse API client shared by the deal and component-price searches.
export async function ebayBrowseClient({ maxCalls = 60 } = {}) {
  const credentials = Buffer.from(`${process.env.EBAY_CLIENT_ID.trim()}:${process.env.EBAY_CLIENT_SECRET.trim()}`).toString('base64');
  const budget = { used: 0, max: maxCalls };
  const tokenResponse = await request(`${API}/identity/v1/oauth2/token`, {
    Authorization: `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded'
  }, 0, { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'https://api.ebay.com/oauth/api_scope' }) });
  const headers = { Authorization: `Bearer ${tokenResponse.access_token}`, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_AU' };
  if (process.env.EPN_CAMPAIGN_ID) headers['X-EBAY-C-ENDUSERCTX'] = `affiliateCampaignId=${process.env.EPN_CAMPAIGN_ID}`;
  return { budget, search: params => request(`${API}/buy/browse/v1/item_summary/search?${params}`, headers, 0, { budget }) };
}

export async function fetchEbayItems({ fixture = !process.env.EBAY_CLIENT_ID || !process.env.EBAY_CLIENT_SECRET } = {}) {
  if (fixture) {
    const desktop = JSON.parse(await fs.readFile(new URL('../../fixtures/ebay-search.json', import.meta.url), 'utf8')).itemSummaries.map(item => ({ ...item, _rigwatchCategory: 'desktop' }));
    const laptops = JSON.parse(await fs.readFile(new URL('../../fixtures/laptops-search.json', import.meta.url), 'utf8')).itemSummaries.map(item => ({ ...item, _rigwatchCategory: 'laptop' }));
    return [...desktop, ...laptops];
  }
  // Trim in case a pasted key picked up a stray space or newline.
  const credentials = Buffer.from(`${process.env.EBAY_CLIENT_ID.trim()}:${process.env.EBAY_CLIENT_SECRET.trim()}`).toString('base64');
  // Search budget per run: desktops up to 48 calls, laptops up to 15; per-item details have their own cap (40).
  // With the token call that is at most 104 calls a run, under eBay's 5,000 a day even at 48 runs a day.
  const desktopMax = Math.max(0, Math.min(48, siteConfig.maxCallsPerRun - 50)), laptopMax = 15;
  const budget = { used: 0, max: desktopMax + laptopMax, desktopMax, laptopMax };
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
    ...(siteConfig.usedQueries || []).map(q => ({ q, key: `${q} (used)`, condition: 'conditionIds:{2000|2010|2020|2030|2500|3000}', price: '300..8000' })),
    ...(siteConfig.moreQueries || []).map(q => ({ q, key: q, condition: 'conditions:{NEW}', price: '400..8000' })),
    ...(siteConfig.moreUsedQueries || []).map(q => ({ q, key: `${q} (used)`, condition: 'conditionIds:{2000|2010|2020|2030|2500|3000}', price: '300..8000' }))
  ];
  for (const { q: query, key, condition, price } of searches) {
    // eBay serves at most 10,000 results per search.
    for (let offset = 0; offset < 9800 && budget.used < budget.desktopMax; offset += 200) {
      const params = new URLSearchParams({ q: query, limit: '200', offset: String(offset), sort: 'newlyListed', filter: `price:[${price}],priceCurrency:AUD,${condition},buyingOptions:{FIXED_PRICE},itemLocationCountry:AU` });
      if (!siteConfig.categoryId.startsWith('TODO_')) params.set('category_ids', siteConfig.categoryId);
      const result = await request(`${API}/buy/browse/v1/item_summary/search?${params}`, headers, 0, { budget });
      const page = result.itemSummaries || [];
      totals[key] = result.total ?? page.length;
      items.push(...page.map(item => ({ ...item, _rigwatchCategory: 'desktop', itemLocation: cleanItemLocation(item.itemLocation) })));
      if (page.length < 200 || offset + 200 >= (result.total || 0)) break;
    }
  }
  const laptopStart = budget.used;
  // Used laptops use the same search words, filtered by condition (a literal "used" in the query would miss most).
  const laptopQueries = [...(siteConfig.laptopQueries || []).map(q => [q, false]), ...(siteConfig.laptopUsedQueries || []).map(q => [q, true])];
  for (const [query, used] of laptopQueries) {
    if (budget.used - laptopStart >= budget.laptopMax) break;
    const condition = used ? 'conditionIds:{2000|2010|2020|2030|2500|3000}' : 'conditions:{NEW}';
    const price = used ? '300..8000' : '400..8000';
    for (let offset = 0; offset < 1000 && budget.used - laptopStart < budget.laptopMax; offset += 200) {
      const params = new URLSearchParams({ q: query, limit: '200', offset: String(offset), sort: 'newlyListed', filter: `price:[${price}],priceCurrency:AUD,${condition},buyingOptions:{FIXED_PRICE},itemLocationCountry:AU` });
      params.set('category_ids', siteConfig.laptopCategoryId || '177');
      const result = await request(`${API}/buy/browse/v1/item_summary/search?${params}`, headers, 0, { budget });
      const page = result.itemSummaries || []; totals[`laptop:${query}${used ? " (used)" : ""}`] = result.total ?? page.length;
      items.push(...page.map(item => ({ ...item, _rigwatchCategory: 'laptop', itemLocation: cleanItemLocation(item.itemLocation) })));
      if (page.length < 200 || offset + 200 >= (result.total || 0)) break;
    }
  }
  console.log(`eBay search totals: ${JSON.stringify(totals)}; desktop calls ${laptopStart}; laptop calls ${budget.used - laptopStart}`);
  // Keep the first copy of each listing: a desktop found by both searches stays a desktop.
  const byId = new Map(); for (const item of items) if (!byId.has(item.itemId)) byId.set(item.itemId, item);
  return [...byId.values()];
}

const cleanItemLocation = value => value && ({ city: String(value.city || ''), stateOrProvince: String(value.stateOrProvince || ''), postalCode: String(value.postalCode || ''), country: String(value.country || '') });
