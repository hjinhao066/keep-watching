// 界面文字：BQ.t(中文原文, 变量)。中文原文就是键，英文在 en.js；没有英文的退回中文。同一句中文要分两种英文的，键后面加「#说明」，显示时去掉
// 变量写 {n}。英文里 {n|video|videos} 按个数挑词，{m|mon} 写成月份。用什么语言看设置 conf.ui.lang，改了当场换
(() => {
  const node = typeof module !== 'undefined' && module.exports; if (!node && globalThis.BQ?.i18n) return;   // B 站首页先装过一份，后来的接着用
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], table = () => (node ? require('./en.js') : globalThis.BQ.en) || {};
  const fill = (s, v) => s.replace(/\{(\w+)(?:\|([^{}]*))?\}/g, (m, k, how) => { const x = v?.[k]; if (x === undefined) return m; if (how === undefined) return String(x); if (how === 'mon') return MON[x - 1] || m; const [one, many] = how.split('|'); return `${x} ${+x === 1 ? one : many}`; });
  // auto：自用版、B 站页面一律中文；别处看浏览器的语言里有没有中文
  const pick = (want, { own, bili, langs } = {}) => (want === 'zh' || want === 'en' ? want : own || bili || (langs || []).some((x) => /^zh\b/i.test(x)) ? 'zh' : 'en');
  let lang = 'zh'; const subs = new Set(), seen = new Map();   // seen：刚说过的话是哪个键、什么变量，给 redo 用
  const t = (key, v) => { const en = table(), s = fill(lang === 'en' && Object.hasOwn(en, key) ? en[key] : key.replace(/#[^#]*$/, ''), v); seen.delete(s); seen.set(s, [key, v]); if (seen.size > 200) seen.delete(seen.keys().next().value); return s; };
  // 已经摆出来的一句话，换了语言要重说：说的时候就记下来，返回「照现在的语言再说一遍」
  const redo = (s) => { const x = seen.get(s); if (!x) return () => s; const [key, v] = x, vs = Object.entries(v || {}).map(([k, y]) => [k, typeof y === 'string' ? redo(y) : () => y]); return () => t(key, Object.fromEntries(vs.map(([k, f]) => [k, f()]))); };
  const set = (x) => { if (x === lang) return; lang = x; for (const f of [...subs]) f(lang); }, on = (f, signal) => { subs.add(f); signal?.addEventListener('abort', () => subs.delete(f)); };
  const api = { t, fill, pick, redo, set, on, lang: () => lang, own: false };
  if (node) { module.exports = api; return; }
  api.own = (chrome.runtime.getManifest().permissions || []).includes('nativeMessaging'); Object.assign((globalThis.BQ ||= {}), { i18n: api, t });
  const now = (want) => pick(want, { own: api.own, bili: /(^|\.)bilibili\.com$/.test(location.hostname), langs: navigator.languages }); lang = now('auto'); BQ.conf.watch((c) => set(now(c.ui.lang))).catch(() => {});
})();
