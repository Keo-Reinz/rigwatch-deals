# Brief: "Check a listing" tool

Goal: the site's most shareable feature. Someone pastes any gaming PC listing (from eBay, a store, Facebook Marketplace or Gumtree) and gets a Rigwatch report card. The link to that report card can be shared in Discord or Reddit ("is this a good deal?"). Everything runs in the visitor's browser. Nothing is sent to any server, no keys are needed, and no listing site is fetched or scraped.

## Page: `/check/`

- Build it at build time with `shell()` (see `src/shell.mjs`, `src/desk-page.mjs`), script `/check.js`. Add "Check a listing" to the header nav (between "Find me a PC" and "Compare") and to the footer, and add the page to the sitemap.
- The form has three fields:
  - **Listing title or description** (textarea). Placeholder: `e.g. Ryzen 7 7800X3D RTX 5070 32GB DDR5 1TB NVMe Gaming PC`. Pasting the whole description is fine and gives better results.
  - **Price** in AUD, required.
  - **Postage** (optional).
  - Then a **Check this PC** button.
- Also include a short line: "We never see what you paste. The check runs in your browser."

## How the check works (browser only)

- Ship the analysis modules to the browser. Copy `src/analysis/*.mjs` into `dist/analysis/` at build time (they're plain ES modules with no Node imports), and import them from `web/check.js`.
- Parse with `parseSpecs({ title: text })`. Then build a listing object the way `src/scorer.mjs` prepares one, and run `analyseDeal(item, tierMedian)`.
- Market context comes from `/desk.json`, the live deals:
  - `tierMedian` is the median price of desk deals with the same GPU name.
  - The **deal score** uses the same scale as the site: `valuePer1k / best valuePer1k on the site × 100`, capped at 100.
  - Ranks against same-GPU PCs and "same graphics card elsewhere" use the desk list.
- Render the result with the shared renderer `breakdown()` from `web/desk-render.js`, in `mode: 'panel'`, so it looks exactly like a deal breakdown:
  - Build a compact record with the same shape as `compactDeals()` in `src/desk-data.mjs`. Factor out a pure helper that both can use, so Node and the browser share one function.
  - Use `url: null`. When there's no URL, the hero must hide the "View on eBay" button and Watch/Compare. Add a mode or flag to `breakdown()` for that. Keep Share and Copy for Discord.
  - Above the breakdown, show a **verdict banner**:
    - "Great deal" (score ≥ 85 and below the typical price)
    - "Fair price" (score 65–84)
    - "Overpriced" (score < 65, or more than 15% above the typical price for its GPU)
    - "Can't judge" (no GPU found)
  - Include one plain-English sentence on why, and the "check this" cautions from `scamCheck` (`src/analysis/scam-check.mjs`), worded as "check this", never "scam".
  - Show what was understood ("We found: RTX 5070 · Ryzen 7 7800X3D · 32 GB DDR5 · 1 TB SSD") with a hint to paste more of the description if parts are missing.
- If no GPU is found, explain that the check needs the graphics card model and show the parsed parts anyway.
- Show **"Better deals right now"**: up to 3 desk deals with a higher score and the same or better GPU performance, within ±15% of the price, using the normal `card()` renderer, which carries our affiliate links. This is where the tool earns money, so make it prominent.

## Sharing

- The report lives in the URL: `/check/?t=<text>&p=<price>&s=<postage>`, URI-encoded. Trim the text to 600 characters. Loading that URL runs the check straight away. Share and Copy for Discord use that URL (the Discord text says "Rigwatch check: <verdict> · score N · <title> <link>").
- Also add a small "Check another" button.

## Look

Match the deal desk (`templates/desk.css`): a glass panel form, and a verdict banner colour-coded green, amber or red with an icon. Add the styles to `desk.css` under a `/* Check a listing */` heading. It must work at 375 px and in light theme.

## Tests and checks

- Add tests in `test/check.test.mjs`:
  - The shared compact helper gives the same output as before for a desk deal.
  - A known title ("RTX 5070 Ryzen 7 7800X3D 32GB DDR5 1TB NVMe Gaming PC" at $2,499) parses to that GPU and CPU and yields a score between 0 and 100.
  - `/check/` exists in `dist`, is in the sitemap and links `/check.js`.
- Run `npm test` (must pass). Serve `dist/` on 127.0.0.1 and try it in a headless browser if one works. Save screenshots to `.codex-run/check/shots/`. If no browser works, say so.
- Don't commit or deploy; Claude does that. Don't change scoring or analysis logic, only reuse it.
