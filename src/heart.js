// 一键点赞加投币（只有 B 站）。币花出去收不回，所以：只认真人的点击和按键；先查现状再动；没等到回音绝不重投，先查一遍再说话
(() => {
  const node = typeof module !== 'undefined' && module.exports, tr = (...x) => (node ? require('./core.js') : BQ.core).t(...x);
  const API = 'https://api.bilibili.com/x/web-interface/', LOGIN = '先登录 B 站', HOLD = 20e3;
  const maxOf = (cr) => ([1, 3].includes(cr) ? 2 : cr > 0 ? 1 : 0);   // 和 B 站网页同一条规矩：转载只能投 1 个；0 是还不知道
  const goal = (want, max) => Math.min(want === 1 ? 1 : 2, max);
  const plan = ({ liked, coined, max, want, own }) => ({ like: !liked, coin: own ? 0 : Math.max(0, goal(want, max) - coined) });
  const words = (r) => { const m = String(r.message ?? '').trim(); return r.code === -111 ? tr('登录信息旧了，刷新页面再试') : m && m !== '0' ? m.slice(0, 60) : r.code === -412 ? tr('B 站拦下了，过会儿再试') : tr('出错 {n}', { n: r.code }); };

  const GATE = [-500, -502, -503, -504];   // B 站自己的服务出错、过载、超时（-504 就叫「服务调用超时」）：币可能已经扣了，不算准话
  // 一次请求只有两种结局：B 站给了准话（code），或者没有准话（net：超时、断网、网关报错）。没准话的投币可能已经扣了
  const caller = (fetch) => async (path, body, ms = body ? 10e3 : 8e3) => {
    try {
      const r = await fetch(API + path, { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(ms), ...(body ? { method: 'POST', body: new URLSearchParams(body) } : {}) }), j = await r.json().catch(() => null);
      return Number.isInteger(j?.code) && !GATE.includes(j.code) ? j : r.status === 412 ? { code: -412 } : { net: true };
    } catch { return { net: true }; }
  };

  // info：页面上读到的 { cr, mid }，没有就问一次。seen：我们自己投过的数（B 站那边偶尔慢半拍）。hold：上一次投币没等到准话，这回只查不投。mark：投币发出去之前叫一声
  const run = async ({ id, aid, want, info = {}, uid = '', csrf, seen = 0, hold = false, mark = () => {}, step = () => {}, extra = {}, call, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) => {
    if (!csrf) return { text: tr(LOGIN) };
    const now = async () => { const r = await call(`archive/relation?aid=${aid}&bvid=${id}`), n = r.data?.coin; return r.code === 0 && Number.isInteger(n) && n >= 0 ? { liked: !!r.data.like, coined: Math.max(n, seen) } : { bad: r }; };   // 没说投过几个，不能当成 0
    const no = (r) => ({ text: r.net ? tr('没连上 B 站，什么都没点') : r.code === -101 ? tr(LOGIN) : r.code === 0 ? tr('没查到投过几个币，什么都没点') : words(r) });
    const s = await now(); if (s.bad) return no(s.bad);
    let { cr, mid } = info; if (!maxOf(cr)) { const v = await call('view?bvid=' + id); if (v.code !== 0) return no(v); cr = v.data?.copyright; mid = v.data?.owner?.mid; if (!maxOf(cr)) return { text: tr('没查到这个视频，什么都没点') }; }
    const max = maxOf(cr), own = !!uid && String(mid) === String(uid), p = plan({ ...s, max, want, own }), had = s.coined, post = (path, o) => call(path, { aid, ...o, ...extra, csrf });
    if (p.like) {
      const r = await post('archive/like', { like: 1 });
      if (r.net) { await wait(800); const t = await now(); return t.bad ? { text: tr('网断了，不知道赞上没有，币没投') } : { text: t.liked ? tr('赞了，网断了一下，币没投') : tr('网断了，没赞上，币没投'), s: t }; }
      if (r.code === -101) return { text: tr(LOGIN) }; if (r.code !== 0 && r.code !== 65006) return { text: tr('没赞成：{x}', { x: words(r) }), s };   // 65006：已经赞过
      s.liked = true; step(2);
    }
    const a = p.like ? tr('赞了') : tr('赞过了'), full = p.like ? tr('赞了，币投过了') : tr('已经赞过、投过了');
    if (own) return { text: tr('{a}，自己的稿件不能投币', { a }), s }; if (!p.coin) return { text: full, s };
    if (hold) return { text: tr('{a}，刚才那次投币还没准信，过会儿再点', { a }), s };
    mark(); const r = await post('coin/add', { multiply: p.coin, select_like: 0, cross_domain: true }), n = (x) => tr(had ? '{a}，补投了 {n} 个币' : '{a}，投了 {n} 个币', { a, n: x });
    if (r.net) {
      await wait(1200); const t = await now(); if (t.bad) return { text: tr('{a}，网断了，不知道币投上没有，刷新看看', { a }), s, unsure: true };
      if (t.coined > had) step(3); return t.coined > had ? { text: n(t.coined - had), s: t } : { text: tr('{a}，网断了，查了一下币没投上', { a }), s: t, unsure: true };
    }
    if (r.code === 0) { s.coined += p.coin; step(3); return { text: n(p.coin), s }; }
    if (r.code === 34005) { s.coined = max; return { text: full, s }; }
    return { text: r.code === -104 ? tr('{a}，硬币不够', { a }) : r.code === 34002 ? tr('{a}，自己的稿件不能投币', { a }) : r.code === -101 ? tr(LOGIN) : tr('{a}，币没投成：{x}', { a, x: words(r) }), s };
  };

  // 按钮的里子，工具栏和全屏里那个共用：垫在底下的进度、拇指、要飞出来的硬币。data-s 是真实走到哪一步：1 发出去了，2 赞成了，3 币投成了。动画只动 transform 和 opacity，不会卡
  const icon = (n) => `<i class="bqf"><b></b></i><svg class="bqt" viewBox="0 0 24 24" aria-hidden="true"><path style="fill:currentColor;stroke:none" d="M3.2 10.2h2.2c.6 0 1 .4 1 1v8.6c0 .6-.4 1-1 1H3.2c-.6 0-1-.4-1-1v-8.6c0-.6.4-1 1-1zM8 10.8l3.5-7c.3-.6.9-.9 1.5-.8 1.6.3 2.5 1.6 2.2 3.2l-.5 3h5c1.6 0 2.7 1.5 2.3 3l-1.7 6.7c-.3 1.1-1.3 1.9-2.4 1.9H9c-.6 0-1-.4-1-1z"/></svg>${[...Array(n)].map((_, i) => `<em style="--x:${n > 1 ? (i ? 11 : -11) : 0}px;--d:${i * 90}ms"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" style="fill:#ffc53d;stroke:none"/><path d="M6 6.4h8M10 6.4v8.4M6.6 12V9.4h6.8V12" style="fill:none;stroke:#7a4500;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round"/></svg></em>`).join('')}`;
  const FX = `.bqh.bqh{position:relative;isolation:isolate;color:#fff;background:#d9306a;border-color:transparent;transition:background .25s,color .25s,transform .22s cubic-bezier(.2,.9,.3,1.5)}
.bqh.on{color:#b81f54;background:rgba(217,48,106,.14)}.dark .bqh.on,:host([data-dark]) .bqh.on{color:#ff9dba;background:rgba(255,95,145,.2)}.bqh:active{transform:scale(.93)}.bqh:focus-visible{outline:2px solid #ff9dba;outline-offset:2px}
.bqh .bqf{position:absolute;inset:0;z-index:-1;border-radius:inherit;overflow:hidden}.bqh .bqf b{position:absolute;inset:0;background:#000;opacity:0;transform:scaleX(0);transform-origin:0 50%;transition:opacity .3s,transform 0s .3s}
.bqh:is([data-s="1"],[data-s="2"],[data-s="3"]) .bqf b{opacity:.26;transform:scaleX(.45);transition:opacity .12s,transform 1.6s cubic-bezier(.1,.75,.2,1)}.bqh[data-s="2"] .bqf b{transform:scaleX(.8);transition-duration:.12s,1.2s}.bqh[data-s="3"] .bqf b{transform:scaleX(1);transition-duration:.12s,.22s}
.bqh em{position:absolute;left:50%;top:0;width:18px;height:18px;margin-left:-9px;opacity:0;pointer-events:none}.bqh em svg{width:100%;height:100%;display:block}
.bqh::after{content:"";position:absolute;inset:0;border-radius:inherit;border:2px solid #ff5f91;opacity:0;pointer-events:none}
.bqh[data-s="1"] .bqt{animation:bq-lift .42s cubic-bezier(.2,.9,.3,1.3) both}.bqh[data-s="2"] .bqt{animation:bq-pop .5s cubic-bezier(.2,.8,.3,1)}.bqh[data-s="3"] em{animation:bq-coin .85s var(--d) cubic-bezier(.2,.75,.3,1) both}.bqh[data-s="3"]::after{animation:bq-ring .6s ease-out}
@keyframes bq-lift{40%{transform:translateY(-3px) rotate(-16deg) scale(1.14)}to{transform:translateY(-1px) rotate(-8deg)}}@keyframes bq-pop{0%{transform:translateY(-1px) rotate(-8deg)}35%{transform:translateY(-3px) rotate(-14deg) scale(1.3)}to{transform:none}}
@keyframes bq-coin{0%{opacity:0;transform:translate(0,8px) scale(.4)}20%{opacity:1}70%{opacity:1;transform:translate(var(--x),-30px) scale(1) rotateY(360deg)}to{opacity:0;transform:translate(var(--x),-38px) scale(.9) rotateY(540deg)}}@keyframes bq-ring{0%{opacity:.8;transform:none}to{opacity:0;transform:scale(1.18,1.5)}}
@media (hover:hover){.bqh:not(.on):hover{background:#e64079}.bqh.on:hover{background:rgba(217,48,106,.24)}}@media (prefers-reduced-motion:reduce){.bqh,.bqh *,.bqh::after{animation:none!important;transform:none!important}.bqh .bqf b{transition:opacity .2s}}`;
  const CSS = `:host{all:initial;display:block;flex:none}[hidden]{display:none}button{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:5px;height:100%;padding:0 11px 0 9px;border-radius:8px;cursor:pointer;font:600 13px/1 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;white-space:nowrap;-webkit-user-select:none;user-select:none}.bqt{width:18px;height:18px;display:block;flex:none}button[aria-busy=true]{cursor:default}${FX}`;

  const make = ({ signal, C, ui, here }) => {
    for (const e of document.querySelectorAll('bq-heart')) e.remove();   // 旧脚本没来得及收走的
    const host = document.createElement('bq-heart'), root = host.attachShadow({ mode: 'closed' }), box = document.createElement('div'), btn = document.createElement('button'), st = document.createElement('style'); st.textContent = CSS; btn.type = 'button'; btn.className = 'bqh'; const txt = document.createElement('span'); box.append(btn); root.append(st, box);
    for (const t of ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'keypress']) host.addEventListener(t, (e) => e.stopPropagation());   // 别让 B 站当成点了它的工具栏、按了它的快捷键
    btn.addEventListener('mousedown', (e) => e.preventDefault()); btn.addEventListener('keydown', (e) => { if (e.repeat) e.preventDefault(); }); btn.addEventListener('click', (e) => hit(e));
    let cfg = { on: false, coin: 2 }, page = { ready: false }, moves = 0, drawn = ''; const seen = new Map(), busy = new Set(), steps = new Map(), born = document.cookie.match(/(?:^|; )DedeUserID=([^;]*)/)?.[1] || '', call = caller((...x) => fetch(...x));
    const ck = (k) => document.cookie.match(new RegExp('(?:^|; )' + k + '=([^;]*)'))?.[1] || '', cmd = (o) => document.dispatchEvent(new CustomEvent('bq:heart-cmd', { detail: JSON.stringify(o) }));
    document.addEventListener('bq:heart-evt', (e) => { try { page = JSON.parse(e.detail) || page; } catch {} }, { signal }); const read = () => { page = { ready: false }; cmd({ op: 'read' }); };   // 事件是同步的，返回时已经读好
    const keyOf = (id) => ck('DedeUserID') + '/' + id, live = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
    // 投之前先记一笔，存在 B 站自己的 localStorage：刷新了、换个标签页、插件更新后的新脚本，都知道刚才那次还没准信、投过几个。只管 10 分钟；存不进去就只记在内存里。键名是算过的数，不写账号
    const mem = new Map(), tag = (k) => [...k].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261).toString(36), fresh = (x) => Math.abs(Date.now() - x?.at) < 6e5, notes = () => { try { return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem('bq-heart')) || {}).filter(([, x]) => fresh(x))); } catch { return {}; } };
    const recall = (k) => [mem.get(k), notes()[tag(k)]].filter(fresh).sort((a, b) => b.at - a.at)[0] || {}, note = (k, o) => { const x = { ...recall(k), ...o, at: Date.now() }; mem.set(k, x); try { localStorage.setItem('bq-heart', JSON.stringify({ ...notes(), [tag(k)]: x })); } catch {} };

    // 只有这里会花币。入口三个：工具栏按钮、全屏里的按钮、Shift+Z，都要真人动手
    const hit = async (e) => {
      if (!e?.isTrusted || signal.aborted || !cfg.on || !live()) return; const id = here()?.id; if (!id || busy.has(id)) return;
      read(); if (page.ready && [page.sid, page.id].some((x) => x && x !== id) || document.querySelector('[data-bq-hold]')) return ui.say(tr('正在换视频，等一下再点'));   // 地址、标题、画面都是同一个才投，不然投给的不是眼前这个
      const step = (n) => { if (signal.aborted) return; n ? steps.set(id, n) : steps.delete(id); draw(); };
      busy.add(id); step(1); const k = keyOf(id), same = page.id === id, from = new URLSearchParams(location.search).get('spm_id_from') || '';
      const mine = same && page.ok && born === ck('DedeUserID') ? page.coined : 0;   // 刚用 B 站自己的按钮投过，页面上已经算了、账上可能还没有。换过账号就不作数
      const job = async () => { const was = recall(k); let sent = false; const r = await run({ id, aid: C.bv2av(id), want: cfg.coin, info: same ? { cr: page.cr, mid: page.mid } : {}, uid: ck('DedeUserID'), csrf: ck('bili_jct'), seen: Math.max(seen.get(k)?.coined || 0, was.n || 0, mine), hold: Date.now() < (was.hold || 0), mark: () => { sent = true; note(k, { hold: Date.now() + HOLD + 10e3 }); }, step, call,
        extra: { from_spmid: from, spmid: '333.788.0.0', statistics: '{"appId":100,"platform":5}', ...(page.eab ? { eab_x: page.eab, ramval: Math.round(page.ram) || 0 } : {}), source: 'web_normal', ga: 1 } });   // 和 B 站网页自己发的一样
        if (sent) note(k, { hold: r.unsure ? Date.now() + HOLD : 0, ...(r.s ? { n: r.s.coined } : {}) }); return r; };
      let r; try { r = await navigator.locks.request('bq-heart:' + id, { ifAvailable: true }, (l) => (l ? job() : { text: tr('这个视频正在投，等一下') })); } catch { r = { text: tr('没点成，刷新页面再试') }; } finally { busy.delete(id); }   // 锁跨标签页，也跨「更新后重新注入」
      if (r.s) { seen.set(k, r.s); cmd({ op: 'paint', id, liked: r.s.liked, coined: r.s.coined }); }
      if (signal.aborted) return; if (steps.get(id) === 3) setTimeout(() => { if (steps.get(id) === 3) step(0); }, 1000); else step(0);   // 投成了，让硬币飞完再换成「已投」的样子
      tick(); ui.say(here()?.id === id ? r.text : tr('上一个视频：{x}', { x: r.text }));
    };

    const look = () => {
      const id = here()?.id, k = seen.get(keyOf(id)), p = page.ready && page.id === id ? page : {}, n = goal(cfg.coin, maxOf(p.cr) || 2), liked = p.ok ? p.liked : !!k?.liked, coined = Math.max(p.ok ? p.coined : 0, k?.coined || 0), wait = busy.has(id), own = !!p.mid && String(p.mid) === ck('DedeUserID');
      const on = !wait && liked && (own || coined >= n), step = steps.get(id) || 0; return { show: cfg.on && !!id, on, busy: wait, n, step, text: on && !step ? (own ? tr('已赞') : tr('已投 {n} 币', { n })) : tr('赞＋{n} 币', { n }), label: wait ? tr('正在点赞投币') : on ? tr('赞过、投过了') : tr('点赞并投 {n} 个币（Shift+Z）', { n }) };
    };
    const draw = () => {
      const o = look(), sig = JSON.stringify(o); if (sig === drawn) return; drawn = sig; if (btn.dataset.n !== String(o.n)) { btn.dataset.n = o.n; btn.innerHTML = icon(o.n); btn.append(txt); }
      if (txt.textContent !== o.text) txt.textContent = o.text; btn.dataset.s = o.step; btn.classList.toggle('on', o.on && !o.step); btn.title = o.label; btn.setAttribute('aria-label', o.label); btn.setAttribute('aria-busy', o.busy); ui.heart({ ...o, icon: icon(o.n) });
    };
    // 放在整排末尾：后出来的按钮不会把「收藏」「分享」从鼠标底下挤走。被 B 站重画冲掉就补回来
    const mo = new MutationObserver(() => { if (!host.isConnected) place(); });
    const place = () => {
      if (signal.aborted) return; const bar = cfg.on && here() && page.ready && (document.querySelector('.video-toolbar-left-main') || document.querySelector('.video-toolbar-left')); if (!bar) { if (!cfg.on || !here()) host.remove(); return; }
      if (host.parentElement !== bar) { bar.append(host); mo.disconnect(); for (const e of [bar, bar.parentElement, bar.parentElement?.parentElement]) if (e) mo.observe(e, { childList: true }); } else if (host.nextElementSibling?.matches('.toolbar-left-item-wrap') && moves++ < 5) bar.append(host);
      const nb = bar.querySelector('.video-share-wrap, .video-fav'), px = Math.min(36, Math.max(28, nb?.offsetHeight || 36)) + 'px'; if (box.style.height !== px) box.style.height = px;   // 窗口窄了 B 站的图标会缩小，跟着缩，不然整排被撑高
      const m = [document.body, document.documentElement].map((e) => getComputedStyle(e).backgroundColor.match(/[\d.]+/g).map(Number)).find((x) => (x[3] ?? 1) > 0.5); box.className = m && 0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2] < 110 ? 'dark' : '';   // 看网页的底，不看旁边的图标：收藏亮了、鼠标停在分享上，图标都会变色
    };
    const tick = () => { if (signal.aborted) return; if (!live()) { clearInterval(beat); host.remove(); return; } read(); place(); draw(); };
    const beat = setInterval(() => { if (!document.hidden) tick(); }, 1000);
    for (const t of ['bq:evt', 'loadedmetadata', 'fullscreenchange', 'visibilitychange']) document.addEventListener(t, (e) => { if (t !== 'bq:evt' || /"switched"/.test(e.detail)) tick(); }, { capture: true, signal });
    window.addEventListener('resize', place, { passive: true, signal }); signal.addEventListener('abort', () => { clearInterval(beat); mo.disconnect(); host.remove(); });

    window.addEventListener('keydown', (e) => {
      if (!e.isTrusted || !e.shiftKey || e.code !== 'KeyZ' || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing || !cfg.on || !here()) return;
      if (ui.typing(e)) return; e.preventDefault(); e.stopImmediatePropagation(); hit(e);
    }, { capture: true, signal });
    BQ.conf.watch((c) => { cfg = c.heart; drawn = ''; tick(); }, signal); BQ.i18n.on(() => { drawn = ''; tick(); }, signal); return { hit };
  };
  make.FX = FX; if (node) module.exports = { maxOf, plan, words, caller, run }; else (globalThis.BQ ||= {}).heart = make;
})();
