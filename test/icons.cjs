const { chromium } = require('playwright-core'), path = require('path');
const EXE = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
(async () => { const b = await chromium.launch({ executablePath: EXE }), p = await b.newPage();
  for (const s of [16, 48, 128]) { await p.setViewportSize({ width: s, height: s }); const w = s === 16 ? 2.6 : 2;
    await p.setContent(`<style>*{margin:0}body{background:transparent}</style><svg width="${s}" height="${s}" viewBox="${s === 128 ? "-4 -4 32 32" : "0 0 24 24"}" style="display:block"><rect width="24" height="24" rx="5.5" fill="#fb7299"/><g fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 7.5h13M5.5 12h7M5.5 16.5h5"/><path d="M14.5 12.4v6.4l5-3.2z" fill="#fff"/></g></svg>`);
    await p.screenshot({ path: path.join(__dirname, `../src/icons/${s}.png`), omitBackground: true }); }
  await b.close(); })();
