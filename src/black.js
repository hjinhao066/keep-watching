// B 站纯黑：不用反色，直接用 B 站自己的深色，底换成 #000（black.css）。这里管开关、哪些页面能换、请 Dark Reader 让开（它的底是灰的，两层叠着更花）
(() => {
  const node = typeof module !== 'undefined' && module.exports;
  // 只有逐页看过、确认颜色全走 B 站那套变量的才换。直播站也挂着那套表却不用它，换了会一片白，所以不能靠「有没有那张表」认
  const PAGES = { 'www.bilibili.com': /^\/(?:$|index\.html$|(?:zh-Han[st]|en|ja|th|vi|id|ms|ar|pt|es|tr|ru)\/?$|video\/|list\/|history|watchlater|v\/popular|bangumi\/play\/)/, 'search.bilibili.com': /./, 'space.bilibili.com': /./, 't.bilibili.com': /./, 'message.bilibili.com': /./ };
  const fits = (l) => !!PAGES[l.hostname]?.test(l.pathname);
  if (node) { module.exports = { fits }; return; }
  if (!fits(location) || window !== top) return;
  document.dispatchEvent(new CustomEvent('bq:kill-black'));
  const ac = new AbortController(), { signal } = ac, root = document.documentElement, KEY = 'bq-black', OFF = 'meta[name="darkreader-lock"]';
  document.addEventListener('bq:kill-black', () => ac.abort(), { signal });
  let on = BQ.conf.DEF.look.black, odd = false, mine = root.hasAttribute('data-bq-black');
  try { on = { 1: true, 0: false }[localStorage[KEY]] ?? on; } catch {}   // 存储要等一下才读得到，先用上次记在网页里的，免得闪

  const draw = () => {
    if (signal.aborted) return; const want = on && !odd, lock = document.querySelector(OFF);
    if (want) {
      mine = true; if (!root.hasAttribute('data-bq-black')) root.setAttribute('data-bq-black', ''); if (!root.classList.contains('bili_dark')) root.classList.add('bili_dark');   // 类名是 B 站自己的，它有些颜色按这个写死
      if (!lock) { const m = document.createElement('meta'); m.name = 'darkreader-lock'; m.dataset.bq = ''; (document.head || root).append(m); }   // Dark Reader 公开的「这页我自己有深色」标记
    } else if (mine) { mine = false; root.removeAttribute('data-bq-black'); lock?.hasAttribute('data-bq') && lock.remove(); if (!/(?:^|; )theme_style=dark/.test(document.cookie)) root.classList.remove('bili_dark'); }
  };
  draw();
  const mo = new MutationObserver(draw); mo.observe(root, { attributes: true, attributeFilter: ['class', 'data-bq-black'] }); signal.addEventListener('abort', () => mo.disconnect());
  // 哪天 B 站不用这套变量了，留着就是黑底黑字：放手。认的是变量本身：首页把颜色写在页面里，没有那条 link。--bg1 只有 B 站自己定义，black.css 不碰它
  const look = () => { if (!signal.aborted && !getComputedStyle(root).getPropertyValue('--bg1').trim()) { odd = true; draw(); } };
  const wait = () => setTimeout(look, 4000); document.readyState === 'complete' ? wait() : addEventListener('load', wait, { once: true, signal });
  BQ.conf.watch((c) => { on = c.look.black; try { localStorage[KEY] = on ? 1 : 0; } catch {} draw(); }, signal);
})();
