import fs from 'node:fs/promises';
import crypto from 'node:crypto';

export async function writeReport(kind, today, markdown) {
  if (!['traffic', 'clicks'].includes(kind) || !/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error('INVALID_REPORT');
  const publicKey = await fs.readFile('config/traffic-public-key.pem', 'utf8');
  const key = crypto.randomBytes(32), iv = crypto.randomBytes(12), cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(markdown, 'utf8'), cipher.final()]);
  const box = { v: 1, key: crypto.publicEncrypt({ key: publicKey, oaepHash: 'sha256' }, key).toString('base64'), iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') };
  await fs.mkdir('reports', { recursive: true });
  const file = `reports/${kind}-${today}.enc`;
  await fs.writeFile(file, JSON.stringify(box));
  if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, `report=${file}\n`);
}
