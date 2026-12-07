# Brief: "no photo" thumbnail

When a listing has no photo, or its eBay photo fails to load, cards, the breakdown panel and the best-deal pick show a simple PC-case drawing (the `CASE` symbol in `web/desk-render.js`, used through `caseArt()` and `photo()`). The owner wants a professional, stylised thumbnail instead, and it must be **obvious that the PC's photo is missing**. Visitors must not mistake it for a picture of the PC.

## What to make

- Replace the `CASE` symbol (`<symbol id="case-art" viewBox="0 0 300 190">` in the sprite) with a new hand-built SVG placeholder. Keep the same id and `caseArt()` API so nothing else changes. You may change the viewBox if you update `caseArt()` to match.
- It must read clearly as "photo not available":
  - A stylised gaming-PC tower in outline or line-art, shown as a blueprint or wireframe, not as a realistic product shot.
  - A clear "no photo" signal, for example a camera-off or crossed-image badge.
  - A short label in plain English: **"No photo listed"**, with a smaller line **"See the listing on eBay"**.
  - Text uses the site's system font stack (`"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif`) via inline style, so no web fonts.
- Tint the accents with `var(--gpu)`: every card, pick and panel hero sets `--gpu` to the graphics-card colour. Set it with `style="stroke:var(--gpu)"` or `style="fill:var(--gpu)"`, because presentation attributes don't accept `var()`. Neutral parts use fixed colours that look right on both the dark card media and the light theme.
- Professional and calm, matching the deal desk:
  - Thin lines, a subtle grid or diagonal hatch background, and a soft glow at most.
  - No AI-looking illustration, no gradients that shout, no emoji, no brand logos.
  - It should feel like a deliberate "image unavailable" tile in a premium store.
- It must read at three sizes: card media (full card width × 176 px, `object-fit` is not involved because it's inline SVG filling the box), the panel hero (230 × 210) and the pick photo (about 38% of a 140 px tall card). Text must stay legible at the card size and may be hidden at very small sizes with CSS if needed. Keep the design centred and let it scale with `preserveAspectRatio="xMidYMid meet"` (or `slice` if that looks better; check all three).
- Keep the symbol under about 4 KB. It sits once per page in the sprite.
- Also give `.photo.is-art` a matching tile background in `templates/desk.css`, if that helps the tile edges blend in both themes.

## Check

- Run `npm run build`, then serve `dist/` on 127.0.0.1 and look at it in a headless browser if available. To see the placeholder, temporarily set `img` to null for a few items in the build (don't commit that), or use the fixture build (`fixtures/` has no photos).
- Look at a card, the panel hero (open with `/#deal=<slug>`) and the best-deal pick, in dark and in light theme (`document.documentElement.dataset.theme='light'`). Save screenshots to `.codex-run/no-photo/shots/`.
- Run `npm test`. It must pass.
- Touch only `web/desk-render.js` (the `CASE` symbol and `caseArt()`), `templates/desk.css`, and any test you add. Don't commit or deploy; Claude does that.
