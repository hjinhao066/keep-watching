// 在 B 站首页自己的环境里跑：「换一换」下面加「撤回」「再往后」。每批推荐从它自己的数据里记，撤回就把那一批交还给它自己画，不发请求，卡片是活的。高播放那几档也走这条路：名单换成它的卡片数据交给它画
(() => {
  const node = typeof module !== 'undefined' && module.exports;
  const ids = (b) => b.map((x) => x?.key ?? x?.id ?? '').join();
  // 批次记录：saw 见到一批（和当前一样就不算；中途来了新的，后面的作废），back / next 挪一格；lose 换来一批空的，页面上什么都没了，撤回先回到刚才那批
  const history = (max = 20) => { let L = [], i = -1, lost = false; return {
    saw(x) { if (!x?.list?.length) return false; lost = false; if (i >= 0 && ids(L[i].list) === ids(x.list)) return false; L = [...L.slice(0, i + 1), x].slice(-max); i = L.length - 1; return true; },
    lose() { lost = i >= 0; },
    back: () => (lost ? ((lost = false), L[i]) : i > 0 ? L[--i] : null), next: () => (i < L.length - 1 ? ((lost = false), L[++i]) : null), can: () => [lost || i > 0, i < L.length - 1], size: () => L.length, cur: () => L[i] || null,
  }; };
  // 把 extra 混进一批推荐。平时一行插一个；刚打开那批已经画在屏幕上了，只换掉不插，免得整页挪一下
  const blend = (list, extra, cols, swap, rnd = Math.random) => {
    const out = [...list], n = Math.max(2, cols); if (swap) { const at = out.map((x, i) => (x.goto === 'av' ? i : -1)).filter((i) => i > 0); for (const x of extra) if (at.length) out[at.splice(Math.floor(rnd() * at.length), 1)[0]] = x; return out; }
    extra.forEach((x, i) => { const p = i * n + Math.floor(rnd() * n); if (p <= out.length) out.splice(p, 0, x); }); return out;
  };
  // 名单里的一条 → B 站首页卡片要的样子
  const feed = (x) => ({ track_id: '', goto: 'av', title: x.t, aid: x.av, cid: 0, bvid: x.id, cover: x.c, pic: x.c, pic_4_3: '', pubdate: Math.floor(x.at / 1e3), enable_vt: 0, author: { name: x.u, mid: x.m, face: '' }, isAd: false, url: 'https://www.bilibili.com/video/' + x.id, spaceUrl: '//space.bilibili.com/' + x.m, stats: { view: x.v, like: 0, danmaku: x.b, vt: 0, vt_display: '' }, duration: x.d, isFollowed: false, rcmdReason: null, showInfo: true, dislike_switch: 0, key: 'bq' + x.id, freshType: 0 });
  // 换一换：没看过的打乱，没人说话的、看过的还垫在后面
  const shuffle = (xs, rnd = Math.random) => xs.map((x) => [x.k || 0, rnd(), x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((a) => a[2]);
  if (node) { module.exports = { history, blend, feed, shuffle }; return; }
  if (location.hostname !== 'www.bilibili.com' || !/^\/(?:index\.html)?$/.test(location.pathname) || window !== top) return;
  document.dispatchEvent(new CustomEvent('bq:kill-home-page'));
  const ac = new AbortController(), { signal } = ac, root = document.documentElement; document.addEventListener('bq:kill-home-page', () => ac.abort(), { signal });

  const H = history(); let S = null, off = null, t = 0, mute = false;
  const store = () => { const s = document.querySelector('#app')?.__vue_app__?.config?.globalProperties?.$pinia?._s?.get?.('feed'); return Array.isArray(s?.data?.head?.recommend) && typeof s.$subscribe === 'function' ? s : null; };
  const put = (list, raw) => { mute = true; try { if (raw) S.data.recommend = raw; S.data.head.recommend = list; } finally { mute = false; } };
  const saw = () => {
    if (mute) return; const list = S.data.head.recommend, k = ids(list), cur = H.cur(); if (S.data.loading || (hot && k === hot.k)) return paint();
    if (!list.length) H.lose(); else if (cur && cur.was === k && ids(cur.list) !== k) { if (!hot) put([...cur.list]); }   // 没换成：B 站拿原来那批重画，没有混进去的那几个，还给它混好的那份
    else if (cur && ids(cur.list) === k) H.saw(cur); else { const had = new Set(cur?.list.map((x) => x.key)), patch = list.filter((x) => had.has(x.key)).length > list.length / 2, mixed = patch ? [...list] : mix([...list], !cur); H.saw({ list: mixed, raw: S.data.recommend, was: k }); if (!hot && mixed.length && ids(mixed) !== k) put([...mixed]); }
    if (hot) draw(); paint();   // 换一换还没回来就切去看高播放：推荐记下，屏幕上还是高播放
  };
  const show = (x) => { if (!x) return; put([...x.list], x.raw); paint(); };   // raw 也还回去：之后「换一换」要是失败，B 站会拿它重画
  // ---- 混几个高播放的：hot.js 提前攒在 localStorage 里，当场就能用 ----
  const tok = (k) => (root.getAttribute('data-bq-home') || '').split(' ').includes(k), MONTH = 30 * 864e5, fine = (x) => /^BV1[A-Za-z0-9]{9}$/.test(x?.id || '') && x.v > 0 && x.at > 0 && typeof x.t === 'string' && typeof x.c === 'string';
  const mix = (list, first) => {
    if (first) { const again = root.hasAttribute('data-bq-mixed') || performance.now() > 1e4; root.setAttribute('data-bq-mixed', ''); if (again) return list; }   // 插件更新后重新进来：这屏他正看着，别再换
    if (!tok('mix')) return list; let q = []; try { q = JSON.parse(localStorage['bq-hot-mix']); } catch {} q = Array.isArray(q) ? q.filter((x) => fine(x) && Date.now() - x.at < MONTH) : []; const n = cols() || 5, old = new Set(list.map((x) => x.bvid)), use = q.filter((x) => !old.has(x.id)).slice(0, first ? 2 : Math.min(ROWS, Math.floor(list.length / n))), no = new Set(use.map((x) => x.id));
    q = q.filter((x) => !no.has(x.id)); try { if (use.length) localStorage['bq-hot-mix'] = JSON.stringify(q); } catch { return list; } if (q.length < 9) setTimeout(() => document.dispatchEvent(new CustomEvent('bq:hot-low')), 0); return blend(list, use.map(feed), n, first);
  };
  // ---- 只看高播放：一次画 40 个，快到底了再添 ----
  const PAGE = 40; let hot = null;
  const draw = () => { const xs = hot.list.slice(0, hot.n).map((x) => hot.made.get(x.id) || hot.made.set(x.id, feed(x)).get(x.id)); hot.k = ids(xs); root.setAttribute('data-bq-hot', xs.length ? '' : 'none'); put(xs); setTimeout(near, 200); };
  const near = () => { if (hot && hot.n < hot.list.length && root.scrollHeight - scrollY - innerHeight < 1500) { hot.n += PAGE; draw(); } };
  const turn = (x) => { if (!x) return; hot.list = x.list; hot.n = PAGE; draw(); paint(); };
  const leave = () => { if (!hot) return; hot = null; root.removeAttribute('data-bq-hot'); const c = H.cur(); c ? show(c) : paint(); };
  document.addEventListener('bq:hot', (e) => {
    let m; try { m = JSON.parse(e.detail); } catch { return; } if (!S) return; const xs = (Array.isArray(m.items) ? m.items : []).filter(fine);
    if (m.op === 'off') leave(); else if (m.op === 'show') { hot = { h: history(), made: new Map(), n: PAGE, list: xs, k: '' }; hot.h.saw({ list: xs }); draw(); paint(); }
    else if (m.op === 'grow' && hot) { const had = new Set(hot.list.map((x) => x.id)), add = xs.filter((x) => !had.has(x.id)); if (!add.length) return; const n = hot.list.length; hot.list.length ? hot.list.push(...add) : hot.h.saw({ list: (hot.list = add) }); n < hot.n ? draw() : near(); }
  }, { signal });
  window.addEventListener('scroll', near, { passive: true, signal }); window.addEventListener('resize', near, { passive: true, signal });
  document.addEventListener('click', (e) => { if (!hot || !e.target.closest?.('.feed-roll-btn > .roll-btn')) return; e.preventDefault(); e.stopImmediatePropagation(); const x = { list: shuffle(hot.list) }; if (hot.h.saw(x)) turn(x); }, { capture: true, signal });   // 这时的「换一换」换的是高播放，不去问 B 站要推荐
  // B 站「换一换」一次只要 10 个，刚好两行。它发请求之前把个数改大：还是它自己那一次请求，换来四行。连着两次没换成就先按它原来的要，过一阵再试：分不清是断网还是 B 站不认这个数
  const ROWS = 4, isOn = () => (root.getAttribute('data-bq-home') || '').split(' ').includes('on'); let miss = 0, until = 0;
  const cols = () => { const b = document.querySelector(':is(.recommended-container_floor-aside,.recommended-container_overseas) .container'); return b ? getComputedStyle(b).gridTemplateColumns.split(' ').length : 0; };
  const ask = ({ name, args, after }) => {
    const o = args?.[0], n = cols(); if (signal.aborted || name !== 'getHead' || Date.now() < until || !isOn() || !(o?.ps > 0) || n < 2 || n > 8) return;
    const was = ids(S.data.head.recommend), want = Math.min(40, n * ROWS + 4); if (o.ps >= want) return;   // 多要 4 个：藏掉的广告、直播，和 B 站自己少给的，都从这里补
    for (const k of Object.keys(o)) if (/(?:^|_)ps$/.test(k) && o[k] > 0) o[k] = want;
    after(() => { const l = S.data.head.recommend; if (l.length && ids(l) !== was) miss = 0; else if (++miss > 1) until = Date.now() + 15e3 * 2 ** Math.min(miss, 6); });
  };
  const make = (cls, name, d, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'bq-roll ' + cls; b.dataset.zh = name; b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`; b.addEventListener('click', (e) => { e.stopPropagation(); if (S && !S.data.loading) fn(); }); return b; };
  const back = make('bq-back', '撤回', 'M5.5 3 2.5 6l3 3M2.5 6h7a3.5 3.5 0 0 1 0 7H6', () => (hot ? turn(hot.h.back()) : show(H.back()))), next = make('bq-next', '再往后', 'M10.5 3l3 3-3 3M13.5 6h-7a3.5 3.5 0 0 0 0 7H10', () => (hot ? turn(hot.h.next()) : show(H.next())));
  const paint = () => { const [b, n] = (hot ? hot.h : H).can(), busy = !!S?.data.loading; back.disabled = busy || !b; next.disabled = busy || !n; };
  const label = () => { const xs = (root.getAttribute('data-bq-names') || '').split('|'); for (const [i, b] of [back, next].entries()) { const s = xs[i] || b.dataset.zh; if (b.title !== s) { b.title = s; b.setAttribute('aria-label', s); } } };   // 英文名是 content.js 写过来的
  const mount = () => {
    t = 0; if (signal.aborted) return; label();
    if (!S && (S = store())) { root.removeAttribute('data-bq-nohot'); const a = S.$subscribe(saw, { detached: true, flush: 'sync' }), b = S.$onAction?.(ask, true); off = () => { a(); b?.(); }; saw(); root.setAttribute('data-bq-hotok', Math.random().toString(36).slice(2)); }
    const roll = isOn() && S && document.querySelector('.feed-roll-btn > .roll-btn');
    if (roll) { const p = roll.parentElement; if (back.parentElement !== p || next.previousElementSibling !== back) p.append(back, next); paint(); } else { back.remove(); next.remove(); }
    if (root.hasAttribute('data-bq-roll') !== !!roll) root.toggleAttribute('data-bq-roll', !!roll);
  };
  const soon = () => { t ||= setTimeout(mount, 120); };
  const dom = new MutationObserver(soon); dom.observe(root, { childList: true, subtree: true }); const sw = new MutationObserver(mount); sw.observe(root, { attributes: true, attributeFilter: ['data-bq-home', 'data-bq-names'] });
  signal.addEventListener('abort', () => { leave(); root.removeAttribute('data-bq-hotok'); clearTimeout(t); dom.disconnect(); sw.disconnect(); off?.(); back.remove(); next.remove(); root.removeAttribute('data-bq-roll'); });
  setTimeout(() => { if (!S && !signal.aborted) root.setAttribute('data-bq-nohot', ''); }, 8000);   // 够不着 B 站的数据（改版了）：那一排出不来，别留空
  soon(); for (const ms of [800, 2500, 6000]) setTimeout(soon, ms);   // Vue 接手页面时不一定动 DOM
})();
