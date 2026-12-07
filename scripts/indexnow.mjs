// Tell IndexNow search engines (Bing, Yandex, Seznam, Naver; Bing also feeds DuckDuckGo, Yahoo and Ecosia)
// about the site's pages after each deploy. Only public page addresses are sent.
import fs from 'node:fs/promises';
import { siteConfig } from '../src/util.mjs';

export const INDEXNOW_KEY = '3004f542c5c98759bed8e4eb653cf207';
const host = new URL(siteConfig.siteUrl).host;
const sitemap = await fs.readFile('dist/sitemap.xml', 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).filter(u => new URL(u).host === host);
if (!urls.length) { console.log('IndexNow: no URLs'); process.exit(0); }
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${siteConfig.siteUrl.replace(/\/$/, '')}/${INDEXNOW_KEY}.txt`, urlList: urls.slice(0, 10000) })
});
console.log(`IndexNow: sent ${urls.length} URLs, status ${res.status}`);
