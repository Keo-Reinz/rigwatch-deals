const STATES = new Map([
  ['NSW', 'NSW'], ['NEW SOUTH WALES', 'NSW'], ['VIC', 'VIC'], ['VICTORIA', 'VIC'],
  ['QLD', 'QLD'], ['QUEENSLAND', 'QLD'], ['WA', 'WA'], ['WESTERN AUSTRALIA', 'WA'],
  ['SA', 'SA'], ['SOUTH AUSTRALIA', 'SA'], ['TAS', 'TAS'], ['TASMANIA', 'TAS'],
  ['ACT', 'ACT'], ['AUSTRALIAN CAPITAL TERRITORY', 'ACT'], ['NT', 'NT'], ['NORTHERN TERRITORY', 'NT']
]);
export const normaliseState = value => STATES.get(String(value || '').trim().toUpperCase()) || '';
const average = rows => rows.length ? [rows.reduce((s, r) => s + Number(r[3]), 0) / rows.length, rows.reduce((s, r) => s + Number(r[4]), 0) / rows.length] : null;

export function resolveLocation(location = {}, places = []) {
  let state = normaliseState(location.state || location.stateOrProvince);
  const postcode = String(location.postcode || location.postalCode || '').trim();
  const city = String(location.city || '').trim();
  let rows = [];
  if (/^\d{4}$/.test(postcode)) rows = places.filter(r => String(r[0]) === postcode);
  if (rows.length) {
    if (!state) { const counts = new Map(); for (const row of rows) { const code = normaliseState(row[2]); if (code) counts.set(code, (counts.get(code) || 0) + 1); } state = [...counts].sort((a,b) => b[1] - a[1])[0]?.[0] || ''; }
    return { state, city, postcode, ll: average(rows), llq: 'pc' };
  }
  const digits = postcode.match(/^\d+/)?.[0] || '';
  // Australian postcodes start with a digit that names the state (2 is NSW, or ACT for 26xx and 29xx).
  if (!state && digits) state = { 0: 'NT', 3: 'VIC', 4: 'QLD', 5: 'SA', 6: 'WA', 7: 'TAS' }[digits[0]] || (digits[0] === '2' ? (/^2(6|9)/.test(digits) ? 'ACT' : 'NSW') : '');
  if (city && state) {
    const name = city.toLowerCase().replace(/\s+/g, ' ');
    const inState = places.filter(r => normaliseState(r[2]) === state);
    // Exact town name first, then "<town> City" (eBay often says "Brisbane" where GeoNames has "Brisbane City").
    const row = inState.find(r => String(r[1]).trim().toLowerCase() === name) || inState.find(r => String(r[1]).trim().toLowerCase() === name + ' city');
    if (row) return { state, city, postcode, ll: [Number(row[3]), Number(row[4])], llq: 'town' };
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
