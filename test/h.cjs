// 起一个独立的后台浏览器，装上插件，所有域名都指到仿真站
const { chromium } = require('playwright-core'), fs = require('fs'), os = require('os'), path = require('path');
const EXE = process.env.BQ_CHROME || process.env.HOME + '/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
module.exports = async ({ port, real, viewport = { width: 1720, height: 980 }, args = [], more = [], closed, from = path.join(__dirname, '../src') } = {}) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bq-')), ext = tmp + '/ext'; fs.cpSync(from, ext, { recursive: true });
  const f = ext + '/panel.js', s = fs.readFileSync(f, 'utf8'); if (!s.includes("mode: 'closed'")) throw Error('测试钩子没对上'); if (!closed) fs.writeFileSync(f, s.replace("mode: 'closed'", "mode: 'open'"));   // 只有测试副本把面板打开给脚本看
  const ctx = await chromium.launchPersistentContext(tmp + '/prof', { executablePath: EXE, headless: true, viewport, locale: 'zh-CN', ignoreHTTPSErrors: true, ...(real ? { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36' } : {}),
    args: [`--disable-extensions-except=${[ext, ...more].join()}`, `--load-extension=${[ext, ...more].join()}`, '--mute-audio', '--autoplay-policy=no-user-gesture-required', ...(real ? [] : ['--ignore-certificate-errors', `--host-resolver-rules=MAP * 127.0.0.1:${port}`]), ...args] });
  let sw; for (let i = 0; i < 100 && !sw; i++) { sw = ctx.serviceWorkers().find((w) => /\/bg\.js$/.test(w.url())); if (!sw) await new Promise((r) => setTimeout(r, 100)); } if (!sw) throw Error('插件后台没起来');
  const q = () => sw.evaluate(async () => ((await chrome.storage.local.get('q')).q || [])), hist = (id) => sw.evaluate(async (id) => (await chrome.storage.local.get('h:' + id))['h:' + id], id);
  const until = async (fn, ms = 8000, what = '') => { const t = Date.now(); let v; for (;;) { try { v = await fn(); } catch (e) { v = null; } if (v) return v; if (Date.now() - t > ms) throw Error('等不到：' + (what || fn)); await new Promise((r) => setTimeout(r, 60)); } };
  return { ctx, sw, q, hist, until, tmp, ext, ids: async () => (await q()).map((x) => x.id), setQ: (q) => sw.evaluate((q) => chrome.storage.local.set({ q }), q), close: async () => { await ctx.close(); fs.rmSync(tmp, { recursive: true, force: true }); } };
};
