// Adapted port from Rigwatch source/web/scam-signs.js (0.1.0-beta.19).
// Public eBay listing cautions only; no private-marketplace instructions or claims.
export function checkThisSigns(signs=[]) { return signs.map(text=>String(text).replace(/\bscam(?:my)?\b/ig,'check this listing').replace(/\bscammer\b/ig,'seller')); }
