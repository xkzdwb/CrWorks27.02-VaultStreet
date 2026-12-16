// Play a heist headlessly and capture one screenshot per story phase.
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, '_shots');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-gpu-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const started = await page.evaluate(() => window.__vault.story.startHeist());
  await page.evaluate(() => { window.__speed = 10; });
  console.log('started', started);
  let last = '';
  const t0 = Date.now();
  for (let i = 0; i < 70; i++) {
    await page.waitForTimeout(1500);
    const st = await page.evaluate(() => {
      const s = window.__vault.story;
      return { phase: s.phase, stage: s.stage, heists: s.heists, arrests: s.arrests, loot: s.loot, clock: s.clockMins, logs: s.logs.slice(0, 2).map((l) => l.text) };
    });
    if (st.phase !== last) {
      last = st.phase;
      const file = path.join(OUT, `phase-${last}.png`);
      await page.screenshot({ path: file });
      console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] ${JSON.stringify(st)} -> ${path.basename(file)}`);
      if (last === 'inside') {
        await page.evaluate(() => { const v = window.__vault; v.stage.target.set(-3, 0.6, 2); v.stage.zoomTarget = 26; });
        await page.waitForTimeout(1400);
        await page.screenshot({ path: path.join(OUT, 'phase-inside-close.png') });
        await page.evaluate(() => { const v = window.__vault; v.stage.target.set(0, 0, 1); v.stage.zoomTarget = 58; });
      }
    }
    if (st.phase === 'bail') { await page.waitForTimeout(4000); await page.screenshot({ path: path.join(OUT, 'phase-bail-end.png') }); break; }
  }
  console.log('errors', JSON.stringify(errors));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
