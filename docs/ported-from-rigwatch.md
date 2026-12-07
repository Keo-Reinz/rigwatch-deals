# Adapted from Rigwatch

Source repository: `the Rigwatch app repository`, version `0.1.0-beta.19`. Files are local copies or adaptations; no runtime imports cross repositories.

| This repository | Source file | Kept and cut |
| --- | --- | --- |
| `src/analysis/parts-data.mjs` | `server/engine/parts-data.mjs` | GPU/CPU performance references, part reference prices, tiers and quality tables kept. No app or retailer data was included. |
| `src/analysis/specs.mjs` | `server/engine/specs.mjs` | Parser kept and adapted to title plus eBay Browse specifics. Retailer configurator and trusted-detail assumptions are not used. |
| `src/analysis/parts-match.mjs` | `server/engine/parts-match.mjs` | Part matching and fallback AUD estimates kept. The site supplies no live offers; no retailer offers enter the matcher. |
| `src/analysis/part-quality-core.mjs` | `server/engine/part-quality.mjs` | PSU, RAM, storage, board, cooling, case, OS and warranty checks kept. Live offer-based fix pricing has no inputs. |
| `src/analysis/performance-core.mjs` | `server/engine/performance.mjs` | FPS band estimator kept; a 4K band is derived from the source estimator. |
| `src/analysis/game-data.mjs` | `server/engine/game-data.mjs` | Generic resolution and genre choices retained. Steam IDs, game catalogue and personal library behavior cut. |
| `src/analysis/condition.js` | `web/condition.js` | Condition labels and classification helpers kept. |
| `src/analysis/gpu-series.js` | `web/gpu-series.js` | Public GPU generation names and helpers kept. |
| `src/analysis/analysis.mjs` | `server/engine/analysis.mjs` | `gameScore`, `diyEstimate`, `flagsFor` and value per $1,000 adapted. Location, coupon, bundle, Steam/my-games, upgrade, delivery, retailer, correction and population-ranking logic cut. |
| `src/analysis/condition-checks.mjs` | `server/engine/condition-checks.mjs` | New-PC comparison retained for future not-new listings. Store availability, delivery price, corrections and retailer logic cut. |
| `src/analysis/scam-check.mjs` | `server/engine/scam-check.mjs` | eBay listing title/price/spec cautions retained. Photo signs, private-seller guide, payment/contact/pickup checks and seller signals cut. |
| `src/analysis/pc-guide.mjs` | `server/engine/pc-guide.mjs` | Best-value, safest and fastest shortlist roles adapted to public genre/resolution/budget inputs. Collect-today, stock, delivery, my-games and Steam logic cut. |
| `src/analysis/part-quality.mjs` | `server/engine/part-quality.mjs` | Public-facing quality areas mapped to expandable card chips. |
| `src/analysis/performance.mjs` | `server/engine/performance.mjs` | Public rough performance hint wrapper around the estimator. |
| `web/smart-search.js` | `web/smart-search.js` | Adapted query parser; retailer-specific commands are not used for listing sources. |
| `web/scam-signs.js` | `web/scam-signs.js` | Public listing caution wording only. |
| `web/compare-ui.js` | `web/compare-ui.js` | Three-ID browser compare shortlist. |
| `web/wallpaper.js` | `web/wallpaper.js` | Adapted shader; fallback and reduced-motion handling preserved. |
| `web/motion.js` | `web/motion.js` | Adapted source copy; only CSS hover/entrance motion is used by the static site. |
| `templates/site.css` | `web/styles.css` | Dark/light token block and visual patterns adapted to a document layout. |
| `templates/site-overrides.css` | `web/styles.css` | Deal desk glass surfaces, layered panels, section accents, score and meter treatments, responsive layouts, system font and mono number stack. |
| `web/deal-desk.js` | `web/compare-ui.js`, `web/smart-search.js` | Browser-only filter state and sorting for the public deal cards; no cross-repository imports. |
| `web/assets/logo.svg` | `web/assets/logo.svg` | Header logo. |
| `web/assets/favicon.png` | `web/assets/icon-64.png` | Favicon copy. |
| `web/assets/apple-touch-icon.png` | `web/assets/icon-256.png` | Apple touch icon copy. |

The app's `server/engine/retailers`, `server/engine/private`, `private`, scanning, connector, photo and retailer-offer code were not copied. `used-guide.mjs` was not carried over because this site lists new PCs only and has no used-listing observations. `web/site.js` and the static templates are site glue; visitor data stays in browser `localStorage`.
