import { setTimeout as delay } from 'node:timers/promises';
import { allowedUrl } from '../store-feeds.mjs';

export const USER_AGENT = 'RigwatchDeals/1.0 (+https://rigwatchdeals.com.au/about/#stores)';

// Merge all groups for our product token, or all wildcard groups when it is absent.
export function parseRobots(text) {
  const groups = [];
  let group, sawRules = false;
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
    if (!m) continue;
    const [, key, value] = m;
    switch (key.toLowerCase()) {
      case 'user-agent':
        if (!value) break;
        if (!group || sawRules) {
          group = { agents: [], rules: [], delay: 0 };
          groups.push(group);
          sawRules = false;
        }
        group.agents.push(value.toLowerCase());
        break;
      case 'allow':
      case 'disallow':
        if (group && value) group.rules.push({ allow: key.toLowerCase() === 'allow', path: value });
        sawRules = true;
        break;
      case 'crawl-delay':
        if (group && /^\d+(?:\.\d+)?$/.test(value)) group.delay = Math.max(group.delay, Number(value));
        sawRules = true;
        break;
    }
  }
  const named = groups.filter(g => g.agents.includes('rigwatchdeals'));
  const selected = named.length ? named : groups.filter(g => g.agents.includes('*'));
  return { rules: selected.flatMap(g => g.rules), delay: Math.max(0, ...selected.map(g => g.delay)) };
}

// Compare percent-encoded octets, decoding unreserved ASCII per RFC 9309.
const robotsPath = value => encodeURI(value).replace(/%25(?=[a-f\d]{2})/gi, '%').replace(/%([a-f\d]{2})/gi, (_, hex) => {
  const char = String.fromCharCode(parseInt(hex, 16));
  return /[A-Za-z0-9._~-]/.test(char) ? char : '%' + hex.toUpperCase();
});

export function robotsAllows(robots, path) {
  let best;
  for (const rule of robots.rules) {
    const anchor = rule.path.endsWith('$');
    const pattern = robotsPath(anchor ? rule.path.slice(0, -1) : rule.path);
    const escaped = pattern.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
    if (!new RegExp('^' + escaped + (anchor ? '$' : '')).test(robotsPath(path))) continue;
    const length = pattern.replace(/\*/g, '').replace(/%[a-f\d]{2}/gi, '_').length;
    if (!best || length > best.length || (length === best.length && rule.allow)) best = { length, allow: rule.allow };
  }
  return best?.allow ?? true;
}

export class StoreReadError extends Error {
  constructor(kind, message, retryAt) {
    super(message);
    this.kind = kind;
    this.retryAt = retryAt;
  }
}

