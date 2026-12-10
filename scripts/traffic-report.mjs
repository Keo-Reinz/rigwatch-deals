// Traffic report from Cloudflare's own server records (no tracking scripts or cookies on the site).
// Needs CF_ANALYTICS_TOKEN (read-only: Zone Analytics, Zone Read, Account Analytics).
// --check prints only whether each query works, never the numbers, because this repository's run logs are public.
// Without --check it writes the report encrypted with config/traffic-public-key.pem to reports/traffic-<date>.enc,
// so only the owner's private key (kept outside the repository) can read it. Read it with scripts/read-traffic.mjs.
import fs from 'node:fs/promises';
import crypto from 'node:crypto';

const token = process.env.CF_ANALYTICS_TOKEN, domain = 'rigwatchdeals.com.au';
const check = process.argv.includes('--check');
const DAY = 86400000;
// Automated probes for secrets and admin pages (a static site has none); left out of the top pages.
const SCANNER = /(^|\/)\.|\.(php|env|bak|old|sql|ya?ml|ini|log)$|wp-|\/(admin|phpmyadmin|cgi-bin|vendor)\b|favicon|robots\.txt/i;
const iso = d => d.toISOString().slice(0, 10);

async function cf(path, body) {
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (path === '/graphql') { if (json.errors?.length) throw new Error(json.errors.map(e => e.message).join('; ')); return json.data; }
  if (!json.success) throw new Error((json.errors || []).map(e => e.message).join('; ') || `HTTP ${res.status}`);
  return json.result;
}

async function main() {
  if (!token) throw new Error('CF_ANALYTICS_TOKEN is not set');
  const results = {};
  const step = async (name, fn) => { try { results[name] = await fn(); console.log(`${name}: ok`); } catch (e) { results[name] = null; console.log(`${name}: failed (${e.message})`); } };
  let zoneTag = process.env.CF_ZONE_ID || '';
  await step('zone lookup', async () => { if (zoneTag) return zoneTag; const z = await cf(`/zones?name=${domain}`); zoneTag = z[0]?.id; if (!zoneTag) throw new Error('zone not found'); return 'found'; });
  if (!zoneTag) { process.exitCode = 1; return; }
  const now = new Date(), since30 = iso(new Date(now - 30 * DAY)), today = iso(now);
  await step('daily totals (30 days)', async () => (await cf('/graphql', { query: `{ viewer { zones(filter: {zoneTag: "${zoneTag}"}) { httpRequests1dGroups(limit: 31, orderBy: [date_ASC], filter: {date_geq: "${since30}", date_leq: "${today}"}) { dimensions { date } sum { requests pageViews countryMap { clientCountryName requests } } uniq { uniques } } } } }` })).viewer.zones[0].httpRequests1dGroups);
  const since1 = new Date(now - DAY).toISOString();
  await step('top pages (24 hours)', async () => (await cf('/graphql', { query: `{ viewer { zones(filter: {zoneTag: "${zoneTag}"}) { httpRequestsAdaptiveGroups(limit: 25, orderBy: [count_DESC], filter: {datetime_geq: "${since1}", edgeResponseContentTypeName: "html", requestSource: "eyeball"}) { count dimensions { clientRequestPath } } } } }` })).viewer.zones[0].httpRequestsAdaptiveGroups);
  await step('Australian page views (24 hours)', async () => (await cf('/graphql', { query: `{ viewer { zones(filter: {zoneTag: "${zoneTag}"}) { httpRequestsAdaptiveGroups(limit: 10, orderBy: [count_DESC], filter: {datetime_geq: "${since1}", edgeResponseContentTypeName: "html", requestSource: "eyeball", edgeResponseStatus: 200}) { count dimensions { clientCountryName } } } } }` })).viewer.zones[0].httpRequestsAdaptiveGroups);
  if (check) return;

  const days = results['daily totals (30 days)'] || [];
  const sum = (list, f) => list.reduce((s, d) => s + f(d), 0);
  const last7 = days.slice(-7), prev7 = days.slice(-14, -7);
  const countries = {}; for (const d of last7) for (const c of d.sum.countryMap || []) countries[c.clientCountryName] = (countries[c.clientCountryName] || 0) + c.requests;
  const lines = [`# Rigwatch Deals traffic (${today})`, '', 'From Cloudflare server records. Counts include some automated visitors (search engines and bots), so treat them as an upper bound.', '',
    '| | Last 7 days | Previous 7 days |', '|---|---|---|',
    `| Unique visitors (daily, summed) | ${sum(last7, d => d.uniq.uniques)} | ${sum(prev7, d => d.uniq.uniques)} |`,
    `| Page views | ${sum(last7, d => d.sum.pageViews)} | ${sum(prev7, d => d.sum.pageViews)} |`, '',
    '## Daily (30 days)', '', '| Date | Visitors | Page views |', '|---|---|---|', ...days.map(d => `| ${d.dimensions.date} | ${d.uniq.uniques} | ${d.sum.pageViews} |`), '',
    '## Real page views by country (last 24 hours, pages that loaded)', '', ...(results['Australian page views (24 hours)'] || []).map(r => `- ${r.dimensions.clientCountryName}: ${r.count}`), '',
    '## All requests by country (last 7 days, includes bots)', '', ...Object.entries(countries).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([c, n]) => `- ${c}: ${n}`), '',
    '## Top pages (last 24 hours, human visitors)', '', ...(results['top pages (24 hours)'] || []).filter(r => !SCANNER.test(r.dimensions.clientRequestPath)).map(r => `- ${r.dimensions.clientRequestPath}: ${r.count}`), '',
    'Where visitors come from (referring sites) is not available on Cloudflare\'s free plan; Search Console shows Google searches.', ''];
  const publicKey = await fs.readFile('config/traffic-public-key.pem', 'utf8');
  const key = crypto.randomBytes(32), iv = crypto.randomBytes(12), cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(lines.join('\n'), 'utf8'), cipher.final()]);
  const box = { v: 1, key: crypto.publicEncrypt({ key: publicKey, oaepHash: 'sha256' }, key).toString('base64'), iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') };
  await fs.mkdir('reports', { recursive: true });
  await fs.writeFile(`reports/traffic-${today}.enc`, JSON.stringify(box));
  console.log(`Wrote reports/traffic-${today}.enc (encrypted)`);
}
main().catch(e => { console.error(`Traffic report failed: ${e.message}`); process.exitCode = 1; });
