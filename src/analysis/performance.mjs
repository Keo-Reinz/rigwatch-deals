// Ported from Rigwatch source/server/engine/performance.mjs, version 0.1.0-beta.19.
import { gameBandEstimator, performanceBands } from './performance-core.mjs';
export { gameBandEstimator, performanceBands };
export function performanceHint(specs = {}) {
  const bands = performanceBands(specs);
  if (!bands?.games?.length) return 'Rough performance guidance only: results depend on the game, settings and full PC configuration.';
  const resolutions = ['1080p', '1440p', '4K'];
  const text = resolutions.map(size => {
    const values = bands.games.map(game => game.bands[size]).filter(Array.isArray);
    if (!values.length) return null;
    return `${size}: about ${Math.min(...values.map(value => value[0]))}-${Math.max(...values.map(value => value[1]))} FPS`;
  }).filter(Boolean).join('; ');
  return text ? `Rough expected gaming performance: ${text}. Actual results vary by game, settings and cooling.` : 'Rough performance guidance only: results depend on the game, settings and full PC configuration.';
}
