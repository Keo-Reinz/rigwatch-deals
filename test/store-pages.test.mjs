import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { connectors } from '../src/sources/store-pages/connectors.mjs';
import { parseRobots, robotsAllows, politeStoreReader, USER_AGENT } from '../src/sources/store-pages/fetcher.mjs';
import { refreshStorePages, storePageItems } from '../src/refresh-store-pages.mjs';
import { activeStoreImageHosts, feedStoreItems, identifyEbayStores, mergeStoreOffers } from '../src/store-catalog.mjs';
import { catalogSection } from '../src/home-deck.mjs';
import { dealDesk } from '../src/desk-page.mjs';
import { storefrontPage } from '../src/storefront.mjs';
import { compactDeals, deskSummary } from '../src/desk-data.mjs';
import { normaliseItem } from '../src/normalise.mjs';
import { scoreDeals, scoreAlongside } from '../src/scorer.mjs';
import { cityLists } from '../src/collection-pages.mjs';
import webConfig from '../config/store-pages.json' with { type: 'json' };
import feedConfig from '../config/stores.json' with { type: 'json' };

const stores = Object.fromEntries(webConfig.stores.map(s => [s.id, s]));
const date = new Date('2026-12-13T00:00:00Z');
const title = 'Fixture Gaming PC Ryzen 7 7700 RTX 5070 32GB DDR5 1TB SSD';
const laptopTitle = 'Fixture Gaming Laptop Core i7-13620H RTX 4060 16GB/512GB';
const jsonLd = value => `<script type="application/ld+json">${JSON.stringify(value)}</script>`;
const umartCard = (name = title, id = 'fixture', stock = 'In Stock') => `<div class="row goods-item"><div class="goods_name"><a href="/products/${id}" title="${name}">System</a></div><meta itemprop="price" content="1999"><span class="goods_stock">${stock}</span><span class="discount">Save $100</span><img src="/photo.webp"></div>`;
const pleList = product => `<script>window._initialDataContext = "${encodeURIComponent(JSON.stringify({ catalogue: { data: { data: { Items: [product] } } } }))}"</script>`;
const productHtml = jsonLd({ '@type': 'Product', image: '/fixture.webp', description: 'A paragraph to discard', offers: { price: 1999, availability: 'https://schema.org/InStock' } })
  + '<table><tr><th>CPU</th><td>Ryzen 7 7700</td></tr><tr><th>Storage</th><td>1 TB SSD</td></tr></table>';

const fixtures = {
  centrecom: `<div class="prbox_box"><a href="/fixture" class="prbox_link"></a><div class="prbox_name">${title}</div><span class="saleprice">$1,999</span><span class="wasprice">$2,099</span><span class="prbox_icon prbox_green"><i class="fal fa-globe"></i></span><li>32GB DDR5</li><li>1 TB SSD</li><img src="/photo.webp"></div><a href="?pagenumber=2">Next</a>`,
  ple: pleList({ ItemUrl: '/Products/fixture', ItemDescription: title, CustomerPriceIncTax: 1999, RRPPriceIncTax: 2099, InStock: true, ImageUrl: '/photo.webp', Attributes: [{ Key: 'Processor', Value: 'Ryzen 7 7700' }] }),
  evatech: `<div class="prebuilt_container"><a href="/custom-pc/123"><div class="prebuilt_title"><h2>${title}</h2></div><div class="prodprice">$1,999</div><table><tr><td><span id="gfx"></span><div class="box"><div>RTX 5070</div></div></td></tr></table><img src="/photo.webp"></a></div>`,
  umart: umartCard(),
  msy: umartCard(),
  computeralliance: `<div class="ca_prodLoopContainer"><a href="/fixture" class="ca_loopProductTitle">${title}</a><p class="ca_loopPriceData"><del><bdi>$2,099</bdi></del><ins><bdi>$1,999</bdi></ins></p><span class="stock_tags">In stock</span><img src="/photo.webp"></div>`,
  aftershock: jsonLd({ '@type': 'ItemList', itemListElement: [{ item: { name: title + ' / R7 7700 | RTX 5070 | 32GB RAM', url: '/products/fixture', image: '/photo.webp', offers: { price: 1999, availability: 'https://schema.org/InStock' } } }] }),
  radium: '<div class="rad-product-card"><a href="/products/fixture"><img src="/photo.webp" alt="Fixture"></a><span class="price">$1,999</span><div class="product-spec-item"><img alt="GPU"><span>RTX 5070</span></div></product-item>',
  nebula: '<li class="gpc-cards__item"><a class="gpc-card__link" href="/products/fixture">Fixture</a><span class="gpc-card__now">$1,999</span><span class="gpc-card__was">$2,099</span><img src="/photo.webp"></li>',
};

