#!/usr/bin/env node
/**
 * Renderiza una tarjeta HTML a PNG optimizado para LinkedIn (1200x1200).
 *
 *   node .scripts/linkedin-card/render.cjs <nombre-tarjeta>
 *
 * Lee  .scripts/linkedin-card/<nombre>.html
 * Deja src/assets/images/linkedin/<nombre>.png
 *
 * Las fuentes Atkinson Hyperlegible del sitio se incrustan en base64 para que
 * Chrome las resuelva sin depender de file:// ni de tenerlas instaladas.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const CARD_DIR = __dirname;
const OUT_DIR = path.join(ROOT, 'src/assets/images/linkedin');
const FONT_DIR = path.join(ROOT, 'public/fonts/Atkinson_Hyperlegible');

const SIZE = 1200; // cuadrado: LinkedIn no lo recorta en el feed

const FONTS = [
  { file: 'AtkinsonHyperlegible-Regular.woff2', family: 'Atkinson', weight: 400 },
  { file: 'AtkinsonHyperlegible-Bold.woff2', family: 'Atkinson', weight: 700 },
  { file: 'AtkinsonHyperlegibleMono-Regular.woff2', family: 'AtkinsonMono', weight: 400 },
];

const name = process.argv[2];
if (!name) {
  console.error('Uso: node .scripts/linkedin-card/render.cjs <nombre-tarjeta>');
  process.exit(1);
}

const src = path.join(CARD_DIR, `${name}.html`);
if (!fs.existsSync(src)) {
  console.error(`No existe la tarjeta: ${src}`);
  process.exit(1);
}

const faces = FONTS.map(({ file, family, weight }) => {
  const b64 = fs.readFileSync(path.join(FONT_DIR, file)).toString('base64');
  return `@font-face{font-family:"${family}";font-weight:${weight};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${b64}) format("woff2")}`;
}).join('\n');

const html = fs.readFileSync(src, 'utf8').replace('/*FONTS*/', faces);

const tmp = path.join(os.tmpdir(), `linkedin-card-${name}-${process.pid}.html`);
fs.writeFileSync(tmp, html);

fs.mkdirSync(OUT_DIR, { recursive: true });
const out = path.join(OUT_DIR, `${name}.png`);

try {
  execFileSync('google-chrome', [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--virtual-time-budget=3000',
    `--window-size=${SIZE},${SIZE}`,
    `--screenshot=${out}`,
    `file://${tmp}`,
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
} finally {
  fs.unlinkSync(tmp);
}

const { size } = fs.statSync(out);
console.log(`✓ ${path.relative(ROOT, out)} — ${SIZE}x${SIZE}, ${(size / 1024).toFixed(0)} KB`);
