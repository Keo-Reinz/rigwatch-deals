# Rigwatch Deals v4: three design directions (mockups)

The owner's verdict on v3: the features work, but it looks like "another AI-built website". v4 must feel premium, modern and professional, like a site you'd *want* to visit, with genuinely excellent motion. Build three **different** mockups so the owner can choose.

## What makes v3 look AI-made (avoid all of these in every direction)

- Neon green on near-black, glowing radial "radar" charts, glassmorphism panels, soft coloured glows behind everything.
- Tiny uppercase mono "eyebrow" labels on every block ("● LIVE DEALS · EBAY AUSTRALIA", "DEAL RADAR", "VALUE LEADERBOARD").
- Lots of equal-weight boxes, pills and badges competing on one screen; no hierarchy, no breathing room.
- Gradient progress bars, dot meters and ring scores repeated on every card.
- Generic icon sprinkles, and the same 12px rounded card used for everything.

## What premium looks like (references; study the principle, never copy the brand)

- **Linear, Vercel, Raycast:** restraint. One accent colour, big confident type, and a lot of empty space. Motion is quick and physical (spring easing, 150–400 ms) and never decorative.
- **Teenage Engineering, Nothing, Analogue:** hardware as an object. Precise grid, hairline rules, numerals treated as design, product photos on calm neutral grounds.
- **Apple product pages, Framework:** big product imagery, scroll-linked reveals, and one idea per screen.
- **Bloomberg, Robinhood, Kraken Pro:** data as the hero. Clean charts, tabular numbers, live values that tick, a sense of a "market".
- **Stripe docs and editorial sites:** type does the work. Strong serif or grotesk headline, comfortable reading measure.
- 2026 consensus: one signature move per design, purposeful motion, honouring `prefers-reduced-motion`, and grain or texture instead of glow to feel human.

## Shared requirements (all three)

- One self-contained file each: `docs/design/v4-a-instrument.html`, `docs/design/v4-b-showroom.html`, `docs/design/v4-c-market.html`. Load real sample data with `<script src="v4-data.js">` (`window.RW_DEALS`, the same compact records as `dist/desk.json`; field meanings are in `src/desk-data.mjs` `compactDeals`). Photos come from `i.ebayimg.com`. Use no other network requests and no web fonts from CDNs: use system stacks, or a local font only if it's already in the repo.
- Each mockup is a working prototype, not a picture. It shows:
  1. **Home**: hero with the one-line promise ("Every new gaming PC on eBay Australia, scored on what you actually get for the money"), a short honest stat line (PCs tracked, last checked), the **best deal right now**, then the deal list with sort and a compact filter (budget, graphics card). Render about 24 deals from the data.
  2. **Deal detail**: opens from a card with a shared-element transition (View Transitions API where supported, a FLIP fallback otherwise). It shows the big photo, price, the **Rigwatch Score with its breakdown** (below), parts list, game frame rates, price history line and a "View on eBay" button (`rel="sponsored nofollow noopener"`, keep the affiliate disclosure line).
  3. **"How we score" explainer**: a short section or modal that makes the score understandable at a glance, using the proposal below.
- eBay photos are messy (busy seller graphics, mixed backgrounds). Each direction must present them so the page still looks premium, for example a consistent neutral frame, `object-fit: contain` on a soft ground, subtle inner shadow, or a uniform aspect ratio. Include the existing "no photo" treatment for missing images.
- Motion, the headline ask. Make it **insanely smooth but purposeful**:
  - Staggered entrance of the list.
  - Numbers that count up once.
  - Hover states with depth: tilt, lift or image zoom inside a fixed frame.
  - Score ring or bar drawing in.
  - Smooth sort and filter re-ordering (FLIP).
  - The card-to-detail transition.
  - Scroll-linked reveals.
  - 60 fps (transform/opacity only), and everything off under `prefers-reduced-motion`.
- Responsive: perfect at 1440 and 375 px. Light and dark where the direction calls for it (each direction picks its primary theme).
- Plain English everywhere. Australian dollars. No emoji, no stock illustrations, no AI-art.
- Accessible: real buttons and links, visible focus, contrast AA.

## Score proposal to visualise (the "Rigwatch Score", 0–100)

Show it as one number plus four plain parts. It doesn't have to be computed exactly in the mockup: approximate from the data (`sc`, `vpk`, `p` vs `med`, `p` vs `diy`, `qs`) and label it "preview".

| Part | Weight | Plain question it answers |
| --- | --- | --- |
| Price vs market | 40 | Is it cheaper than similar PCs (same graphics card) right now? |
| Performance per dollar | 30 | How much gaming speed do you get per $1,000? |
| Parts value | 20 | How does the price compare with buying the parts yourself? |
| Build quality | 10 | Power supply, memory, storage, warranty: any weak spots? |

Bands: **90+ Excellent buy · 75–89 Good deal · 60–74 Fair · under 60 Skip it**. Always show a one-sentence reason ("$580 under similar RTX 5060 PCs, and strong speed for the money").

## The three directions

### A. Instrument (precision hardware)
- **Feel:** a beautifully engineered measuring instrument.
- **Colours:** warm off-black (#0F0F0E) or optional warm paper light theme. One signal accent (instrument orange #FF5B1F or a precise lime, pick one). Hairline 1px rules and a strict 12-column grid.
- **Type:** big tight grotesk headlines (system stack, heavy weight, tight tracking). Tabular mono numerals as a design element: prices and scores large and set like a readout.
- **Signature move:** the score as a **calibrated gauge or ruler** with tick marks that sweep into place; the spec list reads like an engraved label plate.
- **Motion:** precise, mechanical. Ticks snap, numbers roll like an odometer, lines draw.
- **Cards:** spec-sheet style. Photo on a uniform studio-grey panel, specs in a tidy ruled table.

### B. Showroom (premium retail)
- **Feel:** a high-end store or gallery. Light-first (soft warm white #F6F5F2, ink #111), with an elegant dark mode.
- **Layout:** huge photography, generous whitespace, few elements per screen.
- **Type:** an editorial serif display for headlines (system serif stack: "Iowan Old Style", "Charter", Georgia) paired with a clean sans for UI.
- **Signature move:** **the best deal as a full-bleed "hero product"** with its photo floating on a soft shadow. Scroll-linked: the hero photo scales and settles as you scroll, and specs fade in beside it.
- **Motion:** soft, luxurious springs, image zoom inside frames, a seamless card-to-detail morph.
- **Cards:** big image tiles, price and score understated below, like product tiles in a premium store.

### C. Market (the stock market for PCs)
- **Feel:** a refined trading terminal. Dark slate (#0B0D10) with crisp white type; green/red used **only** for price movement.
- **Signature move:** **GPU price indexes**: "RTX 5070 index $4,120 ▼2.1% this week", each with a sparkline, like stock tickers. Each PC shows its price line and where it sits in its market (a small distribution strip: cheapest to dearest, with a marker).
- **Layout:** dense but calm. A table/list view as the main deal list (sortable columns with animated re-order), with a card view toggle.
- **Motion:** live-feeling: numbers tick, charts draw left to right, row highlights glide, the index ticker scrolls slowly.
- **Type:** neutral grotesk, tabular numbers everywhere.

## Done means

- Three files that open directly in a browser from `docs/design/` (with `v4-data.js` next to them), each clearly different and each meeting the shared requirements.
- Screenshots at 1440 and 375 px saved to `.codex-run/rigwatch-deals-v4/shots/` if a headless browser works. If it doesn't, say so.
- Touch nothing outside `docs/design/` and the `.codex-run` folder. Don't commit.
