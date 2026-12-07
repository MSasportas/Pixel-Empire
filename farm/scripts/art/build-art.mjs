// Reproducible art build: draws every sprite from code (original art, no external assets),
// rasterises at 2x in headless Chromium, packs a texture atlas and writes the sprite manifest.
//
//   npm run art
//
// Output: public/assets/atlas/farm.png + farm.json, public/assets/terrain/grass.png,
//         public/assets/asset-manifest.json, docs/qa/contact-sheet.png
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { P } from './lib.mjs';
import { ESTATE_ASSETS } from './estate.mjs';
import { VEHICLE_ASSETS } from './vehicles.mjs';
import { DEPTH_ASSETS } from './depth.mjs';
import { FARMBIZ_ASSETS } from './farmbiz.mjs';
import { grassTexture, plot } from './terrain.mjs';
import { crop, cropIcon, CROP_IDS } from './crops.mjs';
import { tree, TREE_IDS, cow, sheep, fence, hayBale, barn, farmhouse, farmer, readyBadge, coinFx, xpFx, arrowFx, warnFx, dustFx } from './objects.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCALE = 2;
const PAD = 3; // px padding between frames at export resolution
const MAX_W = 2048;

const assets = [
  plot('plowed'), plot('fallow'), plot('withered'),
  ...CROP_IDS.flatMap((c) => [0, 1, 2, 3, 4, 5].map((s) => crop(c, s))),
  ...CROP_IDS.map((c) => cropIcon(c)),
  ...TREE_IDS.flatMap((t) => [tree(t, true), tree(t, false)]),
  cow(), sheep(), fence(0), fence(1), hayBale(), barn(), farmhouse(), farmer(),
  readyBadge(), coinFx(), xpFx(), arrowFx(), warnFx(), dustFx(),
  ...ESTATE_ASSETS(),
  ...VEHICLE_ASSETS(),
  ...DEPTH_ASSETS(),
  ...FARMBIZ_ASSETS(),
];

const pivotPoint = (a) => {
  if (a.pivot === 'raw') return [0, 0];
  const { w, h } = a.footprint;
  return a.pivot === 'center' ? P(w / 2, h / 2) : P(w, h);
};

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<html><body style="margin:0;background:transparent"></body></html>');

// 1. Rasterise every asset at 2x, measuring its bounds in the browser.
const frames = await page.evaluate(async ({ assets, SCALE }) => {
  const NS = 'http://www.w3.org/2000/svg';
  const out = [];
  for (const a of assets) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '1000');
    svg.setAttribute('height', '1000');
    svg.innerHTML = `<g id="c">${a.svg}</g>`;
    document.body.appendChild(svg);
    const bb = svg.querySelector('#c').getBBox();
    svg.remove();
    const m = 3; // margin for strokes and blur
    const x = Math.floor(bb.x - m), y = Math.floor(bb.y - m);
    const w = Math.ceil(bb.x + bb.width + m) - x, h = Math.ceil(bb.y + bb.height + m) - y;
    const text = `<svg xmlns="${NS}" viewBox="${x} ${y} ${w} ${h}" width="${w * SCALE}" height="${h * SCALE}">${a.svg}</svg>`;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = w * SCALE; c.height = h * SCALE;
    c.getContext('2d').drawImage(img, 0, 0);
    out.push({ key: a.key, x, y, w, h, png: c.toDataURL('image/png'), svg: text });
  }
  return out;
}, { assets, SCALE });

// 2. Deterministic shelf packing (tallest first, then by key).
const order = frames.map((fr, i) => i).sort((a, b) => frames[b].h - frames[a].h || frames[a].key.localeCompare(frames[b].key));
let cx = PAD, cy = PAD, shelf = 0;
const place = {};
for (const i of order) {
  const fr = frames[i];
  const W = fr.w * SCALE, H = fr.h * SCALE;
  if (cx + W + PAD > MAX_W) { cx = PAD; cy += shelf + PAD; shelf = 0; }
  place[fr.key] = { x: cx, y: cy, w: W, h: H };
  cx += W + PAD;
  shelf = Math.max(shelf, H);
}
const atlasW = MAX_W;
const atlasH = 2 ** Math.ceil(Math.log2(cy + shelf + PAD));

const atlasPng = await page.evaluate(async ({ frames, place, atlasW, atlasH }) => {
  const c = document.createElement('canvas');
  c.width = atlasW; c.height = atlasH;
  const g = c.getContext('2d');
  for (const fr of frames) {
    const img = new Image();
    img.src = fr.png;
    await img.decode();
    const p = place[fr.key];
    g.drawImage(img, p.x, p.y);
  }
  return c.toDataURL('image/png');
}, { frames, place, atlasW, atlasH });

