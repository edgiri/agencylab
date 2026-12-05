const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch();
  for (const k of ['deco-leaf','deco-leaf2','deco-tomato','deco-cheese','deco-sobra']) {
    const svg = fs.readFileSync(`pz/${k}.svg`, 'utf8');
    const m = svg.match(/width="(\d+)" height="(\d+)"/); const w=Number(m[1]), h=Number(m[2]);
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `pz/${k}.png`, omitBackground: true });
    await page.close();
  }
  await browser.close(); console.log('deco rendered');
})();
