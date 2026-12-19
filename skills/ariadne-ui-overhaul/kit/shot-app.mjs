const { chromium } = await import((process.env.ARIADNE_REPO || '/pantheon/code/ariadne') + '/node_modules/playwright/index.mjs');
const [base, out, ...routes] = process.argv.slice(2);
const b = await chromium.launch();
for (const [vp, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]]) for (const scheme of ['dark', 'light']) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, hasTouch: vp === 'mobile' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  for (const r of routes) {
    await p.goto(base + r, { waitUntil: 'networkidle', timeout: 60000 });
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const name = `${out}-${vp}-${scheme}-${r.replace(/\W+/g, '_') || 'home'}.png`;
    await p.screenshot({ path: name, fullPage: false });
    console.log(vp, scheme, r, 'overflowX', ov, errs.splice(0).join('|'));
  }
  await ctx.close();
}
await b.close();
