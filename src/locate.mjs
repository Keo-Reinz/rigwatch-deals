const STATES = new Map([
  ['NSW', 'NSW'], ['NEW SOUTH WALES', 'NSW'], ['VIC', 'VIC'], ['VICTORIA', 'VIC'],
  ['QLD', 'QLD'], ['QUEENSLAND', 'QLD'], ['WA', 'WA'], ['WESTERN AUSTRALIA', 'WA'],
  ['SA', 'SA'], ['SOUTH AUSTRALIA', 'SA'], ['TAS', 'TAS'], ['TASMANIA', 'TAS'],
  ['ACT', 'ACT'], ['AUSTRALIAN CAPITAL TERRITORY', 'ACT'], ['NT', 'NT'], ['NORTHERN TERRITORY', 'NT']
]);
export const normaliseState = value => STATES.get(String(value || '').trim().toUpperCase()) || '';
const average = rows => rows.length ? [rows.reduce((s, r) => s + Number(r[3]), 0) / rows.length, rows.reduce((s, r) => s + Number(r[4]), 0) / rows.length] : null;

// Sellers type the town loosely: "BRISBANE,QLD", "Maroubra New South Wales", "Brisbane Salisbury 4107".
const STATE_WORDS = /\b(?:new south wales|victoria|queensland|western australia|south australia|tasmania|northern territory|australian capital territory|nsw|vic|qld|wa|sa|tas|act|nt)\b/gi;
const ALIASES = { 'gold coast': 'southport', 'sunshine coast': 'maroochydore', 'central coast': 'gosford' };
function cityNames(city) {
  const plain = city.toLowerCase().replace(/[\d,()/]+/g, ' ').replace(/\s+/g, ' ').trim();
  const bare = plain.replace(STATE_WORDS, ' ').replace(/\s+/g, ' ').trim();
  const names = [plain, bare, bare.replace(/s$/, ''), ALIASES[bare], ...bare.split(' ').length > 1 ? [bare.split(' ').at(-1), bare.split(' ')[0]] : []];
  return [...new Set(names.filter(n => n && n.length > 2))];
}

export function resolveLocation(location = {}, places = []) {
  let state = normaliseState(location.state || location.stateOrProvince);
  const rawCity = String(location.city || '').trim();
  const typedPostcode = rawCity.match(/\b(\d{4})\b/)?.[1] || '';
  const given = String(location.postcode || location.postalCode || '').trim();
  const postcode = /^\d{4}$/.test(given) ? given : typedPostcode || given;
  if (!state) state = normaliseState(rawCity.match(STATE_WORDS)?.at(-1));
  // "New South Wales" or "NSW, NSW" in the town box names no town at all.
  const city = rawCity.replace(STATE_WORDS, '').replace(/[\s,\d]/g, '') ? rawCity.replace(/\s*\b\d{4,}\b/g, '').replace(/\s+/g, ' ').trim() : '';
  let rows = [];
  if (/^\d{4}$/.test(postcode)) rows = places.filter(r => String(r[0]) === postcode);
  if (rows.length) {
    if (!state) { const counts = new Map(); for (const row of rows) { const code = normaliseState(row[2]); if (code) counts.set(code, (counts.get(code) || 0) + 1); } state = [...counts].sort((a,b) => b[1] - a[1])[0]?.[0] || ''; }
    return { state, city, postcode, ll: average(rows), llq: 'pc' };
  }
  const digits = postcode.match(/^\d+/)?.[0] || '';
  // Australian postcodes start with a digit that names the state (2 is NSW, or ACT for 26xx and 29xx).
  if (!state && digits) state = { 0: 'NT', 3: 'VIC', 4: 'QLD', 5: 'SA', 6: 'WA', 7: 'TAS' }[digits[0]] || (digits[0] === '2' ? (/^2(6|9)/.test(digits) ? 'ACT' : 'NSW') : '');
  if (city) {
    // Exact town name first, then "<town> City" (eBay often says "Brisbane" where GeoNames has "Brisbane City").
    // Without a state, a town name counts only when every match is in one state.
    const pool = state ? places.filter(r => normaliseState(r[2]) === state) : places;
    for (const name of cityNames(city)) {
      const hits = pool.filter(r => { const n = String(r[1]).trim().toLowerCase(); return n === name || n === name + ' city'; });
      const states = new Set(hits.map(r => normaliseState(r[2])));
      if (!hits.length || states.size > 1) continue;
      const row = hits.find(r => String(r[1]).trim().toLowerCase() === name) || hits[0];
      return { state: state || normaliseState(row[2]), city: String(row[1]).replace(/ City$/, ''), postcode, ll: [Number(row[3]), Number(row[4])], llq: 'town' };
    }
  }
  // eBay usually hides all but the first postcode digit, which only names the state: never guess a point from that.
  if (digits.length >= 2 && state) {
    rows = places.filter(r => normaliseState(r[2]) === state && String(r[0]).startsWith(digits));
    if (rows.length) return { state, city, postcode, ll: average(rows), llq: 'area' };
  }
  return { state, city, postcode, ll: null, llq: null };
}

export function haversineKm(a, b) {
  const rad = n => Number(n) * Math.PI / 180, [lat1, lon1] = a, [lat2, lon2] = b;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
