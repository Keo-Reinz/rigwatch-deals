// Adapted port from Rigwatch source/web/compare-ui.js (0.1.0-beta.19).
// Static eBay deal shortlist state is limited to three listing IDs in localStorage.
export function compareIds(storage=globalThis.localStorage){try{return JSON.parse(storage.getItem('rw-compare')||'[]').filter(x=>typeof x==='string').slice(0,3)}catch{return []}}
export function toggleCompare(id,storage=globalThis.localStorage){const ids=compareIds(storage),at=ids.indexOf(id);if(at>=0)ids.splice(at,1);else if(ids.length<3)ids.push(id);storage.setItem('rw-compare',JSON.stringify(ids));return ids}
