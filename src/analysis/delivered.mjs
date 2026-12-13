// Compact cards store this total in p. Keep the base amount for the itemised breakdown.
export function delivered(item) {
  return Math.round((Number(item.price) + (Number(item.shipping) || 0)) * 100) / 100;
}
