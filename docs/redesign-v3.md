# Redesign v3: the deal desk (build the approved mockup for real)

The owner approved the layout of mockup v2 and asked for it to be built as the live site, with a much richer finish than the mockup ("looks very basic despite trying to copy my app design"). The structure comes from the mockup. The finish comes from the Rigwatch app's own styles. This pass ships to production, so every feature must really work or not be shown.

- **Layout and behaviour reference:** `docs/design/deal-desk-v2-mockup.html`. This is a design-canvas file: markup in `<x-dc>` with `{{holes}}`, `<sc-for>` and `<sc-if>`, and logic in the `Component` class at the bottom. Read it as a reference for structure, copy, data use and interactions. Do not ship that format; rebuild it as plain HTML (build-time) and plain browser JS.
- **Finish reference:** the Rigwatch app, read-only, at `the Rigwatch app repository`. In `web/styles.css`, study how the app layers surfaces: glass panels, glows, gradients, section headers, badges, meters, drawer and radar. `web/radar.js`, `web/since.js`, `web/compare-ui.js`, `web/share-ui.js` and `web/discord-card.js` show how the app does the same features. Copy and adapt, recording the source in `docs/ported-from-rigwatch.md`. Never copy anything from `server/engine/retailers`, `server/engine/private` or `private/`.
- All hard limits in `docs/redesign-spec.md` still apply, with one change below (listing photos).

## Hard-limit change: listing photos

Listing photos may load from eBay's image host only (`https://i.ebayimg.com/...`), with `loading="lazy"`, `decoding="async"`, `referrerpolicy="no-referrer"`, explicit `width`/`height`, and meaningful `alt` text from the title. That host is the only third-party request a page may make. Update AGENTS.md's rule line to say so. No other third-party requests: no font CDNs (use the app's system stack, Segoe UI Variable with fallbacks, and `ui-monospace, "Cascadia Mono", Consolas` for numbers).

## 1. Data

- `src/sources/ebay.mjs` / `src/normalise.mjs`: keep `image.imageUrl` from Browse search results as `image` (upgrade an `s-l225` style URL to `s-l500` when the pattern matches). Keep only `https://i.ebayimg.com/` URLs; anything else becomes null. Also keep shipping cost (`shippingOptions[0].shippingCost.value`, when present) as `shipping` (number or null), and from `getItem` keep `estimatedAvailabilities` out (not needed).
- Existing items without `image` render a fallback (below). The next live refresh fills images in. Add a test with a fixture item that has `image.imageUrl`.
- Publish one compact `dist/deals.json` (already written) with everything the browser features need: id, slug, title, price, shipping, image, url, store or seller label, gpu, cpu, ram, storage, score, medianPrice, valuePer1k, top-percent rank, diyEstimate (total and parts), part-quality areas, flags, game bands, peer ranks, same-GPU ids, priceHistory, createdAt, checkedAt. Keep it under about 250 KB for 100 items (short keys are fine). Never include seller fields.

## 2. Home page (`/`)

Build every section server-side from the data, so the page shows real deals with JavaScript off. JS enhances it (filters, sorting, radar clicks, panel, watch list, since-you-last-looked, ticker animation).

In order, matching the mockup:
1. **Sticky header:** logo + "Rigwatch Deals", search box (the existing smart search: "5070 under 3500", "x3d 32gb"), freshness pill ("Checked N hours ago · next check in about M hours", from `refreshedAt` and the 6-hour schedule; it turns amber after 7 hours and red after 13), "Find me a PC" (the existing guide), Watch list button with count, theme toggle. Below: the **ticker** of the newest 8 listings (NEW tag, short title, price), each a link to its deal page; pauses on hover; static under reduced motion.
2. **Title row:** eyebrow "LIVE DEALS · EBAY AUSTRALIA", headline, one-line explanation.
3. **Since you last looked** (JS only, hidden until there is a previous visit): count of new PCs, price drops, and watch-list changes since the last visit stored in localStorage. Port `since.js`. First visit shows nothing (no "example" label in production).
4. **Deal radar** (left) + **overview** (right):
   - Radar: every PC as a dot; angle = price ($1.5k to $6k+, clamp), distance from centre = 100 − score; dot colour by graphics card; legend; each dot is a link/button that opens the breakdown panel (JS) or the deal page (no JS); a keyboard-reachable list fallback. A slow sweep line animates (off under reduced motion). Server-render as inline SVG.
   - Stat tiles: PCs tracked, from known stores, worth a look under $2,000, price drops in the last 7 days (real count from history). Each tile has a small sparkline when there is history to show; none otherwise.
   - Three feature picks: Best deal (top score), Best under $1,600 (top score below $1,600; if none, best under $2,000 and relabel), Best for 1440p (top score with a 1440p-capable card: RTX 5060 Ti 16 GB or better). Each opens the panel.
   - Value leaderboard: top 6 by performance per $1,000 with gradient bars.
5. **Filters + deals:**
   - Sidebar: budget chips, graphics card checkboxes with counts and colour dots, "X3D gaming chips only", memory (16 GB / 32 GB+) and storage (1 TB+) chips, Reset. Filters and sort live in the URL query so a filtered view is shareable, and work with the existing budget and GPU pages.
   - Sort: Best deal, Lowest price, Fastest, Newest.
   - Cards as in the mockup: listing photo (or fallback) with the seller tag, score ring, TOP n% and KNOWN STORE badges, watch star; title; price and the amount under the typical price; build-quality summary chip; graphics and processor rows with 5-segment meters; spec chips (memory, storage, about $X in parts); performance-per-$1k bar; "N good signs"; **Full breakdown** button (opens panel; without JS it is a link to the deal page) and the eBay link (sponsored).
   - Show all PCs, not 12. Paginate or "Show more" past 24.
6. **Footer:** the affiliate disclosure, privacy line, links to About, Privacy, Calculators, budget and GPU pages.

## 3. Breakdown panel (JS) and deal pages (static)

The panel and the static deal page (`/deal/<slug>/`) show the same content; the panel is built in the browser from `deals.json`, the deal page at build time. The panel updates the URL hash (`#deal=<slug>`) so a link opens it, closes on Escape and backdrop click, traps focus, and returns focus to the button that opened it.

- **Hero:** photo, price, Deal score / Perf per $1k / vs buying parts tiles. Buttons: View on eBay (sponsored), Watch, Compare (adds to the existing compare tray, up to 3), Copy for Discord (copies a plain-text summary with the deal page link; port the idea of `discord-card.js` as text only), Share this PC (Web Share API, else copy link). Leave out "Something wrong?" and "Check a listing" for now (no contact channel or checker yet).
- **Tabs:** Overview, Parts, Price history (the hash remembers the tab).
- **Overview:** What you'd pay (price, postage when known else "Shown on eBay", buyer protection note, warranty when known); Why this score (bars from the real score parts, not invented numbers: take them from the scorer's components and show what each contributed); Build quality grid (Good / Okay / Weak / Unknown, with the reason; "The listing doesn't say" instead of "The store doesn't say"); Estimated game performance (6 games, 1080p and 1440p, with game picker chips and the "native, no RT/upscaling/frame generation" note); Against N other {GPU} PCs (price, perf per $, deal score positions); Same graphics card elsewhere (links).
- **Parts:** parts table with Listed / Unknown pills; Parts price check (reference AUD prices from `parts-data.mjs`, totals vs the PC price, plain sentence explaining the difference, label "Reference prices, not live"); Upgrade path (only statements the data supports).
- **Price history:** chart from `priceHistory` with low/high and "tracked since" date; price confidence; "Why did this change?" log of real changes (first seen, each price change with date and amount). If the price has never changed, say so plainly. Watch call-to-action.