for (const [id, html] of Object.entries(fixtures)) {
  test(id + ' parses synthetic listing cards and product facts', () => {
    const { items, nextUrl } = connectors[id].parseListing(html, stores[id].pc[0], 'pc');
    assert.equal(items.length, 1);
    assert.equal(items[0].price, 1999);
    assert.equal(items[0].stock, 'in-stock');
    assert.match(items[0].title, /Fixture/);
    assert.match(items[0].url, /fixture|custom-pc/);
    assert.equal(items[0].image, '/photo.webp');
    if (id === 'centrecom') assert.match(nextUrl, /pagenumber=2$/);
    if (stores[id].shopify) assert.equal(items[0].configurable, true);
    const details = connectors[id].parseProduct(productHtml);
    assert.deepEqual(details.parts, { CPU: 'Ryzen 7 7700', Storage: '1 TB SSD' });
    assert.equal(details.stock, 'in-stock');
    assert.doesNotMatch(JSON.stringify(details), /paragraph/);
  });
}

test('shared laptop categories filter office laptops and PLE reads the notebook payload', () => {
  const laptop = pleList({ ItemUrl: '/Products/laptop', ItemDescription: laptopTitle, CustomerPriceIncTax: 1499, InStock: true });
  assert.equal(connectors.ple.parseListing(laptop, stores.ple.laptop[0], 'laptop').items[0].title, laptopTitle);
  for (const id of ['umart', 'msy']) {
    const html = umartCard(laptopTitle, 'laptop') + umartCard('Business Notebook', 'office');
    const { items } = connectors[id].parseListing(html, stores[id].laptop[0], 'laptop');
    assert.deepEqual(items.map(i => i.title), [laptopTitle]);
  }
});

test('robots groups merge, the most specific rule wins, and disallowed URLs are skipped', async () => {
  const robots = 'User-agent: *\nDisallow: /\nUser-agent: RigwatchDeals\nDisallow: /pc\nAllow: /pc/public$\nCrawl-delay: 11\nUser-agent: RigwatchDeals\nDisallow: /private';
  const rules = parseRobots(robots);
  assert.equal(rules.delay, 11);
  assert.equal(robotsAllows(rules, '/pc/public'), true);
  assert.equal(robotsAllows(rules, '/p%63/public?x=1'), false);
  assert.equal(robotsAllows(rules, '/private'), false);
  assert.equal(robotsAllows(rules, '/another-page'), true);
  let calls = 0;
  const reader = politeStoreReader({ fetchImpl: async () => { calls++; return new Response(robots); } });
  await assert.rejects(reader('https://www.ple.com.au/pc/secret', stores.ple), { kind: 'robots' });
  await assert.rejects(reader(stores.aftershock.pc[0], stores.aftershock), { kind: 'disabled' });
  assert.equal(calls, 1);
});

test('Crawl-delay spaces robots and listing requests, and a 200 challenge stops the store', async () => {
  const calls = [], sleeps = [];
  let now = 0;
  const reader = politeStoreReader({
    now: () => now, sleep: async ms => { sleeps.push(ms); now += ms; },
    fetchImpl: async (url, options) => {
      calls.push([url, now]);
      assert.equal(options.headers['user-agent'], USER_AGENT);
      assert.equal(options.redirect, 'manual');
      const body = url.endsWith('/robots.txt') ? 'User-agent: *\nCrawl-delay: 12.5'
        : url.endsWith('/challenge') ? '<title>Just a moment...</title>' : 'A catalogue';
      return new Response(body);
    },
  });
  await reader(stores.ple.pc[0], stores.ple);
  await assert.rejects(reader('https://www.ple.com.au/challenge', stores.ple), { kind: 'challenge' });
  await assert.rejects(reader(stores.ple.laptop[0], stores.ple), { kind: 'challenge' });
  assert.deepEqual(calls.map(([, at]) => at), [0, 12500, 25000]);
  assert.deepEqual(sleeps, [12500, 12500]);
});

