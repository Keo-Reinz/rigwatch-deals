# Click counter (owner-approved 9 December 2026)

The owner agreed to count presses of "go to the seller" links, with nothing stored about visitors.

- `web/clicks.js` (loaded on every page) listens for clicks on links to eBay or `rel="sponsored"` links. It sends
  `{p: page kind, i: eBay item number, h: seller host}` to `/api/click` with `navigator.sendBeacon`. The link itself
  is untouched, so the affiliate link and eBay's own tracking work as before.
- `functions/api/click.js` cleans those three values and writes one data point to Workers Analytics Engine
  (binding `CLICKS`, dataset `rigwatch_clicks`). **Not active yet:** Cloudflare refuses the binding until the owner enables Analytics Engine in the dashboard; then move `docs/wrangler.analytics.toml` to the repo root as `wrangler.toml`. It stores no IP address, cookie or user
  agent. Without the binding it does nothing. Analytics Engine keeps data for about three months.
- `scripts/click-report.mjs` and `.github/workflows/clicks.yml` (weekly, or run by hand) print totals by day, page
  kind and item. They need the Cloudflare token to have **Account Analytics: Read** (owner step in OWNER-TODO).
- The privacy page, About page and footers describe exactly this. Any change to what is sent needs the owner's OK
  and a matching privacy page change.
