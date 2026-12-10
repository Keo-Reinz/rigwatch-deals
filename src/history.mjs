const DAY = 86400000;
export const HISTORY_DAYS = 30;
// Price history: 30 days, and for each PC only the rows that matter — the first time we saw it, every price change,
// and the last time we saw it. Unchanged checks in between are dropped, so the file stays small however often we refresh.
export function updateHistory(history, items, now = new Date()) {
  const cutoff = now.getTime() - HISTORY_DAYS * DAY;
  const rows = new Map();
  for (const entry of [...history, ...items.map(item => ({ id: item.id, price: item.price, totalPrice: item.totalPrice ?? item.price, title: item.title, gpu: item.gpu, date: now.toISOString() }))]) {
    const date = new Date(entry.date || entry.checkedAt || now).toISOString();
    if (new Date(date).getTime() < cutoff || !entry.id || !Number.isFinite(Number(entry.price))) continue;
    const row = { id: entry.id, price: Number(entry.price), totalPrice: Number(entry.totalPrice ?? entry.price), title: entry.title || '', gpu: entry.gpu || '', date };
    rows.set(`${row.id}:${date}`, row);
  }
  return compactHistory([...rows.values()]);
}

export function compactHistory(rows) {
  const byId = new Map();
  for (const r of rows) (byId.get(r.id) || byId.set(r.id, []).get(r.id)).push(r);
  const kept = [];
  for (const list of byId.values()) {
    list.sort((a, b) => a.date.localeCompare(b.date));
    list.forEach((r, i) => {
      const prev = list[i - 1];
      if (i === 0 || i === list.length - 1 || r.price !== prev.price || r.totalPrice !== prev.totalPrice) kept.push(r);
    });
  }
  return kept.sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
}
