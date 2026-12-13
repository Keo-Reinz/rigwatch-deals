import { GPUS, CPUS } from './parts-data.mjs';

// Only catalogue keys and bounded numbers can cross the clipboard boundary.
const part = (catalog, key) => Object.hasOwn(catalog, key) ? catalog[key].name : '';
const positive = value => Number.isFinite(value) && value > 0 && value <= 1000000;
export function shareFields(specs, price) {
  const fields = new URLSearchParams();
  if (part(GPUS, specs.gpu?.key)) fields.set('gpu', specs.gpu.key);
  if (part(CPUS, specs.cpu?.key)) fields.set('cpu', specs.cpu.key);
  if (positive(specs.ram?.gb)) fields.set('ram', specs.ram.gb);
  if (positive(specs.storageTotalGB)) fields.set('storage', specs.storageTotalGB);
  if (!fields.size || !positive(price)) return '';
  fields.set('price', price);
  return fields.toString();
}
export function sharedCheck(fragment) {
  const fields = new URLSearchParams(fragment.replace(/^#/, ''));
  const price = Number(fields.get('price')), ram = Number(fields.get('ram')), storage = Number(fields.get('storage'));
  const title = [part(GPUS, fields.get('gpu')), part(CPUS, fields.get('cpu')),
    positive(ram) && ram + ' GB RAM', positive(storage) && storage + ' GB storage'].filter(Boolean).join(' ');
  return title && positive(price) ? { title, price, shipping: null } : null;
}
