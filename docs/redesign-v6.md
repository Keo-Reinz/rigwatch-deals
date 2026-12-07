# Brief: build the v6.1 design into the real site

The owner approved the v6.1 mockup, `docs/design/v6-deck.html`; its notes are in `docs/design/v6-deck.md`. Build that design into the live site. The mockup is the visual and motion reference. The real site's data, features and HTML rules win wherever they differ.

## Read first

- `AGENTS.md` (site rules: no third-party requests except eBay photos, `rel="sponsored nofollow noopener"`, the disclosure stays visible).
- `docs/design/v6-deck.html` and `v6-data.js`, the mockup. It runs at `http://localhost:4322/v6-deck.html` when the design preview is up, or just open the file.
- The current site:
  - `src/shell.mjs` (header, ticker, footer)
  - `src/desk-page.mjs` (home, deal, list, Boxing Day and check pages)
  - `web/desk-render.js` (cards and breakdown, shared by the build and the browser)
  - `web/desk.js` (filters, sort, URL state, breakdown panel, watch, compare)
  - `web/motion.js`, `web/wallpaper.js`, `templates/desk.css`, `src/build.mjs`

## What to build

1. **Home page (`homeDesk`) in the mockup's order:**
   1. hero: headline, live counters, deal radar with a usable target lock (the 6-PC cycle, ‹ › buttons, click a blip to pin it and open the breakdown)
   2. `#picks` "Best for your budget": under $1,500, $1,500–$2,000, $2,000–$3,000, with no overlap
   3. `#all`, the catalogue
   4. `#board`, the value leaderboard and market pulse
   5. `#score`, the pinned score story
   6. footer, with the big "RIGWATCH" word that fills once

   Also: the floating "Jump to all PCs" / "Back to all PCs" button, the section rail, a scroll progress line, and small gaps between sections.
2. **Catalogue:**
   - Cards are the default; table is one click away.
   - Keep everything the current filters do: budget, graphics card, sort, text search, URL state, and "hidden with under 16 GB" (all in `desk.js`).
   - Add the mockup's band filter (Excellent, Good, Fair, Skip with counts) and "Show more" in pages of 24.
   - Cards use the mockup's design: score ring from `rs`, band and top-% badges, price against typical, the "N of 8 parts stated" build line, graphics and processor meters, memory, storage, parts value, speed per $1,000, signs, Full breakdown, eBay icon, and the watch star.
3. **Breakdown:**
   - Keep the current panel and its tabs (Overview, Parts, Price history) and every section in them, including "Will it run?" (`web/game-reqs.js`).
   - Restyle the panel as the mockup's drawer, with the animated score dial and the four part bars from `rs`.
   - Deal pages (`dealDesk`, static mode) get the same look.
4. **Shell and other pages:**
   - Restyle the header, ticker (keep it), footer, list pages (`/gpu/*`, `/budget/*`), Boxing Day, check, compare, watch list and guide using the shared CSS, so the whole site matches.
   - Keep the light theme working.
5. **Libraries:**
   - Copy `docs/design/vendor/gsap.min.js`, `ScrollTrigger.min.js` and `lenis.min.js` into `web/vendor/`, and have the build copy them to `dist/vendor/`. They must be self-hosted; never use a CDN.
   - No three.js.
   - Load the libraries only on pages that use them.
   - The WebGL aurora can replace or reuse `wallpaper.js`.

## Rules

- **Server-rendered first.** Cards, picks, the leaderboard and all text must be in the built HTML so search engines and no-JS visitors see them. JavaScript only adds motion and interaction.
- **Data:** use `desk.json` and the compact deal fields only (`rs`, `sc`, `gp`, `cp`, `parts`, `statedParts` and so on). Don't change scoring or refresh code.
- **Reduced motion:** no pinning, no Lenis, no auto-cycling, and the radar stays static and usable.
- **Phones:** at 375 px, no horizontal overflow and nothing pinned.
- **Performance:**
  - The home page stays fast. The JS added beyond the three libraries should be well under 60 KB.
  - Lazy-load images, as now.
  - No layout shift from cards.
