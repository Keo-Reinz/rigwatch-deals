// Live notices: while a page is open, check our own /live.json every couple of minutes (never eBay). When a newer
// refresh has landed, show Windows-style notifications in the bottom-right corner: new PCs, price drops, and changes to
// the PC on this page or on the visitor's watch list. Nothing leaves the browser; the watch list stays in localStorage.
const POLL_MS = 150000, SHOW_MS = 9000, MAX_SHOWN = 3;
const get = (k, f) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? f; } catch { return f; } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const money = n => '$' + Math.round(Number(n) || 0).toLocaleString('en-AU');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const pageAt = document.querySelector('meta[name="rw-at"]')?.content || '';
let seenAt = [sessionStorage.getItem('rw-live-seen') || '', pageAt].sort().at(-1);
const pageSlug = location.pathname.match(/^\/deal\/([^/]+)\/?$/)?.[1] || null;
let stack = null;

function host() {
  if (stack) return stack;
  stack = document.createElement('section');
  stack.className = 'rw-toasts'; stack.setAttribute('aria-live', 'polite'); stack.setAttribute('aria-label', 'Notifications');
  document.body.append(stack);
  return stack;
}

// One notification: app header, optional listing photo, title, text and up to two buttons.
export function notify({ title, text = '', img = null, actions = [], tone = '', sticky = false }) {
  const el = document.createElement('div');
  el.className = `rw-toast${tone ? ' is-' + tone : ''}`; el.setAttribute('role', tone === 'warn' ? 'alert' : 'status');
  el.innerHTML = `<header><span class="brand-mark" aria-hidden="true">R</span><span>Rigwatch Deals</span><time>now</time><button type="button" class="rw-mute" title="Stop these notifications on this device">Turn off</button><button type="button" class="rw-x" aria-label="Dismiss notification">×</button></header>
<div class="rw-body">${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<div><b>${esc(title)}</b>${text ? `<p>${esc(text)}</p>` : ''}</div></div>
${actions.length ? `<footer>${actions.map((a, i) => a.href ? `<a class="rw-act${i ? '' : ' is-main'}" href="${esc(a.href)}">${esc(a.label)}</a>` : `<button type="button" class="rw-act${i ? '' : ' is-main'}" data-act="${i}">${esc(a.label)}</button>`).join('')}</footer>` : ''}`;
  const box = host();
  while (box.children.length >= MAX_SHOWN) box.firstElementChild.remove();
  box.append(el);
  requestAnimationFrame(() => el.classList.add('is-in'));
  let timer = null;
  const close = () => { clearTimeout(timer); el.classList.remove('is-in'); el.classList.add('is-out'); setTimeout(() => el.remove(), reduced ? 0 : 260); };
  const arm = () => { if (!sticky) timer = setTimeout(close, SHOW_MS); };
  el.addEventListener('mouseenter', () => clearTimeout(timer));
  el.addEventListener('mouseleave', arm);
  el.addEventListener('focusin', () => clearTimeout(timer));
  el.querySelector('.rw-x').addEventListener('click', close);
  el.querySelector('.rw-mute').addEventListener('click', () => { localStorage.setItem('rw-live-off', 'true'); box.querySelectorAll('.rw-toast').forEach(t => t.remove()); notify({ title: 'Notifications turned off', text: 'To turn them back on, clear this site\'s saved data in your browser.' }); });
  el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { actions[+b.dataset.act].run?.(); close(); }));
  arm();
  return el;
}

