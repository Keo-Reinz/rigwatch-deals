// Ported from the Rigwatch app repository/server/engine/part-quality.mjs, version 0.1.0-beta.19.
import { CHIPSETS, GPUS, OTHER_PART_PRICES as PRICES } from './parts-data.mjs';
import { cheapestOffers } from './parts-match.mjs';

export const QUALITY_AREAS = {
  psu: 'Power supply', ram: 'Memory', storage: 'Storage', motherboard: 'Motherboard',
  cooler: 'Processor cooling', case: 'Case airflow', os: 'Windows licence',
  warranty: 'Warranty', substitutions: 'Part substitutions',
};
const unknown = detail => ({ rating: 'unknown', reason: detail ? `${detail} The store doesn't say more.` : "The store doesn't say." });
const good = (reason, code) => ({ rating: 'good', reason, code });
const ok = (reason, code) => ({ rating: 'ok', reason, code });
const weak = (reason, impact, code, fix) => ({ rating: 'weak', reason, impact, code, fix });
const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format;
const recentSocket = socket => ['AM5', 'LGA1851'].includes(socket);
const olderSocket = socket => ['AM4', 'LGA1700'].includes(socket);
const efficient = rating => /^(?:Gold|Platinum|Titanium)$/i.test(rating || '');

function powerSupply({ psu, gpu, suspect, noGpu }) {
  if (!psu?.watts) return unknown();
  const suggested = !suspect && !noGpu ? GPUS[gpu?.key]?.psu : null;
  const fix = { kind: 'psu', name: 'a replacement power supply',
    accepts: a => a.watts >= (suggested ?? psu.watts) && efficient(a.rating),
    fallback: PRICES.psuPerWatt.gold * (suggested ?? psu.watts) };
  const details = [`${psu.watts} W`, psu.rating && `80 Plus ${psu.rating} efficiency`, psu.brand && `from ${psu.brand}`,
    psu.atx31 && 'supports the newer ATX 3 power supply standard'].filter(Boolean).join(', ');
  if (suggested && psu.watts < suggested) return weak(`${details}. The graphics card suggests at least ${suggested} W.`,
    'The PC may shut down under heavy loads or have less room for upgrades.', 'psu-low', fix);
  if (psu.budgetBrand) return weak(`${details}. This is a budget brand.`,
    'Check the exact model and its warranty before relying on it for an upgrade.', 'psu-budget', fix);
  if (!psu.brand || !psu.rating || !suggested) return unknown(`${details}.`);
  if (efficient(psu.rating)) return good(`${details}. Enough power for this graphics card.`, 'psu-good');
  return ok(`${details}. Enough power for this graphics card.`);
}

function memory({ ram, cpu, motherboard, gpu }) {
  if (!ram?.gb) return unknown();
  const socket = motherboard?.socket || cpu?.socket;
  const target = (gpu?.perf ?? 0) >= 55 ? 32 : 16;
  const type = ram.type || (recentSocket(socket) ? 'DDR5' : socket === 'AM4' ? 'DDR4' : null);
  const capacity = Math.max(target, ram.gb);
  const fix = type && { kind: 'ram', name: `a matched ${capacity} GB memory kit`,
    accepts: a => a.type === type && a.gb === capacity && a.sticks === 2, fallback: capacity * PRICES.ramPerGB[type] };
  const size = `${ram.gb} GB of memory${ram.type ? ` (${ram.type})` : ''}`;
  if (ram.gb < 16) return weak(`Only ${size}.`, 'New games and several open apps may slow down.', 'ram-low', fix);
  if (ram.sticks === 1) return weak(`${size} on one stick.`,
    'Two matching sticks can feed the processor faster and reduce slowdowns in games.', 'ram-single', fix);
  if (ram.gb < target) return ok(`${size}. More would help with newer games and heavy multitasking.`, 'ram-16-high');
  if (!ram.sticks || !ram.type) return unknown(`${size}.`);
  const layout = `${ram.sticks} memory sticks let the processor read from more than one channel.`;
  if (ram.type === 'DDR4' && socket === 'LGA1700') return ok(`${size}. This is the older memory option for this platform. ${layout}`, 'ddr4-high');
  return good(`${size}. ${layout}`, ram.sticks === 2 ? 'ram-dual' : undefined);
}

function storage({ storage: drives, storageTotalGB: total }) {
  if (!total || !drives?.length) return unknown();
  const size = total >= 1000 ? `${total / 1000} TB` : `${total} GB`;
  const fix = { kind: 'ssd', name: 'a 1 TB fast solid-state drive',
    accepts: a => a.gb === 1000, fallback: PRICES.ssdPerTB };
  if (drives.length === 1 && total < 1000) return weak(`One ${size} drive.`,
    'A few large games can fill it quickly.', 'storage-small', fix);
  if (drives.every(d => d.interface === 'sata' || d.kind === 'hdd')) return weak(`${size} on slower SATA or hard drives only.`,
    'Games and large files generally load faster from a newer solid-state drive.', 'storage-slow', fix);
  if (drives.some(d => d.interface === 'nvme' || (d.interface == null && !Object.hasOwn(d, 'interface') && d.kind === 'nvme'))) {
    return good(`${size} in total, including fast NVMe solid-state storage.`);
  }
  return unknown(`${size} of storage.`);
}