## 4. Finish (this is what the owner is asking for)

Do not ship flat identical boxes. Required:
- **Atmosphere:** keep the wallpaper shader; add soft radial glows (green near the radar, blue/violet near the overview) behind key sections, and a faint noise or grid texture. Static fallback with no WebGL.
- **Layered surfaces:** glass panels (translucent fill + backdrop blur + 1px inner top highlight + soft outer shadow) for header, radar, overview, sidebar, panel; solid darker cards for deals. At least three surface levels, as in the app.
- **Section identity:** every section header gets an icon and an accent colour (radar green, value blue, picks per colour, quality amber).
- **Hierarchy:** prices and scores in the mono face, large and bold; the best-deal pick is visually the hero (larger card with a glow border).
- **Motion:** score rings and meters animate in when they enter the view; radar sweep; card hover lift with a glow; panel slides in. All off under `prefers-reduced-motion`.
- **Icons:** inline SVG icons (no icon font, no CDN) for graphics card, processor, memory, storage, store, watch, share, Discord, compare, external link.
- **Photo fallback:** a tasteful PC-case silhouette in the card's GPU colour, never a broken image.
- Light theme must still look right.

## 5. Quality bar

- Mobile (375 px): header collapses (search full width, nav in a menu), radar above overview, sidebar becomes a "Filters" sheet, cards one column, panel full screen.
- Accessibility: all controls are buttons/links with labels, focus visible, contrast AA, the radar has a text alternative, tabs use proper roles.
- Performance: home page HTML under about 300 KB, no layout shift from images, JS deferred.
- Fix the mojibake in `src/build.mjs` band labels (`â€“` must be an en dash) and search the repo for any other mojibake.
- Keep the Search Console file `google3d719f88d22f606e.html` in the build, the sitemap, robots, page titles and descriptions.
- Tests: extend `test/` for image normalisation, the data shape of `dist/deals.json`, the home page rendering with JS off (deals present, all sponsored links have the rel), the radar SVG and the deal page sections. `npm test` passes.
- Check in a browser at 1440 px and 375 px, dark and light, panel open on each tab. Save screenshots to `.codex-run/redesign3/shots/`.
