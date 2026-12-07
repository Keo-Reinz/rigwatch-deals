# Rigwatch Deals: phase 1 spec (5 December 2026)

## Goal

A fast static website showing the best prebuilt gaming PC deals in Australia, plus simple PC calculators. Outbound "buy" links carry the owner's affiliate tags. Target: a small, steady income (part of a ~A$50/month goal) with almost no manual upkeep.

Hosting is Cloudflare Pages (free, commercial use allowed). **Not** GitHub Pages, which bans sites mainly aimed at commercial transactions. Refresh runs on a GitHub Actions schedule in the private repo.

## Principles

- **Honest and useful.** Real prices, a "last checked" time on every deal, and no fake urgency, fake reviews or invented savings. A clear affiliate disclosure in the footer and on `/about`.
- **Clean data only.** Phase 1 data comes **only** from the official eBay Browse API (`EBAY_AU` marketplace). Never scrape retailer websites for this site. Rigwatch's own scanners are for the owner's personal use and must not feed this site.
- **No tracking.** No cookies, analytics scripts, fonts or third-party requests from the page. (Cloudflare Web Analytics, which is cookieless, may be added later by the owner.)
- **No secrets in the repo.** Keys come only from environment variables. Missing keys mean **fixture mode**, which builds from `fixtures/` so everything is testable offline.
- **Small and dependency-light.** Node 24, ES modules, plain HTML/CSS templates (template literals are fine), almost no runtime dependencies. Dev dependencies only where they clearly pay off.

## Data: eBay Browse API

- Get a token with OAuth client credentials (`https://api.ebay.com/identity/v1/oauth2/token`, scope `https://api.ebay.com/oauth/api_scope`) from `EBAY_CLIENT_ID` and `EBAY_CLIENT_SECRET`.
- Call `item_summary/search` with header `X-EBAY-C-MARKETPLACE-ID: EBAY_AU`. When `EPN_CAMPAIGN_ID` is set, also send `X-EBAY-C-ENDUSERCTX: affiliateCampaignId=<id>` and use `itemAffiliateWebUrl` as the buy link (fall back to `itemWebUrl`).
- Queries: the PC desktops category (verify the category ID through the Taxonomy API or the docs; don't hard-code a guess without checking), condition New, Buy It Now, price A$800–A$6,000, keywords "gaming pc" and the GPU names below.
- **Known store sellers** get a "Store" badge and a ranking boost. Keep them in `config/sellers.json` and verify each seller username from its storefront: PC Case Gear (`ebay.com.au/str/pccasegear`), Centre Com (`/str/centrecomaus`), Umart (`/str/umartonline`), PLE (`/str/plecomputers`), Computer Alliance (`/str/computeralliance`). Other sellers are included only with seller feedback ≥ 98% and ≥ 500 ratings.
- Respect the eBay API License Agreement and Buy API rules: show the "checked at" time, don't keep item data beyond what history needs (price, id, title, seller, date), and refresh at least every 6 hours. Note in `docs/compliance.md` anything in eBay's rules that needs the owner's attention.
- Paging, rate limits and retries: exponential backoff, a hard cap on calls per run (for example 60), and keep the last good data on failure.

## Normalising and scoring

- Pull CPU, GPU, RAM (GB), storage (TB/GB) and form factor out of titles and item specifics. GPU tiers: RTX 5050/5060/5060 Ti/5070/5070 Ti/5080/5090, RX 9060 XT/9070/9070 XT, and the previous generation RTX 40 / RX 7000 series. Unknown GPU means the item isn't ranked.
- Exclude bundles with monitors, laptops, parts-only listings, used or refurbished items, and pre-orders without a date.
- Value score: price compared with the median price for its GPU tier (rolling 30 days from `data/history.json`), adjusted for RAM ≥ 32 GB, storage ≥ 2 TB, and store seller. "Price drop" = at least 5% below that item's (or matching model's) lowest price in the previous 14 days.
- `data/history.json` is committed by the refresh job. Keep it pruned to 90 days so it stays small (aim for under 2 MB).

## Pages

- `/`: best deals by budget band (under $1.5k, $1.5–2k, $2–3k, $3–4k, $4k+), with top picks and recent price drops.
- `/gpu/<tier>/`: deals for one GPU tier, with its median price trend (an inline SVG sparkline, no chart library).
- `/budget/<band>/`
- `/calculators/psu/`: PSU wattage estimate from CPU and GPU picks (a data table of typical power draw, with sources listed in a comment or the docs).
- `/calculators/monitor/`: PPI, viewing size and distance from size, resolution and aspect ratio.
- `/about/`: what the site is, how deals are picked, the affiliate disclosure and the "no tracking" note.
- `/privacy/`
- `sitemap.xml`, `robots.txt`, canonical URLs, Open Graph tags and a 404 page.
- Deal card: title, price, key specs, store or seller, "checked X hours ago", a price-drop badge, and a "View on eBay" button with `rel="sponsored nofollow noopener"`.
- Design: dark, clean, fast. It loosely follows the Rigwatch/K-Projects style but stays simpler. Usable on phones. No layout shift. Lighthouse 95+ on mobile is the goal.
- Base URL from `SITE_URL` (default `https://rigwatch-deals.pages.dev`).

## Automation

- `npm run refresh`: fetch, normalise, score, update history and write `data/deals.json`.
- `npm run build`: render `dist/` from `data/` (or fixtures).
- `npm test`: unit tests (node:test) for the parser, scorer, history pruning and the HTML of key pages, plus a link check over `dist/` (internal links resolve, external buy links are absolute https).
- `.github/workflows/refresh.yml`: runs every 6 hours and on manual dispatch. It does refresh, test, build, commits `data/` when changed, then deploys with `npx wrangler@4 pages deploy dist --project-name rigwatch-deals`, using secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET` and `EPN_CAMPAIGN_ID`. Every step skips cleanly when its secrets are missing, so the workflow stays green before the owner adds them.
- `scripts/report.mjs` writes `reports/latest.md`: deal count, drops, failures and data age. The owner's private Cashbox app will show this later.

## Out of phase 1

Retailer affiliate feeds (Awin for PC Case Gear, Commission Factory for Mwave), Amazon, game deals, email digests, a deal checker and a Discord bot. Leave a clear adapter interface (`src/sources/<name>.mjs` returning normalised items) so these drop in later.