const challenge = html => /<title[^>]*>\s*(?:just a moment|attention required|access denied|request blocked|security check|robot check|bot verification|captcha|verify (?:that )?you are human|pardon our interruption)|\/cdn-cgi\/challenge-platform|cf-chl-|captcha-delivery\.com|id=["'](?:px-captcha|challenge-form|captcha-form|bot-check)["']|(?:enable javascript and cookies|verify (?:that )?you are (?:a )?human) to continue/i.test(html);
const redirect = status => [301, 302, 303, 307, 308].includes(status);
const retryAfter = (value, now) => {
  const time = /^\d+$/.test(value) ? now + Number(value) * 1000 : Date.parse(value);
  return Number.isFinite(time) && time > now ? time : now + 30 * 60 * 1000;
};

// The scanner reads sequentially. A fetcher is shared for one run, so robots and spacing
// also apply when categories, product pages or permitted redirects share a host.
export function politeStoreReader({ fetchImpl = fetch, now = Date.now, sleep = delay, deadline = now() + 600_000 } = {}) {
  const hosts = new Map();
  const hostFor = url => {
    if (!hosts.has(url.host)) hosts.set(url.host, { last: -Infinity, spacing: 0 });
    return hosts.get(url.host);
  };

  async function request(url, store, robots = false) {
    const host = hostFor(url);
    if (host.stopped) throw host.stopped;
    host.spacing = Math.max(host.spacing, store.shopify ? 75_000 : 8_000);
    const wait = Math.max(0, host.last + host.spacing - now());
    if (now() + wait >= deadline) throw new StoreReadError('budget', 'Run reached its time budget');
    if (wait) await sleep(wait);
    const remaining = deadline - now();
    if (remaining <= 0) throw new StoreReadError('budget', 'Run reached its time budget');
    host.last = now();
    let response, body;
    try {
      response = await fetchImpl(url.href, {
        redirect: 'manual',
        headers: { 'user-agent': USER_AGENT, accept: robots ? 'text/plain,*/*;q=0.5' : 'text/html,application/xhtml+xml' },
        signal: AbortSignal.timeout(Math.min(25_000, remaining)),
      });
      if (!redirect(response.status)) {
        const limit = robots ? 512 * 1024 : 10 * 1024 * 1024;
        let bytes = 0;
        const chunks = [];
        for await (const chunk of response.body || []) {
          bytes += chunk.length;
          if (bytes > limit) throw new StoreReadError('size', 'Store response exceeded the size limit');
          chunks.push(chunk);
        }
        body = Buffer.concat(chunks).toString('utf8');
      }
    } catch (error) {
      if (response && [401, 403, 429, 503].includes(response.status)) body = '';
      else if (error instanceof StoreReadError) throw error;
      else if (now() >= deadline) throw new StoreReadError('budget', 'Run reached its time budget');
      else throw new StoreReadError('network', 'Could not reach ' + url.host + ' (' + (error.cause?.code || error.name) + ')');
    }
    const limited = response.status === 429 || response.status === 503;
    const blocked = challenge(body || '') || /challenge/i.test(response.headers.get('cf-mitigated') || '') || [401, 403].includes(response.status);
    if (limited || blocked) {
      const retryAt = limited ? retryAfter(response.headers.get('retry-after'), now()) : undefined;
      host.stopped = new StoreReadError(blocked ? 'challenge' : 'rate-limited', url.host + ' stopped the read (HTTP ' + response.status + ')', retryAt);
      throw host.stopped;
    }
    if (redirect(response.status)) {
      await response.body?.cancel();
      const location = response.headers.get('location');
      let target;
      try { if (location) target = allowedUrl(new URL(location, url).href, store.linkHosts); } catch { /* invalid redirect */ }
      if (!target) throw new StoreReadError('redirect', 'Store redirected outside its allowed hosts');
      return { redirect: new URL(target) };
    }
    if ([404, 410].includes(response.status)) return { gone: true, body: '', url: url.href };
    if (!response.ok) throw new StoreReadError('http', url.host + ' returned HTTP ' + response.status);
    return { body, url: url.href };
  }

  async function robotsFor(url, store) {
    const host = hostFor(url);
    if (host.stopped) throw host.stopped;
    if (host.robots) return host.robots;
    let next = new URL('/robots.txt', url);
    const contacted = [];
    for (let n = 0; n < 6; n++) {
      contacted.push(hostFor(next));
      const result = await request(next, store, true);
      if (result.redirect) { next = result.redirect; continue; }
      if (/^\s*(?:<!doctype\s+html|<html\b)/i.test(result.body)) throw new StoreReadError('robots', 'robots.txt returned HTML');
      host.robots = parseRobots(result.body);
      for (const h of contacted) h.spacing = Math.max(h.spacing, host.robots.delay * 1000);
      return host.robots;
    }
    throw new StoreReadError('redirect', 'Too many robots.txt redirects');
  }

  return async (value, store) => {
    if (!store.enabled) throw new StoreReadError('disabled', 'Store is disabled');
    const address = allowedUrl(value, store.linkHosts);
    if (!address) throw new StoreReadError('domain', 'URL is outside the allowed store hosts');
    let url = new URL(address);
    for (let n = 0; n < 6; n++) {
      const rules = await robotsFor(url, store);
      if (!robotsAllows(rules, url.pathname + url.search)) throw new StoreReadError('robots', 'robots.txt disallows this page');
      const result = await request(url, store);
      if (!result.redirect) return result;
      url = result.redirect;
    }
    throw new StoreReadError('redirect', 'Too many store redirects');
  };
}
