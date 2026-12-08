// Listing history: loads the week's events once, then filters, searches and pages them in the browser.
import { historyRow } from './history-render.js';

const list = document.getElementById('hxList'), more = document.getElementById('hxMore'), empty = document.getElementById('hxEmpty');
const query = document.getElementById('hxQuery'), buttons = [...document.querySelectorAll('[data-hx-filter]')];
const PAGE = 60;
let data = null, type = '', limit = PAGE;
const load = () => data ? Promise.resolve(data) : fetch('/history-events.json').then(r => r.json()).then(d => (data = d));

function render() {
  if (!data) return;
  const words = (query.value || '').toLowerCase().split(/\s+/).filter(Boolean);
  const rows = data.events.filter(e => (!type || e[0] === type) && words.every(w => `${e[3]} ${e[4]}`.toLowerCase().includes(w)));
  list.innerHTML = rows.slice(0, limit).map(e => historyRow(e, data.live[e[2]] || '')).join('');
  empty.hidden = rows.length > 0;
  more.hidden = rows.length <= limit;
}
for (const b of buttons) b.addEventListener('click', () => {
  type = b.dataset.hxFilter; limit = PAGE;
  for (const x of buttons) x.setAttribute('aria-pressed', String(x === b));
  load().then(render);
});
query?.addEventListener('input', () => { limit = PAGE; load().then(render); });
more?.addEventListener('click', () => { limit += PAGE; load().then(render); });
