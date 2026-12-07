// Adapted from Rigwatch source/server/engine/pc-guide.mjs, version 0.1.0-beta.19.
// Public guide keeps budget, genre, resolution and refresh-rate inputs; personal, store and Steam logic is removed.
export const GUIDE_USES = Object.freeze({ gaming: 'Gaming', streaming: 'Gaming and streaming', work: 'Gaming and work' });
export const GUIDE_MUSTS = Object.freeze({ wifi: 'Wi-Fi', windows: 'Windows included' });
export const gameChoices = ['Action and adventure', 'Competitive shooters', 'Simulation and strategy', 'Role-playing games'];
export function selectPcGuide(items, { budget = Infinity, resolution = '1440p', genre = 'Any', refreshRate = 60 } = {}) {
  const eligible = items.filter(item => item.price <= budget && item.specs?.gpu?.perf);
  if (!eligible.length) return [];
  const ranking = (a, b) => (b.gameScore || b.valuePer1k || b.score || 0) - (a.gameScore || a.valuePer1k || a.score || 0);
  const value = [...eligible].sort((a, b) => (b.valuePer1k || 0) - (a.valuePer1k || 0) || a.price - b.price)[0];
  const safest = [...eligible].sort((a, b) => (a.flags?.filter(x => x.level === 'warn').length || 0) - (b.flags?.filter(x => x.level === 'warn').length || 0) || ranking(a, b))[0];
  const fastest = [...eligible].sort(ranking)[0];
  const picks = [['Best value', value, 'Compare the listed parts and warranty before buying.'], ['Safest', safest, 'Fewer listed cautions do not verify a listing; check this carefully.'], ['Fastest', fastest, `${resolution} at ${refreshRate} Hz is a rough guide; games and settings matter.`]];
  const context = genre === 'Any' ? '' : ` for ${genre.toLowerCase()}`;
  return picks.filter(([, item], index) => item && picks.findIndex(([, other]) => other.id === item.id) === index)
    .map(([label, item, downside]) => ({ label, item, downside: label === 'Fastest' ? `${downside}${context}` : downside }));
}