// Ported from the Rigwatch app repository/web/gpu-series.js, version 0.1.0-beta.19.
export const GPU_SERIES = Object.freeze(['RTX 50', 'RTX 40', 'RTX 30', 'RTX 20', 'RX 9000', 'RX 7000', 'RX 6000']);
export const OLDER_GPU_SERIES = Object.freeze(['RTX 40', 'RTX 30', 'RX 7000', 'RX 6000']);
export const OLDER_GPU_LABEL = 'Older graphics (RTX 40 and 30, RX 7000 and 6000)';

export function gpuSeries(gpu) {
  const model = gpu?.key ?? gpu?.name ?? '';
  const match = /^(?:RTX\s*(50|40|30|20)\d{2}|RX\s*([976])\d{3})\b/i.exec(model);
  return match ? (match[1] ? `RTX ${match[1]}` : `RX ${match[2]}000`) : null;
}

export function validGpuSeries(values) {
  return Array.isArray(values) && values.length <= GPU_SERIES.length && values.every(v => GPU_SERIES.includes(v));
}
