const DAY = 86400000;
export function updateHistory(history, items, now = new Date()) {
  const cutoff = now.getTime() - 90 * DAY;
  const rows = new Map();
  for (const entry of [...history, ...items.map(item => ({ id: item.id, price: item.price, totalPrice: item.totalPrice ?? item.price, title: item.title, gpu: item.gpu, date: now.toISOString() }))]) {
    const date = new Date(entry.date || entry.checkedAt || now).toISOString();
    if (new Date(date).getTime() < cutoff || !entry.id || !Number.isFinite(Number(entry.price))) continue;
    const row = { id: entry.id, price: Number(entry.price), totalPrice: Number(entry.totalPrice ?? entry.price), title: entry.title || '', gpu: entry.gpu || '', date };
    rows.set(`${row.id}:${date}`, row);
  }
  return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date));
}
