# Click counter (owner-approved 9 December 2026)

The owner agreed to count presses of "go to the seller" links, with nothing stored about visitors.

- `web/clicks.js` (loaded on every page) listens for clicks on links to eBay or `rel="sponsored"` links. It sends
  `{p: page kind, i: eBay item number, h: seller host}` to `/api/click` with `navigator.sendBeacon`. The link itself
  is untouched, so the affiliate link and eBay's own tracking work as before.
- `functions/api/click.js` cleans those three values and writes one data point to Workers Analytics Engine
  (binding `CLICKS`, dataset `rigwatch_clicks`). Active since 9 Dec 2026 (the binding is in `wrangler.toml`). It stores no IP address, cookie or user
  agent. Without the binding it does nothing. Analytics Engine keeps data for about three months.
- The weekly or manual click job encrypts totals by day, page kind and item in `reports/clicks-<date>.enc`.
  The Cloudflare token needs **Account Analytics: Read**. Public logs show status only.
  Run `node scripts/read-traffic.mjs <private-key.pem> --clicks` privately to read the newest click report.
  Omit the flag for traffic, or supply a specific encrypted file in its place.
- The privacy page, About page and footers describe exactly this. Any change to what is sent needs the owner's OK
  and a matching privacy page change.
