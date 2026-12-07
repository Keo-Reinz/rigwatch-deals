# Brief: v5 motion mockup ("the PC that builds itself")

The owner rejected the v4 mockups as plain, with "no personality". They want **something like the current site (dark, green, the deal desk) but modern, with real motion and personality**, inspired by motion-led sites. The references, for the principle only (never copy their branding or assets):

- **Igloo Inc (igloo.inc):** one 3D hero object in a frosted wireframe world. The page is a scroll-driven journey around that object.
- **Apple product pages:** hardware splits apart into its parts as you scroll, with big numbers counting up beside each part.
- **motionsites.ai "Virtual Store" / "Shelf" designs:** products sit on a lit shelf or wall, and hovering pulls one forward.
- **Raycast (raycast.com):** a dark, polished tool site with a glossy 3D hero and crisp app-like UI.

Build **one** single-page interactive mockup: `docs/design/v5-motion.html`.

## Tech (all local, no network)

- The libraries are already in `docs/design/vendor/`:
  - `three.module.js` (+ `three.core.js`), loaded through an import map: `"three": "./vendor/three.module.js"`, `"three/addons/": "./vendor/addons/"`.
  - `addons/RoundedBoxGeometry.js`.
  - `gsap.min.js` + `ScrollTrigger.min.js` (globals).
  - `lenis.min.js` (global `Lenis`) for smooth scrolling, synced with ScrollTrigger.
- If you need another three.js addon, copy it from the three.js release into `vendor/addons/`.
- Data: `<script src="v4-data.js">` gives `window.RW_DEALS` (compact records; field meanings are in `src/desk-data.mjs` `compactDeals`). Photos come from `i.ebayimg.com`. Make no other network requests and use no CDN fonts (system font stacks only).

## Identity: keep it Rigwatch, make it modern

- Keep the dark base and the Rigwatch green, but refined:
  - Deep graphite (#07090A to #0D1113), not pure black.
  - Green `#3BF0A0` used sparingly as the signal colour.
  - Each graphics card's own colour (as `gpuColour()` does in `web/desk-render.js`: RTX 50 green, RTX 40 blue, Radeon red, and so on) tints the RGB lighting.
- Type: big confident headlines (system "Segoe UI Variable Display" / Inter-like stack, tight tracking, 700–800 weight) and tabular numerals for prices and scores.
- **Personality comes from the 3D PC and the motion, not from more boxes.** Avoid the AI look:
  - no glassmorphism everywhere
  - no glowing blobs
  - no tiny uppercase labels on every block
  - no gradient progress bars repeated on every card

## Scenes (top to bottom, scroll-driven)

1. **Hero: the PC builds itself.**
   - A gaming PC tower, **modelled in code with three.js**: rounded-box case, tempered-glass side panel (`MeshPhysicalMaterial` with transmission or simple transparency), motherboard, graphics card with a shroud and two or three fans, CPU cooler, memory sticks, power supply, front intake fans with RGB rings.
   - On load, parts fly in and snap together in a crisp stagger (about 1.8 s total), drawn first as a thin wireframe and then filled in solid, a nod to Igloo's frosted wireframe.
   - Afterwards it idles: a slow turntable rotation and fans spinning. Dragging rotates it, and it eases back.
   - Lighting: a soft key light, a rim light, and the RGB glow in green. Keep it tasteful, with subtle bloom at most (skip post-processing if it costs too much).
   - Copy on the left:
     - Headline: "Every gaming PC on eBay Australia. Measured."
     - Sub: "We check 3,000+ listings every 6 hours and score each one on what you actually get for the money."
     - Two buttons: "See today's best deals" and "Check a listing".
     - A live line: "200 PCs tracked · checked 2 hours ago".
2. **Exploded view: what we measure.**
   - Pin the canvas while the user scrolls. The PC explodes outward like an Apple product page: GPU, CPU, memory, storage, PSU and motherboard drift apart on their own axes.
   - Each part gets a label that draws in with a thin leader line, a big counting number and a plain line. For example:
     - "Graphics card: 70% of gaming speed"
     - "Power supply: weak spots flagged"
     - "Parts value: what it would cost to build yourself"
   - Use real facts from the data where possible (e.g. "Cheapest RTX 5060 PC today: $1,899").
   - Scrolling back reassembles the PC.
3. **The shelf: today's best deals.**
   - A horizontal "lit shelf" of the top 8 deals, in the motionsites style: cards stand on a softly lit ledge with a reflection under each.
   - Hovering lifts a card forward with depth (3D tilt following the cursor) and lights the shelf under it in that card's GPU colour.
   - The shelf scrolls sideways with vertical scroll (pinned), or by drag.
   - Each card shows the real photo (contained on a neutral ground; use the existing "no photo" art from `web/desk-render.js` CASE when missing), price, "−$580 vs similar", the GPU, and the score.
4. **The score as a benchmark run.**
   - Clicking a card opens a detail sheet (shared-element morph from the card).
   - The Rigwatch Score animates like a benchmark: a dial sweeps from 0 to the score with tick marks, then the four parts fill one after another with their numbers counting up:
     - Price vs similar PCs (40)
     - Speed per dollar (30)
     - Price vs parts (20)
     - Build quality (10)
   - Then the one-line verdict appears: Excellent / Good / Fair / Skip.
   - Include price, parts list, game frame rates (`games`), "View on eBay" (`rel="sponsored nofollow noopener"`) and the affiliate disclosure line.
   - Label the score "preview".
5. **The full catalogue.**
   - A compact list of all the deals: cards in a grid, with a **Table view toggle**. The owner liked mockup C's table, so look at `docs/design/v4-c-market.html` for the market-position strip idea.
   - Filters for budget and graphics card, with FLIP-animated re-ordering.
6. **Footer** with the affiliate disclosure.

## Quality bar

- 60 fps on a mid-range laptop. Animate only transforms and opacity in the DOM. Keep the three.js scene light: low-poly rounded geometry, shared materials, `renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))`, render only while visible.
- Phones (375 px): the hero PC still shows, but smaller, with fewer effects. The exploded view becomes a simpler stacked sequence, and the shelf becomes a swipeable row.
- `prefers-reduced-motion`: no fly-in and no scroll scrubbing. Show the assembled PC still and keep everything usable.
- If WebGL is unavailable, fall back to a static SVG or CSS PC illustration.
- The whole mockup must feel **crafted and alive**, with personality, like a studio site. Spend most of the effort on the hero, the exploded view and the shelf.

## Check

- Serve `docs/design` on 127.0.0.1 and use a headless browser if one works. Screenshots at 1440 and 375 px go to the jobs folder. If no browser works (GPU errors are likely), say so. Claude will review visually.
- Touch only `docs/design/v5-motion.html`, plus extra addon files in `docs/design/vendor/addons/` if needed. Don't run git.
