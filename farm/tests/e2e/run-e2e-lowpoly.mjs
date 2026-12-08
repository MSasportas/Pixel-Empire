// Low-poly prototype: every supported action still works on the showcase farm with the new art.
// Build first:  npx vite build --mode e2e --base=/Pixel-Empire/farm/
import { chromium } from 'playwright';
import { startPreview, launchArgs } from './server.mjs';

const BASE = '/Pixel-Empire/farm/';
const { url: root, close } = await startPreview(BASE);
const url = (root.endsWith(BASE) ? root : new URL(BASE, root).href) + '#showcase';
const browser = await chromium.launch({ args: launchArgs });
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failures++;
};

const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (/frame|texture|404|not found/i.test(m.text()) && m.type() !== 'log') errors.push(m.text()); });
page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
await page.goto(url);
await page.waitForSelector('.hud');
await page.waitForTimeout(1500);
const state = () => page.evaluate(() => window.__farmTest.state());
const coins = async () => (await state()).coins;
const find = async (fn) => (await state()).entities.find(fn);
const fit = async () => { await page.click('[aria-label="Fit farm to screen"]'); await page.waitForTimeout(250); };
const zoomIn = async (n) => { for (let i = 0; i < n; i++) await page.click('[aria-label="Zoom in"]'); await page.waitForTimeout(250); };
const at = (x, y) => page.evaluate(([x, y]) => window.__farmTest.toScreen(x, y), [x, y]);
const click = async (x, y, dy = 0) => { const p = await at(x, y); await page.mouse.click(p.x, p.y + dy); await page.waitForTimeout(1200); };

const manifest = await page.evaluate(() => fetch('assets/lowpoly/manifest-lowpoly.json').then((r) => r.json()));
check('low-poly art set is loaded', manifest.artSet === 'lowpoly' && !!manifest.sprites['crop.carrot.ripe']);
const s0 = await state();
check('showcase farm: 48 crop plots', s0.entities.filter((e) => e.type === 'plot').length === 48);
check('showcase farm: barn, farmhouse, cows, hens, trees', ['barn', 'farmhouse', 'cow', 'chicken', 'apple', 'cherry'].every((d) => s0.entities.some((e) => e.defId === d)));

// harvest ripe wheat
await fit(); await zoomIn(2);
let c = await coins();
await click(8, 8);
let plot = await find((e) => e.type === 'plot' && e.x === 6 && e.y === 6);
check('harvest ripe wheat', !plot.crop && (await coins()) === c + 115, `${c} -> ${await coins()}`);

// plant carrots on the empty plowed plot
c = await coins();
await click(28, 20);
await page.waitForSelector('.market');
await page.click('.card:has-text("Carrots") .card-buy');
await page.waitForTimeout(1300);
plot = await find((e) => e.type === 'plot' && e.x === 26 && e.y === 18);
check('plant carrots', plot.crop?.cropId === 'carrot' && (await coins()) === c - 20, `${c} -> ${await coins()}`);

// plow the harvested plot
await page.click('button:has-text("Plow")');
await click(28, 29);
plot = await find((e) => e.type === 'plot' && e.x === 26 && e.y === 27);
check('plow a harvested plot', plot && !plot.fallow, JSON.stringify(plot));
await page.click('button:has-text("Multi-tool")');

// collect from a cow (ready) and harvest an apple tree (ready)
await fit(); await zoomIn(3);
const cow = await find((e) => e.defId === 'cow' && e.x === 36 && e.y === 17);
c = await coins();
await click(37, 18, -14);
const cow2 = await find((e) => e.id === cow.id);
check('collect milk from a cow', cow2.cycleStartedAt > cow.cycleStartedAt && (await coins()) > c, `${c} -> ${await coins()}`);
await fit(); await zoomIn(1);
const tree = await find((e) => e.defId === 'apple' && e.x === 8 && e.y === 44);
c = await coins();
await click(8.5, 44.5, -30);
const tree2 = await find((e) => e.id === tree.id);
check('harvest an apple tree', tree2.cycleStartedAt > tree.cycleStartedAt && (await coins()) > c, `${c} -> ${await coins()}`);

// buy and place a decoration, then move it
await fit(); await zoomIn(2);
await page.click('button:has-text("Market")');
await page.click('.tabs button:has-text("Decorations")');
await page.click('.card:has-text("Apple Crate") .card-buy');
await click(40.5, 46.5);
await page.click('.placing-bar button:has-text("Done")');
const crate = await find((e) => e.defId === 'crate' && e.x === 40 && e.y === 46);
check('buy and place an apple crate', !!crate);
await page.click('button:has-text("Move")');
await click(40.5, 46.5, -6);
await click(43.5, 46.5);
const moved = await find((e) => e.id === crate?.id);
check('move the crate', moved?.x === 43 && moved?.y === 46, JSON.stringify(moved));
await page.click('button:has-text("Multi-tool")').catch(() => {});

// pan and zoom
const z0 = await page.textContent('.zoom-readout, [class*="zoom"]').catch(() => null);
await zoomIn(2);
const z1 = await page.textContent('.zoom-readout, [class*="zoom"]').catch(() => null);
check('zoom changes', z0 !== z1, `${z0} -> ${z1}`);

// save and load
const before = await state();
await page.reload();
await page.waitForSelector('.hud');
await page.waitForTimeout(1500);
const after = await state();
check('everything survives reload', after.coins === before.coins && after.entities.length === before.entities.length
  && after.entities.find((e) => e.id === crate?.id)?.x === 43, `${before.coins}/${after.coins}`);
check('no page errors or missing files', errors.length === 0, errors.join(' | '));
await browser.close();
close();
console.log(failures ? `${failures} low-poly check(s) FAILED` : 'All low-poly browser checks passed');
process.exitCode = failures ? 1 : 0;
