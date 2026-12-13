import { hasListingPhoto } from './desk-render.js';
// Section 3 on the home page: the value leaderboard and the market pulse. Shared by the build (first paint) and the
// browser, which redraws both boards when lower-rated sellers are switched on or their sliders move.
import { offerPrice, esc, money, gpuColour } from './desk-render.js';

// Every desktop graphics card we know, newest release first (launch month, then the higher model first).
export const GPU_RELEASES = [
  ['RX 9050', '2026-01'], ['RTX 5050', '2025-07'], ['RX 9060', '2025-07'], ['RX 9060 XT', '2025-06'], ['RTX 5060', '2025-05'],
  ['RX 9070 GRE', '2025-05'], ['RTX 5060 Ti', '2025-04'], ['RX 9070 XT', '2025-03'], ['RX 9070', '2025-03'], ['RTX 5070', '2025-03'],
  ['RTX 5070 Ti', '2025-02'], ['RTX 5090', '2025-01'], ['RTX 5080', '2025-01'], ['Arc B570', '2025-01'], ['Arc B580', '2024-12'],
  ['RX 7900 GRE', '2024-02'], ['RTX 4080 Super', '2024-01'], ['RTX 4070 Ti Super', '2024-01'], ['RTX 4070 Super', '2024-01'],
  ['RX 7600 XT', '2024-01'], ['Arc A580', '2023-10'], ['RX 7800 XT', '2023-09'], ['RX 7700 XT', '2023-09'], ['RTX 4060', '2023-06'],
  ['RTX 4060 Ti', '2023-05'], ['RX 7600', '2023-05'], ['RTX 4070', '2023-04'], ['RTX 4070 Ti', '2023-01'], ['RX 7900 XTX', '2022-12'],
  ['RX 7900 XT', '2022-12'], ['RTX 4080', '2022-11'], ['RTX 4090', '2022-10'], ['Arc A770', '2022-10'], ['Arc A750', '2022-10'],
  ['Arc A380', '2022-06'], ['RX 6950 XT', '2022-05'], ['RX 6750 XT', '2022-05'], ['RX 6650 XT', '2022-05'], ['RTX 3090 Ti', '2022-03'],
  ['RTX 3050', '2022-01'], ['RX 6500 XT', '2022-01'], ['RX 6600', '2021-10'], ['RX 6600 XT', '2021-08'], ['RTX 3080 Ti', '2021-06'],
  ['RTX 3070 Ti', '2021-06'], ['RX 6700 XT', '2021-03'], ['RTX 3060', '2021-02'], ['RTX 3060 Ti', '2020-12'], ['RX 6900 XT', '2020-12'],
  ['RX 6800 XT', '2020-11'], ['RX 6800', '2020-11'], ['RTX 3070', '2020-10'], ['RTX 3090', '2020-09'], ['RTX 3080', '2020-09'],
  ['RX 5600 XT', '2020-01'], ['RX 5500 XT', '2019-12'], ['GTX 1650 Super', '2019-11'], ['GTX 1660 Super', '2019-10'],
  ['RTX 2080 Super', '2019-07'], ['RTX 2070 Super', '2019-07'], ['RTX 2060 Super', '2019-07'], ['RX 5700 XT', '2019-07'], ['RX 5700', '2019-07'],
  ['GTX 1650', '2019-04'], ['GTX 1660', '2019-03'], ['GTX 1660 Ti', '2019-02'], ['RTX 2060', '2019-01'], ['RX 590', '2018-11'],
  ['RTX 2070', '2018-10'], ['RTX 2080 Ti', '2018-09'], ['RTX 2080', '2018-09'], ['GTX 1070 Ti', '2017-11'], ['RX 580', '2017-04'],
  ['RX 570', '2017-04'], ['GTX 1080 Ti', '2017-03'], ['GTX 1050 Ti', '2016-10'], ['GTX 1060', '2016-07'], ['GTX 1070', '2016-06'], ['GTX 1080', '2016-05']
];

const score = d => d.rs?.[0] ?? d.sc ?? 0;
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
export const LEADERBOARD_SIZE = 20;

