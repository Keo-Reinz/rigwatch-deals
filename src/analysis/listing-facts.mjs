// Extract only component facts from official Browse API listing text. Descriptions are
// deliberately transient: callers store this result, never the input text.
import { findCpu, findGpu, findRam, findStorage, findPsu, findMotherboard, findCooler, findOs, findWarrantyYears } from './specs.mjs';

export const FACTS_VERSION = 2;
const decode = s => String(s ?? '').replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
  .replace(/<br\s*\/?>|<\/p>|<\/li>|<\/tr>|<\/h[1-6]>/gi, '\n').replace(/<[^>]*>/g, ' ')
  .replace(/&#(x[\da-f]+|\d+);/gi, (_, n) => String.fromCodePoint(n[0].toLowerCase() === 'x' ? parseInt(n.slice(1), 16) : Number(n)))
  .replace(/&([a-z]+);/gi, (entity, name) => ({ nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', trade: '™', reg: '®', copy: '©', eacute: 'é' }[name.toLowerCase()] ?? entity))
  .replace(/[ \t\f\v]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim().slice(0, 20000);
const advice = /\b(recommend(?:ed|ation)?|compatible with|recommended for|minimum|required for|support(?:s|ed)? up to|optional|upgrade to|choose from|select from|not included|sold separately|available separately|for example|such as)\b/i;
const sourceRows = (text, source) => text.split(/\n|[!?;|]+|\.(?=\s|$)|\s+\+\s+|\s+and\s+/i).map(x => x.trim()).filter(Boolean).filter(x => !advice.test(x)).map(value => ({ value, source }));
const first = (rows, fn) => { for (const row of rows) { const value = fn(row.value); if (value) return { value, source: row.source }; } return null; };

export function extractListingFacts({ title = '', localizedAspects = [], description = '' } = {}) {
  const specifics = Array.isArray(localizedAspects) ? localizedAspects.map(x => `${x?.name || ''}: ${x?.value || ''}`).join('\n') : Object.entries(localizedAspects || {}).map(([k,v]) => `${k}: ${v}`).join('\n');
  const rows = [...sourceRows(String(title), 'title'), ...sourceRows(decode(specifics), 'specifics'), ...sourceRows(decode(description), 'description')];
  const facts = {};
  for (const [key, fn] of [['gpu', findGpu], ['cpu', findCpu], ['ram', findRam], ['psu', line => findPsu('', line)], ['motherboard', findMotherboard], ['cooler', findCooler]]) {
    const found = first(rows, line => fn(line)); if (found) facts[key] = { ...found.value, source: found.source };
  }
  const drives = [];
  for (const row of rows) for (const drive of findStorage(row.value)) if (!drives.some(x => x.gb === drive.gb && x.kind === drive.kind)) drives.push({ ...drive, source: row.source });
  if (drives.length) facts.storage = drives;
  const osRow = rows.find(row => findOs(row.value));
  if (osRow) facts.windows = { value: findOs(osRow.value), source: osRow.source,
    activated: /\b(?:activat(?:ed|ion key)|licen[cs](?:ed|e)|genuine|OEM|retail key)\b/i.test(osRow.value) ? true : null,
    licensed: /\b(?:unlicensed|licen[cs]e not included|trial windows|unactivated)\b/i.test(osRow.value) ? false : null };
  const warranty = first(rows, findWarrantyYears); if (warranty && warranty.value > 0) facts.warrantyMonths = { value: Math.round(warranty.value * 12), source: warranty.source };
  const wifi = first(rows, line => /\bwi[ -]?fi\b|\bwireless\b/i.test(line) && !/no wi[ -]?fi|without wi[ -]?fi|wi[ -]?fi optional|wireless optional/i.test(line) ? true : null);
  if (wifi) facts.wifi = { value: true, source: wifi.source };
  const caseFact = first(rows, line => {
    const labelled = line.match(/\b(?:case|chassis)\s*:\s*([^,;|]{3,50})/i)?.[1]?.trim();
    // A brand alone isn't enough (Corsair, Thermaltake and others also make power supplies and coolers).
    const branded = !/\b(?:case|chassis)\b/i.test(line) || /\b(?:psu|power supply|\d{3,4}\s*w\b|cooler|aio|fan)\b/i.test(line) ? null : line.match(/\b(?:NZXT|Corsair|Lian\s+Li|Fractal\s+Design|Cooler\s+Master|Phanteks|Thermaltake|Montech|DeepCool|Antec)\s+[A-Z0-9][\w -]{2,32}/i)?.[0]?.trim();
    return labelled && !/^(?:case|chassis|mid.?tower|full.?tower|gaming case)$/i.test(labelled) ? labelled : branded || null;
  });
  if (caseFact) facts.case = { value: caseFact.value, source: caseFact.source };
  return facts;
}
