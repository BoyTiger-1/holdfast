// node tests/shot.mjs <out.png> <hash> <width> <height> [js to run] [wait ms] [full]
import puppeteer from 'puppeteer-core';
const [out, hash, w, hh, js, wait = 1200, full] = process.argv.slice(2), base = process.env.URL || 'http://localhost:5131/', exe = process.env.CHROME || `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const b = await puppeteer.launch({ executablePath: exe, args: ['--enable-unsafe-swiftshader', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERROR', e.message, e.stack?.slice(0, 500))); p.on('console', m => ['error', 'warn'].includes(m.type()) && console.log('CONSOLE', m.text().slice(0, 600)));
await p.setViewport({ width: +w, height: +hh, deviceScaleFactor: 1, isMobile: +w < 500, hasTouch: +w < 500 }); await p.goto(base + hash, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1500));
if (js) for (const [i, step] of js.split(';;').entries()) { const v = await p.evaluate(step); if (v !== undefined) console.log(JSON.stringify(v)); await new Promise(r => setTimeout(r, +wait)); if (js.includes(';;')) await p.screenshot({ path: out.replace('.png', `-${i}.png`) }); }
await p.screenshot({ path: out, fullPage: !!full }); await b.close();