export function leaderboard(deals) {
  const list = deals.filter(d => !d.lr && score(d) >= 75 && d.vpk).sort((a, b) => b.vpk - a.vpk).slice(0, LEADERBOARD_SIZE);
  if (!list.length) return '<p class="sub">No PCs score highly enough to rank right now.</p>';
  const max = list[0].vpk || 1;
  return list.map((d, i) => `<div class="lb-row${d.lr ? ' is-lowrated' : ''}" data-open="${esc(d.slug)}" style="--c:${gpuColour(d.g)}">
    <span class="lb-rank">${String(i + 1).padStart(2, '0')}</span>
    <span class="lb-ph">${hasListingPhoto(d) ? `<img src="${esc(d.img)}" alt="${esc(d.t)}" width="46" height="38" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<img src="/assets/no-photo-${d.sec === 'laptop' ? 'laptop' : 'desktop'}-sm.webp" alt="" width="46" height="38" loading="lazy" decoding="async">`}</span>
    <div class="lb-t"><p>${esc(d.t)}</p><div class="lb-bar"><i style="--w:${(d.vpk / max * 100).toFixed(1)}%;--dl:${(Math.min(i, 8) * .08).toFixed(2)}s"></i></div></div>
    <div class="lb-v"><b>${(+d.vpk).toFixed(1)}</b><span>${d.lr ? '<em class="lb-lr">Lower-rated</em> · ' : ''}${offerPrice(d)} · <span class="gpu-tag" style="--c:${gpuColour(d.g)}">${esc(d.g.replace(/^RTX /, ''))}</span></span></div>
  </div>`).join('');
}

// Every graphics card in release order, newest first. Cards with no listings keep their row so the list doesn't jump.
// The bar covers the middle 80% of prices so one odd listing can't stretch it.
export function marketPulse(deals) {
  const all = new Map();
  for (const d of deals) { if (d.lr) continue; if (!all.has(d.g)) all.set(d.g, []); all.get(d.g).push(d); }
  const q = (ps, p) => ps[Math.min(ps.length - 1, Math.max(0, Math.round((ps.length - 1) * p)))];
  const known = new Set(GPU_RELEASES.map(([g]) => g));
  const names = [...GPU_RELEASES.map(([g]) => g), ...[...all.keys()].filter(g => !known.has(g) && !/not stated/i.test(g))];
  const groups = names.map(g => {
    const xs = all.get(g) || [], ps = xs.map(d => d.p).sort((x, y) => x - y);
    return ps.length ? { g, lo: ps[0], p10: q(ps, .1), p90: q(ps, .9), med: median(ps), n: ps.length, c: gpuColour(g) } : { g, n: 0, c: gpuColour(g) };
  });
  const listed = groups.filter(g => g.n);
  if (!listed.length) return '<p class="sub">No graphics card prices to show right now.</p>';
  const step = 500;
  const lo = Math.floor(Math.min(...listed.map(g => g.lo)) / step) * step;
  const hi = Math.ceil(Math.max(...listed.map(g => g.p90)) / step) * step;
  const pos = v => hi === lo ? 50 : Math.min(100, Math.max(0, (v - lo) / (hi - lo) * 100));
  const ticks = [0, 1, 2, 3, 4].map(i => lo + (hi - lo) * i / 4);
  const k = v => v >= 1000 ? `$${(v / 1000).toFixed(v % 1000 ? 1 : 0)}k` : money(v);
  const rows = groups.map(g => g.n ? `<div class="mp-row" style="--c:${g.c}">
    <span class="gpu-tag" style="--c:${g.c}">${esc(g.g)}</span>
    <div class="mp-track" title="${esc(g.g)}: ${g.n === 1 ? `one PC at ${money(g.lo)}` : `most PCs ${money(g.p10)} to ${money(g.p90)}, typical ${money(g.med)}`}"><span class="mp-range" style="left:${pos(g.p10).toFixed(2)}%;width:${Math.max(1.5, pos(g.p90) - pos(g.p10)).toFixed(2)}%"></span><span class="mp-med" style="left:${pos(g.med).toFixed(2)}%"></span><span class="mp-low" style="left:${pos(g.lo).toFixed(2)}%"></span></div>
    <div class="mp-v"><b>${money(g.lo)}</b>${g.n} PC${g.n === 1 ? '' : 's'} · typical ${k(g.med)}</div>
  </div>` : `<div class="mp-row is-empty" style="--c:${g.c}">
    <span class="gpu-tag" style="--c:${g.c}">${esc(g.g)}</span>
    <div class="mp-track" title="${esc(g.g)}: no PCs listed right now"></div>
    <div class="mp-v"><b>–</b>no listings</div>
  </div>`).join('');
  return `<div class="mp-scroll">${rows}</div><div class="mp-row mp-axis" aria-hidden="true"><span></span><div class="mp-ticks">${ticks.map(t => `<span style="left:${pos(t)}%">${k(t)}</span>`).join('')}</div><span></span></div>`;
}
