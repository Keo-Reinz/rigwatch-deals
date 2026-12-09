// Receives one press of a "go to the seller" link from web/clicks.js and adds it to a daily count in Cloudflare
// Workers Analytics Engine (dataset rigwatch_clicks). Stored: page kind, item number, seller host. Nothing else:
// no IP address, no cookie, no user agent. If the CLICKS binding is missing, the press is simply not counted.
const clean = (v, n) => String(v ?? '').replace(/[^\w.-]/g, '').slice(0, n);

export async function onRequestPost({ request, env }) {
  try {
    const text = await request.text();
    if (text.length <= 300) {
      const d = JSON.parse(text);
      const item = clean(d.i, 16), page = clean(d.p, 40) || 'home', host = clean(d.h, 60);
      env.CLICKS?.writeDataPoint({ indexes: [item || page], blobs: [page, item, host], doubles: [1] });
    }
  } catch { /* a bad request is ignored */ }
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

export async function onRequest() {
  return new Response(null, { status: 405, headers: { Allow: 'POST' } });
}
