# Requirements checks

## Games ("Will it run?", live from 6 Dec 2026, 29 games from 7 Dec)

- Data: `web/game-reqs.js`. It holds 29 games with each game's official minimum and recommended specs, copied from the store or publisher page linked in `src`. It's shared by the build and the browser.
- Each tier stores the official part names (shortened) and Rigwatch speed scores on the `parts-data.mjs` scale. Parts that aren't in `parts-data.mjs` (GTX 10 series, RTX 20 series, older Intel and Ryzen) use Rigwatch estimates on the same scale.
- When a game names several parts, the tier score is the lower one. Intel Arc options are ignored because publishers rate them low.
- `gameCheck` returns one of four verdicts: well above recommended (graphics 1.8× or more), meets recommended, meets minimum, or below minimum. Graphics and processor get a 5% tolerance. A processor or memory amount the listing doesn't state is skipped and called out on the page.
- **To add or refresh a game:** read the official page, update the text and scores, bump `GAME_REQS_CHECKED`, then run `node --test test/game-reqs.test.mjs`.
- Checked by hand on 7 Dec 2026 in the browser: Monster Hunter Wilds (matches Steam; added i3-12100 and Capcom's fps note), Fortnite (Epic help; "recommended" here is Epic's Epic-quality spec), Valorant (Riot support; 30 fps minimum and 144 fps high-end), Minecraft (Java Edition table on the minecraft.net store page) and Roblox (minimum only).
- Data sources ruled out:
  - RAWG (its terms)
  - Steam appdetails (undocumented; the Subscriber Agreement says non-commercial)
  - PCGamingWiki (CC BY-NC-SA)

## Running AI models (live from 7 Dec 2026)

- Data: `web/ai-reqs.js`, shown as "Running AI models" in every PC's breakdown, under "Will it run?".
- Six jobs: chat with small (8B), mid (12–14B), large (27–32B) and 70B models at 4-bit, plus SDXL and FLUX.1 (FP8) image generation.
- Chat sizes are Ollama's 4-bit downloads (ollama.com/library, read 7 Dec 2026) plus about 1.5 GB for the chat itself. Image needs are the usual working minimums in ComfyUI.
- Verdicts: "Runs fast" (fits in graphics memory), "Runs slowly" (chat only: fits across graphics and system memory, keeping 6 GB for Windows), "Not enough memory", or "Not known" when the listing doesn't state the card's memory.
- Non-NVIDIA cards get a note that image tools need extra setup.
- Home page: "Graphics memory" filter (12, 16, 24 GB+; `?vram=16`). Page: `/pcs-for-ai-models/` (`src/ai-pages.mjs`), PCs grouped by graphics memory with a jobs table and FAQ.
- Naming: always say what it does ("running AI models", "16 GB graphics memory"), never a bare "AI" label.
