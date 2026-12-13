import { delivered } from './delivered.mjs';
export function newPcComparison(item, catalogue = []) {
  const isNotNew = item.specs?.condition && item.specs.condition !== 'new';
  if (!isNotNew) return null;
  const close = catalogue.filter(candidate => !candidate.lowRated && candidate.id !== item.id && candidate.specs?.gpu?.key === item.specs?.gpu?.key
    && candidate.specs?.condition === 'new' && delivered(candidate) > 0 && Math.abs(delivered(candidate) - delivered(item)) <= delivered(item) * 0.15)
    .sort((a, b) => delivered(a) - delivered(b))[0];
  if (!close) return null;
  const difference = Math.round(delivered(item) - delivered(close));
  return { text: difference > 0 ? `About $${difference} more than a similar new PC` : difference < 0 ? `About $${Math.abs(difference)} less than a similar new PC` : 'About the same as a similar new PC', id: close.id };
}