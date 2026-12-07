# Brief: listings with options, overseas sellers and postage

**Goal:** what Rigwatch shows for a PC (its parts, price, parts value and score) must match the exact configuration the visitor lands on when they click through to eBay.

## Problems found on the live data (7 Dec 2026)

1. **Listings with options.** Some eBay listings make the buyer choose the CPU, GPU, RAM and storage. Browse search returns one variation per listing (the item id is `v1|<listing>|<variationId>`), and the price is that variation's price.
   - But `src/sources/item-details.mjs` and `src/analysis/specs.mjs` merge the item specifics from every option. Example `v1|286725105398|588752361116`, "Custom DDR5 RTX 5070 Gaming PC Computer":
     - CPU is read as "i9-11900K" while the specifics list "i9-11900k, ryzen 7 9800X3D".
     - RAM is read as 32 GB while the specifics list 32, 64 and 128 GB.
     - Storage is read as 1 TB + 5 TB + 4 TB, summed to 10 TB.
     - The GPU is read from the title (RTX 5070), while the variation is an RTX 4070.
   - Our eBay link (`url`) has no variation, so the visitor lands on the listing with every option unselected and a different price.
2. **Overseas sellers.** The site promises "Australian stores", but the search has no location filter.
   - 87 of 471 items have over $500 postage. That example charges $2,922.
   - The score ignores postage, so that PC rates 91 (Excellent).

## What to build

1. **Australian sellers only.** Add `itemLocationCountry:AU` to the Browse search filter in `src/sources/ebay.mjs`. Also check `itemLocation.country` on results, and exclude anything that isn't AU with the reason "Ships from overseas".
2. **Score on what the buyer pays.**
   - Use price + postage when postage is known, for value per $1,000, the price against typical, and the parts comparison.
   - When postage is unknown, use the price and keep "Shown on eBay".
   - Typical prices also use price + postage.
   - Don't change the score weights or bands.
3. **Variation-aware details.**
   - For an item whose variation id isn't `0`, fetch the item group once per refresh: Browse `getItemsByItemGroup?item_group_id=<listing>`. Cache it like item details, without description text, and count the call against `maxDetailCallsPerRun`.
   - From the group, take the matching variation's own `localizedAspects` (the CPU, GPU, RAM, storage etc. that define that variation) and its price.
   - Parts, specs and `statedParts` for that item must come from **that variation's aspects first**, then the title only where the variation says nothing.
   - Never merge the other options' values. Shared specifics that are the same for all variations (case, OS, warranty) still count.
   - If the title disagrees with the variation (title RTX 5070, variation RTX 4070), the variation wins. Keep a flag saying the title names a different option.
   - Store on the deal:
     - `options: { count, chosen: 'RTX 4070 12GB · Core i9-11900K · 32 GB · 1 TB' }`
     - the other variations as compact rows `[label, price]`, at most 12
4. **Deep link to the variation.** Add `var=<variationId>` to both the affiliate and plain item URLs, so eBay opens with that configuration selected and the same price. Keep the affiliate parameters. Check that `rel="sponsored nofollow noopener"` is unchanged.
5. **Show it.** In `web/desk-render.js`:
   - **Card and breakdown:** a short line, "Seller offers N configurations. Scored as: RTX 4070 · i9-11900K · 32 GB · 1 TB".
   - **Breakdown "Parts" tab:** a small list of the other configurations with their prices. Label them "Other configurations on this listing" and give each a link to its own variation (`var=`, affiliate URL, sponsored rel).
   - Keep the copy plain and short.
6. **Tests** (with fixtures, no network):
   - A variation item with multi-value specifics gives exactly the chosen variation's parts, with no summed storage.
   - The URL has `var=`.
   - An overseas item is excluded.
   - Postage counts in value per $1,000.
   - A no-variation item is unchanged.

## Rules

- Data comes only from the official eBay Browse API. Never scrape or store description text, and never store eBay member data.
- Don't edit `docs/design/*`, `web/game-reqs.js`, `src/desk-page.mjs`, `src/home-deck.mjs` or the files for the game pages task (`src/game-pages.mjs`). Another task is working on those.
- Fixture mode (`npm run build` with no keys) must still build.
- **Checks:** `node --test test/<file>.test.mjs` while working; `npm test` and `npm run build` at the end.