function motherboard({ motherboard: board, cpu }) {
  const socket = board?.socket || cpu?.socket;
  if (!board) return unknown();
  if (board.tier === 0 && (/\d(?:K[FS]?|X(?:3D)?)\b/i.test(cpu?.name ?? '') || cpu?.tdp >= 105 || cpu?.perf >= 85)) {
    return weak(`${board.chipset} is an entry-level motherboard paired with a high-performance processor.`,
      'It may have fewer expansion slots or limit sustained processor speed.', 'board-basic',
      { kind: 'motherboard', name: 'a mid-range motherboard',
        accepts: a => CHIPSETS[a.chipset]?.socket === socket && CHIPSETS[a.chipset]?.tier >= 2, fallback: PRICES.motherboard[2] });
  }
  if (olderSocket(socket)) return ok(`${board.chipset} uses an older processor socket with upgrades limited to existing models.`, 'old-platform');
  if (recentSocket(socket) && board.tier >= 2) return good(socket === 'AM5'
    ? `${board.chipset} is a capable board with a wide choice of compatible upgrades.`
    : `${board.chipset} is a capable board on a newer platform. Check which replacement processors it supports.`);
  return ok(`${board.chipset} is a ${board.tier === 0 ? 'basic' : 'mid-range'} motherboard.`);
}

function cooling({ cooler, cpu }) {
  if (!cooler || !cpu?.tdp) return unknown();
  const hot = cpu.tdp >= 105;
  const veryHot = cpu.tdp >= 150;
  const fix = { kind: 'cooler', name: veryHot ? 'a larger liquid cooler' : 'a better tower cooler',
    accepts: a => veryHot ? a.type === 'aio' && a.size >= 280 : a.type === 'air' && a.size >= 120,
    fallback: PRICES.cooler[veryHot ? 'aio' : 'air'] };
  const type = cooler.type === 'aio' ? 'liquid cooler' : 'air cooler';
  const article = text => /^[aeiou]/i.test(text) ? 'An' : 'A';
  if (cooler.type === 'stock') return hot
    ? weak('The standard cooler is paired with a hot-running processor.', 'Fans may get loud, or the processor may slow down during heavy work.', 'cooler-stock', fix)
    : ok('The standard processor cooler is reasonable for this lower-power processor.');
  if (!cooler.size && hot) return unknown(`The store lists a ${type}.`);
  const size = cooler.size ? `${cooler.size} mm ` : '';
  const fits = cooler.type === 'aio' ? cooler.size >= (veryHot ? 280 : 240) : cooler.size >= 120 && !veryHot;
  if (hot && !fits) return weak(`${article(size + type)} ${size}${type} is small for this hot-running processor.`,
    'Fans may get loud, or the processor may slow down during heavy work.', 'cooler-small', fix);
  return fits ? good(`${article(size + type)} ${size}${type} is suitably sized for this processor.`) : ok(`${article(size + type)} ${size}${type} is listed for this lower-power processor.`);
}

function airflow(value) {
  if (value === 'open') return good('The case is advertised with an airflow-focused design or mesh intake.');
  if (value === 'restricted') return weak('The store describes restricted airflow.',
    'Parts may run hotter and the fans may have to work harder.', 'case-airflow',
    { kind: 'case', name: 'an airflow-focused case', fallback: PRICES.case });
  return unknown();
}

function windows(specs) {
  if (specs.windowsLicence === false || specs.os === 'none') return weak('No Windows licence is included.',
    'You will need your own licence to activate Windows.', 'no-os', { name: 'a Windows licence', fallback: PRICES.windows });
  if (specs.os && specs.windowsLicence === true) return good(`${specs.os} is included with a licence.`);
  return unknown(specs.os ? `${specs.os} is listed, with no licence details.` : null);
}

function warranty(years) {
  if (years >= 3) return good(`${years}-year warranty.`, 'warranty');
  if (years >= 2) return ok(`${years}-year warranty.`);
  if (years === 1) return weak('The store advertises a one-year warranty.', 'You get a shorter advertised repair window.', 'warranty-short');
  return unknown();
}

function fixCost(fix, live, now) {
  if (!fix) return null;
  const offers = fix.accepts ? Object.values(live?.[fix.kind] || {}).flatMap(entry => (entry.offers ?? [entry])
    .filter(offer => fix.accepts(offer.attributes ?? entry.attributes ?? {}))) : [];
  const amount = cheapestOffers(offers, now)[0]?.price ?? fix.fallback;
  return `About ${money(Math.round(amount / 5) * 5)} for ${fix.name}, before labour.`;
}

export function ratePartQuality(specs, { live = {}, now = Date.now() } = {}) {
  const ratings = {
    psu: powerSupply(specs), ram: memory(specs), storage: storage(specs), motherboard: motherboard(specs),
    cooler: cooling(specs), case: airflow(specs.caseAirflow), os: windows(specs), warranty: warranty(specs.warrantyYears),
    substitutions: specs.substitutions ? weak('The store says parts may be swapped.',
      'The PC you receive could use different brands or models. Ask what will ship.', 'substitutions')
      : specs.substitutions === false ? ok('The store says the listed parts will be supplied.') : unknown(),
  };
  const areas = Object.entries(ratings).map(([id, { fix, ...rating }]) => ({
    id, label: QUALITY_AREAS[id], ...rating, ...(fix ? { fixCost: fixCost(fix, live, now) } : {}),
  }));
  const weakCount = areas.filter(a => a.rating === 'weak').length;
  const unknownCount = areas.filter(a => a.rating === 'unknown').length;
  const goodCount = areas.filter(a => a.rating === 'good').length;
  const summary = weakCount >= 3 ? 'Cut corners' : weakCount ? `${weakCount} weak spot${weakCount === 1 ? '' : 's'}`
    : areas.length - unknownCount < 3 ? 'Build quality unknown' : 'Solid build';
  // Missing details earn no points. Each known weakness costs two, capped at eight.
  const adjustment = weakCount ? -Math.min(8, weakCount * 2) : Math.min(4, goodCount);
  return { areas, weakCount, unknownCount, summary, adjustment,
    chip: weakCount ? `${weakCount} weak spot${weakCount === 1 ? '' : 's'}` : summary };
}
