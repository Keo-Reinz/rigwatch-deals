# Brief: gaming laptops

## Goal

Add gaming laptops from eBay Australia as a second product line, scored the same honest way as the desktops. More reliable listings mean more affiliate links, and gaming laptops are bought as often as prebuilt desktops. The pipeline, seller rules and affiliate links already exist. This adds a category, laptop-aware specs and scoring, and pages.

## What to build

1. **Fetching.**
   - eBay AU category **177** (PC Laptops & Netbooks). Confirm the ID with the Taxonomy API or eBay's category docs, and note it in `config/site.json`.
   - Queries: "gaming laptop", "rtx laptop", "gaming notebook", plus used queries. Use the same seller-reliability rule, the item-details cache and the existing exclusions (no seller usernames, member data or description text stored).
   - **Call budget:** the eBay Browse API allows about 5,000 calls a day for the whole app, and the desktop refresh runs every 30 minutes. Give laptops their own small cap, for example 20 search calls and 15 detail calls per run, or fetch laptops on every second run. Log the counts so the budget can be checked.
2. **Specs** (`src/analysis/specs.mjs`).
   - Laptop graphics chips are already detected as "mobile" so desktops ignore them. For laptops, map them to a laptop table: RTX 5090/5080/5070 Ti/5070/5060/5050 Laptop GPU, the 40 and 30 series, and RX 7000S/6000M. Give each its own performance and VRAM figures, scaled down from the desktop cards.
   - Parse screen size, refresh rate and resolution, processor (including H/HX/HS suffixes), memory, storage and weight when stated.
   - Exclude office laptops with no dedicated graphics card, Chromebooks, MacBooks, broken or "for parts" units, and laptops older than RTX 20-series or RX 5000M.
3. **Scoring.**
   - Laptops are scored only against other laptops (`section: 'laptop'`, with used and refurbished laptops scored against used laptops).
   - Score on gaming performance per dollar, compared with laptops on the same graphics chip, plus checks: single-channel or 8 GB memory, 512 GB or smaller storage, 60 Hz screen on a gaming laptop, and very old processors.
   - No "building it yourself" comparison for laptops.
4. **Pages.**
   - `/laptops/`: the main list, with filters for graphics chip, price, screen size and new or used.
   - `/laptops/<chip>/` for every chip with 5 or more listings.
   - Budget pages: `/laptops/under-1500/`, `/laptops/1500-2500/`, `/laptops/2500-plus/`.
   - Each PC laptop opens in the same slide-in panel and gets its own deal page, with the Parts tab replaced by a Specs tab.
   - Add "Laptops" to the top bar navigation (`src/shell.mjs` `topHeader`) and the footer, and add every new page to the sitemap.
   - On the home page, add a small "Gaming laptops" entry point that links to `/laptops/`. Don't redesign the home page.
   - The map page gets a "Laptops" option in its Show filter.
5. **Tests.** Laptop chip parsing (including that "RTX 4060 Laptop" never becomes a desktop card and desktops are unchanged), exclusions, scoring only within laptops, and the new pages building with fixtures. Add laptop fixtures to `fixtures/`.

## Rules

- Read `AGENTS.md` first. Official APIs only, no scraping.
- Desktop results must not change. Run the full suite to prove it.
- Another brief (`docs/live-parts.md`) may have already changed the scorer and cards in this working tree. Keep those changes and build on them; never revert work you didn't make.
- Don't change the map's drawing code (`web/au-map.js`) beyond what the filter needs.
- Plain English, no "AI".
- Checks: `node --test test/<file>.test.mjs` while working, then `npm test` once at the end. `npm run build` must work with no environment variables.
