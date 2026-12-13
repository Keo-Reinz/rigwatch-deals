import { catalogIndex } from '../web/catalog.js';
import { offerFilter, validAmount } from './seller-check.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { normaliseItems } from './normalise.mjs';
import { scoreDeals, scoreAlongside } from './scorer.mjs';
import { lowRatedRisk } from './low-rated.mjs';
import { writeCatalog } from './catalog-pages.mjs';
import { performanceBands } from './analysis/performance.mjs';
import { readJson, root, siteConfig } from './util.mjs';
import { compactDeals, compactExtras, deskSummary, hiddenLowRam } from './desk-data.mjs';
import { dealDesk, boxingDayDesk, checkPage, shortlistPage, soldDesk } from './desk-page.mjs';
import { updateSold, closestLive } from './sold.mjs';
import { mapPage } from './map-page.mjs';
import { historyEvents, historyPage, liveEvents } from './history-page.mjs';
import { disclosure, setTopBar, BUILD } from './shell.mjs';
import { STORE_PAGES_FILE, storePageItems } from './refresh-store-pages.mjs';
import { identifyEbayStores, feedStoreItems, mergeStoreOffers, activeStoreImageHosts } from './store-catalog.mjs';
import { ticker as tickerMarkup } from './desk-page.mjs';
import { money } from '../web/desk-render.js';
import { UNDER, MIN_LISTINGS, underSlug, cityLists, browseLinks, underIntro, underAdvice, cityIntro, cityAdvice, gpuVerdict, adviceHtml, cityHub } from './collection-pages.mjs';
import { page, homePage, gpuPage, budgetPage, calculators, aboutPage, privacyPage, notFoundPage, dealCard, dealSlug, esc } from './render.mjs';
import { buildGamePages, gamePageUrls, gamesHub } from './game-pages.mjs';
import { aiModelsPage, AI_PAGE_URL } from './ai-pages.mjs';
import { storefrontPage, storeSlug } from './storefront.mjs';
import { livePriceShape } from './sources/part-prices.mjs';

const fixturesOnly = process.env.FIXTURES_ONLY === '1';
const output = path.join(root, fixturesOnly ? 'dist-fixtures' : 'dist');
// Select the source before opening any operational file, including environment overrides.
const snapshot = (file, fixture) => readJson(fixturesOnly ? 'fixtures/' + fixture : file).catch(() => null);
await fs.rm(output, { recursive: true, force: true });
await fs.mkdir(output, { recursive: true });
const forceFixtures = fixturesOnly || process.env.RIGWATCH_FIXTURE_BUILD === '1';
let data = forceFixtures ? null : await readJson('data/deals.json').catch(() => null);
const hasEbayCredentials = !!(process.env.EBAY_CLIENT_ID && process.env.EBAY_CLIENT_SECRET);
const livePrices = livePriceShape((hasEbayCredentials && await snapshot('data/part-prices.json', 'part-prices.json')) || await readJson('fixtures/part-prices.json').catch(() => ({})));
if (!data?.items?.length) {
  const fake = await readJson('fixtures/ebay-search.json');
  const laptops = forceFixtures ? await readJson('fixtures/laptops-search.json') : null;
  const items = normaliseItems([...fake.itemSummaries, ...(laptops?.itemSummaries || []).map(item => ({ ...item, _rigwatchCategory: 'laptop' }))], new Date(fake.checkedAt));
  data = { refreshedAt: fake.checkedAt, items, fixtureMode: true };
}
const historyForBuild = await snapshot('data/history.json', 'history.json') || [];
const allowed = offerFilter(data.items);
data = { ...data, items: scoreDeals(data.items.filter(i => allowed(i)), historyForBuild, new Date(data.refreshedAt || Date.now()), livePrices) };
// Public builds never show sample data: until real eBay data exists, publish calculators and a launch notice only.
const publicBuild = !fixturesOnly && process.env.PUBLIC_BUILD === '1';
if (publicBuild && data.fixtureMode) data = { refreshedAt: null, items: [], fixtureMode: false };
const feedConfig = (await readJson('config/stores.json')).stores;
const pageConfig = (await readJson('config/store-pages.json')).stores;
const feedFile = process.env.RETAIL_FILE || 'data/retail.json';
const pageFile = process.env.STORE_PAGES_FILE || STORE_PAGES_FILE;
const feedData = await snapshot(feedFile, 'retail.json');
const pageData = await snapshot(pageFile, 'store-pages.json');
const ebayItems = identifyEbayStores(data.items, pageConfig);
const storefrontItems = [
  ...feedStoreItems(feedData?.items || [], feedConfig),
  ...storePageItems(pageConfig, pageData),
].filter(validAmount);
const retailHistory = await snapshot('data/retail-history.json', 'retail-history.json') || [];
const storeItems = scoreAlongside(storefrontItems, ebayItems, [...historyForBuild, ...retailHistory],
  new Date(feedData?.refreshedAt || data.refreshedAt || Date.now()), livePrices);
