# v6 mockup: "the live deck"

File: `docs/design/v6-deck.html` (data in `v6-data.js`: all 165 live PCs from the 6 Dec 2026 refresh, with the Rigwatch Score).

## Owner feedback on v5 it answers

| v5 problem | v6 answer |
| --- | --- |
| The 3D PC model and its motion looked bad | No fake PC. The hero is a live **deal radar**: every real PC is a blip, closer to the centre means a better deal, and a sweep lights them up and "locks" onto the strongest ones |
| Lost the app's techy charm | The Rigwatch app's own palette, mono numbers, radar, HUD corners and the flowing aurora background |
| No scrolling update bar at the top | The ticker is back: new listings, top deals, and PCs well under typical |
| Table view was the default | Cards are the default. Table is one click away |
| Cards lost their detailed specs | Full spec cards: score ring, band and top-% badges, price against typical, the score's reason, build check, graphics and processor meters, memory, storage, parts value, speed per $1,000, signs and a full breakdown |
| The deal shelf was bland and didn't fit | Replaced by "Three to beat": large pick cards with tilt, a spotlight and an animated border |

## Sections

1. Header with live status, typing search, ticker, scroll progress line and a section rail.
2. Hero: headline, live counters, and the radar. Hover a blip for a preview, click it for the breakdown, and filter by graphics card from the legend.
3. Today's picks: best overall, best under $2,000, and the most graphics power rated Good or better.
4. Speed for the money: a value leaderboard of racing bars, plus a "market pulse" showing each graphics card's price range, typical price and cheapest PC.
5. The score: a pinned scroll story. Today's top PC is scored step by step, a four-part dial fills, and each part shows its evidence (the peer price strip, speed against typical, parts against price, the build checklist).
6. Every PC: band filter with counts, budget, sort, a text filter, graphics card chips, cards or table, and "Show more" in pages of 24.
7. Breakdown drawer: photo, price, eBay link (sponsored), animated score dial, four part bars, parts list, build check and FPS estimates.

## Notes for the real build

- Libraries: GSAP, ScrollTrigger and Lenis (about 120 KB together). No three.js is needed any more.
- It respects reduced motion, and on phones the score story plays without pinning.
- Scoring issue found while building: the RTX 4060 "typical price" ($3,947) is inflated by one Dell seller's many Tower Plus variants, so cheap 4060 PCs show "$2,248 under typical". This needs fixing in `src/scorer.mjs` before the redesign ships.
