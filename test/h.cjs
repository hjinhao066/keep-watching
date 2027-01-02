// 起一个独立的后台浏览器，装上插件，所有域名都指到仿真站
const { chromium } = require('playwright-core'), fs = require('fs'), os = require('os'), path = require('path');
const EXE = process.env.BQ_CHROME || process.env.HOME + '/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
module.exports = async ({ port, lyricsPort, real, viewport = { width: 1720, height: 980 }, args = [], more = [], closed, ai: withAI, see, hub, plain, locale = 'zh-CN', from = path.join(__dirname, '../src') } = {}) => {
  const slot = null;
  const tmp = slot ? slot.dir : fs.mkdtempSync(path.join(os.tmpdir(), 'bq-'));
  const release = () => slot ? slot.close() : fs.rmSync(tmp, { recursive: true, force: true });
  let ctx;
  try {
  const ext = tmp + '/ext'; fs.cpSync(from, ext, { recursive: true });
  // Patch only the existing disposable extension copy, never duplicate the entire source tree.
  // 只有测试副本把面板、歌词层、字幕层打开给脚本看
  for (const n of ['panel.js', 'pop.js', 'lyrics.js', 'cc.js', 'ikan.js', 'hand.js']) { const f = ext + '/' + n, s = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; if (n === 'panel.js' && !s.includes("mode: 'closed'")) throw Error('测试钩子没对上'); if (s && !closed) fs.writeFileSync(f, s.replaceAll("mode: 'closed'", "mode: 'open'")); }
  // 开着 real 又自己指了域名的仿真测试：SponsorBlock 也别真连
  args = args.map((a) => (a.startsWith('--host-resolver-rules=') ? a + ',MAP sponsor.ajay.app 127.0.0.1:9' : a));
  ctx = await chromium.launchPersistentContext(tmp + '/prof', { executablePath: EXE, headless: true, viewport, locale, ignoreHTTPSErrors: true, ...(real && !plain ? { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36' } : {}),
    args: [`--disable-extensions-except=${[ext, ...more].join()}`, `--load-extension=${[ext, ...more].join()}`, '--mute-audio', '--autoplay-policy=no-user-gesture-required', ...(real ? [] : ['--ignore-certificate-errors', `--host-resolver-rules=MAP * 127.0.0.1:${port}`]), ...args] });
  let sw; for (let i = 0; i < 300 && !sw; i++) { sw = ctx.serviceWorkers().find((w) => /\/bg\.js$/.test(w.url())); if (!sw) await new Promise((r) => setTimeout(r, 100)); } if (!sw) throw Error('插件后台没起来');
  const ai = tmp + '/ai';
  const answers = (o) => fs.writeFileSync(ai + '/answers.json', JSON.stringify(o)), asked = () => { try { return fs.readFileSync(ai + '/log', 'utf8').trim().split('\n'); } catch { return []; } };
  // q：存着的整份；ids：眼下排着的（正放着的挂着记号 on，不算）
  const q = () => sw.evaluate(async () => ((await chrome.storage.local.get('q')).q || [])), hist = (id) => sw.evaluate(async (id) => (await chrome.storage.local.get('h:' + id))['h:' + id], id);
  const until = async (fn, ms = 8000, what = '') => { const t = Date.now(); let v; for (;;) { try { v = await fn(); } catch (e) { v = null; } if (v) return v; if (Date.now() - t > ms) throw Error('等不到：' + (what || fn)); await new Promise((r) => setTimeout(r, 60)); } };
  return { answers, asked, ctx, sw, q, hist, until, tmp, ext, ids: async () => (await q()).filter((x) => !x.on).map((x) => x.id), setQ: (q) => sw.evaluate((q) => chrome.storage.local.set({ q }), q), close: async () => { try { await ctx.close(); } finally { await release(); } } };
  } catch (error) {
    if (ctx) await ctx.close().catch(() => {});
    await release();
    throw error;
  }
};
