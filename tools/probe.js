// Debug a heist quickly: log story + car state every 2s.
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-gpu-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  page.on('pageerror', (e) => console.log('ERR', e.message));
  await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'load' });
  await page.waitForTimeout(800);
  await page.evaluate(() => { window.__vault.story.startHeist(); window.__speed = 20; });
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(2000);
    console.log(JSON.stringify(await page.evaluate(() => {
      const v = window.__vault, s = v.story;
      const f = (c) => ({ m: c.mode, x: +c.x.toFixed(1), z: +c.z.toFixed(1) });
      return { ph: s.phase, escT: +(s.escapeT || 0).toFixed(1), sedan: f(s.sedan), c21: f(s.car21), c22: f(s.car22), siren: v.traffic.sirenOn, ev: s.events.length };
    })));
    const ph = await page.evaluate(() => window.__vault.story.phase);
    if (ph === 'bail') break;
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
