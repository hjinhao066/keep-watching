// 设置：存在 conf 里，只记和默认不一样的；以后加新开关，老用户自动拿到默认值。AI 的密钥不在这儿，见 llm.js 的 vault
(() => {
  const node = typeof module !== 'undefined' && module.exports;
  const DEF = {
    home: { on: false, live: true, ad: true, banner: true, zone: true, hot: true, mix: true },   // B 站首页：总开关；藏直播番剧课堂、藏广告、藏顶上横幅、藏分区那两排；按播放量筛、推荐里混几个高播放的
    look: { black: false },   // B 站整站纯黑，见 black.js
    heart: { on: true, coin: 2 },   // 一键点赞加投币
    ui: { lang: 'auto' },   // 界面语言：auto（怎么定见 i18n.js）/ zh / en
    sb: { on: true },   // YouTube：查 SponsorBlock 上别人标好的广告段
    ai: { by: '', base: '', model: '', yt: true, cap: 200, ok: '' },   // by 空着就按版本来：自用版走本机 Claude，公开版不开；off 是关。cap 每天最多几次（本机 Claude 不看它）。ok 记着同意发给哪家，见 llm.js 的 idOf
  };
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const full = (x) => Object.fromEntries(Object.entries(DEF).map(([g, d]) => [g, Object.fromEntries(Object.entries(d).map(([k, v]) => { const y = isObj(x) && isObj(x[g]) ? x[g][k] : undefined; return [k, typeof y === typeof v ? y : v]; }))]));
  const diff = (x) => { const f = full(x), out = {}; for (const [g, d] of Object.entries(DEF)) for (const [k, v] of Object.entries(d)) if (f[g][k] !== v) (out[g] ||= {})[k] = f[g][k]; return out; };
  const read = async (L) => full((await L.get('conf')).conf);
  let line = Promise.resolve();
  const write = (L, g, k, v) => (line = line.catch(() => {}).then(async () => { const c = await read(L); if (!DEF[g] || !(k in DEF[g]) || typeof v !== typeof DEF[g][k]) return c; c[g][k] = v; await L.set({ conf: diff(c) }); return c; }));
  // 变了就告诉：on(c) 先用现在的值叫一次。返回取消函数
  const watch = (on, signal) => { const L = chrome.storage.local, f = (ch, area) => { if (area === 'local' && ch.conf) on(full(ch.conf.newValue)); }; chrome.storage.onChanged.addListener(f); signal?.addEventListener('abort', () => chrome.storage.onChanged.removeListener(f)); return read(L).then((c) => { if (!signal?.aborted) on(c); }); };
  const conf = { DEF, full, diff, read, write, watch };
  if (node) module.exports = conf; else (globalThis.BQ ||= {}).conf = conf;
})();
