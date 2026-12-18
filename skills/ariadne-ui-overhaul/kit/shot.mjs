// Usage: node shot.mjs <url> <outPrefix>  -> desktop/mobile x light/dark full-page PNGs (+ reduced-motion)
const { chromium } = await import((process.env.ARIADNE_HOME || '/pantheon/code/ariadne') + '/node_modules/playwright/index.mjs');
const [url, out] = process.argv.slice(2);
const browser = await chromium.launch();
for (const [vp, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
  for (const scheme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, reducedMotion: 'reduce', deviceScaleFactor: 1, hasTouch: vp === 'mobile' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.screenshot({ path: `${out}-${vp}-${scheme}.png`, fullPage: true });
    console.log(vp, scheme, 'overflowX=', overflow, errs.length ? 'ERR ' + errs.join(' | ') : 'no-errors');
    await ctx.close();
  }
}
await browser.close();