const comingSoon = publicBuild && !ebayItems.length && !storeItems.length;
const bands = [
  ['under-1500', 'Under $1,500', 0, 1500], ['1500-2000', '$1,500–$2,000', 1500, 2000], ['2000-3000', '$2,000–$3,000', 2000, 3000], ['3000-4000', '$3,000–$4,000', 3000, 4000], ['4000-plus', '$4,000+', 4000, Infinity]
];
const write = async (file, content) => { const full = path.join(output, file); await fs.mkdir(path.dirname(full), { recursive: true }); await fs.writeFile(full, content); };
const css = await fs.readFile(path.join(root, 'templates/desk.css'), 'utf8') + await fs.readFile(path.join(root, 'templates/storefront.css'), 'utf8');
const places = await readJson('web/au-places.json').catch(() => []);
const allItems = [...ebayItems, ...storeItems];
// Compact eBay separately so store listings cannot change its market score, rank or peers.
const ebayCards = Object.fromEntries(['full', 'laptop', 'used'].map(section => [section, compactDeals(ebayItems, places, section)]));
const compact = (section, ebay) => mergeStoreOffers([...ebay, ...compactDeals(storeItems, places, section, ebayItems)], allItems);
const deals = compact('full', ebayCards.full), laptops = compact('laptop', ebayCards.laptop), summary = deskSummary(deals, data.refreshedAt);
summary.hidden = hiddenLowRam(data.items);
const extras = compactExtras(ebayItems, places);
const used = compact('used', ebayCards.used);
const catalogCards = [...deals, ...laptops, ...used, ...extras];
const photoHosts = activeStoreImageHosts(catalogCards, [...feedConfig, ...pageConfig]);
// Lower-rated sellers: hidden until a visitor switches them on after a warning. Scored on the same scale without
// changing the main scores; never on the radar, picks, ticker or guide pages, and kept out of the sitemap and Google.
const lowData = comingSoon ? null : await snapshot(process.env.LOWRATED_FILE || 'data/lowrated.json', 'lowrated.json');
const publicSlugs = new Set(catalogCards.flatMap(d => [d.slug, d.also?.slug]));
const lowItems = (lowData?.items || []).filter(i => allowed(i, true) && !publicSlugs.has(dealSlug(i.id)))
  .map(i => ({ ...i, lowRated: true }));
