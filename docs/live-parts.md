# Brief: live Australian part prices and the "compared with building it yourself" figure

## Goal

Every desktop PC on the site gets an honest headline figure: how its price compares with buying the same parts new in Australia today. "Saves $120 compared with building it yourself" or "$310 more than building it yourself". No Australian site shows this, and it is the strongest reason for a buyer to trust a listing and click through.

Today the parts total (`diyEstimate` in `src/analysis/analysis.mjs`, `matchParts` in `src/analysis/parts-match.mjs`) uses only the fixed fallback prices in `src/analysis/parts-data.mjs`. `matchParts` already accepts live prices (`livePrices`, see `offersFor` and `cheapestOffers`). Nothing feeds it yet.

## What to build

1. **Part price collector** (`src/sources/part-prices.mjs`), run from `src/refresh.mjs`.
   - Runs at most once every 20 hours. Skip it when `data/part-prices.json` is newer than that, so the 30-minute refresh stays cheap.
   - Uses the same eBay Browse API client and credentials as `src/sources/ebay.mjs`, on marketplace `EBAY_AU`.
   - Search new, buy-it-now items located in Australia, priced in AUD:
     - graphics cards (category 27386), for each card model in `parts-data.mjs` that appears in the current deals, plus the 25 most common;
     - processors (category 164), the same way;
     - memory (category 170083) and NVMe SSDs (category 175669), by common sizes only (16 GB, 32 GB, 64 GB; 500 GB, 1 TB, 2 TB).
   - Apply the site's existing seller-reliability rule.
   - Only accept a listing whose title matches the exact model, using the existing matching helpers (`exactPartKey`, `catalogueComponent`). Exclude laptops, bundles, "for parts", used, refurbished, mining, cooler-only, bracket or "box only" listings, and listings with several models in one title.
   - Store only what the price needs: part key, the cheapest three prices, how many listings were seen, and when. **Never store seller usernames, member data or description text.**
   - Sanity check: ignore a live price below 0.5× or above 1.6× the fallback price. Fall back to the fixed price when fewer than two listings match.
   - Call budget: the eBay Browse API allows about 5,000 calls a day for the whole app, and the deal refresh already uses most of that. Keep the collector to **60 calls per run** at most, spread over runs if needed. Log the counts.
   - Fixture mode (no `EBAY_CLIENT_ID`) must still build: use the fallback prices and add a small fixture file for tests.
2. **Feed live prices into scoring.** Build the `livePrices` shape `offersFor` expects (`live[kind][key].offers` with `price`, `seenAt`, `retailerName: 'eBay (new)'`) and pass it through `diyEstimate` in the scorer. Parts priced live should be marked as live in the Parts tab (it already shows a source per part).
3. **Show the figure.**
   - `src/analysis/compact-deal.mjs` gains `vsDiy` (price minus parts total, rounded to dollars) and `diyLive` (share of the parts total that came from live prices, 0 to 1).
   - PC cards, list rows, the slide-in PC panel and deal pages show the figure in plain English:
     - green "Saves $120 compared with building it yourself" when the PC costs less than its parts;
     - neutral "$310 more than building it yourself" otherwise;
     - nothing when there is no parts total.
     - A tooltip or small line under it says "Parts priced from new Australian listings on <date>" or "Some parts use typical prices", depending on `diyLive`.
   - Add a sort option "Biggest saving vs building it" wherever PCs can be sorted.
   - Add a page **`/cheaper-than-building/`**: desktops priced below their parts, best saving first, with a short intro and the same cards. Add it to the sitemap and the footer links. If none qualify, the page says so and shows the closest ones.
4. **Tests.** Title matching and exclusions, the sanity range, the 20-hour skip, the call cap, and that `vsDiy` appears on built pages. Use fixtures only, no network.

## Rules

- Read `AGENTS.md` first. Official APIs only, no scraping.
- Don't change the map (`web/au-map.js`, `web/map-page.js`, `src/map-page.mjs`), the top bar, or the PC panel's layout beyond adding the figure.
- Plain English in all text. No "AI".
- Checks: `node --test test/<file>.test.mjs` while working, then `npm test` once at the end. `npm run build` must work with no environment variables.
