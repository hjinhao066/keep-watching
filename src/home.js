// B 站首页净化：把开关写到 <html> 上，藏什么全由 home.css 决定（新加载的卡片自动生效）。这里只管开关、兜底
(() => {
  const node = typeof module !== 'undefined' && module.exports;
  const KEYS = ['live', 'ad', 'banner', 'zone'], MORE = ['hot', 'mix'];   // MORE：要够得着 B 站自己数据的，只在 home-page.js 管的那个地址上有
  const isHome = (l) => l.hostname === 'www.bilibili.com' && /^\/(?:index\.html|(?:zh-Han[st]|en|ja|th|vi|id|ms|ar|pt|es|tr|ru)\/?)?$/.test(l.pathname);   // 在国外没登录，B 站会把首页跳到 /zh-Hans、/en 这些，是同一个页面
  const tokens = (h, bad, more) => (h.on && !bad ? ['on', ...[...KEYS, ...(more ? MORE : [])].filter((k) => h[k])].join(' ') : '');   // bad：认不出结构，全放开
  const VID = /\/video\/(?:BV|av)/, LIVE = /\/\/live\.bilibili\.com|\/bangumi\/|\/cheese\/|\/\/manga\.bilibili\.com/, CM = /\/\/cm\.bilibili\.com/;   // 和 home.css 里的选择器一一对应
  const kind = (hrefs) => (hrefs.some((x) => CM.test(x)) ? 'ad' : hrefs.some((x) => VID.test(x)) ? 'video' : hrefs.some((x) => LIVE.test(x)) ? 'live' : 'none');
  if (node) { module.exports = { isHome, tokens, kind }; return; }
  if (!isHome(location) || window !== top) return;
  document.dispatchEvent(new CustomEvent('bq:kill-home'));
  const ac = new AbortController(), { signal } = ac, root = document.documentElement, KEY = 'bq-home';
  document.addEventListener('bq:kill-home', () => ac.abort(), { signal });
  let cfg = BQ.conf.DEF.home, bad = false, latch = false;
  try { cfg = BQ.conf.full({ home: JSON.parse(localStorage[KEY]) }).home; } catch {}   // 存储要等一下才读得到，先用上次记在网页里的，免得闪

  const more = /^\/(?:index\.html)?$/.test(location.pathname), draw = () => { const t = tokens(cfg, bad, more); if (!t) root.removeAttribute('data-bq-home'); else if (root.getAttribute('data-bq-home') !== t) root.setAttribute('data-bq-home', t); };
  draw();

  // ---- 兜底：藏完一个推荐视频都看不到，就全放出来 ----
  const born = new WeakMap(); let t = 0, settled = false, doubt = 0;
  const later = (ms) => { if (!t && !signal.aborted) t = setTimeout(() => { t = 0; look(); }, ms); };
  const set = (b) => { if (bad !== b) { bad = b; draw(); } };
  const look = () => {
    if (signal.aborted || !cfg.on || root.hasAttribute('data-bq-hot')) return;   // 正看高播放：推荐那些本来就藏着，不是改版
    const box = document.querySelector(':is(.recommended-container_floor-aside,.recommended-container_overseas) .container'); if (!box) { if (settled) set(true); return; }
    const cards = [...box.children].filter((e) => e.matches('.feed-card:not(.bili-video-card), .bili-feed-card')), now = Date.now(); if (!cards.length) return;   // 只有灰底占位：还在加载
    const vids = []; let wait = false;
    for (const e of cards) {
      const k = kind([...e.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))), in1 = e.firstElementChild; if (!born.has(e)) born.set(e, now);
      const hollow = !in1 || getComputedStyle(in1).display === 'none', stuck = k === 'none' && now - born.get(e) > 3000; if (k === 'none' && !stuck) wait = true;   // 广告拦截器藏了里面、留着外壳；或者一直是空的
      if (e.hasAttribute('data-bq-shell') !== (hollow || stuck)) e.toggleAttribute('data-bq-shell', hollow || stuck);
      if (k === 'video' && !hollow) vids.push(e);
    }
    if (document.readyState === 'loading') return;   // 网页还没传完，半张卡没高度，别急着判成改版；传完会再看一次
    if (wait) setTimeout(() => later(0), 3200);
    if (vids.length) { doubt = 0; if (latch) return; set(false); if (!vids.some((e) => e.offsetHeight > 40 && e.offsetWidth > 80)) { latch = true; set(true); } return; }
    if (!doubt) doubt = now; if (now - doubt > 800) set(true); else setTimeout(() => later(0), 900);
  };
  const seen = new MutationObserver(() => later(150)); seen.observe(root, { childList: true, subtree: true });
  const settle = () => setTimeout(() => { settled = true; later(0); }, 5000); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { later(0); settle(); }, { signal }); else { later(0); settle(); }

  signal.addEventListener('abort', () => { seen.disconnect(); clearTimeout(t); cfg = { ...cfg, on: false }; draw(); });
  BQ.conf.watch((c) => {
    cfg = c.home; bad = latch = false; doubt = 0; draw(); later(0);
    try { const s = JSON.stringify(BQ.conf.diff(c).home || {}); if (s === '{}') localStorage.removeItem(KEY); else localStorage[KEY] = s; } catch {}
  }, signal).catch(() => {});
})();