const reload = { label: 'Reload page', run: () => location.reload() };
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// Turn the events since the visitor last saw the page into at most a few notifications.
// Event: [type n|d|u|r, date, id, title, gpu, oldPrice, newPrice, slug, live, score, img]
export function noticesFor(events, { slug = null, watch = {} } = {}) {
  const out = [];
  const mine = events.filter(e => slug && e[7] === slug);
  for (const e of mine.slice(0, 1)) {
    if (e[0] === 'r') out.push({ tone: 'warn', sticky: true, title: 'This PC is no longer listed', text: 'It has probably sold or the seller ended it. The closest matches are still on the site.', actions: [{ label: 'Find similar PCs', href: '/pcs/#all' }] });
    else if (e[0] === 'd') out.push({ tone: 'good', title: `Price dropped to ${money(e[6])}${e[11] ? ' plus delivery' : ''}`, text: `It was ${money(e[5])}, so ${money(e[5] - e[6])} cheaper now.`, actions: [reload] });
    else if (e[0] === 'u') out.push({ title: `Price went up to ${money(e[6])}${e[11] ? ' plus delivery' : ''}`, text: `It was ${money(e[5])}.`, actions: [reload] });
  }
  const watched = events.filter(e => watch[e[2]] && e[7] !== slug && (e[0] === 'd' || e[0] === 'r'));
  for (const e of watched.slice(0, 2)) out.push(e[0] === 'd'
    ? { tone: 'good', img: e[10], title: `Watched PC dropped to ${money(e[6])}${e[11] ? ' plus delivery' : ''}`, text: `${e[3]} (was ${money(e[5])})`, actions: e[8] ? [{ label: 'View PC', href: `/deal/${e[7]}/` }] : [] }
    : { tone: 'warn', img: e[10], title: 'A watched PC is no longer listed', text: e[3], actions: [{ label: 'Watch list', href: '/watchlist/' }] });
  if (watched.length > 2) out.push({ title: `${plural(watched.length - 2, 'more change')} on your watch list`, actions: [{ label: 'Watch list', href: '/watchlist/' }] });
  const fresh = events.filter(e => e[0] === 'n' && e[8]).sort((a, b) => (b[9] || 0) - (a[9] || 0));
  const drops = events.filter(e => e[0] === 'd' && e[8] && !watch[e[2]] && e[7] !== slug);
  if (fresh.length === 1 && !drops.length) {
    const e = fresh[0];
    out.push({ img: e[10], title: 'New PC just listed', text: `${e[3]} · ${money(e[6])}${e[11] ? ' plus delivery' : ''}${e[9] ? ` · scores ${e[9]}/100` : ''}`, actions: [{ label: 'View PC', href: `/deal/${e[7]}/` }, reload] });
  } else if (fresh.length || drops.length) {
    const best = fresh[0];
    const head = [fresh.length && plural(fresh.length, 'new PC'), drops.length && plural(drops.length, 'price drop')].filter(Boolean).join(' and ');
    out.push({ img: best?.[10], title: `${head} since you opened this page`, text: best ? `Best new one: ${best[3]} · ${money(best[6])}${best[11] ? ' plus delivery' : ''}${best[9] ? ` · scores ${best[9]}/100` : ''}` : 'Prices are updated across the site.', actions: [{ label: 'See what changed', href: '/history/' }, reload] });
  }
  return out;
}

async function check() {
  if (document.visibilityState !== 'visible' || get('rw-live-off', false)) return;
  try {
    const res = await fetch(`/live.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    pruneCompare(data.ev || []);
    if (!data.at || !seenAt || data.at <= seenAt) { if (!seenAt && data.at) remember(data.at); return; }
    const events = (data.ev || []).filter(e => e[1] > seenAt);
    remember(data.at);
    for (const n of noticesFor(events, { slug: pageSlug, watch: get('rw-watch', {}) })) notify(n);
  } catch { /* offline or mid-deploy: try again next time */ }
}
// A PC that's no longer listed leaves the compare list, so the Compare count in the top bar stays right.
function pruneCompare(events) {
  const gone = new Set(events.filter(e => e[0] === 'r' && !e[8]).map(e => e[2]));
  const ids = get('rw-compare', []); if (!Array.isArray(ids) || !ids.some(id => gone.has(id))) return;
  const keep = ids.filter(id => !gone.has(id));
  try { localStorage.setItem('rw-compare', JSON.stringify(keep)); } catch {}
  const c = document.getElementById('compare-count'); if (c) c.textContent = keep.length;
}
function remember(at) { seenAt = at; try { sessionStorage.setItem('rw-live-seen', at); } catch {} }

if (!get('rw-live-off', false)) {
  setInterval(check, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  setTimeout(check, 20000);
}
