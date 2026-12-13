// Adapted from Rigwatch source/server/engine/pc-guide.mjs, version 0.1.0-beta.19.
// Public guide keeps budget, genre, resolution and refresh-rate inputs; personal, store and Steam logic is removed.
export const GUIDE_USES = Object.freeze({ gaming: 'Gaming', streaming: 'Gaming and streaming', work: 'Gaming and work' });
export const GUIDE_MUSTS = Object.freeze({ wifi: 'Wi-Fi', windows: 'Windows included' });
export const gameChoices = ['Any', 'Competitive', 'Other'];
export function selectPcGuide(items, { budget = Infinity, resolution = '1440p', genre = 'Any', refreshRate = 60 } = {}) {
  const screen = ['1080p', '1440p', '4K'].indexOf(resolution);
  const eligible = items.filter(item => !item.lr && !item.lowRated && item.price <= budget &&
    (item.perf || item.specs?.gpu?.perf) && (!item.fps || item.fps[gameChoices.indexOf(genre)]?.[screen] >= refreshRate));
  const warnings = item => item.warnings ?? item.flags?.filter(x => x.level === 'warn').length ?? 0;
  if (!eligible.length) return [];
  const ranking = (a, b) => (b.perf || b.gameScore || b.valuePer1k || b.score || 0) - (a.perf || a.gameScore || a.valuePer1k || a.score || 0);
  const value = [...eligible].sort((a, b) => (b.valuePer1k || 0) - (a.valuePer1k || 0) || a.price - b.price)[0];
  const safest = [...eligible].sort((a, b) => warnings(a) - warnings(b) || ranking(a, b))[0];
  const fastest = [...eligible].sort(ranking)[0];
  const picks = [['Best value', value, 'Compare the listed parts and warranty before buying.'], ['Safest', safest, 'Fewer listed cautions do not verify a listing. Check this carefully.'], ['Fastest', fastest, `${resolution} at ${refreshRate} Hz is a rough guide. Games and settings matter.`]];

  return picks.filter(([, item], index) => item && picks.findIndex(([, other]) => other.id === item.id) === index)
    .map(([label, item, downside]) => ({ label, item, downside }));
}