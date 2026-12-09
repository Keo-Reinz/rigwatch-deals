// Weekly summary of seller-link presses counted by functions/api/click.js (Workers Analytics Engine).
// Needs CLOUDFLARE_ACCOUNT_ID and a CLOUDFLARE_API_TOKEN with "Account Analytics: Read". Prints Markdown, and
// appends it to the GitHub step summary when run in Actions. Counts only: no visitor data exists to report.
import fs from 'node:fs';

const account = process.env.CLOUDFLARE_ACCOUNT_ID, token = process.env.CLOUDFLARE_API_TOKEN;
const days = Math.max(1, Math.min(90, Number(process.env.DAYS) || 7));
const out = [];
const say = line => { out.push(line); console.log(line); };

async function sql(query) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: query,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text).data || [];
}

const since = `timestamp > NOW() - INTERVAL '${days}' DAY`;
try {
  if (!account || !token) throw new Error('CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN is not set');
  const [byDay, byPage, byItem] = await Promise.all([
    sql(`SELECT toDate(timestamp) AS day, SUM(_sample_interval) AS presses FROM rigwatch_clicks WHERE ${since} GROUP BY day ORDER BY day`),
    sql(`SELECT blob1 AS page, SUM(_sample_interval) AS presses FROM rigwatch_clicks WHERE ${since} GROUP BY page ORDER BY presses DESC LIMIT 15`),
    sql(`SELECT blob2 AS item, blob1 AS page, SUM(_sample_interval) AS presses FROM rigwatch_clicks WHERE ${since} AND blob2 != '' GROUP BY item, page ORDER BY presses DESC LIMIT 15`),
  ]);
  const total = byDay.reduce((s, r) => s + Number(r.presses || 0), 0);
  say(`## Seller-link presses, last ${days} days: ${total}`);
  say('', '| Day | Presses |', '| --- | ---: |');
  for (const r of byDay) say(`| ${r.day} | ${r.presses} |`);
  say('', '| Page kind | Presses |', '| --- | ---: |');
  for (const r of byPage) say(`| ${r.page} | ${r.presses} |`);
  say('', '| eBay item | From page | Presses |', '| --- | --- | ---: |');
  for (const r of byItem) say(`| ${r.item} | ${r.page} | ${r.presses} |`);
} catch (err) {
  say(`## Seller-link presses: not available`);
  say('', `Reason: ${err.message}`);
  if (/\b(401|403)\b|authentication|permission/i.test(err.message)) say('', 'The Cloudflare token needs the "Account Analytics: Read" permission (see Ventures/OWNER-TODO.md).');
}
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join('\n') + '\n');
