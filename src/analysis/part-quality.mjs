// Ported from Rigwatch source/server/engine/part-quality.mjs, version 0.1.0-beta.19.
// The site's reference-only pricing leaves all live component offers empty.
import { ratePartQuality } from './part-quality-core.mjs';
export function partQuality(specs = {}) {
  const result = ratePartQuality(specs);
  return result.areas.filter(area => area.code || area.rating === 'weak').map(area => ({
    label: area.label,
    detail: area.reason,
    rating: area.rating,
    code: area.code,
  }));
}