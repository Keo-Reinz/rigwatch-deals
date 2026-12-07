export function newPcComparison(item, catalogue = []) {
  const isNotNew = item.specs?.condition && item.specs.condition !== 'new';
  if (!isNotNew) return null;
  const close = catalogue.filter(candidate => candidate.id !== item.id && candidate.specs?.gpu?.key === item.specs?.gpu?.key
    && candidate.specs?.condition === 'new' && candidate.price > 0 && Math.abs(candidate.price - item.price) <= item.price * 0.15)
    .sort((a, b) => a.price - b.price)[0];
  if (!close) return null;
  const difference = Math.round(item.price - close.price);
  return { text: difference > 0 ? `About $${difference} more than a similar new PC` : difference < 0 ? `About $${Math.abs(difference)} less than a similar new PC` : 'About the same as a similar new PC', id: close.id };
}