test('a storefront redirect cannot bypass the destination robots or allowed hosts', async () => {
  let now = 0;
  const calls = [];
  const reader = politeStoreReader({
    now: () => now, sleep: async ms => { now += ms; },
    fetchImpl: async value => {
      const url = new URL(value);
      calls.push(url.host + url.pathname);
      if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /blocked');
      const location = url.pathname === '/internal' ? 'https://ple.com.au/blocked' : 'https://elsewhere.example/';
      return new Response(null, { status: 302, headers: { location } });
    },
  });
  await assert.rejects(reader('https://www.ple.com.au/internal', stores.ple), { kind: 'robots' });
  await assert.rejects(reader('https://www.ple.com.au/external', stores.ple), { kind: 'redirect' });
  assert.deepEqual(calls, ['www.ple.com.au/robots.txt', 'www.ple.com.au/internal', 'ple.com.au/robots.txt', 'www.ple.com.au/external']);
});

test('rate limits honour Retry-After and use a single attempt', async () => {
  let now = 0, calls = 0;
  const reader = politeStoreReader({
    now: () => now, sleep: async ms => { now += ms; },
    fetchImpl: async () => { calls++; return new Response('', { status: 429, headers: { 'Retry-After': '900' } }); },
  });
  await assert.rejects(reader(stores.ple.pc[0], stores.ple), { kind: 'rate-limited', retryAt: 900_000 });
  await assert.rejects(reader(stores.ple.pc[0], stores.ple), { kind: 'rate-limited' });
  assert.equal(calls, 1);
});

test('refresh counts six details, caches by title, skips sold-out listings and expires last-good observations at 24 hours', async () => {
  const store = { ...stores.umart, pc: [stores.umart.pc[0]], laptop: [] };
  const hour = 3_600_000;
  let now = +date, detailCalls = [], revision = 0;
  const refresh = previous => refreshStorePages([store, stores.nebula], previous, {
    now: () => now, report: () => {},
    get: async url => {
      if (revision === 2) throw Object.assign(new Error('offline'), { kind: 'network' });
      if (url === store.pc[0]) {
        const cards = Array.from({ length: 7 }, (_, i) => umartCard(title + (i === 0 ? ' rev ' + revision : ''), 'good-' + i));
        return { url, body: cards.join('') + umartCard(title, 'sold', 'Sold Out') };
      }
      detailCalls.push(url);
      return { url, body: productHtml };
    },
  });
  const first = await refresh(null);
  assert.equal(detailCalls.length, 6);
  assert.deepEqual(Object.keys(first.stores), ['umart']);
  assert.equal(storePageItems([store], first, date).length, 7);
  assert.ok(storePageItems([store], first, date).every(i => i.image === null && i.wasPrice === 2099 && i.url.includes('utm_source=rigwatchdeals&utm_medium=referral')));
  detailCalls = [];
  await refresh(first);
  assert.equal(detailCalls.length, 0);
  now += 3 * hour;
  revision++;
  const second = await refresh(first);
  assert.deepEqual(detailCalls.map(url => new URL(url).pathname), ['/products/good-0', '/products/good-6']);
  assert.doesNotMatch(JSON.stringify(second), /paragraph|fixture\.webp|photo\.webp/);
  revision++;
  now += 23 * hour;
  const failed = await refresh(second);
  assert.equal(storePageItems([store], failed, new Date(now)).length, 7);
  now += hour;
  assert.equal(storePageItems([store], await refresh(failed), new Date(now)).length, 0);
});

