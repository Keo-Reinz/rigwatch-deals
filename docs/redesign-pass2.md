# Redesign pass 2: port the real Rigwatch judgement

Pass 1 (commit 015) got the look and visitor features right, but `src/analysis/*` are tiny stand-ins (about 40 lines) for about 1,900 lines of app logic. As a result, ranking favours expensive PCs: a $5,299 RTX 5070 scores 87. The per-PC judgement is the site's whole point (see `../rigwatch-competitors.md`: PGrid beats us on coverage, so we win on judgement). This pass replaces the stand-ins with faithful ports.

The app source is read-only at `the Rigwatch app repository` (0.1.0-beta.19). All hard limits in `docs/redesign-spec.md` still apply.

## Port faithfully (copy, then cut only what the limits forbid)

From `server/engine/`: `parts-data.mjs` (its fallback AUD prices are the app's own reference values and are fine to publish as estimates), `specs.mjs`, `parts-match.mjs` (fallback prices only: no live or retailer offers, so `cheapestOffers` returns nothing), `part-quality.mjs`, `performance.mjs`, `game-data.mjs`, `condition-checks.mjs`, `scam-check.mjs` (drop the photo signs and anything that needs private-seller data; keep `used-guide.mjs` only if it works on our data), `pc-guide.mjs` (drop collect-today, stock, delivery, my-games and Steam), and the parts of `analysis.mjs` that fit: `gameScore`, `diyEstimate`, `flagsFor`, `priceStats`, `discountCheck`, `valuePer1k`. Leave out locations, coupons, bundles, my-games, upgrade, delivered and corrections. Also copy the small web helpers these need (`web/condition.js`, `web/gpu-series.js`, the `sortPrice` logic). Keep the app's wording.

Keep each file close to the original so future app fixes can be ported. Use readable formatting, not one-line minified code. Update `docs/ported-from-rigwatch.md` to say exactly what was cut from each file.

## Scoring and display

- **Rank by value:** the app's `gameScore` and `valuePer1k`. The site's 0–100 score is a value score, normalised across the current deals so the best value is near 100. Sorting by score is the default.
- **"vs building it yourself"** on every card and deal page: "About $X more than buying the parts" or "About $X less than the parts", from `diyEstimate`, labelled as an estimate using reference part prices.
- **Reasons** come from `flagsFor` and part quality, plain English, 2–4 per card, good points and watch-outs (for example, CPU too weak for the GPU, single-channel RAM, budget PSU, older platform, price per performance compared with the tier).
- Performance hint from `performance.mjs` (expected 1080p/1440p/4K bands).
- Seller label: emit "Established seller" only when the raw feedback data was present at refresh time. If it's absent (the sanitised committed data), emit no label and no "few ratings" caution. Never infer "few ratings" from missing data.

## Done when

- `npm test` passes, with tests ported or adapted from the app's own tests for these modules where they exist (`Rigwatch/source/tests`).
- New sanity tests on the committed `data/deals.json`: a PC priced well above its tier with similar specs scores lower than a cheaper one of the same tier; the default top 6 has no deal priced more than 40% above its tier's median; every deal has at least one reason; the vs-DIY figure is present wherever GPU and CPU are known.
- Build, check the site in headless Chrome at 1440×900 and 390×844, and save screenshots to `.codex-run/redesign2/shots/`. Write the top 10 deals (title, price, score, vs DIY, reasons) to `.codex-run/redesign2/top10.md` for review.
