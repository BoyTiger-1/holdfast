// node tests/shot.mjs <out> <hash> <w> <h> [js to run] [wait ms] [full]
import puppeteer from 'puppeteer-core';
const [out, hash, w, hh, js, wait = 1500, full] = process.argv.slice(2), exe = process.env.CHROME || `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const b = await puppeteer.launch({ executablePath: exe, args: ['--enable-unsafe-swiftshader', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERROR', e.message, e.stack?.slice(0, 400))); p.on('console', m => ['error', 'warn'].includes(m.type()) && console.log('CONSOLE', m.text())); p.on('requestfailed', r => console.log('REQFAIL', r.url().slice(0, 120)));
await p.setViewport({ width: +w, height: +hh, deviceScaleFactor: 1, isMobile: +w < 500, hasTouch: +w < 500 }); await p.goto('http://localhost:5113/' + hash, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1800));
if (js) console.log(JSON.stringify(await p.evaluate(js))); await new Promise(r => setTimeout(r, +wait));
console.log('overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await p.screenshot({ path: out, fullPage: !!full }); await b.close();
