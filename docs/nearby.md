# Brief: find PCs near you (location, radius, nearby radar)

Goal: a shopper shares their location, or types a postcode or suburb, picks a radius, and sees listed PCs within that radius, nearest first. If nothing matches nearby, they can widen the radius, or switch to another state or all of Australia. When a location is set, the home page radar becomes a map of nearby PCs, centred on them, with zoom steps.

## Privacy rules (must hold)

- The visitor's location never leaves their browser: no request carries it, nothing is logged, nothing goes into a URL. You may keep it in localStorage (`rw-loc`) so it survives a reload, with a "Forget my location" button.
- Use `navigator.geolocation` only after the visitor clicks "Use my location". Never prompt on page load.
- No outside map, geocoding or tile services. Distances come from `web/au-places.json` (see below), worked out in the browser.
- Store only the listing's own location (town, state, postcode as eBay gives it for the item). Never store seller names, usernames or any member data beyond what is already kept.

## Data

1. **Places table** (already in the repo): `web/au-places.json`, rows `[postcode, place name, state code, lat, lon]`, 18,559 rows, from GeoNames (CC BY 4.0). Load it lazily (fetch only when the visitor opens the location controls or has a saved location). Add it to the build copy list in `src/build.mjs`. Credit on the About page: "Postcode locations: GeoNames (geonames.org), CC BY 4.0."
2. **Listing location:**
   - `src/sources/ebay.mjs`: item summaries carry `itemLocation` (often `postalCode` and `country`, sometimes `city` and `stateOrProvince`).
   - `src/sources/item-details.mjs`: getItem carries `itemLocation` with `city`, `stateOrProvince`, `postalCode`. Add `itemLocation` to the cached fields, keeping only `city`, `stateOrProvince`, `postalCode` and `country`.
   - Carry the location through `src/refresh.mjs` and `src/normalise.mjs` to each deal as `location: { city, state, postcode }`.
   - The postcode may be masked (for example `3***` or `40**`). Keep it as given.
   - Normalise the state to its code (NSW, VIC, QLD, WA, SA, TAS, ACT, NT).
3. **Resolve coordinates at build time** in a new `src/locate.mjs`, using `web/au-places.json`:
   - A full 4-digit postcode: the average of that postcode's places.
   - Otherwise, the town name plus state: an exact match, ignoring case.
   - Otherwise, a masked postcode: the average of all places sharing its known digits, within the state.
   - Otherwise, the state only: no coordinates.
4. **Compact deal fields** in `src/analysis/compact-deal.mjs`:
   - `st`: state code, or `''`.
   - `loc`: display text, for example "Parramatta, NSW", "NSW" or `''`.
   - `ll`: `[lat, lon]` rounded to 2 decimals, or `null`.
   - `llq`: `'pc'`, `'town'`, `'area'` or `null`. This is how exact the location is.
   - Also add `data-st`, `data-lat` and `data-lon` attributes to the deal cards in `src/home-deck.mjs` and `web/desk-render.js`.
5. **Logging:** in `refresh.mjs`, log counts only: listings with a postcode, a town and a state, and how many resolved to coordinates.

## Coverage of reliable Australian sellers

- In `src/normalise.mjs`, relax the seller rule from 98% positive with 500+ ratings to **98% positive with 100+ ratings**. Known stores stay always in.
- Show the seller's rating on the card and in the breakdown as "98.9% positive · 1,234 ratings". These are seller-level numbers eBay shows on every listing. Store them as numbers on the deal, never the username.
- Keep the AU-only filter, new condition and fixed price.

## Home page controls (`src/home-deck.mjs`, `web/desk.js`)

1. **Toolbar control "Near"** with three parts:
   - A **Use my location** button.
   - A **postcode or suburb** input that autocompletes from the places table. Show "Parramatta NSW 2150" and accept a postcode or a name.
   - A **radius** select: 25, 50, 100, 250, 500 and 1,000 km, and All of Australia.
2. **State chips:** All states, NSW, VIC, QLD, WA, SA, TAS, ACT, NT, each with its count. They filter on `data-st` and work without a location.
3. **Distance on cards:** with a location set, each card shows its distance, for example "38 km away · Parramatta, NSW". Write "about" when `llq` is `area`, and show the state only when there are no coordinates.
4. **Sort:** add "Nearest" to the sort select. It's available only when a location is set, and becomes the default when one is set.
5. **No results nearby:** show an empty state like "No PCs within 50 km match. Nearest match: 412 km away in Brisbane, QLD." Add buttons to widen to the next radius, switch to all of Australia, or try the nearest state that has matches. This must work together with the other filters (budget, graphics, graphics memory, search).
6. **Links and storage:**
   - The URL keeps `radius` and `state`, never coordinates or a postcode.
   - The location itself stays in localStorage only.
7. **Listings without coordinates:**
   - A radius search leaves them out, and a note says so: "12 PCs with no clear location aren't shown in radius searches."
   - State filters still include them by their state.

## Radar (`web/deck.js`, `src/home-deck.mjs` radar markup)

- With no location set, the radar keeps working exactly as now ("Deal radar: closer to the centre = better deal").
- With a location set, it switches to **Nearby radar**:
  - The centre is the visitor.
  - Each dot sits at its true compass bearing (north up), with its distance scaled to the current zoom radius.
  - The rings are labelled in km.
  - Dot colour is the graphics card colour as now. Dot size or brightness shows the deal score, so good deals still stand out.
  - Dots respect the current filters.
  - The header reads "Nearby radar · 100 km · 14 PCs". A note says how many more PCs lie beyond the radius, with a "Zoom out" hint.
- **Zoom:** add + and − buttons and the mouse wheel (with Ctrl, or wheel over the radar), plus pinch on touch. Zoom moves through the same radius steps: 25, 50, 100, 250, 500, 1,000 km and all of Australia (about 4,000 km).
  - Zooming the radar changes the list's radius, and changing the radius changes the radar. They are one control.
- Keep the existing radar interactions working: hover tip, click opens the breakdown, arrow keys cycle, and Enter opens.
- Reduced motion: no sweep animation. Check light theme and mobile (375 px).
- A small toggle lets the visitor switch back to Deal radar while a location is set.

## Tests (`test/nearby.test.mjs`)

- Coordinates: a full postcode, a town plus state, a masked postcode, and state only.
- Distance (haversine): Sydney to Melbourne is about 714 km, within 2%.
- State normalisation: "Queensland" becomes QLD, and "New South Wales" becomes NSW.
- The seller rule: 98% with 100 ratings is in; 97.9% with 5,000 ratings is out.
- Compact deals carry `st`, `loc`, `ll` and `llq`, and nothing seller-identifying.
- Page size: the per-item cap in `test/redesign.test.mjs` still passes.

## Checks

- `npm test`
- `npm run build`
- `node --check` on the changed browser files

Live eBay data isn't available locally (no keys), so build fixtures cover the location shapes above.

## Don't touch

- `web/game-reqs.js`, `web/ai-reqs.js`, `src/game-pages.mjs`, `src/ai-pages.mjs`, `src/desk-page.mjs`
- `.github/workflows/*` (Claude changes the schedule)
- the scorer's maths
