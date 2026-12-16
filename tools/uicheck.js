// UI smoke test: every control changes the state it claims to change.
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const assert = require('assert');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-gpu-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const state = () => page.evaluate(() => {
    const v = window.__vault;
    return {
      phase: v.weather.phase, rain: v.weather.rain, lid: v.story.lidMode,
      raw: v.stage.raw, dither: v.stage.dither, outlines: v.stage.outlines,
      pixel: v.stage.pixelSize, theme: document.body.dataset.theme, paused: v.ui.paused,
      heist: v.story.phase, yaw: v.stage.yaw,
    };
  });

  await page.click('#pause');
  assert.equal((await state()).paused, true);
  await page.click('#pause');

  await page.click('[data-phase="night"]');
  assert.equal((await state()).phase, 'night');
  await page.click('[data-phase="day"]');

  await page.check('#rain');
  assert.equal((await state()).rain, true);
  await page.uncheck('#rain');

  await page.click('[data-lid="On"]');
  assert.equal((await state()).lid, 'On');
  await page.click('[data-lid="Auto"]');

  await page.check('#raw'); assert.equal((await state()).raw, true); await page.uncheck('#raw');
  await page.check('#dither'); assert.equal((await state()).dither, true); await page.uncheck('#dither');
  await page.uncheck('#outlines'); assert.equal((await state()).outlines, false); await page.check('#outlines');

  await page.evaluate(() => { const p = document.getElementById('pixel'); p.value = '3'; p.dispatchEvent(new Event('input')); });
  assert.equal((await state()).pixel, 3);

  await page.click('#theme');
  assert.equal((await state()).theme, 'dark');

  const y0 = (await state()).yaw;
  await page.click('#turnL');
  assert.notEqual((await state()).yaw, y0);

  await page.click('#start');
  assert.equal((await state()).heist, 'crossing');

  await page.click('#howBtn');
  assert.equal(await page.evaluate(() => document.getElementById('drawer').classList.contains('open')), true);

  console.log('UI OK', JSON.stringify(await state()));
  console.log('pageerrors', JSON.stringify(errors));
  await browser.close();
  if (errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
