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
  // Search budget per run: desktops up to 56 calls, laptops up to 18; listing details have their own cap (28 requests,
  // up to 20 listings each). With the two token calls that is at most 104 calls a run, under eBay's 5,000 a day.
  const desktopMax = Math.max(0, Math.min(56, siteConfig.maxCallsPerRun - 40)), laptopMax = 18;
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
  // Listings with vague titles whose item specifics name a graphics card ("Black RGB Gaming PC" with GPU: RTX 3090) run
  // after the main new and used searches and before the extra words.
  const mainCount = siteConfig.queries.length + (siteConfig.usedQueries || []).length;
  const desktopGpu = await gpuAspectSearches(siteConfig.categoryId, headers, budget, 'desktopMax', 0, totals).catch(error => { console.error(`GPU item-specifics search skipped: ${error.message}`); return []; });
  searches.splice(mainCount, 0, ...desktopGpu);
  for (const { q: query, key, condition, price, aspect } of searches) {
    // eBay serves at most 10,000 results per search.
    for (let offset = 0; offset < 9800 && budget.used < budget.desktopMax; offset += 200) {
      const params = new URLSearchParams({ ...(query ? { q: query } : {}), limit: '200', offset: String(offset), sort: 'newlyListed', filter: `price:[${price}],priceCurrency:AUD,${condition},buyingOptions:{FIXED_PRICE},itemLocationCountry:AU` });
      if (aspect) params.set('aspect_filter', aspect);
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
  const laptopGpu = await gpuAspectSearches(siteConfig.laptopCategoryId || '177', headers, budget, 'laptopMax', laptopStart, totals, 'laptop:').catch(error => { console.error(`Laptop GPU item-specifics search skipped: ${error.message}`); return []; });
  laptopQueries.push(...laptopGpu.map(s => [s.q, s.used, s.aspect, s.key]));
  for (const [query, used, aspect, aspectKey] of laptopQueries) {
    if (budget.used - laptopStart >= budget.laptopMax) break;
    const condition = used ? 'conditionIds:{2000|2010|2020|2030|2500|3000}' : 'conditions:{NEW}';
    const price = used ? '300..8000' : '400..8000';
    for (let offset = 0; offset < 1000 && budget.used - laptopStart < budget.laptopMax; offset += 200) {
      const params = new URLSearchParams({ ...(query ? { q: query } : {}), limit: '200', offset: String(offset), sort: 'newlyListed', filter: `price:[${price}],priceCurrency:AUD,${condition},buyingOptions:{FIXED_PRICE},itemLocationCountry:AU` });
      if (aspect) params.set('aspect_filter', aspect);
      params.set('category_ids', siteConfig.laptopCategoryId || '177');
      const result = await request(`${API}/buy/browse/v1/item_summary/search?${params}`, headers, 0, { budget });
      const page = result.itemSummaries || []; totals[aspectKey || `laptop:${query}${used ? " (used)" : ""}`] = result.total ?? page.length;
      items.push(...page.map(item => ({ ...item, _rigwatchCategory: 'laptop', itemLocation: cleanItemLocation(item.itemLocation) })));
      if (page.length < 200 || offset + 200 >= (result.total || 0)) break;
    }
  }
  console.log(`eBay search totals: ${JSON.stringify(totals)}; desktop calls ${laptopStart}; laptop calls ${budget.used - laptopStart}`);
  // Keep the first copy of each listing: a desktop found by both searches stays a desktop.
  const byId = new Map(); for (const item of items) if (!byId.has(item.itemId)) byId.set(item.itemId, item);
  return [...byId.values()];
}

// Searches by the category's "GPU" item specific: one call reads which graphics cards sellers picked (with counts),
// then the discrete cards are searched in groups, new and used. Counts only are logged.
const DISCRETE = /\b(?:RTX|GTX|GeForce|Radeon\s*RX|RX\s*\d{3,4}|Arc\s*[AB]\d{3})/i;
async function gpuAspectSearches(categoryId, headers, budget, capKey, start, totals, prefix = '') {
  if (!categoryId || categoryId.startsWith('TODO_') || budget.used - start >= budget[capKey]) return [];
  const params = new URLSearchParams({ category_ids: categoryId, limit: '1', fieldgroups: 'ASPECT_REFINEMENTS', filter: 'price:[300..8000],priceCurrency:AUD,buyingOptions:{FIXED_PRICE},itemLocationCountry:AU' });
  const probe = await request(`${API}/buy/browse/v1/item_summary/search?${params}`, headers, 0, { budget });
  const aspects = probe.refinement?.aspectDistributions || [];
  // Pick the graphics aspect that actually holds card names ("Graphics Processing Type" holds Dedicated/Integrated).
  const cardCount = a => (a.aspectValueDistributions || []).filter(v => DISCRETE.test(String(v.localizedAspectValue || ''))).length;
  const gpu = aspects.filter(a => /\bgpu\b|graphics/i.test(a.localizedAspectName || '')).sort((a, b) => cardCount(b) - cardCount(a))[0];
  console.log(`${prefix}GPU item specific: ${gpu ? `"${gpu.localizedAspectName}"` : 'not found'} (aspects with graphics in the name: ${aspects.filter(a => /gpu|graphics/i.test(a.localizedAspectName || '')).map(a => a.localizedAspectName).join(', ') || 'none'})`);
  if (!gpu) return [];
  const values = (gpu.aspectValueDistributions || []).map(v => String(v.localizedAspectValue || '')).filter(v => DISCRETE.test(v) && !/[{}|,]/.test(v));
  totals[`${prefix}gpu values`] = values.length;
  const groups = []; let group = [];
  for (const v of values) { if (group.length && (group.join('|').length + v.length > 900 || group.length >= 40)) { groups.push(group); group = []; } group.push(v); }
  if (group.length) groups.push(group);
  const name = gpu.localizedAspectName;
  return groups.flatMap((g, i) => [
    { q: '', key: `${prefix}GPU specifics ${i + 1}`, used: false, condition: 'conditions:{NEW}', price: '400..8000', aspect: `categoryId:${categoryId},${name}:{${g.join('|')}}` },
    { q: '', key: `${prefix}GPU specifics ${i + 1} (used)`, used: true, condition: 'conditionIds:{2000|2010|2020|2030|2500|3000}', price: '300..8000', aspect: `categoryId:${categoryId},${name}:{${g.join('|')}}` }
  ]);
}

const cleanItemLocation = value => value && ({ city: String(value.city || ''), stateOrProvince: String(value.stateOrProvince || ''), postalCode: String(value.postalCode || ''), country: String(value.country || '') });
