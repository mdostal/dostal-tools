#!/usr/bin/env node
// Open a headed Chromium on a persistent profile so a human can sign in once (2FA, device checks).
// Afterwards, record({ userDataDir }) in capture-lib.mjs reuses that signed-in profile headlessly.
//
//   node login-session.mjs <userDataDir> <startUrl>
//
// Close the window when you are signed in. Keep <userDataDir> outside every repo: it holds cookies.
import { chromium } from "playwright";
const [dir, url] = process.argv.slice(2);
if (!dir || !url) { console.error("usage: node login-session.mjs <userDataDir> <startUrl>"); process.exit(2); }
const ctx = await chromium.launchPersistentContext(dir, { headless: false, viewport: { width: 1440, height: 900 }, args: ["--disable-blink-features=AutomationControlled"] });
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.goto(url);
console.log(`Sign in, then close the browser window. Profile: ${dir}`);
await new Promise((resolve) => ctx.on("close", resolve));
console.log("profile saved");
