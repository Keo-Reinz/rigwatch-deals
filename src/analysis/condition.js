// Ported from the Rigwatch app repository/web/condition.js, version 0.1.0-beta.19.
export const CONDITION_LABELS = Object.freeze({
  new: 'New', refurbished: 'Refurbished', 'ex-demo': 'Ex-demo', 'open-box': 'Open-box', used: 'Used',
});

export const validCondition = value => typeof value === 'string' && Object.hasOwn(CONDITION_LABELS, value);

export function isNotNew(specs) {
  return validCondition(specs?.condition) && specs.condition !== 'new';
}

export function isRefurbOrDemo(specs) {
  return ['refurbished', 'ex-demo', 'open-box'].includes(specs?.condition);
}

export function warrantyLength(years) {
  if (years == null) return null;
  if (years === 0) return 'No warranty';
  if (Number.isInteger(years)) return `${years} year${years === 1 ? '' : 's'}`;
  return `${Math.round(years * 12)} months`;
}