test('store websites join shared catalogs without changing eBay scores, with a matched alternate and photo', () => {
  const store = stores.umart;
  const url = 'https://www.umart.com.au/products/fixture';
  const state = { stores: { umart: { products: { [url]: {
    row: { url, title, price: 1800, kind: 'pc', configurable: true, image: 'https://www.umart.com.au/no-photo.webp' },
    seenAt: date.toISOString(),
  } } } } };
  const [web] = storePageItems([store], state, date);
  const raw = normaliseItem({ itemId: 'test-ebay', title, price: { value: 2000, currency: 'AUD' }, condition: 'New', _fakeStore: 'Umart', seller: { feedbackPercentage: 99, feedbackScore: 50 },
    image: { imageUrl: 'https://i.ebayimg.com/fixture.webp' }, itemWebUrl: 'https://www.ebay.com.au/itm/123456789012' }, date);
  const [ebay] = identifyEbayStores(scoreDeals([raw], [], date), [store]);
  const [scoredWeb] = scoreAlongside([web], [ebay], [], date);
  const places = [['3170', 'Mulgrave', 'VIC', -37.93, 145.17]];
  const offers = [...compactDeals([scoredWeb], places), ...compactDeals([ebay], places)];
  const [deal] = mergeStoreOffers(offers, [scoredWeb, ebay]);
  assert.equal(deal.p, 1800);
  assert.equal(deal.channel, 'web');
  assert.equal(deal.img, 'https://i.ebayimg.com/fixture.webp');
  assert.equal(deal.also.p, 2000);
  assert.equal(deal.also.channel, 'ebay');
  assert.equal(ebay.score, scoreDeals([raw], [], date)[0].score);
  for (const [specs, price] of [[{ ...ebay.specs, ram: { gb: 64 } }, 2000], [ebay.specs, 2071], [{ ...ebay.specs, storage: [] }, 2000]]) {
    assert.equal(mergeStoreOffers([offers[0], { ...offers[1], p: price }], [scoredWeb, { ...ebay, specs }]).length, 2);
  }
  const catalog = catalogSection({ full: offers });
  assert.equal((catalog.match(/value="umart"/g) || []).length, 1);
  assert.match(catalog, /Where from/);
  assert.match(catalog, /eBay sellers/);
  assert.match(catalog, /data-src="umart"/);
  assert.match(catalog, /Umart on eBay/);
  assert.match(catalog, /Umart website/);
  assert.match(catalog, /data-st="VIC" data-lat="-37.93"/);
  assert.ok(cityLists(Array(8).fill(deal), []).find(c => c.slug === 'melbourne'));
  const summary = deskSummary([deal], date);
  const page = dealDesk(deal, [deal], summary, 'https://example.test');
  assert.match(page, /View at Umart/);
  assert.match(page, /Base build, can be configured/);
  assert.match(page, /Also at eBay for \$2,000/);
  assert.match(page, /utm_medium=referral" target="_blank" rel="nofollow noopener" data-seller-out=/);
  assert.match(page, /rel="sponsored nofollow noopener" data-seller-out="test-ebay"/);
  assert.match(storefrontPage({ deals: [deal], used: [], laptops: [], extras: [], summary, base: 'https://example.test' }), /Website and eBay shop/);
  assert.match(storefrontPage({ deals: [{ ...deal, also: null }], used: [], laptops: [], summary, base: 'https://example.test' }), /Store website/);
});

test('CSP image hosts are limited to active photo-enabled stores and feed links stay sponsored', () => {
  const [feed] = feedStoreItems([
    { id: 'feed', retail: 'pccg', url: 'https://www.awin1.com/demo', image: 'https://productserve.com/img', title, section: 'full', price: 2000, gpu: 'RTX 5070' },
    { id: 'old', retail: 'mwave', url: 'https://www.mwave.com.au/' },
  ], feedConfig.stores);
  const cards = [
    ...compactDeals([feed]),
    { channel: 'web', storeId: 'umart' },
    { channel: 'web', storeId: 'nebula' },
    { channel: 'web', storeId: 'ple' },
  ];
  assert.deepEqual(activeStoreImageHosts(cards, [...feedConfig.stores, ...webConfig.stores]),
    ['productserve.com', 'pccasegear.com', 'ple.com.au']);
  assert.match(catalogSection({ full: cards.slice(0, 1) }), /rel="sponsored nofollow noopener"/);
  const online = { ...cards[0], loc: '', channel: 'web' };
  assert.match(catalogSection({ full: [online] }), /Ships Australia-wide/);
});

test('plain store seller links send a click without sponsoring unrelated navigation', async () => {
  const listeners = {}, beacons = [];
  vm.runInNewContext(fs.readFileSync(new URL('../web/clicks.js', import.meta.url), 'utf8'), {
    URL, Blob, location: { origin: 'https://example.test', pathname: '/deal/test/' },
    document: { addEventListener: (type, listener) => { listeners[type] = listener; } },
    navigator: { sendBeacon: (...args) => beacons.push(args) },
  });
  const click = tracked => listeners.click({ target: { closest: () => ({
    href: 'https://www.umart.com.au/products/fixture', matches: () => tracked, dataset: { sellerOut: 'web-123456789012' },
  }) } });
  click(false);
  click(true);
  assert.equal(beacons.length, 1);
  assert.equal(beacons[0][0], '/api/click');
  assert.deepEqual(JSON.parse(await beacons[0][1].text()), { p: 'deal', i: 'web-123456789012', h: 'umart.com.au' });
});
