# Brief: state what sellers actually say (listing accuracy)

## Why

Most parts on the site are guesses. `src/refresh.mjs` only fetches full item details for the **first 49 raw search results** each run (whether or not we keep them), and `src/sources/item-details.mjs` keeps only item specifics, throwing the description away. So nearly every kept PC is judged on its title alone. The parts list then fills the gaps with "Typical board (assumed)", "550 W (assumed)", "Mid-tower (assumed)" and "Air cooler (assumed)". Those guesses feed the parts-value score and the price comparisons. The owner's goal: **accurately state the build the seller provides**, from title, item specifics and description, and be honest about what wasn't stated.

## Rules (from AGENTS.md, plus these)

- Official eBay Browse API only (`/buy/browse/v1/item/{id}`). No scraping.
- **Never store description text or any eBay member data.** Parse the description in memory at fetch time and keep only the extracted spec facts. The cache keeps the existing allowed fields plus a new `facts` object and `factsVersion`.
- Keep the call budget safe: eBay's Browse default is 5,000 calls a day, and the workflow runs every 6 hours. Search already uses about 100 calls per run.

## Work

1. **Fetch details for the right listings** (`src/refresh.mjs`, `src/sources/item-details.mjs`, `config/site.json`):
   - First normalise from the search results. Fetch details for every listing that passes the gate and isn't cached yet (or is cached with an older `factsVersion`).
   - Then do a **second-chance** pass. Listings left out *only* for `CPU not stated` or `unknown GPU`, whose title looks like a gaming desktop, also get details fetched (cached so each is fetched once). Re-normalise them with the facts, and keep any that now pass.
   - Add `maxDetailCallsPerRun` (default 300) in `config/site.json`. Kept listings come first, then second-chance ones, newest first. Log counts only: `Details: fetched N (kept K, second chance S); cache size C`.
   - Prune cache entries not seen in search for 7 days, so `data/items-cache.json` stays small. Add a `lastSeen` date.
2. **Extract facts** (new `src/analysis/listing-facts.mjs`, pure and well tested). Input: title, `localizedAspects`, and description (strip HTML, decode entities, collapse whitespace, cap at about 20,000 characters). Output, with each fact tagged with its source (`title` | `specifics` | `description`):
   - GPU (and VRAM), CPU, RAM GB, type and speed (for example DDR5 6000), each storage drive (size and kind: NVMe, SATA SSD or HDD)
   - Power supply watts, rating (80+ Bronze/Gold/Platinum and so on) and brand
   - Motherboard chipset (B650, B760, Z790, X870 and so on) and model if named
   - Cooler type (AIO and its size, air or stock) and model if named
   - Case model, Windows (activated or licensed), warranty months, Wi-Fi

   Prefer title, then specifics, then description when they conflict. Don't read "recommended PSU" or "compatible with" text as the part fitted (add tests for that). Be conservative: unclear means not stated.
3. **Use the facts**: feed them into `parseSpecs` / the `specs` object (`src/analysis/specs.mjs`) so normalise, scorer, part quality and parts match all see them. Where normalise rejects for `CPU not stated`, facts can now rescue the listing.
4. **Be honest in the parts list** (`src/analysis/parts-match.mjs`, `src/analysis/compact-deal.mjs`, `web/desk-render.js`):
   - Each part carries `stated: true|false` and `source`. The compact `parts` rows become `[part, name, price, stated]`.
   - Replace "(assumed)" wording with **"Not stated"** plus "we used a typical $X part". In the breakdown, show stated parts normally and unstated ones muted, with a short legend: "Stated by the seller" / "Not stated: typical price used".
   - Cards: the quality chip line should say how many of the 8 parts the seller stated, for example "6 of 8 parts stated".
5. **Score honestly** (`src/analysis/rig-score.mjs`, `test/rig-score.test.mjs`):
   - The parts-value part uses the share of the parts total that is stated. If stated parts make up less than 60% of the parts total, or graphics, processor, memory or storage isn't stated, the parts part is `null` (its weight is redistributed, as today), and the reason text says the listing doesn't state enough parts to compare.
   - Update `docs/scoring-audit.md` with a short "Parts value now uses stated parts only" note.
6. **Tests**: fixtures in `test/fixtures/descriptions/*.html` (write your own realistic samples, with no real listing text or seller names) covering:
   - a PSU in the description only
   - a "recommended 750W PSU" decoy
   - an AIO 360
   - a B650 board
   - DDR5 6000
   - a 1TB NVMe plus a 2TB HDD
   - a 3-year warranty
   - an HTML-entity-heavy listing

   Also test: the refresh selection order and budget (mock fetch), cache pruning, no description text in the cache, and the parts rows' stated flag.

## Done when

- `npm test` passes, and fixture mode still builds with no environment variables.
- A dry run against a mocked eBay (or the fixture items) shows details fetched for kept listings first, within budget.
- The breakdown and cards show stated and not-stated parts. The `rs` parts value is null when too little is stated.
- Nothing stores description text. `git diff` shows no personal data.

## Don't touch

`docs/design/*` (Claude is editing the v6 mockup), `.github/workflows/*`, and secrets. Don't commit (the sandbox can't write `.git`) and don't deploy. Claude reviews, commits and deploys.
