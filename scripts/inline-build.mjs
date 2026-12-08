// Einzeldatei-Build: setzt den Vite-Build (dist/) zu einer einzigen HTML-Datei zusammen
// (dist-single/index.html). Die Datei enthält das ganze Spiel und läuft auch per Doppelklick
// ohne Server. Vorbild: Abyssal.
//
// Aufruf:   npm run build:single   (baut zuerst normal, dann die Einzeldatei)
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const OUT_DIR = 'dist-single';

function fail(message) {
  console.error(`Einzeldatei-Build abgebrochen: ${message}`);
  process.exit(1);
}

if (!existsSync(join(DIST, 'index.html'))) fail('Kein Build gefunden. Bitte zuerst "npm run build" ausführen.');

const inlined = new Set();
const read = (file) => {
  inlined.add(file);
  return readFileSync(join(DIST, file), 'utf8');
};

let html = readFileSync(join(DIST, 'index.html'), 'utf8');

// Stylesheets einbetten
html = html.replace(/<link\b[^>]*>/g, (tag) => {
  const href = /\bhref="\.\/([^"]+\.css)"/.exec(tag)?.[1];
  if (!/\brel="stylesheet"/.test(tag) || !href) return tag;
  return `<style>\n${read(href)}\n</style>`;
});

// Skripte einbetten
let scripts = 0;
html = html.replace(/<script\b[^>]*><\/script>/g, (tag) => {
  const src = /\bsrc="\.\/([^"]+\.js)"/.exec(tag)?.[1];
  if (!src) return tag;
  const code = read(src);
  // Diese Zeichenfolgen würden das Skript im HTML vorzeitig beenden oder den Parser verwirren.
  if (/<\/script|<!--/i.test(code)) fail(`${src} enthält "</script" oder "<!--" und lässt sich nicht sicher einbetten.`);
  scripts++;
  const type = /\btype="module"/.test(tag) ? ' type="module"' : '';
  return `<script${type}>\n${code}\n</script>`;
});
if (scripts === 0) fail('Im Build wurde kein Skript gefunden.');

// Alles, was jetzt noch im Ordner assets liegt, würde der Einzeldatei fehlen.
const leftovers = existsSync(join(DIST, 'assets'))
  ? readdirSync(join(DIST, 'assets')).filter((file) => !inlined.has(`assets/${file}`))
  : [];
if (leftovers.some((file) => file.endsWith('.js'))) {
  fail(`Der Build besteht aus mehreren Skript-Teilen (${leftovers.join(', ')}); eine Einzeldatei ginge dann nicht vollständig.`);
}

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, 'index.html'), html);
console.log(`${OUT_DIR}/index.html geschrieben (${Math.round(Buffer.byteLength(html) / 1024)} KB)`);
if (leftovers.length) console.log(`Hinweis: nicht eingebettet: ${leftovers.join(', ')}`);
