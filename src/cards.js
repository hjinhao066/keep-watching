// 封面上的小按钮。规则只有一条：指向视频页、里面有图的链接就是封面，首页/搜索/热门/空间/推荐栏通用
// site：和站点有关的几样（links 链接长什么样、skip 哪些地方不放按钮、quiet 哪些地方的变动不用管、read 怎么读标题、size 小封面换位置、extra 额外要放按钮的盒子），不传就是 B 站
(() => {
  const { core: C } = BQ, tr = (...x) => BQ.t(...x);
  const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h9M4 18h9M18 11.5v8M14 15.5h8"/></svg>';
  const DUR = /^(?:[\d:]+\s*\/\s*)?(?:\d{1,3}:)?\d{1,3}:\d{2}$/;

  BQ.cards = ({ signal, onToggle, site = {} }) => {
    const LINKS = site.links || 'a[href*="/video/"]', SKIP = site.skip || '#bilibili-player, .bpx-player-container', urlOf = C.cardUrl || C.parseUrl;
    const btns = new Map();   // 按钮 → 它的链接
    let order = new Map(); const known = new WeakMap(), idOf = (a) => { if (!a) return null; const h = a.href, o = known.get(a); if (o && o.h === h) return o.u; const u = urlOf(h); known.set(a, { h, u }); return u; };   // 链接 → 上次认出来的结果，地址换了才重认

    // 和封面一样大的最外层、能定位的盒子：按钮放这里才不会被悬停预览盖住
    const boxOf = (a, img) => {
      const r = img.getBoundingClientRect(); if (r.width < 90 || r.height < 50) return null;
      let best = null, e = img.parentElement;
      for (let i = 0; e && i < 9; i++, e = e.parentElement) {
        const q = e.getBoundingClientRect(); if (q.width > r.width + 6 || q.height > r.height + 14) break;
        if (Math.abs(q.width - r.width) <= 6 && Math.abs(q.height - r.height) <= 14 && getComputedStyle(e).position !== 'static') best = e;
      }
      if (!best) { best = img.closest('picture')?.parentElement || img.parentElement; if (!best || getComputedStyle(best).display === 'inline') return null; best.style.position = 'relative'; }
      return best;
    };
    const paint = (b) => {
      const u = idOf(btns.get(b)), n = u ? order.get(u.id) || 0 : 0, k = u ? u.id + n : '';
      if (b.dataset.k === k) return; b.dataset.k = k;
      b.style.setProperty('display', u ? 'grid' : 'none', 'important');
      b.classList.toggle('bq-on', n > 0);
      if (n) b.textContent = n; else b.innerHTML = PLUS;
      b.title = n ? tr('排在第 {n} 个，点一下移出', { n }) : tr('加到接着看（按住 Shift 排到最前）');
      b.setAttribute('aria-label', n ? tr('接着看第 {n} 个，移出', { n }) : tr('加到接着看')); b.setAttribute('aria-pressed', String(n > 0));
    };
    const make = () => { const b = document.createElement('div'); b.className = 'bq-add'; b.setAttribute('role', 'button'); b.tabIndex = 0; b.draggable = false; return b; };
    const scan = () => {
      for (const [b, a] of btns) if (!b.isConnected || !a.isConnected) { b.remove(); btns.delete(b); }
      const has = new Set(btns.values());
      for (const a of document.querySelectorAll(LINKS)) {
        if (has.has(a) || !idOf(a)) continue;
        const img = a.querySelector('picture, img'); if (!img || a.closest(SKIP)) continue;
        const box = boxOf(a, img); if (!box) continue;
        for (const old of box.querySelectorAll(':scope > .bq-add')) if (!btns.has(old) || btns.get(old) === a) old.remove(); // 别的插件复制卡片时带过来的死按钮
        if (box.querySelector(':scope > .bq-add')) continue;
        const b = make(); b.sized = !!site.size; box.dataset.bq = site.size?.(box) || ''; btns.set(b, a); paint(b); box.append(b);
      }
      site.extra?.((box, a) => { if (box.querySelector(':scope > .bq-add')) return; const b = make(); box.dataset.bq = ''; btns.set(b, a); paint(b); box.append(b); });
      for (const b of btns.keys()) { paint(b); if (b.sized) { const s = site.size(b.parentElement); if (b.parentElement.dataset.bq !== s) b.parentElement.dataset.bq = s; } }
    };

    // 从卡片上读标题、时长、UP；读不全的后台慢慢补
    const read = (a) => {
      const u = C.parseUrl(a.href); if (!u) return null;
      let card = a; for (let i = 0, e = a; e && i < 7; i++, e = e.parentElement) { const ids = new Set([...e.querySelectorAll('a[href*="/video/"]')].map((x) => C.parseUrl(x.href)?.id).filter(Boolean)); if (ids.size > 1) break; card = e; if (e === document.body) break; }
      const img = a.querySelector('img'), same = [...card.querySelectorAll('a[href*="/video/"]')];
      const t = card.querySelector('h3[title], p[title], .title[title], .video-name[title]')?.getAttribute('title') || same.map((x) => x.querySelector('picture, img') ? '' : x.getAttribute('title') || x.textContent.trim()).sort((x, y) => y.length - x.length)[0] || img?.alt || '';
      let d = 0; for (const e of card.querySelectorAll('span, div')) if (!e.childElementCount && DUR.test(e.textContent.trim())) { d = Math.max(d, C.parseDur(e.textContent)); }
      const up = card.querySelector('.bili-video-card__info--author, .up-name__text, .upname .name, .up-name, .detail .up-name')?.textContent || '';
      const src = img?.currentSrc || img?.src || img?.dataset.src || card.querySelector('source')?.srcset || '';
      return C.cleanItem({ id: u.id, t, d, u: up, c: src });
    };

    const own = (e) => { const b = e.target?.closest?.('.bq-add'); return b && btns.has(b) ? b : null; };
    const swallow = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const fire = (b, front) => { const it = (site.read || read)(btns.get(b)); if (it) onToggle(it, order.has(it.id), front); };
    for (const t of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'dblclick', 'touchstart', 'dragstart']) window.addEventListener(t, (e) => { if (own(e) && !(e.button > 0)) t === 'touchstart' ? e.stopImmediatePropagation() : swallow(e); }, { capture: true, signal, passive: false });
    window.addEventListener('click', (e) => { const b = own(e); if (!b || e.button) return; swallow(e); fire(b, e.shiftKey); }, { capture: true, signal });
    window.addEventListener('keydown', (e) => { const b = own(e); if (!b || !['Enter', ' '].includes(e.key) || e.isComposing) return; swallow(e); if (!e.repeat) fire(b, e.shiftKey); }, { capture: true, signal });

    let timer = 0; const later = () => { if (!timer) timer = setTimeout(() => { timer = 0; scan(); }, 250); };
    const mo = new MutationObserver((ms) => { for (const m of ms) if (!m.target.closest?.((site.quiet || SKIP) + ', .bq-add')) return later(); });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
    window.addEventListener('load', later, { capture: true, signal });   // 图片晚到、当时还没尺寸的
    window.addEventListener('scroll', later, { passive: true, signal });
    if (site.size) window.addEventListener('resize', later, { passive: true, signal });   // 窗口变宽变窄，封面大小跟着变
    signal.addEventListener('abort', () => { mo.disconnect(); clearTimeout(timer); for (const b of btns.keys()) b.remove(); btns.clear(); });
    scan(); BQ.i18n.on(() => { for (const b of btns.keys()) { b.dataset.k = ''; paint(b); } }, signal);   // 换语言：提示重写
    return { setQueue(q) { order = new Map(q.map((x, i) => [x.id, i + 1])); for (const b of btns.keys()) paint(b); } };
  };
})();
