// Refresh timer: GitHub drops most scheduled runs (often 1 to 5 a day instead of about 32), so this Cloudflare
// Worker starts the "Refresh deals" workflow on its own reliable cron instead. GitHub's own schedule stays as a
// backup; this skips its turn when any refresh started in the last 30 minutes, which keeps eBay calls in budget.
// Needs the secret GH_DISPATCH_TOKEN: a fine-grained GitHub token for this repository only, with Actions: Read and write.
const API = 'https://api.github.com/repos/Keo-Reinz/rigwatch-deals/actions/workflows/refresh.yml';
const RECENT_MS = 30 * 60 * 1000;

async function gh(env, path, init = {}) {
  return fetch(API + path, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.GH_DISPATCH_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'rigwatch-refresh-timer',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
}

export async function tick(env, now = Date.now()) {
  if (!env.GH_DISPATCH_TOKEN) return 'no token set';
  const runs = await gh(env, '/runs?per_page=1');
  if (!runs.ok) return `could not list runs (${runs.status})`;
  const latest = (await runs.json()).workflow_runs?.[0];
  if (latest && now - Date.parse(latest.created_at) < RECENT_MS) return 'skipped: a refresh started recently';
  const res = await gh(env, '/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main' }) });
  return res.status === 204 ? 'started a refresh' : `start failed (${res.status})`;
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(tick(env).then(result => console.log(result)));
  },
};
