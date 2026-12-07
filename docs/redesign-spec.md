# Rigwatch Deals redesign: bring the Rigwatch app to the web

Owner feedback (6 Dec 2026): the site is "super bland" and nobody would stay on it. It should carry the Rigwatch app's look and core ideas, adapted for a public website. The Rigwatch app session's advice is the basis for this spec.

The app source is read-only at `the Rigwatch app repository` (version 0.1.0-beta.19). **Copy** modules into this repo, never import across repositories. Record the source file and version in a header comment on each copied file and in `docs/ported-from-rigwatch.md`.

## Hard limits (unchanged, see AGENTS.md)

- Data comes from the eBay Browse API only. No scraping, and never use or mention MegaBuy. Copy nothing from `server/engine/retailers`, `server/engine/private`, `private/`, or any scan or connector code.
- Store or publish no eBay member data. Seller feedback may only become a derived label at build time ("Established seller", "Seller has few ratings"). Raw seller fields must not appear in `data/*.json` or in pages.
- No accounts, analytics, trackers, cookies or third-party scripts. Per-visitor features run in the browser and store data in `localStorage` only.
- Static site: build-time Node and plain browser JS, with no framework and no bundler. The site must still work and show deals with JavaScript off. JS only adds features on top.
- Never imply in-store stock or prices from stores we have no feed for. Every caution reads "check this", never "scam".
- Don't present the site as the app, and don't link the app's downloads.
- Affiliate links keep `rel="sponsored nofollow noopener"` and the disclosure.

## 1. Look (port the app's identity)

- Copy the `:root` token block (dark and `[data-theme="light"]`) from `web/styles.css`, plus the card, chip, score-badge, button and drawer styles adapted to these pages. Don't copy the whole file.
- Logo: `web/assets/logo.svg` in the header, and app icons for the favicon and apple-touch icon.
- Background: port `web/wallpaper.js` (our own WebGL shader) as a subtle fixed background behind content. Off under `prefers-reduced-motion`, falls back to a static CSS gradient with no WebGL, pauses when the tab is hidden, and keeps the main thread cheap.
- Port `web/motion.js` for light entrance and hover motion only, respecting reduced motion.
- Fonts: the app uses Segoe UI Variable. Use the same system stack with good fallbacks. No font CDNs.
- Theme toggle (dark is the default), saved in localStorage.
- Layout like a command deck rather than a blog: sticky top bar (logo, search, Find me a PC, Watch list count, theme), a hero with live stats (deals tracked, price drops today, cheapest per GPU tier, last checked), then the deal grid with a filter rail.
- It must feel built by a person: purposeful density, real numbers, no stock gradients, emoji or filler copy. Works well on mobile (filters in a drawer).

## 2. Per-PC judgement (build time)

Port these from `server/engine/` into `src/analysis/` and run them on each deal in `refresh.mjs` or `build.mjs`:

- **Specs parsing** (`specs.mjs`): CPU, GPU, RAM amount and channels, storage type and size, PSU, motherboard, warranty, from the title plus item specifics. The Browse search may need `fieldgroups` or a per-item `getItem` call for item specifics. Stay within `maxCallsPerRun` in `config/site.json` (raise it to at most 150 if needed, and cache item details by id in `data/items-cache.json` so unchanged listings aren't fetched again; the cache holds listing fields only, no seller fields).
- **Deal score with reasons** (`analysis.mjs`: gameScore, flagsFor, value per dollar). Show a 0–100 score badge plus 2–4 plain-English reasons, good and watch-outs. The reasons matter more than the number.
- **Part quality chips** (`part-quality.mjs`, `condition-checks.mjs`): PSU tier, single-channel RAM, unknown or slow SSD, budget board, older GPU. Each chip has a one-line plain-English explanation (a tooltip or expandable). Keep only the sourced claims.
- **Condition model** and the "too close to new" check (`newPcComparison`). We list new items today. Keep the model so refurbished listings can be added later; that's out of scope here.
- **Check-this signs** (`scam-signs.js`, `scam-check.mjs`, eBay-relevant ones only): price far below the tier's level (scamGpuTier), specs contradicting the title, missing key parts, "new" with used wording, too good to be true, brand-new listing plus low price, seller with few ratings (derived label only).
- **Performance hint:** expected 1080p/1440p/4K tier per GPU (from `performance.mjs` or `game-data.mjs`), phrased as rough guidance.

## 3. Price history (build time)

- `src/history.mjs` already keeps id, price, title, gpu and date for 90 days. Use it for "Price dropped $X" and "Lowest we've seen" badges, a small inline SVG sparkline on each card, and a fuller chart on a per-deal page.
- **Per-deal pages** at `/deal/<id>/`: specs table, score and reasons, chips, check-this signs, price history chart, performance hint, similar deals (same GPU, ±15% price), and the affiliate button. Add them to the sitemap. Pages for listings that ended for over 7 days are dropped, or answer "This listing has ended" with alternatives.
- Drop chance is out of scope until there are weeks of history.

## 4. Visitor features (client side, over a build-time `deals.json` written to `dist/`)

- **Smart search** (port `web/smart-search.js`): "rtx 5070 under 2000", "32gb", "ryzen 7", "4k". Lives in the top bar and filters the grid live.
- **Filters and sort:** GPU tier, price range, RAM, storage, score, "price dropped", sorted by score, price or newest. Saved in the URL query string (no personal data).
- **Find me a PC** (port `pc-guide.mjs` and `game-data.mjs`, removing anything Steam-specific or personal): budget, games or genres, monitor resolution and refresh rate, giving three picks (best value, safest, fastest), each with its downside. Make it a page or a drawer.
- **Watch list** (localStorage: item id, the price when saved, and the date): a star on every card, and a Watch list page. On return visits show "Down $X since you saved it" or "Listing ended". A count shows in the top bar.
- **Compare:** pick 2–3 deals for a side-by-side specs, score and reasons table (port the ideas in `compare-ui.js`).

## 5. Keep

GPU pages, budget pages, calculators, about, privacy, sitemap, robots, the Search Console verification file `google3d719f88d22f606e.html`, the `PUBLIC_BUILD` coming-soon guard and per-page SEO titles. Restyle them all to the new look. Update the privacy page to explain that the watch list and theme stay only in your browser.

## Done when

- `npm test` passes, with new tests for the specs parser, score and reasons, check-this signs, the history badges, smart search parsing and the guide picks. Existing tests are updated, not deleted.
- `npm run build` with the committed `data/` produces the full site. Pages are valid HTML, there are no console errors, and the home page loads under about 300 KB of JS and CSS before the deals JSON.
- A visual check in headless Chrome (`C:/Program Files/Google/Chrome/Application/chrome.exe`) at 1440×900 and 390×844, dark and light, with screenshots saved to `.codex-run/redesign/shots/`.
- No raw seller fields anywhere in `data/` or `dist/` (add a test that greps for this).
- `docs/ported-from-rigwatch.md` lists every ported file with its source path and version.
