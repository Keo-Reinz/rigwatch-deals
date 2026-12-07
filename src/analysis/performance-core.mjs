// Ported from the Rigwatch app repository/server/engine/performance.mjs, version 0.1.0-beta.19.
import { GAME_CPU_TIERS, GAME_GPU_INDEX, GAME_PRESETS } from './parts-data.mjs';

const RESOLUTIONS = ['1080p', '1440p', '4K'];
const REFERENCE_GPU = GAME_GPU_INDEX['rtx 5060'];

function fpsBand(estimate) {
  const step = estimate < 50 ? 5 : estimate < 150 ? 10 : 25;
  return [Math.max(0, Math.floor(estimate * 0.85 / step) * step), Math.ceil(estimate * 1.15 / step) * step];
}

/** Builds an estimator for rounded native High FPS ranges with ray tracing off. */
export function gameBandEstimator(specs) {
  const { gpu, cpu } = specs;
  const index = GAME_GPU_INDEX[gpu?.key];
  if (!index || !Number.isFinite(cpu?.perf) || specs.noGpu || specs.suspect || specs.partsConflict) return null;
  const cpuFactor = GAME_CPU_TIERS.find(([minimum]) => cpu.perf >= minimum)?.[1] ?? 0.48;
  const scales = [(index / REFERENCE_GPU) ** 0.82, index / REFERENCE_GPU];
  return ({ fps, cpuCeiling, vramSensitive, fpsCap }, resolution) => {
    const i = resolution === '1080p' ? 0 : 1;
    const is4k = resolution === '4K';
    const memoryFactor = vramSensitive && (gpu.vram ?? 8) <= (is4k ? 12 : i === 0 ? 6 : 8) ? 0.85 : 1;
    // Estimate the extra graphics load off the 1440p profile, before applying the CPU ceiling.
    const resolutionFactor = is4k ? 0.55 : 1;
    const band = fpsBand(Math.min(fps[i] * scales[i] * memoryFactor * resolutionFactor, cpuCeiling * cpuFactor));
    return fpsCap ? band.map(bound => Math.min(bound, fpsCap)) : band;
  };
}

export function performanceBands(specs) {
  const estimate = gameBandEstimator(specs);
  if (!estimate) return null;
  const games = GAME_PRESETS.map(game => {
    const { name, competitive = false } = game;
    const bands = Object.fromEntries(RESOLUTIONS.map(resolution => [resolution, estimate(game, resolution)]));
    return { name, competitive, bands };
  });
  return { games, competitive1440p: games.filter(game => game.competitive).every(game => game.bands['1440p'][0] >= 100) };
}
