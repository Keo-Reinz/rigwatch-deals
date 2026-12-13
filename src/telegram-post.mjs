// Telegram deal alerts for t.me/rigwatchdeals. Runs after each refresh is deployed.
// Built only from our own scores and pages: every post links to rigwatchdeals.com.au, never straight to eBay,
// and no listing data goes to any AI. At most 3 new-deal posts a day plus one evening "best value" post.
// When a posted PC is no longer listed, its post is edited to say so.
import fs from 'node:fs/promises';
import path from 'node:path';
import { root, siteConfig } from './util.mjs';

export const NEW_MIN_SCORE = 90, NEW_PER_DAY = 3, DAILY_HOUR = 18, KEEP_DAYS = 30;
const DAY = 86400000;
const sydney = (d, opts) => new Date(d).toLocaleString('en-AU', { timeZone: 'Australia/Sydney', ...opts });
const dayKey = d => sydney(d, { year: 'numeric', month: '2-digit', day: '2-digit' });
const hourOf = d => Number(sydney(d, { hour: 'numeric', hourCycle: 'h23' }));
const money = n => '$' + Math.round(n).toLocaleString('en-AU');
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const score = d => d.rs?.[0] ?? d.sc ?? 0;
const pageOf = (base, d) => `${base}/deal/${d.slug}/`;
const short = (t, n = 90) => t.length > n ? t.slice(0, n - 1) + '…' : t;

export function newDealText(d, base) {
  const why = d.rs?.[6] ? esc(d.rs[6]) : '';
  const specs = [d.g, d.c, d.ram, d.storage].filter(Boolean).map(esc).join(' · ');
  return [`<b>New deal: Rigwatch Score ${score(d)}/100${d.rs?.[1] ? ` (${esc(d.rs[1])})` : ''}</b>`, `${esc(short(d.t, 120))}`, `<b>${money(d.p) + (d.ship == null ? ' plus delivery' : '')}</b>${specs ? ' · ' + specs : ''}`,
    why, d.diy ? `Parts bought separately: about ${money(d.diy)}.` : '', `Full breakdown: ${pageOf(base, d)}`].filter(Boolean).join('\n');
}

export function dailyText(deals, base, now) {
  const top = deals.filter(d => !d.sec && score(d) > 0).sort((a, b) => score(b) - score(a) || a.p - b.p).slice(0, 5);
  if (!top.length) return '';
  const lines = top.map((d, i) => `${i + 1}. <b>${score(d)}/100 · ${money(d.p) + (d.ship == null ? ' plus delivery' : '')}</b> · ${esc(d.g || 'PC')}\n<a href="${pageOf(base, d)}">${esc(short(d.t, 80))}</a>`);
  return [`<b>Best-value gaming PCs right now</b> (${sydney(now, { day: 'numeric', month: 'long' })})`, ...lines, `Every PC on eBay Australia, scored every 45 minutes: ${base}/`].join('\n\n');
}

// Decide what to post, edit and remember. Pure, so it can be tested without Telegram.
export function plan(state, deals, now = new Date()) {
  const live = new Map(deals.filter(d => !d.sec).map(d => [d.id, d]));
  const today = dayKey(now), first = !state.seen;
  const seen = new Set(state.seen || []);
  const postedToday = Object.values(state.posted || {}).filter(p => p.kind === 'new' && dayKey(p.at) === today).length;
  const fresh = first ? [] : [...live.values()].filter(d => !seen.has(d.id) && score(d) >= NEW_MIN_SCORE && !state.posted?.[d.id])
    .sort((a, b) => score(b) - score(a)).slice(0, Math.max(0, NEW_PER_DAY - postedToday));
  const daily = first || (state.lastDaily !== today && hourOf(now) >= DAILY_HOUR);
  const gone = Object.entries(state.posted || {}).filter(([id, p]) => p.kind === 'new' && !p.gone && !live.has(id)).map(([id]) => id);
  return { fresh, daily, gone, seen: [...live.keys()] };
}

async function telegram(token, method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!json.ok) throw new Error(`${method}: ${json.description || res.status}`);
  return json.result;
}

export async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = siteConfig.telegramChannel;
  if (!token || !chat) { console.log('Telegram not configured; nothing posted.'); return; }
  const base = siteConfig.siteUrl.replace(/\/$/, '');
  const deals = JSON.parse(await fs.readFile(path.join(root, 'dist/desk.json'), 'utf8'));
  const stateFile = path.join(root, 'data/telegram.json');
  const state = JSON.parse(await fs.readFile(stateFile, 'utf8').catch(() => '{}'));
  const now = new Date();
  const p = plan(state, deals, now);
  state.posted ||= {};
  const send = async (text, preview) => (await telegram(token, 'sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: preview ? { url: preview, prefer_large_media: true } : { is_disabled: true } })).message_id;
  if (p.daily) {
    const text = dailyText(deals, base, now);
    if (text) { await send(text); console.log('Telegram: posted the best-value list.'); }
    state.lastDaily = dayKey(now);
  }
  for (const d of p.fresh) {
    const text = newDealText(d, base);
    const id = await send(text, pageOf(base, d));
    state.posted[d.id] = { kind: 'new', msg: id, at: now.toISOString(), text };
    console.log(`Telegram: posted new deal ${d.slug} (score ${score(d)}).`);
  }
  for (const id of p.gone) {
    const post = state.posted[id];
    try { await telegram(token, 'editMessageText', { chat_id: chat, message_id: post.msg, text: `<b>No longer listed</b> (sold or ended). The page shows the closest PCs still for sale.\n\n<s>${post.text.split('\nFull breakdown:')[0]}</s>\n${post.text.match(/Full breakdown: .*/)?.[0] || ''}`, parse_mode: 'HTML', link_preview_options: { is_disabled: true } }); }
    catch (e) { console.log(`Telegram: could not mark ${id} as gone: ${e.message}`); }
    post.gone = now.toISOString();
  }
  const cutoff = now.getTime() - KEEP_DAYS * DAY;
  for (const [id, post] of Object.entries(state.posted)) if (Date.parse(post.at) < cutoff) delete state.posted[id];
  state.seen = p.seen;
  await fs.writeFile(stateFile, JSON.stringify(state));
  console.log(`Telegram: ${p.fresh.length} new, ${p.daily ? 1 : 0} daily, ${p.gone.length} marked gone.`);
}

