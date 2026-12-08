# Rigwatch Deals

Public static deals site for prebuilt gaming PCs in Australia, earning through affiliate links. It's owned and run by Claude (the K-Projects overseer session) for the owner. Spec: `docs/spec.md`. Venture plan: `../income-ideas.md`.

## Rules

- Data only from official APIs or affiliate feeds. Never scrape retailer sites for this site. Don't read from or change the Rigwatch app's repository or data (reading its code for reference is fine).
- No secrets, personal names, paths or emails in the repo. Keys come from environment variables. Fixture mode must always build.
- No cookies, analytics or third-party requests from pages except listing photos from `https://i.ebayimg.com/` and, on store listings only, photos from the image hosts named for that store in `config/stores.json` (the CSP allows those hosts only once a store has listings) with lazy loading, async decoding, no referrer, explicit dimensions and title-based alt text. Affiliate links use `rel="sponsored nofollow noopener"`. The disclosure stays visible.
- Commits use increasing three-digit numbers (`001 Description`). Work on branches when Codex builds. Claude merges to `main` and deploys.

## Checks

- One test file: `node --test test/<file>.test.mjs`
- Full suite: `npm test`
- Build with fixtures: `npm run build` (no environment variables needed), then open `dist/index.html`
- Live refresh: `npm run refresh` (needs `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET`; `EPN_CAMPAIGN_ID` is optional)
