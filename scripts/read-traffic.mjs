// Decrypts a weekly traffic report (reports/traffic-<date>.enc) with the owner's private key, kept outside the repository.
// node scripts/read-traffic.mjs <private-key.pem> [report.enc]   (newest report when none is given)
import fs from 'node:fs';
import crypto from 'node:crypto';
const [keyFile, given] = process.argv.slice(2);
if (!keyFile) { console.error('Usage: node scripts/read-traffic.mjs <private-key.pem> [report.enc]'); process.exit(1); }
const file = given || 'reports/' + fs.readdirSync('reports').filter(n => n.endsWith('.enc')).sort().at(-1);
const box = JSON.parse(fs.readFileSync(file, 'utf8'));
const key = crypto.privateDecrypt({ key: fs.readFileSync(keyFile, 'utf8'), oaepHash: 'sha256' }, Buffer.from(box.key, 'base64'));
const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(box.iv, 'base64'));
d.setAuthTag(Buffer.from(box.tag, 'base64'));
console.log(Buffer.concat([d.update(Buffer.from(box.data, 'base64')), d.final()]).toString('utf8'));
