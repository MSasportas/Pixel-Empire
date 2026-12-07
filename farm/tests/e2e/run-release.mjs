// Release check on the real production bundle, served under the GitHub Pages path.
// Build first:  npm run build:pages     Usage: node tests/e2e/run-release.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { startPreview, launchArgs } from './server.mjs';

const BASE = '/Pixel-Empire/farm/';
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failures++;
};

// The test-only hook must never ship.
const js = readdirSync('dist/assets').filter((f) => f.endsWith('.js')).map((f) => readFileSync(join('dist/assets', f), 'utf8')).join('\n');
check('production bundle has no test hook', !js.includes('__farmTest'));
const html = readFileSync('dist/index.html', 'utf8');
check('index.html uses relative or Pages paths only', !/(src|href)="\/(?!Pixel-Empire\/farm\/)/.test(html));

const { url: root, close } = await startPreview(BASE);
const url = root.endsWith(BASE) ? root : new URL(BASE, root).href;
const browser = await chromium.launch({ args: launchArgs });
try {
  for (const [name, viewport, mobile] of [['desktop', { width: 1280, height: 800 }, false], ['phone', { width: 390, height: 844 }, true]]) {
    const ctx = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile });
    const page = await ctx.newPage();
    const errors = [], bad = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
    await page.goto(url);
    await page.waitForSelector('.hud', { timeout: 20000 });
    await page.waitForTimeout(2000);
    check(`${name}: game starts from the production bundle`, (await page.locator('canvas').count()) === 1 && (await page.locator('.toolbar').count()) === 1);
    check(`${name}: test hook absent at runtime`, await page.evaluate(() => !('__farmTest' in window)));
    check(`${name}: every file loads under ${BASE}`, bad.length === 0, bad.join(', '));
    check(`${name}: no errors`, errors.length === 0, errors.join(' | '));
    await page.goto(url + '#reference');
    await page.reload();
    await page.waitForSelector('.hud');
    await page.waitForTimeout(2000);
    check(`${name}: reference farm opens`, (await page.textContent('.hud'))?.includes('12,480') ?? false);
    await ctx.close();
  }
} finally {
  await browser.close();
  await close();
}
console.log(failures ? `${failures} check(s) failed` : 'Release checks passed');
process.exit(failures ? 1 : 0);
