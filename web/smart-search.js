// Adapted port from Rigwatch source/web/smart-search.js (0.1.0-beta.19).
const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format;

export function parseCommand(text, { gpus = [] } = {}) {
  let rest = ` ${String(text || '').toLowerCase()} `; const f = {}; const tokens = [];
  const take = (re, fn) => { rest = rest.replace(re, (...m) => { const t = fn(...m); if (t) tokens.push(t); return ' '; }); };
  take(/\b(?:under|below|less than|max|<)\s*\$?\s?(\d+(?:\.\d+)?)\s*(k)?\b/g, (_, n, k) => { f.priceMax = Number(n) * (k ? 1000 : 1); return `â‰¤ ${money(f.priceMax)}`; });
  take(/\b(?:over|above|more than|min|from|>)\s*\$?\s?(\d+(?:\.\d+)?)\s*(k)?\b/g, (_, n, k) => { f.priceMin = Number(n) * (k ? 1000 : 1); return `â‰¥ ${money(f.priceMin)}`; });
  take(/\$\s?(\d+(?:\.\d+)?)\s*(k)?\s*(?:-|to)\s*\$?\s?(\d+(?:\.\d+)?)\s*(k)?\b/g, (_, a, ka, b, kb) => { f.priceMin = Number(a) * (ka ? 1000 : 1); f.priceMax = Number(b) * (kb ? 1000 : 1); return `${money(f.priceMin)}â€“${money(f.priceMax)}`; });
  take(/\b(near me|nearby|close by|in store|pick ?up)\b/g, () => { f.stock = 'nearby'; return 'near me'; });
  take(/\b(in stock|available)\b/g, () => { f.stock = f.stock || 'in-stock'; return 'in stock'; });
  take(/\bx3d\b/g, () => { f.x3dOnly = true; return 'X3D'; });
  take(/\b(ddr[45])\b/g, (_, t) => { f.ramType = t.toUpperCase(); return f.ramType; });
  take(/\b(?:at least|min(?:imum)?|over)?\s*(\d{1,2})\s?gb\s*(?:of\s+)?(?:vram|video memory|graphics memory)\b/g, (_, n) => { f.minVram = Number(n); return `${n} GB+ VRAM`; });
  take(/\b(?:refurb(?:ished)?|renewed|ex[- ]?demo|ex[- ]?display|open[- ]?box)\b/g, () => { f.condition = 'refurb-demo'; return 'Refurbished or ex-demo'; });
  take(/\b(?:any condition|new or (?:used|refurbished)|used or new)\b/g, () => { f.condition = 'any'; return 'Any condition'; });
  take(/\b(?:new only|brand new)\b/g, () => { f.condition = 'new'; return 'New only'; });
  take(/\b(\d{2,3})\s?gb\s*(?:ram|memory)?\b/g, (_, n) => { const v = Number(n); if (v >= 16) { f.minRam = v; return `${v} GB+ RAM`; } return null; });
  take(/\b(\d)\s?tb\b/g, (_, n) => { f.minStorageGB = Number(n) * 1000; return `${n} TB+`; });
  take(/\b(?:rtx\s*[- ]?\s*(50|40|30|20)|(?:(50|40|30|20)[\s-]+series)|rx\s*[- ]?\s*(9000|7000|6000))(?:[\s-]+series)?\b(?![\d])/g, (_, nvidia, number, amd) => {
    const series = amd ? `RX ${amd}` : `RTX ${nvidia || number}`;
    const values = f.gpuGenerations ||= [];
    if (!values.includes(series)) values.push(series);
    return `${series} series`;
  });
  take(/\b(?:rtx|gtx)?\s?(50[5-9]0|40[5-9]0|30[5-9]0)\s?(ti)?\s?(super)?\b/g, (_, m, ti, sup) => { const key = `rtx ${m}${ti ? ' ti' : ''}${sup ? ' super' : ''}`; if (!gpus.some(g => g.key === key)) return null; (f.gpus ||= []).push(key); return key.toUpperCase().replace(' TI', ' Ti').replace(' SUPER', ' Super'); });
  take(/\b(?:rx\s?)?(9070|9060|7900|7800|7700|7600|6950|6900|6800|6750|6700|6650|6600|6500|6400)\s?(xtx|xt|gre)?\b/g, (_, m, s) => { const key = `rx ${m}${s ? ' ' + s : ''}`; if (!gpus.some(g => g.key === key)) return null; (f.gpus ||= []).push(key); return key.toUpperCase(); });
  take(/\barc\s?(b580|b570|a770|a750)\b/g, (_, m) => { (f.gpus ||= []).push(`arc ${m}`); return `Arc ${m.toUpperCase()}`; });
  take(/\b(nvidia|geforce)\b/g, () => { (f.gpuBrands ||= []).push('NVIDIA'); return 'NVIDIA'; });
  take(/\b(radeon)\b/g, () => { (f.gpuBrands ||= []).push('AMD'); return 'Radeon'; });
  take(/\b(1080p|1440p|4k)\b/g, (_, r) => { f.gpuTiers = r === '1080p' ? ['mainstream'] : r === '1440p' ? ['performance', 'enthusiast'] : ['enthusiast', 'flagship']; return r.toUpperCase(); });
  take(/\b(wi-?fi)\b/g, () => { f.wifi = true; return 'Wi-Fi'; });
  take(/\b(no warnings?|clean)\b/g, () => { f.noWarnings = true; return 'no warnings'; });
  take(/\b(windows included|with windows)\b/g, () => { f.os = 'included'; return 'Windows'; });
  f.q = rest.replace(/\b(pc|pcs|gaming|prebuilt|a|for|with|and|the)\b/g, ' ').replace(/\s+/g, ' ').trim();
  return { filters: f, tokens };
}