const lowScored = scoreAlongside(lowItems, data.items, historyForBuild, new Date(data.refreshedAt || Date.now()), livePrices);
const lowChecks = new Map(lowScored.map(i => [i.id, (i.checkThis || []).slice(0, 4)]));
const lowRisks = new Map(lowScored.map(i => [i.id, lowRatedRisk(i)]).filter(([, r]) => r.length));
const lowRated = [...compactDeals(lowScored, places), ...compactDeals(lowScored, places, 'used'), ...compactExtras(lowScored, places)].map(d => ({ ...d, seller: 'Lower-rated seller', lr: 1, same: [], chk: lowChecks.get(d.id) || [], ...(lowRisks.has(d.id) ? { rk: lowRisks.get(d.id) } : {}) }));
const restricted = new Set(lowRated.map(d => d.id));
setTopBar({ telegram: siteConfig.telegramUrl || '', storePhotos: photoHosts.length > 0, refreshedAt: data.refreshedAt, ticker: comingSoon ? '' : tickerMarkup(deals, summary, Object.fromEntries(deals.map(d => [d.id, d]))) });
summary.lowRated = lowRated.length;
summary.laptops = laptops.length;
summary.extras = { used: used.length, nogpu: extras.filter(d => d.sec === 'nogpu').length, vague: extras.filter(d => d.sec === 'vague').length };
const month = new Date(data.refreshedAt || Date.now()).toLocaleDateString('en-AU', { month: 'long', year: 'numeric', timeZone: 'Australia/Sydney' });
const tiers = Object.keys(summary.tiers);
await write('site.css', css);
for (const asset of ['favicon.png','apple-touch-icon.png']) await fs.copyFile(path.join(root,'web/assets',asset),path.join(output,asset));
await fs.mkdir(path.join(output,'assets'),{recursive:true}); await fs.copyFile(path.join(root,'web/assets/logo.svg'),path.join(output,'assets/logo.svg'));
for (const asset of ['no-photo-desktop.webp','no-photo-desktop-sm.webp','no-photo-laptop.webp','no-photo-laptop-sm.webp']) await fs.copyFile(path.join(root,'web/assets',asset),path.join(output,'assets',asset));
for (const asset of ['site.js','catalog.js','clicks.js','live.js','boards.js','desk.js','history-page.js','history-render.js','deck.js','deck-motion.js','desk-render.js','game-reqs.js','ai-reqs.js','check.js','wallpaper.js','smart-search.js','motion.js','scam-signs.js','compare-ui.js','bg-shader.js','shortlist.js','lower-rated.js','au-map.js','map-page.js','storefront.js','au-places.json']) await fs.copyFile(path.join(root,'web',asset),path.join(output,asset));
await fs.cp(path.join(root, 'web/vendor'), path.join(output, 'vendor'), { recursive: true });
await fs.cp(path.join(root, 'src/analysis'), path.join(output, 'analysis'), { recursive: true, filter: async source => (await fs.stat(source)).isDirectory() || source.endsWith('.mjs') });
// compact-deal.mjs (used by the listing check in the browser) imports ../locate.mjs.
await fs.copyFile(path.join(root, 'src/locate.mjs'), path.join(output, 'locate.mjs'));
const hiddenOffers = new Set(catalogCards.flatMap(d => d.also ? [d.also.id] : []));
const publicItems = allItems.filter(i => !hiddenOffers.has(i.id));
await write('deals.json', JSON.stringify(publicItems.map(item => ({
  id:item.id,slug:dealSlug(item.id),title:item.title,price:item.totalPrice,shipping:item.shipping??null,image:item.image??null,url:item.url,
  store:item.store||'',seller:item.seller,sellerLabel:item.sellerLabel||'',known:item.known,channel:item.channel,affiliate:item.affiliate,gpu:item.gpu,cpu:item.cpu,ram:item.ram,storageTb:item.storageTb,
  score:item.score,gameScore:item.gameScore,medianPrice:item.medianPrice,valuePer1k:item.valuePer1k,topPercent:item.topPercent??null,
  diyEstimate:item.diyEstimate?{total:item.diyEstimate.total,difference:item.diyEstimate.difference,parts:(item.diyEstimate.parts||[]).map(part=>[part.part,part.name,part.price,part.confidence])}:null,
  specs:{cpu:item.specs?.cpu?.name||null,gpu:item.specs?.gpu?.name||null,vram:item.specs?.gpu?.vram||null,ram:item.specs?.ram||null,storage:item.specs?.storage||[],storageTotalGB:item.specs?.storageTotalGB||null,psu:item.specs?.psu||null,motherboard:item.specs?.motherboard||null,warrantyYears:item.specs?.warrantyYears??null,condition:item.specs?.condition||null},
  chips:(item.chips||[]).map(chip=>[chip.area,chip.label,chip.detail]),flags:(item.flags||[]).map(flag=>[flag.level,flag.text]),checkThis:item.checkThis,reasons:item.reasons,
  gameBands:(performanceBands(item.specs)?.games||[]).map(game=>[game.name,game.bands['1080p'],game.bands['1440p'],game.bands['4K']]),peerCount:item.peerCount??null,peerRanks:null,
  sameGpuIds:publicItems.filter(peer=>peer.id!==item.id&&peer.gpu===item.gpu&&peer.totalPrice>=item.totalPrice*.85&&peer.totalPrice<=item.totalPrice*1.15).slice(0,3).map(peer=>peer.id),
  priceHistory:item.priceHistory,lowestSeen:item.lowestSeen,drops:item.drops,dropAmount:item.dropAmount,
  createdAt:item.createdAt,checkedAt:item.checkedAt
}))));
// Midpoints of the existing frame-rate estimates, grouped by genre and screen size.
const desktops = new Map(deals.map(d => [d.id, d]));
const guide = publicItems.flatMap(item => {
  const d = desktops.get(item.id);
  if (!d?.gp || d.lr) return [];
  const games = performanceBands(item.specs)?.games || [];
  const fps = ['Any', 'Competitive', 'Other'].map(genre => {
    const group = games.filter(game => genre === 'Any' || !!game.competitive === (genre === 'Competitive'));
    return ['1080p', '1440p', '4K'].map(res => Math.round(group.reduce((sum, game) => {
      const [low, high] = game.bands[res];
      return sum + (low + high) / 2;
    }, 0) / group.length) || 0);
  });
  return [{ id: d.id, slug: d.slug, title: d.t, price: d.paid, extraDelivery: d.ship == null,
    perf: d.gp, valuePer1k: d.vpk, warnings: d.flags.filter(([level]) => level === 'warn').length, fps }];
});
await write('guide.json', JSON.stringify(guide));
// The radar and visit summary need only positions, display labels and desktop prices.
await write('radar.json', JSON.stringify({
  deals: deals.map(({ id, slug, t, p, ship, img, channel, g, gp, ll, sc, rs }) => ({ id, slug, t, p, ship, img, channel, g, gp, ll, sc, rs: rs?.slice(0, 6) })),
  prices: [...deals, ...used, ...extras].map(d => [d.id, d.p, +!!d.drops])
}));
await write('desk.json', JSON.stringify([...deals, ...extras, ...laptops]));
await write('desk-laptops.json', JSON.stringify(laptops));
// Used and refurbished PCs load separately, only when one of them is opened.
await write('desk-used.json', JSON.stringify(used));
await write('_redirects', ['/retailers/ /pcs/#all 301', ...catalogCards.flatMap(d => d.also ? [`/deal/${d.also.slug}/ /deal/${d.slug}/ 302`] : [])].join('\n') + '\n');
if (lowRated.length) { await write('desk-lowrated.json', JSON.stringify(lowRated)); }
// The home page is the store-style page (written below once cities and budgets are known). The PC catalog lives at /pcs/.
if (comingSoon) await write('index.html', page('Australian gaming PC deals', '<h1>Australian gaming PC deals</h1><p>Live deals from Australian stores on eBay are being switched on. Check back soon.</p><p>In the meantime, try the <a href="/calculators/psu/">PSU wattage estimator</a> or the <a href="/calculators/monitor/">monitor pixel density calculator</a>.</p>', siteConfig.siteUrl, '/'));
const catalogUrls = [];
const publishCatalog = options => writeCatalog(options, write, catalogUrls);
await publishCatalog({ home: true, path: '/pcs/', list: deals, used, extras, summary, base: siteConfig.siteUrl });
for (const gpu of tiers) { const slug = encodeURIComponent(gpu.toLowerCase().replaceAll(' ', '-')); const verdict = gpuVerdict(gpu, deals, used); await publishCatalog({ top: verdict?.html || '', extraFaq: verdict?.faq || [], title: `${gpu} gaming PC deals in Australia (${month})`, heading: `Best ${gpu} gaming PCs in Australia`, label: `${gpu} gaming PC`, intro: `Every new ${gpu} prebuilt from Australian stores and eBay, scored on gaming performance per dollar.`, list: deals.filter(d => d.g === gpu), deals, summary, base: siteConfig.siteUrl, path: `/gpu/${slug}/` }); }
const gamePages = buildGamePages({ deals, summary, base: siteConfig.siteUrl });
await write('games/index.html', gamesHub({ deals, summary, base: siteConfig.siteUrl }));
for (const gamePage of gamePages) {
  if (gamePage.index) await write(gamePage.url.slice(1) + 'catalog.json', JSON.stringify(catalogIndex(gamePage.index)));
  await write(gamePage.file, gamePage.html);
}
await write('pcs-for-ai-models/index.html', aiModelsPage({ deals, summary, base: siteConfig.siteUrl }));
if (!comingSoon) for (const [slug, label, low, high] of bands) { const phrase = label.startsWith('Under') ? label.toLowerCase().replace('under', 'under') : label.endsWith('+') ? `over ${label.slice(0, -1)}` : `from ${label.replace('–', ' to ')}`; await publishCatalog({ title: `Best gaming PC ${label.includes('–') ? label : phrase} in Australia (${month})`, heading: `Best gaming PCs ${phrase}`, label: `gaming PC ${phrase}`, intro: `New prebuilt gaming PCs ${phrase} from Australian stores and eBay, best value first.`, list: deals.filter(d => d.p >= low && d.p < high), deals, summary, base: siteConfig.siteUrl, path: `/budget/${slug}/` }); }
// "Under $X" budget pages and city pages. Each exists only with enough live listings (see collection-pages.mjs).
const underPages = comingSoon ? [] : UNDER.filter(max => deals.filter(d => d.p < max).length + used.filter(d => d.p < max).length >= MIN_LISTINGS);
const cities = comingSoon ? [] : cityLists(deals, used, laptops);
for (const max of underPages) {
  const fresh = deals.filter(d => d.p < max), usedHere = used.filter(d => d.p < max), path = `/budget/${underSlug(max)}/`, label = `under ${money(max)}`;
  const lines = underAdvice(max, fresh, usedHere);
  await publishCatalog({ title: `Best gaming PC ${label} in Australia (${month})`, heading: `Best gaming PCs ${label}`, label: `gaming PC ${label}`,
    intro: underIntro(max, fresh, usedHere), list: fresh, used: usedHere, deals, summary, base: siteConfig.siteUrl, path, noGuide: true,
    countLabel: `${fresh.length} new · ${usedHere.length} used`, top: adviceHtml(`Gaming PCs ${label}: what to expect`, lines),
    extraFaq: [[`Can you get a good gaming PC ${label} in Australia?`, lines.join(' ')]],
    after: browseLinks({ under: underPages, cities, current: path }) });
}
for (const c of cities) {
  const path = `/city/${c.slug}/`, place = c.name.replace(/^the /, ''), lines = cityAdvice(c);
  const laptopPath = path + 'laptops/';
  const laptopLink = c.laptops.length ? `<p class="panel browse-links"><a href="${laptopPath}">Gaming laptops near ${esc(place)} (${c.laptops.length})</a></p>` : '';
  await publishCatalog({ title: `Gaming PCs for sale in ${place} (${month})`, heading: `Gaming PCs near ${place}`, label: `gaming PC near ${place}`,
    intro: cityIntro(c), list: c.fresh, used: c.used, deals, summary, base: siteConfig.siteUrl, path, noGuide: true,
    countLabel: `${c.fresh.length} new · ${c.used.length} used · within 50 km`, top: adviceHtml(`Buying a gaming PC in ${place}`, lines),
    extraFaq: [[`Where can I buy a gaming PC in ${place}?`, lines.join(' ')]],
    after: laptopLink + browseLinks({ under: underPages, cities, current: path }) });
  if (c.laptops.length) await publishCatalog({
    title: `Gaming laptops for sale in ${place}`, heading: `Gaming laptops near ${place}`, label: `gaming laptop near ${place}`,
    intro: `Gaming laptops from stores and eBay sellers within 50 km of ${place}.`,
    kind: 'laptop', list: c.laptops, summary, base: siteConfig.siteUrl, path: laptopPath, noGuide: true,
  });
}
if (cities.length) await write('city/index.html', page('Gaming PCs by city', cityHub(cities), siteConfig.siteUrl, '/city/', 'Gaming PCs from stores and eBay sellers near Sydney, Melbourne, Brisbane and other Australian cities.'));
if (!comingSoon) {
  const laptopChips = [...new Set(laptops.map(d => d.g))];
  await publishCatalog({ title: 'Gaming laptop deals in Australia', heading: 'Gaming laptops', kind: 'laptop', label: 'gaming laptop', intro: 'Gaming laptops scored on performance per dollar and compared only with laptops using the same graphics chip.', list: laptops, deals: laptops, summary, base: siteConfig.siteUrl, path: '/laptops/' });
  for (const chip of laptopChips) { const matches=laptops.filter(d=>d.g===chip); if(matches.length>=5){ const slug=encodeURIComponent(chip.toLowerCase().replaceAll(' ','-')); await publishCatalog({title:`${chip} gaming laptop deals`,heading:`${chip} laptops`,kind:'laptop',label:'gaming laptop',intro:`Gaming laptops with ${chip}, compared with the same chip only.`,list:matches,deals:laptops,summary,base:siteConfig.siteUrl,path:`/laptops/${slug}/`}); } }
  for (const [slug,label,low,high] of [['under-1500','under $1,500',0,1500],['1500-2500','$1,500 to $2,500',1500,2500],['2500-plus','$2,500 and over',2500,Infinity]]) await publishCatalog({title:`Gaming laptops ${label} in Australia`,heading:`Gaming laptops ${label}`,kind:'laptop',label:'gaming laptop',intro:`Gaming laptops ${label} from Australian stores and eBay, scored on performance per dollar against laptops with the same graphics chip.`,list:laptops.filter(d=>d.p>=low&&d.p<high),deals:laptops,summary,base:siteConfig.siteUrl,path:`/laptops/${slug}/`});
}
if (!comingSoon) await write('boxing-day/index.html', boxingDayDesk({ deals, summary, base: siteConfig.siteUrl, bands }));
// Store-style home page: banner, category tiles, stores, deal shelves and tools.
if (!comingSoon) {
  await write('index.html', storefrontPage({ deals, used, laptops, extras, lowRated, summary, base: siteConfig.siteUrl, path: '/', cities, unders: underPages }));
  // One page of PCs and one of laptops for each store, covering both channels.
  const desktops = [...deals, ...used];
  for (const name of [...new Set(catalogCards.filter(d => d.known && d.seller).map(d => d.seller))]) {
    const pcs = desktops.filter(d => d.known && d.seller === name), laps = laptops.filter(d => d.known && d.seller === name);
    const other = extras.filter(d => d.known && d.seller === name);
    const slug = (pcs[0] || laps[0] || other[0]).storeSlug || storeSlug(name);
    if (pcs.length || other.length) await publishCatalog({ title: `${name} gaming PCs`, heading: `${name} gaming PCs`, label: `gaming PC from ${name}`, noGuide: true, noindex: true,
      intro: `Gaming PCs from ${name}, scored on the same scale as every other PC.`, source: name, list: pcs, extras: other, summary, base: siteConfig.siteUrl, path: `/store/${slug}/` });
    if (laps.length) await publishCatalog({ title: `${name} gaming laptops`, heading: `${name} gaming laptops`, kind: 'laptop', label: `gaming laptop from ${name}`, noGuide: true, noindex: true,
      intro: `Gaming laptops from ${name}, compared with laptops using the same graphics chip.`, source: name, list: laps, deals: laptops, summary, base: siteConfig.siteUrl, path: `/store/${slug}/laptops/` });
  }
}
if (!comingSoon) {
  const savings = deals.filter(d => d.vsDiy != null && d.vsDiy < 0).sort((a, b) => a.vsDiy - b.vsDiy);
  const closest = [...deals].filter(d => d.vsDiy != null).sort((a, b) => a.vsDiy - b.vsDiy).slice(0, 6);
  await publishCatalog({ title: 'PCs cheaper than building in Australia', heading: 'Cheaper than building it yourself',
    intro: savings.length ? 'Desktop PCs priced below the estimated cost of buying the same parts new in Australia. Biggest saving first.' : 'No desktop PCs are below their estimated parts total right now. These are the closest current deals.',
    list: savings.length ? savings : closest, deals, summary, base: siteConfig.siteUrl, path: '/cheaper-than-building/', sortBySavings: true });
}
await write('calculators/index.html', page('Calculators', '<h1>PC calculators</h1><p>Simple tools to help plan a gaming PC setup.</p><ul><li><a href="/calculators/psu/">PSU wattage estimator</a></li><li><a href="/calculators/monitor/">Monitor pixel density calculator</a></li></ul>', siteConfig.siteUrl, '/calculators/', "Free gaming PC calculators: power supply wattage and monitor pixel density."));
await write('calculators/psu/index.html', page('PSU calculator', calculators.psu, siteConfig.siteUrl, '/calculators/psu/', "Estimate the power supply wattage a gaming PC needs from its processor and graphics card."));
await write('calculators/monitor/index.html', page('Monitor calculator', calculators.monitor, siteConfig.siteUrl, '/calculators/monitor/', "Work out a monitor’s pixel density from its resolution and screen size."));
await write('about/index.html', page('About Rigwatch Deals', aboutPage, siteConfig.siteUrl, '/about/', "Who runs Rigwatch Deals, where the listings come from and how each gaming PC is scored."));
await write('privacy/index.html', page('Privacy', privacyPage, siteConfig.siteUrl, '/privacy/', "Rigwatch Deals uses no accounts, cookies or trackers. The one thing we count, what stays in your browser, and what eBay sees."));
for (const d of [...deals, ...laptops]) await write(`deal/${d.slug}/index.html`, dealDesk(d, d.sec === 'laptop' ? laptops : deals, summary, siteConfig.siteUrl));
// Pages for the other two tabs exist so links and shares work, but stay out of the sitemap.
for (const d of lowRated) await write(`deal/${d.slug}/index.html`, dealDesk(d, lowRated, summary, siteConfig.siteUrl));
for (const d of [...used, ...extras]) await write(`deal/${d.slug}/index.html`, dealDesk(d, deals, summary, siteConfig.siteUrl));
// Sold archive (src/sold.mjs): PCs no longer listed keep a "no longer listed" page with the closest live PCs for 30 days.
// Only the public build (each refresh) saves it; a rebuild of the same refresh changes nothing.
const soldPrev = await snapshot('data/sold.json', 'sold.json') || {};
const refreshedIso = new Date(data.refreshedAt || Date.now()).toISOString();
if (!soldPrev.live && !comingSoon) {
  // First run: start from the listings our price history saw disappear in the last 30 days.
  soldPrev.live = {}; soldPrev.sold = historyEvents(historyForBuild, new Date(refreshedIso), 30, 100000).filter(e => e[0] === 'r' && e[2]).map(e => ({ id: e[2], slug: dealSlug(e[2]), t: String(e[3] || '').slice(0, 140), g: e[4] || '', p: e[5], gone: e[1] }));
}
const soldNow = comingSoon ? { sold: [] } : soldPrev.at === refreshedIso ? soldPrev : updateSold(soldPrev, [...Object.values(ebayCards).flat(), ...extras], new Date(refreshedIso));
if (publicBuild && !comingSoon && soldNow !== soldPrev) await fs.writeFile(path.join(root, 'data/sold.json'), JSON.stringify(soldNow));
if (soldNow.skipped) console.log(`Sold archive: ${soldNow.skipped} listings vanished at once, treated as a search change, not sales.`);
const takenSlugs = new Set([...catalogCards, ...lowRated].flatMap(d => d.also ? [d.slug, d.also.slug] : [d.slug]));
const soldPages = soldNow.sold.filter(x => !restricted.has(x.id) && x.slug && !takenSlugs.has(x.slug));
for (const x of soldPages) await write(`deal/${x.slug}/index.html`, soldDesk(x, closestLive(x, [...deals, ...used, ...laptops]), summary, siteConfig.siteUrl, new Set(tiers)));
await write('sold.json', JSON.stringify(soldPages.map(x => ({ id: x.id, slug: x.slug, t: x.t, g: x.g, p: x.p, sc: x.sc ?? null, gone: x.gone }))));
const guideBody='<h1>Find me a PC</h1><p>Choose a budget and screen target. We use estimated average frame rates at high settings. Results vary by game.</p><label>Budget <input id="guide-budget" type="number" value="2500"></label><label>Resolution <select id="guide-resolution"><option>1080p</option><option selected>1440p</option><option>4K</option></select></label><label>Refresh rate <select id="guide-refresh"><option value="60" selected>60</option><option value="144">144</option><option value="240">240</option></select></label><label>Genre <select id="guide-genre"><option>Any</option><option value="Competitive">Competitive games</option><option value="Other">Other games</option></select></label><button id="guide-submit">Show picks</button><div id="guide-picks" aria-live="polite"></div>';
await fs.copyFile(path.join(root,'src/analysis/pc-guide.mjs'),path.join(output,'guide.js'));
await write('guide/index.html',page('Find me a PC',guideBody,siteConfig.siteUrl,'/guide/', "Answer a few questions about games, budget and size, and get matching gaming PCs from Australian stores and eBay."));
await write('watchlist/index.html', shortlistPage('watch', siteConfig.siteUrl, summary));
await write('compare/index.html', shortlistPage('compare', siteConfig.siteUrl, summary));
await write('check/index.html', checkPage(siteConfig.siteUrl));
if (!comingSoon) await write('map/index.html', mapPage({ deals, extras, used, laptops, summary, base: siteConfig.siteUrl }));
// Listing history: the week's changes from the saved price history. Links only for PCs still listed.
if (!comingSoon) {
  const events = historyEvents(historyForBuild.filter(row => !restricted.has(row.id)), new Date(data.refreshedAt || Date.now()));
  const live = Object.fromEntries([...deals, ...used, ...extras, ...laptops].map(d => [d.id, d.slug]));
  const liveUsed = Object.fromEntries(events.filter(e => live[e[2]]).map(e => [e[2], live[e[2]]]));
  await write('history/index.html', historyPage({ events, live: liveUsed, base: siteConfig.siteUrl, summary }));
  await write('history-events.json', JSON.stringify({ events, live: liveUsed }));
  // Live notices on open pages read this small file: the last 12 hours of changes, with photo and score for live PCs.
  const byId = new Map([...deals, ...used, ...extras, ...laptops].map(d => [d.id, d]));
  const recentSince = new Date(new Date(data.refreshedAt || Date.now()).getTime() - 12 * 3600000).toISOString();
  await write('live.json', JSON.stringify({ at: data.refreshedAt || null, ev: liveEvents(events, byId, recentSince) }));
}
await write('404.html', notFoundPage(siteConfig.siteUrl));
const urls = [...catalogUrls, '/', '/pcs/', ...(comingSoon ? [] : ['/boxing-day/','/cheaper-than-building/']), '/calculators/', '/calculators/psu/', '/calculators/monitor/', '/about/', '/privacy/','/guide/','/history/','/watchlist/','/compare/','/check/', ...(comingSoon ? [] : ['/map/']), ...tiers.map(t => `/gpu/${encodeURIComponent(t.toLowerCase().replaceAll(' ', '-'))}/`), ...gamePageUrls(gamePages), AI_PAGE_URL, ...(comingSoon ? [] : bands.map(b => `/budget/${b[0]}/`)), ...underPages.map(max => `/budget/${underSlug(max)}/`), ...(cities.length ? ['/city/', ...cities.flatMap(c => [`/city/${c.slug}/`, ...(c.laptops.length ? [`/city/${c.slug}/laptops/`] : [])])] : []), ...(comingSoon ? [] : ['/laptops/','/laptops/under-1500/','/laptops/1500-2500/','/laptops/2500-plus/', ...[...new Set(laptops.map(d=>d.g))].filter(g=>laptops.filter(d=>d.g===g).length>=5).map(g=>`/laptops/${encodeURIComponent(g.toLowerCase().replaceAll(' ','-'))}/`)])];
await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(url => `<url><loc>${siteConfig.siteUrl}${url}</loc></url>`).join('')}</urlset>\n`);
// Google Search Console ownership file. Keep it, or the site loses verification.
await write('google3d719f88d22f606e.html', 'google-site-verification: google3d719f88d22f606e.html');
// IndexNow ownership key (see scripts/indexnow.mjs).
await write('3004f542c5c98759bed8e4eb653cf207.txt', '3004f542c5c98759bed8e4eb653cf207');
// Browsers keep scripts for hours on the custom domain, so every script-to-script import carries this build's id.
// Without it a returning visitor could mix a new page script with an old helper and the page would fail to start.
{
  const stamp = async dir => {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== 'vendor') await stamp(full); continue; }
      if (!/\.m?js$/.test(entry.name)) continue;
      const text = await fs.readFile(full, 'utf8');
      const next = text.replace(/((?:from|import)\s*\(?\s*)(['"])(\.{1,2}\/[\w./-]+\.m?js)\2/g, (m, pre, q, spec) => `${pre}${q}${spec}?v=${BUILD}${q}`);
      if (next !== text) await fs.writeFile(full, next);
    }
  };
  await stamp(output);
}
// Security headers. Inline scripts are allowed by hash only, so the policy is rebuilt from the pages every build.
{
  const crypto = await import('node:crypto');
  const hashes = new Set();
  const walk = async dir => { for (const entry of await fs.readdir(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); if (entry.isDirectory()) await walk(full); else if (entry.name.endsWith('.html')) { const html = await fs.readFile(full, 'utf8'); for (const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) if (!/application\/ld\+json/.test(m[1])) hashes.add(`'sha256-${crypto.createHash('sha256').update(m[2]).digest('base64')}'`); } } };
  await walk(output);
  const csp = [
    "default-src 'self'", `script-src 'self' ${[...hashes].sort().join(' ')}`, "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: https://i.ebayimg.com${photoHosts.map(h => ` https://${h} https://*.${h}`).join('')}`, "connect-src 'self'", "font-src 'self'", "object-src 'none'",
    "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", 'upgrade-insecure-requests'
  ].join('; ');
  await write('_headers', [
    '/desk-lowrated.json', '  X-Robots-Tag: noindex',
    '/*',
    `  Content-Security-Policy: ${csp}`,
    '  Strict-Transport-Security: max-age=31536000',
    '  X-Frame-Options: DENY',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=(), interest-cohort=()',
    '  Cross-Origin-Opener-Policy: same-origin',
    ''
  ].join('\n'));
}
await write('llms.txt', [
  '# Rigwatch Deals',
  '',
  '> Independent Australian tracker for gaming PCs and gaming laptops listed on eBay Australia. Every 45 minutes it reads each listing, works out its parts (graphics card, processor, memory, storage, power supply) and gives a value score from 0 to 100 for what you get for the money, and compares the price with buying the parts yourself. It flags weak spots and risky listings.',
  '',
  'Prices and availability change quickly; every page shows when it was last checked. ' + disclosure,
  '',
  '## Main pages',
  '',
  `- [Today's best-value gaming PCs](${siteConfig.siteUrl}/pcs/): all tracked PCs, sortable by score, price and saving`,
  `- [Gaming PCs by graphics card](${siteConfig.siteUrl}/gpu/rtx-5070/): one page per card, e.g. RTX 5070, each with a fair-price verdict`,
  `- [Gaming PCs under $1,000](${siteConfig.siteUrl}/budget/under-1000/): new and used, with pages for other budgets`,
  `- [Gaming PCs by city](${siteConfig.siteUrl}/city/): sellers near Sydney, Melbourne, Brisbane and other cities`,
  `- [Gaming laptops](${siteConfig.siteUrl}/laptops/)`,
  `- [Cheaper than building it yourself](${siteConfig.siteUrl}/cheaper-than-building/): PCs priced below their parts`,
  `- [Check a listing](${siteConfig.siteUrl}/check/): paste an eBay PC listing to see its value and weak spots`,
  `- [Price history](${siteConfig.siteUrl}/history/): new listings, price drops and removals`,
  `- [How scoring works](${siteConfig.siteUrl}/about/)`,
  '',
].join('\n'));
await write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${siteConfig.siteUrl}/sitemap.xml\n`);
console.log(`Built ${urls.length + 1} pages to ${path.basename(output)}/ from ${data.items.length} deals (${deals.length} full specs, ${used.length} used or refurbished, ${summary.extras.nogpu} without a graphics card, ${summary.extras.vague} with vague specs).`);
