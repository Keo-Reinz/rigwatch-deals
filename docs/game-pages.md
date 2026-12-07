# Brief: game pages ("Best PC for <game>")

**Goal:** search traffic. Build one page per game in `web/game-reqs.js` (25 games) that answers "which PC on sale in Australia right now runs <game>?". Each page lists live PCs that meet the game's official specs, and updates every 6 hours with the build.

## Pages

1. **`/games/<slug>/`**, for example `/games/cyberpunk-2077/`, titled "Best PC for Cyberpunk 2077 in Australia (December 2026)". The month comes from the refresh date, as the GPU pages do.
   - **Intro:** one short verdict line, built from live data. For example: "Right now 112 PCs on eBay Australia meet Cyberpunk 2077's recommended specs. The cheapest is $1,599 (RTX 5060, Core i5-12400F)."
   - **The official requirements:** minimum and recommended (GPU, CPU, RAM, the note), with a link to the official source page (`src` in `web/game-reqs.js`). Label the text "Official requirements" and make clear it is from the publisher's page.
   - **Three picks:**
     - the cheapest PC that meets recommended
     - the best Rigwatch Score that meets recommended
     - the cheapest PC that meets minimum
   - **Lists, as cards:**
     - "Meets recommended", sorted by score, showing 24 with the rest reachable via `/games/<slug>/all/` or a show-more
     - "Meets minimum only", 12 at most
   - Use the existing `card()` from `web/desk-render.js`, so the cards look identical to the home page.
   - **Short FAQ** with FAQPage JSON-LD (like the GPU pages' `guide()` in `src/desk-page.mjs`):
     - "What PC do I need for <game>?"
     - "Can an RTX 5060 run <game>?" (pick the most common GPU on the site)
     - "Is <budget> enough?"
2. **Budget variants** for the most searched form: `/games/<slug>/under-1500/` and `/games/<slug>/under-2000/`, only when at least 3 PCs qualify. Same layout, filtered to that price.
3. **Hub:** `/games/`, "Will it run? Gaming PCs by game". A grid of the 25 games, each showing how many PCs meet recommended and the cheapest price, linked to its page.
4. **Links in:**
   - Add the `/games/` hub to the footer links in `src/shell.mjs` and `src/home-deck.mjs`. Change only the link list.
   - In the deal breakdown's "Will it run?" section (`web/desk-render.js`, `willItRun`), make each game name link to `/games/<slug>/`.
5. **Sitemap:** add every game URL to the sitemap list in `src/build.mjs`.

## How to build it

- New module `src/game-pages.mjs` exports the page builders. In `src/build.mjs`, add only the import, the write loop and the sitemap URLs.
- Use `gameCheck` and `pcFromDeal` from `web/game-reqs.js`. "Meets recommended" means level `above` or `rec`. Never treat a PC as meeting a requirement when its GPU is unknown.
- Use the existing `shell()` with `bodyClass: 'is-list'` and the list page styles, so the pages match `/gpu/*`. Add CSS to `templates/desk.css` only if needed, in its own commented section at the end.
- Pages are fully server-rendered (no JS needed to read them), with canonical URLs, unique titles and descriptions, and breadcrumbs (All deals › Games › <game>).
- Plain English, short sentences. Requirement text is a fact list, not copied paragraphs.

## Rules

- **Don't edit:**
  - `src/sources/*`, `src/refresh*.mjs`, `src/scorer.mjs`, `src/analysis/*`, `src/normalise.mjs`
  - the card and breakdown functions in `web/desk-render.js`, except the `willItRun` link change
  - `docs/listing-options.md`

  Another task is changing listing data in those files.
- Don't edit `src/desk-page.mjs` (Claude is changing the Boxing Day page there). Import from it if needed.
- **Tests** in `test/game-pages.test.mjs`:
  - every game gets a page
  - the pages list only PCs that meet the level they claim
  - FAQ JSON-LD parses
  - the sitemap has the URLs
  - budget pages appear only with 3 or more PCs
- **Checks:** `node --test test/game-pages.test.mjs` while working; `npm test` and `npm run build` at the end.
