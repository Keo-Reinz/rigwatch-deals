# Data and affiliate compliance notes

## Sources and retention

Phase 1 uses the official eBay Browse API (`buy/browse/v1/item_summary/search`) and the `EBAY_AU` marketplace header. The offline fixture is synthetic and does not represent actual listings, sellers, or prices. The site does not scrape retailer pages or use Rigwatch scanner data.

The refresh pipeline records only item ID, current price, title, seller name and observation date in `data/history.json`, pruned to 90 days. Deal pages show the last checked time. Keep refreshes no more than six hours apart after enabling the scheduled workflow. Failed refreshes retain last-good deals.

Affiliate attribution is requested using `EPN_CAMPAIGN_ID` via `X-EBAY-C-ENDUSERCTX`; item affiliate URLs are preferred when returned. The site visibly discloses possible commission and marks outbound links `sponsored nofollow noopener`. Do not add cookies, analytics, third-party fonts, pixels or page-time external requests.

## Owner verification required

- **Desktop category:** `config/site.json` contains `TODO_VERIFY_PC_DESKTOPS_CATEGORY_ID`. Verify the current eBay AU desktop category with the official Taxonomy API or documentation before setting it. Until verified, search relies on title queries and normalisation filters.
- **Store usernames:** `config/sellers.json` has TODO placeholders for PC Case Gear, Centre Com, Umart, PLE and Computer Alliance. Verify each username from its official eBay storefront before filling it and setting `verified: true`. No seller is treated as a known store until then. The fixture's display labels are explicitly fake and are not the production allowlist.
- **API terms:** Review current eBay Buy API terms, caching/retention requirements, attribution requirements and regional requirements before the first live refresh. This implementation keeps a 90-day price history for scoring; confirm this retention is allowed by the current agreement.
- **Power estimates:** PSU calculator classes use rounded typical CPU/GPU power classes and generic system overhead, not a guarantee. Verify the selected component's manufacturer specifications and PSU requirements.
- **Refresh/deploy secrets:** Add `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET`, optional `EPN_CAMPAIGN_ID`, and Cloudflare deployment credentials only in GitHub Actions secrets. They are not needed for fixture builds.

## Site behavior

All pages are static and first-party. There are no cookies or analytics. Affiliate links lead to eBay and may be transformed by eBay when opened; review the destination link and disclosure as part of release checks.
