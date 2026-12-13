// Weekly summary of seller-link presses counted by functions/api/click.js (Workers Analytics Engine).
// Uses the same public key and authenticated report format as the weekly traffic job.
import { writeReport } from './encrypted-report.mjs';

const account = process.env.CLOUDFLARE_ACCOUNT_ID, token = process.env.CLOUDFLARE_API_TOKEN;
const days = Math.max(1, Math.min(90, Math.trunc(Number(process.env.DAYS) || 7)));
const out = [];
const say = (...lines) => out.push(...lines);

async function sql(query) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: query,
  });
  if (!res.ok) throw new Error('QUERY_FAILED');
  const { data } = await res.json();
  if (!Array.isArray(data)) throw new Error('INVALID_RESPONSE');
  return data;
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
  await writeReport('clicks', new Date().toISOString().slice(0, 10), out.join('\n') + '\n');
  console.log('report written');
} catch {
  console.error('CLICK_REPORT_FAILED');
  process.exitCode = 1;
}
