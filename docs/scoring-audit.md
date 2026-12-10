# Scoring audit (6 Dec 2026)

## How the score works today

`score = this PC's gaming performance per $1,000 ÷ the best performance per $1,000 on the site × 100` (`src/scorer.mjs`). Gaming performance comes from the graphics card, slightly reduced if the processor holds it back (`gameScore` in `src/analysis/analysis.mjs`).

## Problems found

1. **It's relative to one listing.** The top PC always scores 100, and every other score moves when that listing sells or a new one appears. The same PC can go from 80 to 95 overnight without its price changing. Several PCs often show 100 at once.
2. **It only counts the graphics card and processor.** 16 GB vs 32 GB of memory, 512 GB vs 2 TB of storage, the power supply, warranty and Windows make no difference to the score. Those are exactly the things people compare.
3. **It ignores what similar PCs cost.** We show "−$537 vs typical" next to the score, but the score doesn't use it, so the two can disagree.
4. **It can't be explained in one plain sentence** beyond "speed per dollar compared with the best PC", which doesn't tell a buyer whether to buy.
5. **"Typical price" is skewed.** With the wider search (6 Dec), office and workstation towers (HP Z, Dell Pro, Alienware with 20 TB drives) now sit in the same groups as gaming PCs. The "typical RTX 5060 PC" came out at $3,338, while gaming RTX 5060 PCs sell for about $1,900–$2,900. The same model listed in eight storage variants also counts eight times.
6. **Mini PCs with laptop graphics** (HX processors, NUC, ZBOX) were scored as if they had the desktop card. **Fixed (commit 036):** they're now left out.

## Proposal: the Rigwatch Score (0–100, fixed scale)

One number, four parts, each answering a plain question. Every part uses **fixed anchors**, so a PC's score only changes when its own price or the market changes:

| Part | Weight | Question | Anchors (first pass) |
| --- | --- | --- | --- |
| Price vs market | 40 | Is it cheaper than similar PCs right now? | 30% under the typical price for its graphics card = 100; 25% over = 0. Needs 4+ similar PCs, otherwise the weight moves to the other parts. |
| Performance per dollar | 30 | How much gaming speed per $1,000? | 22 = 100, 8 = 0 (today's range is about 4 to 20) |
| Parts value | 20 | How does the price compare with buying the parts? | 5% under parts cost = 100; 90% over = 0 |
| Build quality | 10 | Any weak spots? | No weak spots 90, one 60, two or more 30, unknown 50 |

Bands: **90+ Excellent buy · 75–89 Good deal · 60–74 Fair · under 60 Skip it**, always with one sentence of why.

### What the prototype showed on live data (200 PCs)

- The top of the list stays sensible: cheap RTX 5060/5060 Ti/5050 towers from Lenovo, HP OMEN and the established builders, and good RTX 5070 buys around $3,150–$3,300.
- The bottom correctly lands on overpriced office and workstation towers.
- **But calibration is needed:** with these anchors only 15 PCs reach "Good", 28 are "Fair" and 157 are "Skip". Part of that is real (eBay AU prices are high this year, and memory prices are up), but much of it is the skewed "typical" prices (problem 5).

## Next steps (in order)

1. **Clean the comparison groups:** keep office and workstation towers (HP Z/Pro, Dell Pro/Precision, Lenovo ThinkStation) out of the gaming groups (show them separately or not at all), and count each model once across storage variants. Then recompute "typical".
2. **Recalibrate the anchors** against the cleaned data, so that roughly the top 10% are Excellent, the top 30% Good or better, and Skip means genuinely poor value.
3. **Count memory and storage** in performance per dollar, via the parts value: a PC with 32 GB and 2 TB is worth more than one with 16 GB and 512 GB.
4. Ship it with the v4 design, alongside the "How we score" explainer, and keep the old number internally for one week to compare.

## Done (6 Dec 2026, later)

- **Parts value now uses stated parts only:** the estimate is included only when graphics, processor, memory and storage are stated and at least 60% of the estimated parts value comes from seller-stated components; the score is scaled by that stated share.

- **Comparison groups cleaned (commit 039):** business workstations (HP Z, Pro Tower, Altos and similar; 147 listings) and every NUC/mini PC with laptop graphics (81) are left out. "Typical price" now uses PCs listed right now, with each model counted once at its cheapest price, and fills thin groups from 30 days of history (one price per listing). The live list went from 188 to 164 genuine gaming PCs.
- **Rigwatch Score built (commit 040, `src/analysis/rig-score.mjs`):** the four parts and bands above, with anchors calibrated on the 164 clean PCs:
  - price vs similar PCs: 45% over = 0, 22% under = 100
  - speed per $1,000: 5 = 0, 16.5 = 100
  - price vs parts: 125% over = 0, 30% over = 100
  - build: none 90, one weak spot 60, two or more 30, unknown 50
  - Result on live data: 13 Excellent, 29 Good, 29 Fair, 93 Skip. Seven of the old top ten stay in the new top ten.
- It's included in `desk.json` as `rs: [score, band, market, speed, parts, build, reason]`. The visible score stays the old one until the redesign switches to it, together with the "How we score" explainer.
- Note: eBay prebuilts cost a median 66% more than their parts. That's why "price vs parts" uses a market-relative scale instead of "under parts cost = 100".

## Recalibration (11 Dec 2026)

Three of the four parts reached full marks too early, so the top of the list was crowded with near-identical scores:
speed per dollar was full at 16.5 per $1,000 (36 of 195 PCs, 18%, were capped), and price against parts and against
similar PCs also capped at ordinary deals. A PC with 31.5 speed per $1,000 and $727 under its parts scored below one with
20.6 and $460 over, because only "cheap for its own graphics card" still separated them.

Changes (`src/analysis/rig-score.mjs`):

| Part | Weight (was) | Full marks at (was) | Zero at (was) |
| --- | --- | --- | --- |
| Price vs similar PCs | 30 (40) | 40% under typical (22%) | 45% over (same) |
| Speed per dollar | 35 (30) | 24 per $1,000 (16.5) | 6 (5) |
| Price vs parts | 25 (20) | 15% under parts cost (30% over) | 100% over (125% over) |
| Build quality | 10 | unchanged | unchanged |

The weighted total then goes through a fixed conversion: a raw 68 becomes 90 (the top ~10%), lower values scale linearly
to 0, higher ones to 100. Bands (90 Excellent, 75 Good, 60 Fair) and the Telegram threshold of 90 keep their meaning.
On 195 live PCs: Excellent 28 to 21, 95+ from 8 to 5, and the top ten spread from 98–94 with many ties to 98–92 with
the fastest-for-the-money PCs that cost less than their parts moving up (an RX 9070 XT PC at $2,299 went from 93 to 97;
an HP OMEN $1,014 over its parts went from 95 out of the top ten).
