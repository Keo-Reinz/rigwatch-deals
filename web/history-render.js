// One row of the listing history, shared by the build (first rows) and the browser (the rest, filters and search).
import { esc, money } from './desk-render.js';

export const HX_LABEL = { n: 'New listing', c: 'Price decrease', d: 'Price drop', u: 'Price rise', r: 'No longer listed', b: 'Site update' };
const when = iso => new Date(iso).toLocaleString('en-AU', { timeZone: 'Australia/Sydney', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// e = [type, time, id, title, gpu, oldPrice, newPrice]; slug = this PC's deal page slug when it is still listed.
export function historyRow(e, slug = '') {
  const [type, time, , title, gpu, before, after] = e;
  const name = slug ? `<a href="/deal/${esc(slug)}/">${esc(title)}</a>` : `<span>${esc(title)}</span>`;
  const price = type === 'd' || type === 'c' || type === 'u' ? `<s>${money(before)}</s> ${money(after)} <em>${type !== 'u' ? '−' : '+'}${money(Math.abs(after - before))}</em>`
    : type === 'n' ? money(after) : type === 'r' ? `<s>${money(before)}</s>` : '';
  return `<li class="hx-row hx-${type}" data-type="${type}"><time datetime="${esc(time)}">${esc(when(time))}</time><b class="hx-tag">${HX_LABEL[type]}</b><div class="hx-title">${name}${gpu && !/not (stated|named)/i.test(gpu) ? `<small>${esc(gpu)}</small>` : ''}</div><span class="hx-price">${price}</span></li>`;
}
