const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 1000 }, deviceScaleFactor: 1 });
  for (const k of ['menorquina','tresquesos','romana']) {
    const svg = fs.readFileSync(`pz/${k}.svg`, 'utf8');
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `pz/${k}.png`, omitBackground: true });
  }
  await browser.close();
  console.log('rendered');
})();
