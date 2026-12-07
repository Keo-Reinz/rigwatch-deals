import fs from 'node:fs/promises';
const data = JSON.parse(await fs.readFile(new URL('../data/deals.json', import.meta.url), 'utf8').catch(() => '{"items":[],"failures":[]}'));
const checkedAt = data.refreshedAt ? new Date(data.refreshedAt) : null;
const age = checkedAt ? `${Math.max(0, Math.floor((Date.now() - checkedAt) / 3600000))} hours` : 'unknown';
const drops = (data.items || []).filter(item => item.drops).length;
const report = `# Rigwatch Deals refresh report\n\n- Deals: ${(data.items || []).length}\n- Price drops: ${drops}\n- Failures retained: ${(data.failures || []).length}\n- Data age: ${age}\n- Fixture mode: ${Boolean(data.fixtureMode)}\n`;
await fs.mkdir(new URL('../reports/', import.meta.url), { recursive: true });
await fs.writeFile(new URL('../reports/latest.md', import.meta.url), report);
console.log(report);
