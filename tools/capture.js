// Headless screenshot of the built page. usage: node tools/capture.js [out.png] [waitMs]
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const out = process.argv[2] || path.join(ROOT, '_shots', 'shot.png');
const wait = Number(process.argv[3] || 3500);

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-gpu-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: Number(process.env.CAP_W || 1440), height: Number(process.env.CAP_H || 900) }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('PAGE', m.type(), m.text()); });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  if (process.argv[4]) { await page.evaluate(process.argv[4]); await page.waitForTimeout(1200); }
  await page.waitForTimeout(wait);
  const info = await page.evaluate(() => {
    if (!window.__vault) return { vault: false, body: document.body.innerText.slice(0, 300) };
    const v = window.__vault;
    return {
      vault: true,
      phase: v.story.phase,
      heists: v.story.heists,
      cars: v.traffic.cars.length,
      people: v.traffic ? v.traffic.cars.length : null,
      render: v.stage.renderer.info.render,
      view: { size: +v.stage.viewSize.toFixed(1), rh: v.stage.rh, outline: +v.stage.postMat.uniforms.uOutline.value.toFixed(3) },
    };
  });
  console.log(JSON.stringify(info));
  await page.screenshot({ path: out });
  console.log('shot ' + out);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
