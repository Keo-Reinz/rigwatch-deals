// One page visit only. Revocation also invalidates requests still in flight.
export function lowerRatedAccess(request = fetch) {
  let active = false, pending, rows = [];
  return {
    get active() { return active; },
    get rows() { return rows; },
    async accept() {
      active = true;
      const load = pending ||= request('/desk-lowrated.json').then(r => r.ok ? r.json() : []);
      try {
        const result = await load;
        if (active && pending === load) rows = result.filter(d => d.lr);
        return rows;
      } catch {
        if (pending === load) this.reset();
        return [];
      }
    },
    reset() { active = false; rows = []; pending = null; }
  };
}
