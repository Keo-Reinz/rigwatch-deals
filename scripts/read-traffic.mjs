// Run locally with the owner's external private key. Defaults to the newest traffic report.
import fs from 'node:fs';
import crypto from 'node:crypto';
const args = process.argv.slice(2);
const [keyFile, given] = args.filter(arg => arg !== '--clicks');
if (!keyFile) { console.error('Usage: node scripts/read-traffic.mjs <private-key.pem> [report.enc | --clicks]'); process.exit(1); }
const kind = args.includes('--clicks') ? 'clicks' : 'traffic';
const newest = () => fs.readdirSync('reports').filter(n => /^(traffic|clicks)-\d{4}-\d{2}-\d{2}\.enc$/.test(n) && n.startsWith(kind + '-')).sort().at(-1);
const name = given || newest();
if (!name) { console.error('No matching report found.'); process.exit(1); }
const file = given || 'reports/' + name;
const box = JSON.parse(fs.readFileSync(file, 'utf8'));
const key = crypto.privateDecrypt({ key: fs.readFileSync(keyFile, 'utf8'), oaepHash: 'sha256' }, Buffer.from(box.key, 'base64'));
const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(box.iv, 'base64'));
d.setAuthTag(Buffer.from(box.tag, 'base64'));
console.log(Buffer.concat([d.update(Buffer.from(box.data, 'base64')), d.final()]).toString('utf8'));