// 3. Grass texture (seamless, screen-space).
const g = grassTexture(128);
const grassPng = await page.evaluate(async ({ g, SCALE }) => {
  const text = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${g.width} ${g.height}" width="${g.width * SCALE}" height="${g.height * SCALE}">${g.raw}</svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = g.width * SCALE; c.height = g.height * SCALE;
  c.getContext('2d').drawImage(img, 0, 0);
  return c.toDataURL('image/png');
}, { g, SCALE });

// 4. Contact sheet for art review.
const sheetPng = await page.evaluate(async ({ frames, SCALE }) => {
  const cell = 200, cols = 8, rows = Math.ceil(frames.length / cols);
  const c = document.createElement('canvas');
  c.width = cols * cell; c.height = rows * (cell + 20);
  const g = c.getContext('2d');
  g.fillStyle = '#5DA947'; g.fillRect(0, 0, c.width, c.height);
  g.font = '12px sans-serif'; g.fillStyle = '#10200a'; g.textAlign = 'center';
  for (let i = 0; i < frames.length; i++) {
    const fr = frames[i];
    const img = new Image(); img.src = fr.png; await img.decode();
    const s = Math.min(1, (cell - 10) / Math.max(fr.w * SCALE, fr.h * SCALE));
    const col = i % cols, row = Math.floor(i / cols);
    const w = fr.w * SCALE * s, h = fr.h * SCALE * s;
    g.drawImage(img, col * cell + (cell - w) / 2, row * (cell + 20) + (cell - h) / 2, w, h);
    g.fillText(fr.key, col * cell + cell / 2, row * (cell + 20) + cell + 14);
  }
  return c.toDataURL('image/png');
}, { frames, SCALE });
await browser.close();

const b64 = (d) => Buffer.from(d.split(',')[1], 'base64');
const outDir = join(ROOT, 'public', 'assets');
mkdirSync(join(outDir, 'atlas'), { recursive: true });
mkdirSync(join(outDir, 'terrain'), { recursive: true });
mkdirSync(join(ROOT, 'docs', 'qa'), { recursive: true });
mkdirSync(join(ROOT, 'assets', 'source', 'generated-svg'), { recursive: true });

writeFileSync(join(outDir, 'atlas', 'farm.png'), b64(atlasPng));
writeFileSync(join(outDir, 'terrain', 'grass.png'), b64(grassPng));
writeFileSync(join(ROOT, 'docs', 'qa', 'contact-sheet.png'), b64(sheetPng));

const phaserAtlas = { frames: {}, meta: { app: 'scripts/art/build-art.mjs', image: 'farm.png', size: { w: atlasW, h: atlasH }, scale: '1' } };
const manifest = { version: 1, scale: SCALE, sprites: {} };
const sourceHash = createHash('sha256');
for (const file of ['lib.mjs', 'terrain.mjs', 'crops.mjs', 'objects.mjs', 'estate.mjs', 'vehicles.mjs', 'depth.mjs', 'farmbiz.mjs', 'build-art.mjs']) sourceHash.update(readFileSync(join(ROOT, 'scripts', 'art', file)));
for (const fr of frames) {
  const p = place[fr.key];
  phaserAtlas.frames[fr.key] = { frame: p, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, ...{ w: p.w, h: p.h } }, sourceSize: { w: p.w, h: p.h } };
  const a = assets.find((x) => x.key === fr.key);
  const [px, py] = pivotPoint(a);
  manifest.sprites[fr.key] = {
    key: fr.key,
    atlas: 'farm',
    frame: fr.key,
    logicalWidth: fr.w,
    logicalHeight: fr.h,
    pivot: { x: +((px - fr.x) / fr.w).toFixed(4), y: +((py - fr.y) / fr.h).toFixed(4) },
    pivotMode: a.pivot,
    footprint: a.footprint,
    layer: a.layer,
    scale: SCALE,
    provenance: 'original: procedural SVG by scripts/art (asset register ART-001)',
  };
  writeFileSync(join(ROOT, 'assets', 'source', 'generated-svg', fr.key + '.svg'), fr.svg);
}
manifest.sourceHash = sourceHash.digest('hex').slice(0, 16);
writeFileSync(join(outDir, 'atlas', 'farm.json'), JSON.stringify(phaserAtlas, null, 1));
writeFileSync(join(outDir, 'asset-manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`Built ${frames.length} sprites into a ${atlasW}x${atlasH} atlas (source ${manifest.sourceHash}).`);
