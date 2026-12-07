import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const readJson = async file => JSON.parse(await fs.readFile(path.join(root, file), 'utf8'));
export const writeJson = async (file, value) => {
  const target = path.join(root, file);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, `${JSON.stringify(value, null, 2)}\n`);
};
export const siteConfig = JSON.parse(await fs.readFile(path.join(root, 'config/site.json'), 'utf8'));
siteConfig.siteUrl = process.env.SITE_URL || siteConfig.siteUrl;
export const dollars = value => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(value);