- **Accessibility:** keyboard reaches the radar's ‹ › controls, the cards, filters and drawer. The drawer traps focus and closes on Escape. Keep visible focus styles.
- **Copy:** plain English, short. Keep the affiliate disclosure and the eBay `rel`.
- **Don't edit:** `docs/design/*`, `data/*`, `src/scorer.mjs`, `src/refresh*.mjs`, `src/sources/*`, `src/analysis/*`.

## Done when

- `npm test` passes, with new tests that check the built home page has the sections in order, cards in the HTML, the disclosure, and sponsored `rel` on eBay links.
- `npm run build` works.
- In a browser (serve `dist/` on a local port), check desktop 1440 px and mobile 375 px in dark and light. Confirm all of these work with no console errors:
  - target lock, picks, catalogue filters, show more and the table toggle
  - breakdown open and close, its tabs, and the hash URL `#deal=`
  - watch, compare, jump, score story and footer
  - deal pages, list pages, check a listing
- Write the output JSON with the files changed, the checks run (with results), and anything left undone.

## Pass 2: close the gaps with the mockup (Claude's review of pass 1)

Pass 1 re-skinned the old home page. In a browser at 1440 px it still looks far from the mockup. This pass gets visual parity with `docs/design/v6-deck.html`. Port the mockup's own CSS (its `<style>`, lines ~10–500), markup (lines 503–650) and script (lines 656–1446) as directly as you can, rather than re-creating them by hand. Then adapt the data and keep the real site's features.

**Gaps to close:**

1. **Hero.**
   - The mockup has a big headline left column: "Every gaming PC on eBay Australia, scored." It also has the lead text, two buttons ("See today's best deals", "How the score works") and the 4-number stat row.
   - The radar panel sits on the right with its HUD header, sweep, legend and the target-lock card overlay.
   - Pass 1 has a small headline, a separate "since" strip, and a radar card next to four tiles. Replace it with the mockup's layout. Drop the old overview tiles and the "since your last look" strip from the hero; that strip can move into the catalogue toolbar.
2. **Picks.** Use the mockup's large pick cards with tilt, spotlight, animated border, photo, score ring and the "why" line. Pass 1 uses plain cards.
3. **Catalogue.**
   - Render only the first 24 cards in HTML order as visible. Keep the rest in the HTML but hidden, so search engines still have them. "Show more" reveals 24 at a time. Pass 1 shows all 207, so the page is 5,400 px of cards.
   - The band filter's first chip ("All") has no label; fix it.
4. **Score story.**
   - Port the mockup's pinned scroll story: four steps, the dial filling part by part, and each part's evidence (peer price strip, speed against typical, parts against price, build checklist).
   - Pass 1 shows a static card followed by a large empty gap.
   - No pinning on phones or with reduced motion.
5. **Footer.** Port the mockup's footer with the giant "RIGWATCH" word that fills once on scroll. It's missing. Keep the real disclosure and the real links.
6. **Header.** Match the mockup's header and nav ("Find a PC", "How we score", "Check a listing", "Compare", "Watch list", theme) and its scroll progress line. Keep the real links and the ticker.
7. **Background.** Use the mockup's WebGL aurora canvas `#bg` (or keep `wallpaper.js` if it looks the same).
8. **Drawer.** Make the breakdown panel look like the mockup's `.dw` drawer: right side, header, animated score dial, four part bars. Keep the panel's real content and tabs.

**Data:**
- The mockup reads `window.RW_DEALS`. In the site, the script fetches `/desk.json`, which has the same compact fields.
- Server-render what is text: hero numbers, picks, cards, leaderboard, market pulse and the score story's top PC.
- The script only animates and adds interaction.

**Files:**
- Put the ported home script in `web/deck.js`, loaded only on the home page with the vendor files, and add it to the build's copy list.
- Ported CSS can go in a section of `templates/desk.css`.
- Remove dead CSS and JS from pass 1 that the port replaces.

**Checks:** same as above. Also add a test that the home HTML has `class="foot"` with the RIGWATCH word, the score story steps, and at most 24 visible cards.
