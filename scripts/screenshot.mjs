// Test-Screenshot der gebauten Version (dist/) – nur für die Entwicklung.
// Startet Vites Vorschau-Server, öffnet das Spiel in einem unsichtbaren Microsoft Edge,
// speichert ein Bildschirmfoto und gibt die Meldungen der Browser-Konsole aus.
//
// Aufruf:   npm run build
//           npm run screenshot -- bild.png [--wait=4000] [--query=quality=hoch] [--keys=F3,F4]
//                                          [--look=dx,dy] [--width=1280] [--height=720]
// --look bewegt die Maus um dx/dy Pixel (Umsehen), --keys drückt Tasten nacheinander.
import { existsSync } from 'node:fs';
import { preview } from 'vite';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const arg = args.find((a) => a.startsWith(`--${name}=`));
  return arg ? arg.slice(name.length + 3) : fallback;
};
const out = args.find((a) => !a.startsWith('--')) ?? 'screenshot.png';
const wait = Number(option('wait', '4000'));
const query = option('query', '');
const keys = option('keys', '').split(',').filter(Boolean);
const look = option('look', '').split(',').filter(Boolean).map(Number);
const width = Number(option('width', '1280'));
const height = Number(option('height', '720'));

if (!existsSync('dist/index.html')) {
  console.error('Kein Build gefunden. Bitte zuerst "npm run build" ausführen.');
  process.exit(1);
}

const server = await preview({ preview: { port: 4173, open: false }, logLevel: 'error' });
const base = server.resolvedUrls?.local?.[0] ?? 'http://localhost:4173/';
const url = query ? `${base}?${query}` : base;
const logs = [];
let browser;
try {
  browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('console', (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));
  page.on('pageerror', (err) => logs.push(`[Seitenfehler] ${err.message}`));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(wait);
  if (look.length === 2) {
    const cx = width / 2;
    const cy = height / 2;
    await page.mouse.move(cx, cy);
    // Zwei Klicks: Maus einfangen – oder, falls der Browser das verweigert, Ersatzmodus auslösen.
    for (let i = 0; i < 2; i++) {
      await page.mouse.down();
      await page.mouse.up();
      await page.waitForTimeout(400);
    }
    // Mit gedrückter Taste ziehen: funktioniert eingefangen und im Ersatzmodus.
    await page.mouse.down();
    await page.mouse.move(cx + look[0], cy + look[1], { steps: 20 });
    await page.mouse.up();
    await page.waitForTimeout(500);
    logs.push(`[Test] Maus eingefangen: ${await page.evaluate(() => document.pointerLockElement !== null)}`);
  }
  for (const key of keys) {
    await page.keyboard.press(key);
    await page.waitForTimeout(400);
  }
  if (keys.length) await page.waitForTimeout(600);
  await page.screenshot({ path: out });
  console.log(`Adresse: ${url}`);
  console.log(logs.length ? logs.join('\n') : '(keine Konsolenmeldungen)');
  console.log(`Bild gespeichert: ${out}`);
} finally {
  await browser?.close();
  await server.close();
}
