// Counts presses of "go to the seller" links, per listing per day, so we know which pages help people buy.
// It sends only three things: the kind of page (e.g. "deal", "gpu"), the listing ID, and the seller's
// website name. No cookies, no IDs, nothing about the visitor. The privacy page describes exactly this.
const SELLER = /(^|\.)ebay\.com(\.au)?$/;
function count(e) {
  const a = e.target.closest?.('a[href]');
  if (!a) return;
  let u;
  try { u = new URL(a.href); } catch { return; }
  if (u.origin === location.origin || !/^https?:$/.test(u.protocol)) return;
  const onEbay = SELLER.test(u.hostname);
  if (!onEbay && !a.matches('[data-seller-out], [rel~="sponsored"]')) return;
  const item = onEbay ? (u.pathname.match(/\/itm\/(?:[^/]+\/)?(\d{9,15})/) || [])[1] || '' : a.dataset.sellerOut || '';
  const page = (location.pathname.split('/')[1] || 'home').slice(0, 40);
  const body = JSON.stringify({ p: page, i: item, h: u.hostname.replace(/^www\./, '').slice(0, 60) });
  try { navigator.sendBeacon('/api/click', new Blob([body], { type: 'text/plain' })); } catch { /* counting is optional */ }
}
document.addEventListener('click', e => { if (e.button == null || e.button === 0) count(e); }, true);
document.addEventListener('auxclick', e => { if (e.button === 1) count(e); }, true);
