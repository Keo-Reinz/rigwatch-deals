// Ported from the Rigwatch app repository/server/engine/specs.mjs, Rigwatch 0.1.0-beta.19.

// Turns messy retailer text (titles, summaries, component lists, spec tables)
// into a standard list of parts. Each field is null when the listing does not say.
import { GPUS, CPUS, CHIPSETS, PSU_BRANDS, PSU_BUDGET_BRANDS } from './parts-data.mjs';

const clean = s => String(s ?? '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/[™®]/g, '').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();

const gpuAbsence = /\b(?:BYO[\s-]*(?:GPU|graphics card)|bring your own (?:GPU|graphics card)|(?:no|without)\s+(?:(?:an?|any)\s+)?(?:discrete\s+|dedicated\s+)?(?:GPU|graphics card|video card)\b(?!\s+(?:bottlenecks?|limits?|restrictions?|upgrades?|drivers?)\b)|(?:GPU|graphics card|video card)\s+(?:is\s+)?not (?:included|provided|supplied))\b/i;
const integratedOnly = /\b(?:integrated|onboard|on-board) graphics only\b|\b(?:Radeon\s+)?(?:740M|760M|780M)\s+only\b/i;
const noDiscrete = /\b(?:no|without)\s+(?:(?:an?|any)\s+)?(?:discrete|dedicated)\s+(?:GPU|graphics card|video card)\b/i;
const gpuAdvice = /\b(?:recommend\w*|suitab(?:le|ility)\s+for|support(?:s|ed|ing)?(?:\s+up\s+to)?|compatib\w*|upgrad(?:e|able)\s+to|(?:PSU|power supply|\d{3,4}\s*w(?:atts?)?)\s+(?:required\s+)?for|optional|options?\s+(?:include|up to)|(?:choose|select)\s+(?:from|up to)|up\s+to|ready\s+for|room\s+for|pair\s+with|can\s+(?:fit|take|accept))\b|\b(?:for example|such as)\b/i;

export function isPartOption(text) {
  return /\+\s*(?:AU\s*)?\$\s*\d|\b(?:configurator|add[- ]?ons?|optional|options? (?:include|up to)|upgrad(?:e|able)\s+to|(?:gpu|graphics|cpu|ram|storage)\s+(?:upgrade|options?)|upgrades|related products|recommended products|you may also like)\b|\bcustomi[sz]e\s+(?:your|the|with|this)\b/i.test(text);
}

const amdIntegrated = { '8500G': '740M', '8600G': '760M', '8700G': '780M' };
// Mobile graphics have their own performance scale; they must never enter desktop GPU groups.
export const LAPTOP_GPUS = Object.fromEntries([
  ['RTX 5090 Laptop GPU', 115, 24], ['RTX 5080 Laptop GPU', 100, 16], ['RTX 5070 Ti Laptop GPU', 84, 12], ['RTX 5070 Laptop GPU', 74, 8], ['RTX 5060 Laptop GPU', 62, 8], ['RTX 5050 Laptop GPU', 48, 8],
  ['RTX 4090 Laptop GPU', 90, 16], ['RTX 4080 Laptop GPU', 78, 12], ['RTX 4070 Laptop GPU', 63, 8], ['RTX 4060 Laptop GPU', 51, 8], ['RTX 4050 Laptop GPU', 39, 6],
  ['RTX 3080 Laptop GPU', 67, 8], ['RTX 3070 Laptop GPU', 57, 8], ['RTX 3060 Laptop GPU', 43, 6], ['RTX 3050 Laptop GPU', 29, 4], ['RTX 2080 Laptop GPU', 48, 8], ['RTX 2070 Laptop GPU', 43, 8], ['RTX 2060 Laptop GPU', 35, 6],
  ['RX 5700M', 43, 8], ['RX 5600M', 36, 6], ['RX 7900M', 78, 16], ['RX 7800M', 65, 12], ['RX 7700S', 54, 8], ['RX 7600S', 45, 8], ['RX 6800M', 61, 12], ['RX 6700M', 51, 10], ['RX 6600M', 40, 8], ['RX 6500M', 25, 4],
  // Older and in-between chips, on the same laptop scale (estimates from published benchmark ratios).
  ['RTX 3080 Ti Laptop GPU', 73, 16], ['RTX 3070 Ti Laptop GPU', 61, 8], ['RTX 3050 Ti Laptop GPU', 32, 4], ['RTX 2080 Super Laptop GPU', 51, 8], ['RTX 2070 Super Laptop GPU', 46, 8], ['RTX 2050 Laptop GPU', 22, 4],
  ['GTX 1660 Ti Laptop GPU', 30, 6], ['GTX 1650 Ti Laptop GPU', 22, 4], ['GTX 1650 Laptop GPU', 20, 4], ['GTX 1080 Laptop GPU', 36, 8], ['GTX 1070 Laptop GPU', 30, 8], ['GTX 1060 Laptop GPU', 22, 6], ['GTX 1050 Ti Laptop GPU', 15, 4], ['GTX 1050 Laptop GPU', 12, 4],
  ['Arc A770M', 45, 16], ['Arc A730M', 38, 12], ['Arc A550M', 30, 8], ['Arc A370M', 22, 4]
].map(([name, perf, vram]) => [name, { name, perf, vram }]));
export function findLaptopGpu(text = '') {
  const t = clean(text);
  if (/\b(?:chromebook|macbook|for parts|parts only|broken|not working)\b/i.test(t)) return null;
  // Workstation chips ("RTX A2000", "RTX 2000 Ada") and built-in graphics have no entry, so they are never matched.
  let found = null;
  for (const m of t.matchAll(/\b(RTX|GTX)\s*-?\s*(\d{4})\s*(Ti|Super)?(?![A-Za-z0-9])/gi)) {
    const base = `${m[1].toUpperCase()} ${m[2]}`, suffix = m[3] ? ' ' + (m[3].toLowerCase() === 'ti' ? 'Ti' : 'Super') : '';
    found = [base + suffix, base].map(n => `${n} Laptop GPU`).find(n => LAPTOP_GPUS[n]) || null;
    if (found) break;
  }
  if (!found) { const m = t.match(/\bRX\s*-?\s*(\d{4}[MS])\b/i); if (m && LAPTOP_GPUS[`RX ${m[1].toUpperCase()}`]) found = `RX ${m[1].toUpperCase()}`; }
  if (!found) { const m = t.match(/\bArc\s*(A\d{3}M)\b/i); if (m && LAPTOP_GPUS[`Arc ${m[1].toUpperCase()}`]) found = `Arc ${m[1].toUpperCase()}`; }
  if (!found) return null;
  const gpu = LAPTOP_GPUS[found];
  if (!gpu) return null;
  return { ...gpu, key: `laptop:${found.toLowerCase()}`, brand: /^(?:RTX|GTX)/.test(found) ? 'NVIDIA' : found.startsWith('Arc') ? 'Intel' : 'AMD', mobile: true };
}
function integratedGpu(line, allowGeneric = false) {
  const s = clean(line);
  if (isPartOption(s) || gpuAdvice.test(s)) return null;
  const radeon = s.match(/\b(?:Radeon\s+)?(740M|760M|780M)\b/i)?.[1].toUpperCase();
  const uhd = s.match(/\b(?:Intel\s+)?UHD(?:\s+Graphics)?(?:\s+(6\d{2}|7\d{2}))?\b/i);
  const arc = /\bIntel\s+Arc(?:\s+Graphics|\s+iGPU)\b|\bArc\s+(?:integrated\s+graphics|iGPU)\b/i.test(s);
  const name = radeon ? `Radeon ${radeon}` : uhd ? `Intel UHD Graphics${uhd[1] ? ' ' + uhd[1] : ''}` : arc ? 'Intel Arc Graphics'
    : allowGeneric && /\b(?:integrated|onboard|on-board) graphics\b/i.test(s) ? 'Integrated graphics' : null;
  return name ? { key: null, name, brand: radeon ? 'AMD' : uhd || arc ? 'Intel' : null, vram: null, perf: null, integrated: true } : null;
}

/** Finds the first included GPU mentioned in a title, part row or summary. */
const BARE_CONTEXT = /^\s*(?:gpu|graphics(?: card| processing type| chipset)?|video card|chipset\/gpu model)\s*:|\b(?:gpu|graphics card|video card|vram|geforce|nvidia|radeon|asus|msi|gigabyte|zotac|evga|palit|gainward|galax|pny|inno3d|colorful|sapphire|xfx|powercolor|asrock)\b/i;
const BARE_BLOCK = /\b(?:optiplex|elitedesk|prodesk|thinkcentre|thinkpad|vostro|precision|latitude|inspiron|mc\d{4}|model)\b|\$\s?\d|\b\d{4}\s?(?:mhz|mah|rpm|w|watts?|fps|mm)\b/i;
export function findGpu(text, variantUnconfirmed = false) {
  const t = ' ' + clean(String(text ?? '').replace(/\be\.\s*g\./gi, 'for example')) + ' ';
  const candidates = [];
  const push = (key, index, end) => {
    if (!GPUS[key]) return;
    const before = t.slice(0, index).split(/[;|!?]|\.\s+/).at(-1);
    const after = t.slice(end);
    const clause = before + t.slice(index, end) + after.split(/[;|!?]|\.\s+/)[0];
    // Advice ("supports up to RTX 4090") only counts in the card's own comma-separated part: "i7 up to 3.9G, GTX 1660" is a spec.
    if (isPartOption(clause) || gpuAdvice.test(before.split(',').at(-1)) || /^\s*(?:(?:\d{1,2}\s?G(?:B)?|[–-]|\()\s*)*(?:is\s+)?(?:recommended|compatible|supported|optional|(?:sold|available) separately|not included)\b/i.test(after)) return;
    // "RTX 4090M" is the laptop chip (a "M.2" drive after the card is not).
    candidates.push({ key, index, after, mobile: /^(?:\s|-)*(?:laptop|mobile)\b/i.test(after) || /^M(?![\w.])/i.test(after)
      || /\b(?:laptop|mobile)\s+(?:geforce\s+)?$/i.test(before) });
  };
  for (const m of t.matchAll(/\b(RTX|GTX)\s?-?(\d{4})\s?(Ti)?\s?(SUPER)?(?![\d])/gi)) {
    let key = `${m[1].toLowerCase()} ${m[2]}`;
    if (m[3]) key += ' ti'; if (m[4]) key += ' super';
    if (!GPUS[key] && m[4]) key = key.replace(' super', '');
    push(key, m.index, m.index + m[0].length);
  }
  for (const m of t.matchAll(/\b(?:Radeon\s+)?RX\s?-?(\d{3,4})\s?(XTX|XT|GRE)?(?![\d])/gi)) {
    let key = `rx ${m[1]}`; if (m[2]) key += ' ' + m[2].toLowerCase();
    push(key, m.index, m.index + m[0].length);
  }
  for (const m of t.matchAll(/\b(?:Intel\s+)?Arc\s+(?:(?:Pro|Graphics)\s+)?([AB]\d{3})\b/gi)) push(`arc ${m[1].toLowerCase()}`, m.index, m.index + m[0].length);
  // Sellers often write the card without its brand ("GPU: 3090ti", "Asus water cooled 3090ti"). A bare model number only
  // counts next to graphics words or a graphics card maker, and never in office PC names ("OptiPlex 3090").
  if (!candidates.length && BARE_CONTEXT.test(t) && !BARE_BLOCK.test(t)) {
    for (const m of t.matchAll(/(?<![\w.-])(\d{4})\s?(Ti|Super|XTX|XT|GRE)?(?![\w.])/gi)) {
      const n = m[1], suffix = (m[2] || '').toLowerCase();
      const keys = /^(xtx|xt|gre)$/.test(suffix) ? [`rx ${n} ${suffix}`] : [`rtx ${n}${suffix ? ' ' + suffix : ''}`, `gtx ${n}${suffix ? ' ' + suffix : ''}`];
      const key = keys.find(k => GPUS[k]);
      if (key) push(key, m.index, m.index + m[0].length);
    }
  }
  if (!candidates.length) return null;
  // Prefer the first mention (titles lead with the real GPU).
  const best = candidates.sort((a, b) => a.index - b.index)[0];
  const info = GPUS[best.key];
  if (best.mobile || variantUnconfirmed) {
    const vram = Number(best.after.match(/\b(\d{1,2})\s*GB\s*(?:VRAM|GDDR\dX?)\b/i)?.[1]) || null;
    const name = best.mobile ? `${info.name} Laptop GPU` : info.name;
    return { key: null, name, brand: info.brand, vram, perf: null, mobile: best.mobile };
  }
  let vram = info.vram;
  const vm = best.after.match(/^[^,;|]{0,24}?\b(\d{1,2})\s?G(?:B)?\b(?!\s*(?:DDR[45]|RAM|memory|\d+(?:\.\d+)?\s*TB\b|\d{3,}\s*GB\b))/i);
  const stated = Number(vm?.[1]);
  if (best.key === 'rtx 3050' && stated === 6) {
    return { key: null, name: info.name, brand: info.brand, vram: 6, perf: null };
  }
  if (best.key === 'rtx 3050' && stated !== 8) vram = null;
  else if (info.vramOptions) vram = info.vramOptions.includes(stated) ? stated : null;
  // "RTX 3060 8GB" is a slower card than the usual 12 GB one: take the stated version's memory and speed.
  const variant = info.variants?.[stated];
  if (variant) return { key: best.key, name: info.name, brand: info.brand, vram: stated, perf: variant.perf, approximate: !!info.approximate };
  return { key: best.key, name: info.name, brand: info.brand, vram, perf: info.perf, approximate: !!info.approximate };
}

/** Finds the CPU. */
export function findCpu(text) {
  const t = ' ' + clean(text) + ' ';
  let m;
  // Core Ultra 5 250K Plus / Core Ultra 5 Plus 250K / Ultra 7 265KF
  m = t.match(/\b(?:Intel\s+)?(?:Core\s+)?Ultra\s?([579])?\s*(Plus\s+)?([123]\d{2})(HX|HK|H|U|V|KF|K|F|T)?\b(\s+Plus)?/i);
  if (m) {
    const plus = !!(m[2] || m[5]);
    const suffix = (m[4] || '').toUpperCase();
    const n = Number(m[3]);
    const tier = m[1] || (n >= 280 ? '9' : n >= 260 ? '7' : '5');
    const base = `core ultra ${tier} ${m[3]}`;
    if (/^(?:HX|HK|H|U|V|T)$/.test(suffix)) {
      return resolveCpu([`${base}${suffix.toLowerCase()}${plus ? ' plus' : ''}`], `Core Ultra ${tier} ${m[3]}${suffix}${plus ? ' Plus' : ''}`);
    }
    const keys = [`${base}${suffix.startsWith('K') ? 'k' : ''}${plus ? ' plus' : ''}`, `${base}k${plus ? ' plus' : ''}`, base, `${base}k`, `${base}k plus`];
    return resolveCpu(keys, `Core Ultra ${tier} ${m[3]}${suffix}${plus ? ' Plus' : ''}`);
  }
  m = t.match(/\b(?:Intel\s+)?(?:Core\s+)?i([3579])[\s-]{0,3}(\d{4,5})(HX|HK|HQ|H|U|P|KS|KF|K|F|T)?\b/i)
    || t.match(/\bIntel\s+(?:Core\s+)?()(1[234]\d00)(HX|HK|HQ|H|U|P|KS|KF|K|F|T)?\b/i)
    || t.match(/(?<![\w$.])()(1[234]\d00)(KS|KF|K|F)\b/i); // a bare "14700KF" is an Intel Core
  if (m) {
    const suffix = (m[3] || '').toUpperCase();
    const d = m[2].slice(-3, -2);
    const tier = m[1] || (d === '1' ? '3' : d === '7' ? '7' : d === '9' ? '9' : '5');
    const base = `core i${tier} ${m[2]}`;
    const keys = /^(?:HX|HK|HQ|H|U|P|T)$/.test(suffix) ? [base + suffix.toLowerCase()]
      : [base + (suffix.startsWith('K') ? 'k' : suffix === 'F' ? 'f' : ''), base + (suffix.startsWith('K') ? 'k' : ''), base, base + 'k'];
    return resolveCpu(keys, `Core i${tier}-${m[2]}${suffix}`);
  }
  m = t.match(/\b(?:AMD\s+)?(?:Ryzen|R)\s?([3579])?\s?-?([4-9]\d{3})(HX3D|X3D2|X3D|HX|HS|H|U|XT|X|GT|G|F)?\b/i) || t.match(/(?<!\b(?:RX|RTX|GTX)\s?-?)\b()([5-9]\d{3})(X3D2?|X)\b/i) // a bare "7600X" or "9800X3D" is a Ryzen
    || t.match(/\bAMD\s+()([5-9]\d{3})(X3D|X|F|G)\b(?!\s*(?:XT|GRE))/i) // "AMD 7500F"
    || (/\b(?:RTX|GTX)\s?\d{4}/i.test(t) ? t.match(/\bAMD\s+()([5-9]\d00)()\b(?!\s*(?:XT|GRE))/i) : null); // "AMD 5600 / RTX 5060": the card is NVIDIA, so the number is the processor
  if (m) {
    const suffix = (m[3] || '').toUpperCase();
    const tier = m[1] || guessRyzenTier(m[2]);
    const base = `ryzen ${tier} ${m[2]}`;
    const keys = /^(?:HX3D|HX|HS|H|U)$/.test(suffix) ? [base + suffix.toLowerCase()]
      : [base + suffix.toLowerCase(), base + (suffix === 'XT' ? 'x' : ''), base];
    return resolveCpu(keys, `Ryzen ${tier} ${m[2]}${suffix}`);
  }
  return null;
}

function guessRyzenTier(model) {
  for (const key of Object.keys(CPUS)) { const mm = key.match(/^ryzen (\d) (\d{4})/); if (mm && mm[2] === model) return mm[1]; }
  return '7';
}

function resolveCpu(keys, label) {
  for (const key of keys) if (CPUS[key]) { const c = CPUS[key]; return { key, name: label, refName: c.name, brand: c.brand, perf: c.perf, cores: c.cores, socket: c.socket, tdp: c.tdp, approximate: !!c.approximate, label }; }
  return { key: null, name: label, brand: /ryzen/i.test(label) ? 'AMD' : 'Intel', perf: null, cores: null, socket: null, label, unknown: true };
}

/** RAM: total GB, type, speed, sticks. */
export function findRam(text, componentLine) {
  const sources = [componentLine, text].filter(Boolean).map(s => clean(s).replace(/(\d)\s*×\s*(\d)/g, '$1x$2').replace(/(\d)\s*G\b/gi, '$1GB'));
  for (const s of sources) {
    // "32GB (2x16GB) DDR5 6000MHz", "32GB Klevv Cras V RGB 6000MHz DDR5", "16GB DDR4 3200"
    const re = /^(\d{1,3})\s?GB\b(?:\s*\((\d)\s?x\s?(\d{1,2})\s?(?:GB|G)\))?([^,;|]{0,60}?)\b(?<!G)(DDR[45])\b(?:[\s-]*(\d{4})\s?(?:MHz|MT\/s)?)?/i;
    for (const start of s.matchAll(/\b\d{1,3}\s?GB\b/gi)) {
      const m = s.slice(start.index).match(re);
      if (!m) continue;
      m.index = start.index;
      const gb = Number(m[1]);
      if (gb < 4 || gb > 256) continue;
      if (/\b(GDDR|VRAM|graphics|RTX|RX\s?\d|SSD|NVMe)\b|\d\s?GB/i.test(m[4])) continue;
      if (/\b(RTX|GTX|RX|Arc)\s?[A-Z]?\d{3,4}(?:\s?(?:Ti|XT|XTX|GRE|Super))?\s*$/i.test(s.slice(Math.max(0, start.index - 24), start.index))) continue;
      const between = m[4] || '';
      let speed = m[6] ? Number(m[6]) : null;
      if (!speed) { const sp = (between + ' ' + s.slice(m.index + m[0].length, m.index + m[0].length + 30)).match(/\b(\d{4})\s?(?:MHz|MT\/s)\b/i); if (sp) speed = Number(sp[1]); }
      let sticks = Number(m[2]) * Number(m[3]) === gb ? Number(m[2]) : null;
      if (!sticks) { const st = s.match(/\b(\d)\s?x\s?(\d{1,3})\s?(?:GB|G)\b/i) || s.match(/\(\s*(\d)\s?x\s?(\d{1,3})\s*(?:GB|G)?\s*\)/i); if (st && Number(st[1]) * Number(st[2]) === gb) sticks = Number(st[1]); }
      if (!sticks && /\bsingle\s+(?:stick|channel|module)\b/i.test(s)) sticks = 1;
      return { gb, type: m[5].toUpperCase(), speed, sticks };
    }
    // A RAM component line without a type: "16GB (2 x 8GB)"
    if (s === sources[0] && componentLine) {
      const kit = s.match(/\b([1248])\s*x\s*(\d{1,3})\s*GB\b/i);
      const type = s.match(/\b(DDR[45])(?:[\s-]*(\d{4})\b)?/i);
      const speed = type?.[2] ?? s.match(/\b(\d{4})\s*(?:MHz|MT\/s)\b/i)?.[1];
      if (kit && type) return { gb: Number(kit[1]) * Number(kit[2]), type: type[1].toUpperCase(), speed: Number(speed) || null, sticks: Number(kit[1]) };
      const c = s.match(/\b(\d{1,3})\s?GB\b/i);
      if (c && Number(c[1]) >= 4 && Number(c[1]) <= 256) return { gb: Number(c[1]), type: type?.[1].toUpperCase() ?? null, speed: Number(speed) || null, sticks: Number(kit?.[1]) * Number(kit?.[2]) === Number(c[1]) ? Number(kit[1]) : null };
    }
    // "32GB RAM" / "32GB Memory" without type
    // Also "RAM Size: 32 GB" (item specifics) and "32GB Dominator RGB RAM" (up to three words between).
    const m2 = s.match(/^(?:ram(?:\s+size)?|memory|system memory|installed ram)\s*:\s*(\d{1,3})\s?GB\b/i)
      || (!/\b(?:vram|gddr\d|graphics)\b/i.test(s) && s.match(/\b(\d{1,3})\s?GB\s+(?:of\s+)?(?:[A-Za-z]+\s+){0,3}?(?:RAM|memory|system memory)\b/i));
    if (m2 && Number(m2[1]) >= 4 && Number(m2[1]) <= 256) return { gb: Number(m2[1]), type: /DDR5/i.test(s) ? 'DDR5' : /DDR4/i.test(s) ? 'DDR4' : null, speed: null, sticks: null };
  }
  return null;
}

/** Storage drives: [{ gb, kind }] where kind is nvme | ssd | hdd. */
export function findStorage(text, componentLines = [], everyMention = false) {
  const lines = componentLines.length ? componentLines : [text];
  const drives = [];
  const seen = new Set();
  for (const raw of lines) {
    const s = clean(raw).replace(/\b([2-4])\s*[x×]\s*(?=\d)/gi, '$1 x ');
    // Sellers also write "512G SSD" or "1T NVMe".
    const sizes = [...s.matchAll(/\b(\d+(?:\.\d+)?)\s*(TB|GB|T|G)\b/gi)];
    for (const [index, m] of sizes.entries()) {
      const start = m.index + m[0].length;
      const after = s.slice(start, sizes[index + 1]?.index).split(/[,;|]/)[0];
      if (!componentLines.length && /\b(?:DDR[45]|GDDR\d*|RAM|memory)\b/i.test(after)) continue;
      const before = componentLines.length && sizes.length === 1 ? s.slice(0, m.index) : '';
      const lead = !componentLines.length ? s.slice(Math.max(0, m.index - 6), m.index) : '';
      const details = before + lead + ' ' + after;
      const storageWords = /\b(?:NVMe|M\.2|SSD|HDD|Hard Drive|SATA|Gen\s*[345])\b/i;
      if (!storageWords.test(details) && !(componentLines.length && sizes.length === 1)) continue;
      const gb = Number(m[1]) * (m[2][0].toUpperCase() === 'T' ? 1000 : 1);
      if (gb < 120 || gb > 30000) continue;
      const generation = details.match(/\b(?:gen(?:eration)?[\s-]*([345])|pci[ -]?e(?:\s+gen)?[\s-]*([345])(?:\.0)?)\b/i);
      // "SSD Hard Drive" (HP's wording) is still a solid-state drive.
      const kind = /\bhdd\b/i.test(details) || (/\bhard drive\b/i.test(details) && !/\b(?:ssd|nvme|solid[- ]state)\b/i.test(details)) ? 'hdd'
        : /\bnvme\b/i.test(details) || (!/\bsata\b/i.test(details) && (generation || /\bm\.2\b/i.test(details))) ? 'nvme' : 'ssd';
      const driveInterface = /\bsata\b/i.test(details) ? 'sata' : /\bnvme\b/i.test(details) || generation ? 'nvme' : null;
      const dram = /\b(?:dram[ -]*less|no (?:dedicated )?dram|without dram)\b/i.test(details) ? 'dramless' : /\bdram\b/i.test(details) ? 'dram' : null;
      const sig = `${gb}-${kind}-${m.index}-${raw.length}`;
      if (seen.has(sig)) continue; seen.add(sig);
      const count = Number((s.slice(Math.max(0, m.index - 6), m.index).match(/\b([2-4])\s?x\s?$/i) || [])[1] || 1);
      for (let n = 0; n < count; n++) drives.push({ gb, kind, interface: driveInterface,
        ...(kind === 'nvme' && generation ? { generation: Number(generation[1] || generation[2]) } : {}),
        ...(kind === 'nvme' && dram ? { dram } : {}),
        ...(componentLines.length ? { listed: sizes.length === 1 ? clean(raw) : clean(m[0] + after) } : {}),
      });
      if (!componentLines.length && !everyMention) break; // free text: take the first mention only
    }
  }
  return drives;
}

export function findPsu(text, componentLine) {
  const s = clean(componentLine || text);
  const lower = s.toLowerCase();
  const brand = componentLine ? PSU_BRANDS.find(b => lower.includes(b.toLowerCase())) || null : null;
  const numberedModel = brand && s.match(/\b(rm|cx|hx|ax|tx|sf|cv|vs|gx|gm|px|gf|ag|a|g|v)[ -]?(\d{3,4})([a-z]{0,4})\b/i);
  const watt = s.match(/\b(\d{3,4})\s*W(?:atts?)?\b/i);
  const watts = Number(watt?.[1] ?? numberedModel?.[2]);
  if (!(watts >= 250 && watts <= 2000)) return null;
  const rating = (s.match(/80\s?\+?\s?(?:Plus\s+)?(Bronze|Silver|Gold|Platinum|Titanium|White|Standard)/i) || s.match(/\b(Bronze|Gold|Platinum|Titanium)\b/i) || [])[1];
  const series = numberedModel ? numberedModel[1] + numberedModel[3] : s.match(/\b(focus(?:\s+(?:gx|gm|px))?|vertex(?:\s+(?:gx|px))?|prime(?:\s+(?:gx|px|tx))?|straight power|pure power|dark power|toughpower(?:\s+gf\d)?|hydro(?:\s+g pro)?|mag|mpg|meg|rog strix|tuf gaming|core reactor(?:\s+ii)?)\b/i)?.[1];
  return { watts, rating: rating ? rating[0].toUpperCase() + rating.slice(1).toLowerCase() : null, brand: brand ? brand.replace(/^be quiet$/i, 'be quiet!') : null, budgetBrand: !!(brand && PSU_BUDGET_BRANDS.includes(brand)), atx31: /ATX\s?3\.[01]/i.test(s), ...(series ? { series: series.toLowerCase() } : {}) };
}

export function partFormFactor(text) {
  const s = clean(text);
  if (/\b(?:e[- ]?atx|extended\s+atx)\b/i.test(s)) return 'E-ATX';
  if (/\b(?:m-?atx|micro[- ]?atx|uATX)\b/i.test(s)) return 'Micro-ATX';
  if (/\b(?:mini[- ]?itx|itx)\b/i.test(s)) return 'Mini-ITX';
  if (/\bATX\b/i.test(s)) return 'ATX';
  return null;
}

export function findMotherboard(text, componentLine) {
  const s = clean(componentLine || text);
  for (const m of s.matchAll(/\b([ABHXZ]\d{3})(E)?(M|I|-?ITX)?\b/gi)) {
    const code = m[1].toUpperCase() + (m[2] ? 'E' : '');
    const chip = CHIPSETS[code] || CHIPSETS[m[1].toUpperCase()];
    if (!chip) continue;
    const before = s.slice(Math.max(0, m.index - 8), m.index);
    if (/arc\s*$/i.test(before)) continue;
    const formFactor = partFormFactor(s) || (/I$/i.test(m[3] || '') ? 'Mini-ITX' : /M$/i.test(m[3] || '') ? 'Micro-ATX' : null);
    const model = s.match(/\b(?:ASUS|ASRock|Gigabyte|MSI|Biostar)\s+[^,;|]{2,48}/i)?.[0]?.trim() || null;
    return { chipset: code, socket: chip.socket, tier: chip.tier, formFactor, wifi: /wi-?fi|wireless|ax\b/i.test(s), ...(model ? { model, name: model } : {}) };
  }
  return null;
}

export function findCooler(text, componentLine) {
  const s = clean(componentLine || '');
  const all = clean(text);
  const src = s || all;
  const model = src.match(/\b(?:Arctic|Corsair|DeepCool|NZXT|Thermalright|Cooler Master|Lian Li|be quiet!?|Noctua|ID[- ]Cooling|Thermaltake)\s+[^,;|]{2,42}/i)?.[0]?.trim();
  if (/\b(AIO|liquid|water)\b|\b(240|280|360|420|480)\s?mm\b(?=\s*(?:radiator|cooler|cooling))/i.test(src)) { const size = (src.match(/\b(120|140|240|280|360|420|480)\s?mm\b/i) || [])[1]; return { type: 'aio', size: size ? Number(size) : null, ...(model ? { model, name: model } : {}) }; }
  if (/\b(wraith|stock cooler|box cooler|laminar|intel cooler)\b/i.test(src)) return { type: 'stock', ...(model ? { model, name: model } : {}) };
  if (s && /\b(cooler|tower|heatsink|frozr|peerless|assassin|phantom spirit|ak\d{3}|hyper 212)\b/i.test(s)) {
    const size = Number(s.match(/\b(80|92|120|135|140)\s?mm\b/i)?.[1]);
    return { type: 'air', ...(size ? { size } : {}), ...(model ? { model, name: model } : {}) };
  }
  if (!s && /\bair cool(?:er|ed|ing)\b/i.test(all)) return { type: 'air' };
  return null;
}

export function findOs(text) {
  const s = clean(text);
  if (/\b(BYO\s?OS|no\s+OS|without\s+(?:an?\s+)?(?:OS|operating system|windows)|OS not included|no operating system)\b/i.test(s)) return 'none';
  if (/windows\s?11\s?pro/i.test(s)) return 'Windows 11 Pro';
  if (/windows\s?11/i.test(s)) return 'Windows 11 Home';
  if (/windows\s?10/i.test(s)) return 'Windows 10';
  return null;
}

export function findWarrantyYears(text) {
  const stated = clean(text);
  const m = stated.match(/\b(\d{1,2}|one|two|three|four|five)[\s-]+(years?|months?)\s+(?:\(\d+\/\d+\/\d+\)\s+)?(?:return[\s-]to[\s-]base\s+|RTB\s+|limited\s+|onsite\s+|parts\s+(?:and|&)\s+labou?r\s+)?warranty\b/i)
    || stated.match(/\b(\d{1,2})\s*[- ]?(years?|months?)\s+warranty\b/i)
    || stated.match(/\bwarranty(?:\s+period)?\s*:?\s*(\d{1,2})[\s-]*(years?|months?)\b/i);
  if (!m) return /\b(?:no (?:store |retailer |manufacturer )?warranty|warranty\s*:\s*none)\b/i.test(stated) ? 0 : null;
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5 };
  const n = words[m[1].toLowerCase()] ?? Number(m[1]);
  const years = /^month/i.test(m[2]) ? n / 12 : n;
  return years >= 0 && years <= 10 ? years : null;
}

export function findCondition(text) {
  const value = clean(text).replace(/\b(?:no|never|not)\s+(?:previously\s+)?(?:refurbished|used)\b/gi, '');
  if (/\b(?:refurb(?:ished)?|renewed)\b/i.test(value)) return 'refurbished';
  if (/\bex[\s-]*(?:demo|display)\b/i.test(value)) return 'ex-demo';
  if (/\b(?:open[\s-]*box|b[\s-]*grade)\b/i.test(value)) return 'open-box';
  if (/\b(?:pre[\s-]*owned|second[\s-]*hand)\b/i.test(value)
    || /\bused\b(?!\s+(?:in|for|by|to|as|with)\b|[\s-]+parts?\b)/i.test(value)) return 'used';
  return null;
}

/** Maps a component line to a role by keywords. */
export function classifyComponent(line) {
  const s = clean(line);
  if (/\b(power supply|PSU|\d{3,4}\s?W\b.*(gold|bronze|platinum|80\s?\+))/i.test(s)) return 'psu';
  if (findPsu('', s)?.series && /^\s*(?:corsair|seasonic|thermaltake|be quiet!|cooler master|msi|asus)\b/i.test(s)) return 'psu';
  if (/\b(motherboard|mainboard|mobo)\b/i.test(s) || /\b(B[4-8]\d0|X[4-8]70|Z[6-8]90|H[6-8]10|A[3-6]20)E?M?\b.*(wifi|atx|ds3h|tomahawk|pro|gaming|elite|steel legend|prime|tuf|aorus)/i.test(s)) return 'motherboard';
  if (/\b(graphics card|video card|GPU|GeForce|Radeon RX|RTX\s?\d{4}|Arc\s+[AB]\d{3})\b/i.test(s) && !/\bprocessor\b/i.test(s)) return 'gpu';
  if (/\b(processor|CPU)\b/i.test(s) && !/cooler/i.test(s) || /^(AMD\s+)?Ryzen\s+\d\s+\d{4}|^Intel\s+Core/i.test(s)) return /cooler/i.test(s) ? 'cooler' : 'cpu';
  if (integratedGpu(s, true)) return 'gpu';
  if (/\b(SSD|NVMe|M\.2|hard drive|HDD)\b/i.test(s)
    || /\b(?:samsung.*\d{3}\s+(?:evo|qvo|pro)|(?:wd|western digital).*sn\d{3,4}|kingston.*(?:kc\d{3,4}|nv[1-5]))\b/i.test(s)) return 'storage';
  if (/\b(?:case|chassis|(?:mid|mini|full)[ -]?tower)\b/i.test(s)) return 'case';
  if (/\b(cooler|AIO|liquid|heatsink|cooling|peerless assassin|phantom spirit|AK\d00|NH-D\d+)\b/i.test(s)) return 'cooler';
  if (/\b(DDR[45]|memory|RAM)\b/i.test(s) && !/GDDR/i.test(s)) return 'ram';
  if (/\b(case|chassis|tower)\b/i.test(s)) return 'case';
  if (/\bwindows\b/i.test(s)) return 'os';
  if (/\b(fan|fans)\b/i.test(s)) return 'fans';
  if (/\b(wi-?fi|wireless|bluetooth)\b/i.test(s)) return 'network';
  return 'other';
}

/**
 * Parse a listing into parts.
 * @param {{ title: string, summary?: string, components?: string[], attributes?: Record<string,string>, detailComponents?: string[], detailAttributes?: Record<string,string>, text?: string }} input
 */
function partRows(attributes, components) {
  const roles = {};
  const declarations = [];
  for (const [key, value] of Object.entries(attributes)) {
    const line = clean(value);
    if (!line || isPartOption(`${key}: ${line}`)) continue;
    const role = /cool/i.test(key) ? 'cooler' : /cpu|processor/i.test(key) ? 'cpu' : /graphic|gpu|video/i.test(key) ? 'gpu' : /memory|ram/i.test(key) ? 'ram' : /storage|ssd|drive|hdd/i.test(key) ? 'storage' : /power|psu/i.test(key) ? 'psu' : /mother|board/i.test(key) ? 'motherboard' : /case|chassis/i.test(key) ? 'case' : /operating|^os$|software/i.test(key) ? 'os' : /warranty/i.test(key) ? 'warranty' : null;
    // eBay's own "SSD Capacity", "Hard Drive Capacity" and "Storage Type" boxes are often filled loosely (the
    // same drive twice, or the total in "Hard Drive Capacity"): keep them apart and use them only as a last resort.
    if (role === 'storage' && /capacity|storage type/i.test(key)) (roles.storageField ||= []).push([key, line]);
    else if (role) (roles[role] ||= []).push(line);
    else if (/wi[ -]?fi|wireless|network/i.test(key)) (roles.network ||= []).push(`${key}: ${line}`);
    declarations.push(line);
  }
  for (const value of components) {
    const line = clean(value);
    if (!line || isPartOption(line)) continue;
    (roles[classifyComponent(line)] ||= []).push(line);
    declarations.push(line);
  }
  for (const role of Object.keys(roles)) if (role !== 'storageField') roles[role] = [...new Set(roles[role])];
  return { roles, declarations };
}

/** Drives from eBay's capacity boxes: one drive when both boxes repeat it, a hard drive only when the type says so. */
function fieldStorage(fields = []) {
  const size = re => {
    const m = fields.find(([k]) => re.test(k))?.[1].match(/(\d+(?:\.\d+)?)\s*(TB|GB|T|G)\b/i);
    const gb = m ? Number(m[1]) * (/^t/i.test(m[2]) ? 1000 : 1) : 0;
    return gb >= 120 && gb <= 30000 ? { gb, listed: clean(fields.find(([k]) => re.test(k))[1]) } : null;
  };
  const type = fields.find(([k]) => /storage type/i.test(k))?.[1] || '';
  const hddType = /\bhdd\b|hard (?:disk|drive)/i.test(type), ssdType = /\bssd\b|solid|nvme|m\.2/i.test(type);
  const ssd = size(/ssd/i), hdd = size(/hard drive|hdd/i), other = size(/storage capacity|^capacity/i);
  const drives = [];
  if (ssd) drives.push({ ...ssd, kind: /nvme|m\.2/i.test(type) ? 'nvme' : 'ssd', interface: null });
  if (hdd && (!ssd || (hddType && hdd.gb !== ssd.gb))) drives.push({ ...hdd, kind: ssd || (hddType && !ssdType) ? 'hdd' : ssdType && !hddType ? 'ssd' : 'unknown', interface: null });
  if (!drives.length && other) drives.push({ ...other, kind: hddType && !ssdType ? 'hdd' : ssdType && !hddType ? 'ssd' : 'unknown', interface: null });
  return drives;
}

function declaredGraphics({ roles, declarations }, apu, variantUnconfirmed) {
  const rows = roles.gpu || [];
  if (declarations.some(s => {
    const match = gpuAbsence.exec(s.replace(noDiscrete, ''));
    return match && !gpuAdvice.test(match.input.slice(0, match.index)) && !isPartOption(match.input.slice(0, match.index));
  })
    || rows.some(s => /^(?:none|n\/?a|not (?:included|provided)|BYO|no)$/i.test(s))) return { gpu: null, noGpu: true, absent: true };
  const only = declarations.find(s => (integratedOnly.test(s) || noDiscrete.test(s)) && !gpuAdvice.test(s));
  if (only) {
    const gpu = rows.map(s => integratedGpu(s, true)).find(Boolean) || integratedGpu(only, true) || apu;
    return { gpu, noGpu: true, row: only };
  }
  // A named card in any graphics row beats a loose "Integrated/On-Board Graphics" type box beside it.
  for (const row of rows) {
    const gpu = findGpu(row, variantUnconfirmed);
    if (gpu) return { gpu, noGpu: false, row };
  }
  for (const row of rows) {
    const gpu = integratedGpu(row, true);
    if (gpu) return { gpu, noGpu: true, row };
  }
  return null;
}

export function parseSpecs({ title = '', summary = '', components = [], attributes = {}, detailComponents = [], detailAttributes = {}, text = '', condition, itemSpecifics = [], facts = null, variationAspects = false }) {
  if (Array.isArray(itemSpecifics)) {
    for (const pair of itemSpecifics) if (pair?.name) attributes[pair.name] = pair.value;
  } else if (itemSpecifics && typeof itemSpecifics === 'object') {
    attributes = { ...attributes, ...itemSpecifics };
  }
  const card = partRows(attributes, components);
  const detail = partRows(detailAttributes, detailComponents);
  const byRole = { ...detail.roles, ...card.roles };
  const first = role => (byRole[role] || [])[0] || null;
  const baseSummary = isPartOption(summary) ? '' : summary;
  const baseText = isPartOption(text) ? '' : text;
  const all = clean([title, baseSummary, ...Object.entries(byRole).filter(([role]) => role !== 'storageField').flatMap(([, rows]) => rows)].join(' | '));
  const cardCpu = (card.roles.cpu || []).map(findCpu).find(Boolean);
  const detailCpu = (detail.roles.cpu || []).map(findCpu).find(Boolean);
  // When a card gets the Ryzen tier wrong, use the detailed part if the model number agrees.
  const correctedTier = cardCpu?.unknown && !detailCpu?.unknown && detailCpu?.key?.startsWith('ryzen ')
    && cardCpu.name.replace(/^Ryzen \d /, '') === detailCpu.name.replace(/^Ryzen \d /, '');
  // A processor model the title names wins over eBay's "Processor" box when the two disagree.
  const pickedCpu = correctedTier ? detailCpu : cardCpu || detailCpu;
  const titleCpu = variationAspects ? null : findCpu(title);
  const modelNo = c => c?.name?.match(/\d{3,5}/)?.[0];
  const titleCpuWins = titleCpu && !titleCpu.unknown && modelNo(titleCpu) && pickedCpu
    && (titleCpu.key && pickedCpu.key ? titleCpu.key !== pickedCpu.key : modelNo(titleCpu) !== modelNo(pickedCpu));
  const cpu = (titleCpuWins ? titleCpu : pickedCpu) || [title, baseSummary, all].map(findCpu).find(Boolean) || null;
  const apuModel = amdIntegrated[cpu?.name.match(/\b(?:8500G|8600G|8700G)\b/i)?.[0].toUpperCase()];
  const apu = apuModel ? integratedGpu(apuModel) : null;
  // The compact ROG NUC 16 offers omit the GPU variant. A bare model name is
  // insufficient to give these systems a desktop GPU score.
  const variantUnconfirmed = /\bROG\s+NUC\s+16\b/i.test(title);
  const fromTitle = declaredGraphics({ roles: {}, declarations: [clean(title)] }, apu);
  const titleGpu = fromTitle ? fromTitle.gpu : findGpu(title, variantUnconfirmed) || integratedGpu(title);
  // eBay's "GPU" box is a dropdown that sellers fill loosely ("RTX 5070" for a 5070 Ti): a card the title names wins.
  const cardGraphics = declaredGraphics(card, apu, variantUnconfirmed);
  const titleWins = !variationAspects && titleGpu?.key && !titleGpu.mobile && !cardGraphics?.absent
    && (cardGraphics?.gpu?.integrated || (cardGraphics?.gpu?.key
      && (cardGraphics.gpu.key !== titleGpu.key || (titleGpu.vram != null && titleGpu.vram !== cardGraphics.gpu.vram))));
  const graphics = (variationAspects && card.roles.gpu?.length ? cardGraphics : null)
    || (fromTitle?.absent ? fromTitle : null)
    || (titleWins ? { gpu: titleGpu, noGpu: false, ...(cardGraphics.gpu.key === titleGpu.key ? { row: cardGraphics.row } : {}) } : null)
    || cardGraphics || fromTitle
    || (titleGpu?.integrated || titleGpu?.mobile ? { gpu: titleGpu, noGpu: !!titleGpu.integrated } : null)
    || declaredGraphics(detail, apu, variantUnconfirmed);
  const fallback = titleGpu || apu || findGpu(summary, variantUnconfirmed) || integratedGpu(summary, integratedOnly.test(summary));
  const gpu = graphics ? graphics.gpu : fallback;
  const noGpu = graphics?.noGpu ?? !!gpu?.integrated;
  const integratedGraphics = gpu?.integrated ? gpu.name : null;
  if (graphics?.row) byRole.gpu = [graphics.row];
  else delete byRole.gpu;
  const capacities = title.match(/\b(\d{1,3})\s*GB\s*\/\s*(\d+(?:\.\d+)?)\s*TB\b/i);
  // Memory the title states ("16GB DDR5") wins over eBay's "RAM Size" box, which sellers sometimes fill with the
  // graphics card's memory.
  const titleRamStated = !variationAspects && /(?<!up to\s*)\b\d{1,3}\s*GB\s*(?:DDR\d|RAM|memory)\b/i.test(title);
  let ram = (titleRamStated ? findRam(title) : null)
    || (variationAspects && byRole.ram?.length ? findRam('', byRole.ram.join(' ')) : null) || findRam(all, (byRole.ram || []).join(' ')) || findRam(title)
    || (capacities && Number(capacities[1]) >= 4 && Number(capacities[1]) <= 256 ? findRam('', `${capacities[1]}GB`) : null);
  // eBay's "RAM: 32 GB" field often drops the type the title states ("32GB DDR5"): fill type and speed from the
  // title or the description when the size agrees.
  if (ram && (!ram.type || !ram.speed)) for (const extra of [findRam(title), findRam(baseSummary), facts?.ram || null]) {
    if (extra && Number(extra.gb) === ram.gb) ram = { ...ram, type: ram.type || extra.type || null, speed: ram.speed || extra.speed || null };
  }
  const titledStorage = findStorage(title, [], true);
  // Order of trust: the title, the seller's own part rows, the description, then eBay's capacity boxes.
  // A hard drive the description adds to the title's SSD (or the other way round) is kept too.
  const boxStorage = fieldStorage([...(detail.roles.storageField || []), ...(card.roles.storageField || [])]);
  const describedStorage = (Array.isArray(facts?.storage) ? facts.storage : []).filter(d => d.source === 'description');
  const solid = d => d.kind !== 'hdd';
  const withDescribed = drives => [...drives, ...describedStorage.filter(d => !drives.some(x => x.gb === d.gb || solid(x) === solid(d))).map(d => ({ ...d }))];
  const summaryStorage = findStorage(baseSummary);
  const storage = variationAspects && boxStorage.length ? boxStorage
    : titledStorage.length ? withDescribed(titledStorage)
    : byRole.storage?.length ? findStorage('', byRole.storage)
    : describedStorage.length ? describedStorage.map(d => ({ ...d }))
    : summaryStorage.length ? summaryStorage : boxStorage;
  const compactDriveGB = Number(capacities?.[2]) * 1000;
  if (!storage.length && compactDriveGB >= 120 && compactDriveGB <= 30000) storage.push({ gb: compactDriveGB, kind: 'unknown' });
  const psu = findPsu(all, first('psu') || '') || (first('psu') ? null : findPsu(baseSummary));
  const motherboard = findMotherboard(all, first('motherboard'));
  const cooler = findCooler([title, baseSummary].join(' | '), first('cooler'));
  const os = [first('os'), title, baseSummary, baseText].map(findOs).find(Boolean) || null;
  const osText = [first('os'), title, baseSummary, baseText].filter(Boolean).join(' | ');
  const windowsLicence = os === 'none' || /\b(?:unactivated|unlicensed|trial)\s+windows\b|\bwindows[^|,.]{0,30}\b(?:trial|unactivated|unlicensed|licen[cs]e not included)\b/i.test(osText) ? false
    : os && /\b(?:activat(?:ed|ion key)|licen[cs](?:ed|e)|genuine|OEM|retail key)\b/i.test([first('os'), title, baseSummary].filter(Boolean).join(' ')) ? true : null;
  const warrantyYears = (first('warranty') ? findWarrantyYears(`Warranty: ${first('warranty')}`) : null)
    ?? findWarrantyYears([title, baseSummary, baseText].join(' '));
  const caseName = first('case');
  const descriptions = [baseSummary, baseText];
  const caseDetails = [caseName, ...descriptions.map(d => d.match(/[^|,.]*\b(?:case|chassis|front (?:panel|intake))\b[^|,.]*/i)?.[0])].filter(Boolean).join(' | ');
  const caseAirflow = /\b(?:restricted|poor|limited) airflow\b/i.test(caseDetails) ? 'restricted'
    : /\b(?:airflow[ -]focused|high airflow|mesh (?:front|intake|panel)|front mesh)\b/i.test(caseDetails) ? 'open' : null;
  const caseColour = /\bwhite\b/i.test(caseName || '') || /\bwhite\s+(?:PC\s+)?(?:case|chassis)\b/i.test([title, ...descriptions].join(' ')) ? 'white'
    : /\bblack\b/i.test(caseName || '') ? 'black' : null;
  const quiet = /\b(?:quiet operation|low[ -]noise operation|quiet running|runs quietly|quiet (?:PC|system|build))\b/i.test([title, ...descriptions].join(' ')) || null;
  const wireless = [title, baseSummary, ...(byRole.motherboard || []), ...(byRole.network || [])].join(' | ');
  const wifi = /\b(?:without|no) (?:built-in )?wi[ -]?fi\b|\b(?:wi[ -]?fi|wireless)\s*(?::\s*)?(?:not included|optional|no|none|n\/a)\b/i.test(wireless) ? false
    : motherboard?.wifi || /\bwi[ -]?fi\b|\bwireless(?: networking)?\s*:\s*yes\b/i.test(wireless) || null;
  const substitutions = /\bor (?:equivalent|similar|better)\b|\b(?:parts?|components?|brands?)(?:\s+and\s+models?)?\s+may (?:vary|be substituted)\b|\b(?:parts?|components?|brands?)\s+(?:are\s+)?subject to (?:change|availability)\b/i.test([all, baseText].join(' ')) ? true
    : /\bno (?:part |component )?substitutions\b/i.test([all, baseText].join(' ')) ? false : null;
  const fact = key => facts?.[key]?.value ?? facts?.[key] ?? null;
  const factGpu = facts?.gpu && (facts.gpu.key !== undefined ? facts.gpu : findGpu(facts.gpu.name || facts.gpu.value || ''));
  const factCpu = facts?.cpu && (facts.cpu.key !== undefined ? facts.cpu : findCpu(facts.cpu.name || facts.cpu.value || ''));
  const factStorage = Array.isArray(facts?.storage) ? facts.storage : [];
  const finalCpu = cpu || factCpu || null, finalGpu = gpu || factGpu || null;
  const finalRam = ram || fact('ram') || null;
  const finalStorage = storage.length ? storage.map(d => ({ ...d, source: d.source || factStorage.find(f => f.gb === d.gb && f.kind === d.kind)?.source })) : factStorage;
  const finalPsu = psu || fact('psu') || null, finalBoard = motherboard || fact('motherboard') || null;
  const finalCooler = cooler || fact('cooler') || null;
  const finalOs = os || (facts?.windows ? (fact('windows') === 'none' ? 'none' : fact('windows')) : null);
  const finalWarranty = warrantyYears ?? (facts?.warrantyMonths ? Number(fact('warrantyMonths')) / 12 : null);
  const finalCaseName = caseName || fact('case') || null;
  const finalWifi = motherboard?.wifi || (facts?.wifi ? fact('wifi') : wifi);
  return {
    cpu: finalCpu, gpu: finalGpu, noGpu: finalGpu?.integrated || noGpu, integratedGraphics: finalGpu?.integrated ? finalGpu.name : integratedGraphics, ram: finalRam,
    storage: finalStorage, storageTotalGB: finalStorage.reduce((n, d) => n + d.gb, 0) || null,
    psu: finalPsu, motherboard: finalBoard, cooler: finalCooler, os: finalOs, warrantyYears: finalWarranty,
    windowsLicence: windowsLicence ?? (facts?.windows?.licensed === false ? false : facts?.windows?.activated ? true : null),
    caseName: finalCaseName, caseFormFactor: findFormFactor(finalCaseName, title, baseSummary),
    caseAirflow, caseColour, quiet, wifi: finalWifi,
    listingSources: facts ? Object.fromEntries(['gpu','cpu','ram','psu','motherboard','cooler','case','windows','warrantyMonths','wifi'].filter(k => facts[k]?.source).map(k => [k, facts[k].source])) : {},
    substitutions, condition: findCondition(condition) ?? (/\bnew\b/i.test(clean(condition)) ? 'new' : null) ?? findCondition(title) ?? findCondition(summary) ?? 'new',
    components: Object.fromEntries(Object.entries(byRole).map(([k, v]) => [k, v])),
  };
}

export function findFormFactor(caseName, ...descriptions) {
  for (const source of [caseName, ...descriptions]) {
    const text = clean(source);
    if (!text || isPartOption(text)) continue;
    if (/\b(?:small[ -]form[ -]factor|SFF|slim(?:line)?|low[ -]profile)\b/i.test(text)) return 'small form factor';
    if (/\bfull[ -]tower\b/i.test(text)) return 'full tower';
    if (/\bmid(?:dle)?[ -]tower\b/i.test(text)) return 'mid tower';
    if (/\bmini[ -]tower\b/i.test(text)) return 'mini tower';
    const withCase = source === caseName ? text : text.match(/\b(?:(?:mini[- ]?ITX|micro[- ]?ATX|mATX|E[- ]?ATX|ATX)\s+(?:PC\s+)?(?:case|chassis))\b/i)?.[0] || '';
    if (/\bmini[- ]?ITX\b/i.test(withCase)) return 'Mini-ITX';
    if (/\b(?:micro[- ]?ATX|mATX)\b/i.test(withCase)) return 'Micro-ATX';
    if (/\b(?:E[- ]?)?ATX\b/i.test(withCase)) return 'ATX';
  }
  return null;
}
// Adapted parser consumes eBay listing title and Browse item specifics only.
