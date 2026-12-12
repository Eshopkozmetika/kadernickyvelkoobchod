// Snímky obrazovky na kontrolu vzhľadu: node tools/shot.mjs [šírka] -> shots/<názov>.png
// Meria aj presné rozmery a polohy prvkov: node tools/shot.mjs 1440 "#grid .card"
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = 'file://' + path.join(root, 'site/index.html');
const width = +(process.argv[2] || 1440), sel = process.argv[3];
const launch = process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME, args: ['--no-sandbox'] } : {};
const b = await chromium.launch(launch);
const p = await b.newPage({ viewport: { width, height: 900 } });
await p.goto(url); await p.waitForTimeout(400);
fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
const snap = async n => { await p.screenshot({ path: path.join(root, `shots/${n}-${width}.png`), fullPage: true }); };
const lvl = n => p.click(`#viewseg [data-l="${n}"]`);
await snap('1-obchod-navstevnik');
await lvl(2); await snap('2-obchod-kaderník');
for (const k of ['colors', 'promo', 'admin', 'audit']) { await p.click(`#menu [data-go="${k}"]`); if (k === 'promo') await p.click('#pstart').catch(() => {}); await snap('3-' + k); }
if (sel) {
  const r = await p.$$eval(sel, els => els.map(e => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 }; }));
  console.log(JSON.stringify(r, null, 1));
}
await b.close();
