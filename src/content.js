// 把封面按钮、面板、播放器串起来
(() => {
  BQ.log?.watch(window, 'bili'); document.dispatchEvent(new CustomEvent('bq:kill'));   // 更新后旧脚本还在，让它先退场
  const ac = new AbortController(), { signal } = ac, C = BQ.core, L = chrome.storage.local, tr = (...x) => BQ.t(...x);
  document.addEventListener('bq:kill', () => ac.abort(), { signal });
  const on = (t, fn, o = {}) => document.addEventListener(t, fn, { signal, ...o });
  const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
  const send = (m) => new Promise((res) => { if (!alive()) { ac.abort(); return res(null); } try { chrome.runtime.sendMessage(m, (r) => { void chrome.runtime.lastError; res(r ?? null); }); } catch { res(null); } });

  const here = () => C.parseUrl(location.href);
  const base = () => here()?.base ?? (location.pathname.match(/^\/(?:zh-Han[st]|en|th|vi|id|ja|ko|ar|pt|es|tr|ru|ms)(?=\/|$)/)?.[0] || '');
  let q = [], info = null, err = 0, W = null, playingQ = false;   // q：眼下排着的（正放着的不算）。playingQ：有排着的正放着。W：这个标签页正在看的那条
  on('bq:evt', (e) => { let m; try { m = JSON.parse(e.detail); } catch { return; } if (m.type === 'info') { info = m.info; err = m.err; } if (m.type === 'switched' || m.type === 'hard') busy = 0; if (m.type === 'failed') failed(m.id); if (m.type === 'dead') send({ type: 'dead', id: m.id }).then((r) => { if (r?.ok) ui.say(skipText([r.t])); }); });
  const cmd = (o) => document.dispatchEvent(new CustomEvent('bq:cmd', { detail: JSON.stringify(o) }));
  const getInfo = () => { info = null; cmd({ op: 'info' }); return info; };   // 事件同步触发，返回时已经填好

  // 首页「撤回」「再往后」那两个按钮跑在网页那边（home-page.js），够不着 BQ.t：英文名写给它，中文的它自己有
  const names = () => { const d = document.documentElement; if (BQ.i18n.lang() === 'zh') d.removeAttribute('data-bq-names'); else d.setAttribute('data-bq-names', tr('撤回') + '|' + tr('再往后')); }; names(); BQ.i18n.on(names, signal);

  // ---- 换片 ----
  // 自动接的要等这次换完；自己连按的只防手抖，隔 0.7 秒就能再跳
  let busy = 0, asked = 0, guest = null; const off = () => (guest?.at === location.pathname ? guest.id : '');   // 从列表放过来、被 B 站带去番剧页的那条
  const go = ({ item, resume }, user) => { busy = Date.now() + 6000; const o = { base: base(), ...resume }; cmd({ op: 'switch', id: item.id, aid: C.bv2av(item.id), p: resume.p, s: resume.s, url: C.videoUrl(item.id, o), user }); };
  // 没网：先别从列表里取，取了也放不了。放完那一刻断的，十分钟内网回来就接上（再久就不突然出声了）
  let later = null; window.addEventListener('online', () => { const x = later; later = null; if (x && Date.now() - x.at < 6e5) setTimeout(() => { if (!signal.aborted) x.go(); }, 1500); }, { signal });
  const offline = (go) => { if (navigator.onLine !== false) return false; ui.say(tr('没网，没换成')); if (go) later = { go, at: Date.now() }; return true; };
  // 取走了才断网：那条还排着；眼前这条接着放，不算跳过
  const failed = (id) => { busy = 0; ui.say(tr('没网，没换成')); send({ type: 'back', id }); if (!W) return; if (W.sk) { delete W.sk; W.mv = 1; } if (W.on) send({ type: 'watched', id: W.id }); };
  const next = async (reason, fresh) => {   // fresh：放完了还没记上过（刚点开就拖到底）
    const now = Date.now(); if (reason === 'ended' ? busy > now : now - asked < 700) return; if (offline(reason === 'ended' && (() => { if (player()?.ended) next(reason, fresh); }))) return; asked = now; busy = now + 6000;
    const w = W, from = here()?.id || off() || '', r = await send({ type: 'next', reason, from, cur: !fresh && (W?.on || W?.off) ? '' : from, ...(W?.id === from && C.near(W) && { fin: 1 }) });
    if (r?.item) { if (reason !== 'ended' && w?.on) { w.sk = Date.now(); w.mv = 1; } return go(r, reason !== 'ended'); } busy = 0;   // sk：你按「下一个」跳过去的，在「没看完」里往后放
    if (reason !== 'ended') ui.say(r?.empty ? tr('列表空了') : tr('没换成，刷新页面再试'));
  };
  const player = () => document.querySelector('#bilibili-player video, .bpx-player-container video');
  const play = async (id) => {
    if (offline()) return;
    if (!here()) { const r = await send({ type: 'open', id, base: base() }); if (!r?.ok) ui.say(r?.empty ? tr('列表空了') : tr('没打开，刷新页面再试')); return; }
    await save(W && W.p >= W.n && W.pd > 0 && W.s > W.pd - 3); const r = await send({ type: 'take', id });   // 先记好这条看到哪儿：后台照它定放回哪里
    r?.item ? go(r, true) : ui.say(tr('没换成，刷新页面再试'));
  };

  // 提前准备下一个（多 P 的话还有下一 P）：真在放着的标签页才做
  let warmT = 0, warmAt = 0;
  const warm = () => { clearTimeout(warmT); warmT = setTimeout(async () => {
    const v = document.querySelector('.bpx-player-container video'); if (signal.aborted || !W?.on || !v || v.paused || busy > Date.now()) return; warmAt = Date.now();
    const r = await send({ type: 'peek', cur: W.id }), want = []; if (!W) return; if (W.p < W.n) want.push({ id: W.id, p: W.p + 1, s: 0 }); if (r?.id) want.push({ id: r.id, p: r.p, s: r.s }); cmd({ op: 'warm', want: want.map((x) => ({ ...x, aid: C.bv2av(x.id) })) });
  }, 1200); };

  let tabId = 0; const timer = BQ.timer({ me: () => tabId, write: (x) => { L.set({ lim: x }).catch(() => {}); }, offer: (...x) => ui.offer(...x), next: () => (W && W.p < W.n && here()?.id === W.id ? cmd({ op: 'nextP', p: W.p + 1, url: C.videoUrl(W.id, { p: W.p + 1, base: base() }) }) : here() ? next('key') : play(null)), finish: () => { if (!W) return; W.s = W.pd; W.mv = 1; if (!W.on && !W.off) { W.on = true; send({ type: 'watched', id: W.id, ...(W.p >= W.n && { out: 1 }) }); } save(W.p >= W.n); } });   // 到点停。停在结尾前一瞬间，也算看完
  const shelf = BQ.shelf({ L, hk: 'h:', signal, onAi: (o) => aiKeys(o), redraw: () => ui.redraw() }), ais = { get: shelf.ai };   // AI 读过的：键 → 结果，用到哪条读哪条
  const ui = BQ.panel({ signal, a: {
    ai: (id, p) => ais.get(BQ.ai.keyOf(id, p)), nowAi: () => { const u = here(); return u && W?.id === u.id && W.p === u.p ? ais.get(BQ.ai.keyOf(u.id, u.p)) : null; }, seek: (t, cid) => { const v = BQ.ai && here() && String(ais.get(BQ.ai.keyOf(W?.id, W?.p))?.cid) === String(cid) && document.querySelector('.bpx-player-container video'); if (v) { v.currentTime = t; if (v.paused) v.play().catch(() => {}); } },
    send, play, heart: (e) => heart.hit(e), next: () => next('key'), start: () => play(null), focusPlayer: (tab) => send({ type: 'focus', tab }), onVideo: () => !!here(), base, cur: () => here()?.id || '',
    // 这个标签页里正放的还剩多久、几倍速：算几点能看完
    playing: () => { const v = here() && document.querySelector('.bpx-player-container video'); const rest = W?.n > 1 && W.p < W.n ? W.d * (W.n - W.p) / W.n : 0; return v && v.duration > 0 && v.duration < 1e6 ? { left: Math.max(0, v.duration - v.currentTime) + rest, rate: v.playbackRate || 1, on: !v.paused } : null; },
    history: shelf.history,
    setAd: (v) => L.set({ set: { ...set, ad: v } }), markAd: () => { const v = here() && document.querySelector('.bpx-player-container video'); if (v) skip.mark(v); ui.foot(); }, adState: () => skip.state(), setLimit: (k) => { timer.set(k); ui.foot(); }, limit: () => timer.state(),
    delHistory: (ids) => L.remove(ids.map((x) => 'h:' + x)), putHistory: (xs) => L.set(Object.fromEntries(xs.map((x) => ['h:' + x.id, x]))),
    remember: (v) => { if (here()) try { sessionStorage.setItem('bq-open', v ? '1' : ''); } catch {} },
  } });
  const heart = BQ.heart({ signal, C, ui, here });   // 一键点赞加投币
  // ---- 跳广告：默认开 ----
  let set = { ad: true }, saved = 0; const opts = () => ui.setOpts({ ad: set.ad, saved });
  let flagSt = 'idle';
  const skip = BQ.skip({ signal, ui: { offer: (...x) => ui.offer(...x), pop: BQ.pop({ signal }) }, auto: () => set.ad, saved: (n) => send({ type: 'saved', n }), learn: BQ.learn({ store: L }) });
  const cards = BQ.cards({ signal, onToggle: async (item, has, front) => {
    const r = await send(has && !front ? { type: 'remove', id: item.id } : { type: 'add', item, front });
    if (!r?.ok) ui.say(r?.error === 'full' ? tr('列表满了（500 个）') : tr('没加上，刷新页面再试'));
  } });

  const setQ = (x) => { const a = q[0]?.id; q = C.rest(x || []); playingQ = !!x?.some((y) => y.on); cards.setQueue(q); ui.setQueue(q, x || []); if (q[0]?.id !== a) warm(); };
  const aiKeys = (o) => { const ks = Object.keys(o); if (!ks.length) return; const k = W && BQ.ai.keyOf(W.id, W.p); if (k && o[k]) skip.ai(W.id, o[k]); ui.aiChanged(ks); };
  const changed = (ch, area) => { if (area !== 'local') return; const air = Object.fromEntries(Object.entries(ch).filter(([k]) => k.startsWith('ai:')).map(([k, v]) => [k, v.newValue])); shelf.put(air); aiKeys(air); if (ch.q) setQ(ch.q.newValue); if (ch.lim) { timer.load(ch.lim.newValue); ui.foot(); } if (ch.set || ch.saved) { if (ch.set) set = { ad: true, ...ch.set.newValue }; if (ch.saved) saved = ch.saved.newValue || 0; opts(); } const hs = Object.entries(ch).filter(([k]) => k.startsWith('h:')); if (!hs.length) return; shelf.changed(hs);
    const mine = W && ch['h:' + W.id]; if (mine) { if (!mine.newValue) { W.off = W.on; W.on = false; gone = W.off ? W.id : ''; } else if (W.off) { W.on = true; W.off = false; gone = ''; send({ type: 'watched', id: W.id }); } else if (mine.newValue.hid && !W.hid) { W.hid = 1; W.hidAt = W.acc; } else if (!mine.newValue.hid && mine.oldValue?.hid && W.hid) delete W.hid; }   // 正在放的这条被你删了：别再写回去；撤销了再接着记
    ui.historyChanged(hs);
  };
  chrome.storage.onChanged.addListener(changed); window.addEventListener('pageshow', (e) => { if (!e.persisted) return; shelf.forget(); if (W?.on) send({ type: 'watched', id: W.id }); }, { signal }); on('resume', shelf.forget);
  const onMsg = (m, _s, reply) => { if (m?.type === 'toggle') { ui.toggle(); reply({ ok: 1 }); } if (m?.type === 'where') reply({ id: here()?.id || off() || '' }); if (m?.type === 'play' && here()) { go(m, true); reply({ ok: 1 }); } };
  chrome.runtime.onMessage.addListener(onMsg);
  signal.addEventListener('abort', () => { try { chrome.storage.onChanged.removeListener(changed); chrome.runtime.onMessage.removeListener(onMsg); } catch {} });

  // ---- 记进度、播完接下一个 ----
  // 换片的一两秒里地址、标题、播放器会各说各的，三边对上了才算数，免得把新视频的进度记到旧视频头上
  const main = (v) => v?.tagName === 'VIDEO' && !!here() && !!v.closest('#bilibili-player, .bpx-player-container') && !v.closest('.v-inline-player, .v-recommend-inline-player, .bili-video-card');
  let last = 0, wrote = 0, loadedAt = 0, gone = '';
  const save = (done) => { if (!W?.on || !W.mv || !alive()) return; W.mv = 0; wrote = Date.now(); const { on: _o, off: _f, acc: _a, hidAt: _h, mv: _m, ...e } = W; return L.set({ ['h:' + W.id]: { ...e, at: Date.now(), done: done ? 1 : 0 } }).catch(() => {}); };
  const tick = (v) => {
    const u = here(), d = v.currentTime - last; last = v.currentTime; if (!u) return;
    if (!W || W.id !== u.id || W.p !== u.p) {
      const i = getInfo(); if (!i || i.id !== u.id || (i.sid && i.sid !== u.id) || (Math.abs(i.pd - v.duration) > 5 && Date.now() - loadedAt < 4000)) return;   // 试看片段的时长永远对不上，稳定 4 秒后也认
      save(); W = { id: i.id, t: C.cleanTitle(i.t), c: C.cleanCover(i.c), d: i.d || 0, u: i.u || '', p: u.p, n: i.n, s: 0, pd: Math.round(v.duration) || 0, on: false, off: gone === i.id, acc: 0 }; gone = W.off ? gone : ''; const w = W, k = 'h:' + w.id; L.get(k).then((r) => { if (r[k]?.hid && !w.hid) { w.hid = 1; w.hidAt = 0; } }).catch(() => {}); skip.open({ id: i.id, aid: C.bv2av(i.id), cid: i.cid, dur: v.duration, up: i.u || '' }); send({ type: 'ai', id: W.id, p: W.p }); const r = ais.get(BQ.ai.keyOf(W.id, W.p)); if (r) skip.ai(W.id, r); ui.redraw();
    }
    skip.tick(v); const fs = skip.state().st; if (fs !== flagSt) { flagSt = fs; ui.foot(); } W.s = v.currentTime; if (d) W.mv = 1; timer.tick(v, W.id + '/' + W.p); if (d > 0 && d < 3 * Math.max(1, v.playbackRate)) W.acc += d; if (W.hid && W.acc > W.hidAt + 5) delete W.hid;   // 划掉之后又接着看了
    if (!W.on && !W.off && W.acc >= 3 && busy < Date.now()) { W.on = true; save(); send({ type: 'watched', id: W.id }); ui.redraw(); warm(); }
    if (W.on && Date.now() - warmAt > 6e4) { warmAt = Date.now(); warm(); const r = ais.get(BQ.ai.keyOf(W.id, W.p)); if (!(r?.n >= 2 || r?.none)) send({ type: 'ai', id: W.id, p: W.p }); }   // 刚才歇着没读成的，过一分钟再问一声
    if (W.on && Date.now() - wrote > 5000) save(!v.paused && W.p >= W.n && W.pd > 0 && W.s > W.pd - 3);
  };
  const other = (v) => v?.tagName === 'VIDEO' && !here() && !!v.closest('#bilibili-player, .bpx-player-container') && !v.closest('.v-inline-player, .v-recommend-inline-player, .bili-video-card');   // 番剧、「稍后再看」连播页：不记进度，到点停照样管
  on('timeupdate', (e) => { if (main(e.target)) tick(e.target); else if (other(e.target)) timer.tick(e.target, location.pathname); }, { capture: true });
  on('emptied', (e) => { if (main(e.target)) { save(W && W.p >= W.n && W.pd > 0 && W.s > W.pd - 3); W = null; last = 0; loadedAt = Date.now(); skip.stop(); timer.gone(); } }, { capture: true });
  on('seeking', (e) => { if (main(e.target)) skip.seeking(e.target); }, { capture: true });
  on('pause', (e) => { if (main(e.target) || other(e.target)) timer.paused(); if (main(e.target)) save(W && W.p >= W.n && W.pd > 0 && W.s > W.pd - 3); }, { capture: true });
  on('play', (e) => { if (main(e.target) || other(e.target)) timer.played(); }, { capture: true });
  window.addEventListener('pagehide', () => { save(W && W.p >= W.n && W.pd > 0 && W.s > W.pd - 3); if (playingQ && alive()) L.set({ bye: Date.now() }).catch(() => {}); }, { signal });   // 走了：叫后台看一眼，放到一半的回列表。去别的网站时发消息送不到，写存储送得到

  let endedFor = '';
  if (!here()) { try { const g = JSON.parse(sessionStorage.getItem('bq-guest')); if (g?.at === location.pathname) guest = g; } catch {} send({ type: 'mine' }).then((r) => { if (r?.mine) { guest = { at: location.pathname, id: r.id }; try { sessionStorage.setItem('bq-guest', JSON.stringify(guest)); } catch {} } }); }   // 从列表放过来、被 B 站带去番剧页的：放完照样接
  on('ended', (e) => {
    const v = e.target; if (other(v)) { const g = off(), t = timer.ended(v); if (g && (t || !q.length)) send({ type: 'watched', id: g, out: 1 }); if (t) return e.stopImmediatePropagation(); if (g && q.length) { e.stopImmediatePropagation(); next('ended'); } return; } if (main(v)) finish(v, e, 3);
  }, { capture: true });
  const finish = (v, e, tries) => {
    const i = getInfo(), u = here(); if (!u) return; if (!i || i.id !== u.id) { if (tries) setTimeout(() => { if (!signal.aborted && v.isConnected && v.ended && here()?.id === u.id) finish(v, null, tries - 1); }, 700); return; }   // 刚换片就拖到底：页面资料还没跟上，等一等再认
    const lastP = u.p >= i.n, fresh = !W || (!W.on && !W.off); if (W) { W.s = W.pd; W.mv = 1; if (!W.off) W.on = true; save(lastP); } if (timer.ended(v)) return e?.stopImmediatePropagation(); if (!q.length || i.branch) return;   // 该停：连「放完了」都不让 B 站知道，它就不会自己连播
    const key = u.id + '/' + u.p + '/' + v.currentSrc; if (endedFor === key && busy > Date.now()) return; endedFor = key;
    if (lastP) { if (navigator.onLine === false) e?.stopImmediatePropagation(); return next('ended', fresh); } cmd({ op: 'hold', id: u.id, p: u.p + 1 });
    setTimeout(() => { const n = here(); if (busy < Date.now() && v.isConnected && v.ended && n?.id === u.id && n.p === u.p && !signal.aborted) cmd({ op: 'nextP', p: u.p + 1, url: C.videoUrl(u.id, { p: u.p + 1, base: u.base }) }); }, 2500);   // 多 P 先放完：B 站自己没接下一 P，就替它接
  };

  // ---- 快捷键、全屏 ----
  window.addEventListener('keydown', (e) => {
    if (!e.shiftKey || e.code !== 'KeyN' || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing || !here()) return;
    if (ui.typing(e)) return;
    e.preventDefault(); e.stopImmediatePropagation(); next('key');
  }, { capture: true, signal });
  let box = null, liftT = 0; const mo = new MutationObserver(() => screen());
  const screen = () => {
    const c = document.querySelector('#bilibili-player .bpx-player-container, .bpx-player-container'); if (here() && c && c !== box) { mo.disconnect(); box = c; mo.observe(c, { attributes: true, attributeFilter: ['data-screen'] }); }
    const fe = document.fullscreenElement, to = fe && fe.tagName !== 'VIDEO' && fe !== document.documentElement ? fe : document.documentElement; if (ui.host.parentElement !== to) to.append(ui.host);
    const s = box?.isConnected ? box.dataset.screen : ''; ui.setScreen(!!here() && (!!fe || s === 'web' || s === 'full')); clearTimeout(liftT); liftT = setTimeout(lift, 120);
  };
  // 往下翻时 B 站会把播放器缩到右下角：面板让到它上面去，别盖住
  const lift = () => {
    const r = box?.isConnected && box.dataset.screen === 'mini' ? box.getBoundingClientRect() : null;
    const y = r && r.height > 0 && r.right > innerWidth - 400 && r.bottom > innerHeight - 320 ? Math.round(innerHeight - r.top + 12) : 0; ui.lift(y && innerHeight - y > 330 ? y : 0);
  };
  const rect = (s) => document.querySelector(s)?.getBoundingClientRect(), dodge = () => { const a = rect('.feed-roll-btn'); ui.dodge(rect('.palette-button-wrap, .fixed-sidenav-storage'), a && { top: a.top + scrollY, bottom: a.bottom + scrollY, right: a.right, height: a.height }); };
  let seen = null; const ro = new ResizeObserver(dodge), look = (n) => { if (signal.aborted) return; const e = document.querySelector('.palette-button-wrap, .fixed-sidenav-storage'); if (e && e !== seen) { ro.disconnect(); ro.observe((seen = e)); } dodge(); if (n) setTimeout(look, 1500, n - 1); };
  look(8); window.addEventListener('resize', dodge, { passive: true, signal }); signal.addEventListener('abort', () => ro.disconnect());
  on('fullscreenchange', screen); on('loadedmetadata', () => { screen(); ui.redraw(); }, { capture: true }); on('ratechange', (e) => { if (main(e.target)) ui.foot(); }, { capture: true }); signal.addEventListener('abort', () => { mo.disconnect(); clearTimeout(liftT); }); screen();

  send({ type: 'hi' }).then((r) => { tabId = r?.tab || 0; });
  L.get(['q', 'set', 'saved', 'lim']).then((r) => { if (signal.aborted) return; timer.load(r.lim); set = { ad: true, ...r.set }; saved = r.saved || 0; opts(); setQ(r.q); });
  try { if (here() && sessionStorage.getItem('bq-open')) ui.show(true); } catch {}
  // B 站关了「自动开播」时，从列表打开的视频会停着：替你按一次播放。放起来了，或者你自己动过手，就不再管
  const kick = async () => {
    const u = here(); const m = u && await send({ type: 'mine', id: u.id }); if (!m?.mine) return;
    if (m.skipped?.length) ui.say(skipText(m.skipped)); let hands = false; for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, () => { hands = true; }, { capture: true, once: true, signal });
    for (let i = 0, on = 0, off = 0, n = 0; i < 40 && n < 3 && !hands && !signal.aborted; i += document.hidden ? 0 : 1) {   // 按一次可能不够（播放器还没准备好），最多按 3 次：B 站自己要它停（没登录弹登录框）就算了
      const v = document.querySelector('#bilibili-player video, .bpx-player-container video'); if (v?.ended || timer.held()) return;
      if (v && !v.paused && v.currentTime > 0) { off = 0; if (++on > 4) return; } else { on = 0; if (v?.paused && v.readyState >= 2 && ++off > 1) { off = 0; n++; await v.play().catch(() => {}); } }
      if (i > 19 && !v?.currentSrc && getInfo()?.up) return broken(u.id);   // 充电专属、十秒了还没有视频地址：放不了，接着放下一个。别的情况可能只是网慢、B 站限流，不能当成放不了，不然整条列表会被跳光
      await new Promise((r) => setTimeout(r, 500));
    }
  };
  const skipText = (a) => (a.length > 1 ? tr('{n} 个放不了，已跳过', { n: a.length }) : tr('《{t}》放不了，已跳过', { t: a[0].slice(0, 24) }));
  // 刚放的这条看不了：错误页一出来就接着放下一个（读不到错误标记的话，等 B 站把页面踢回首页时再接）
  const broken = async (id) => { const r = await send({ type: 'broken', id }); if (!r || r.none || r.error) return; if (r.item) location.replace(C.videoUrl(r.item.id, { base: base(), ...r.resume })); else ui.say(r.stop ? tr('连着 {n} 个都放不了，先停在这，剩下的还在列表里', { n: r.skipped.length }) : skipText(r.skipped)); };
  const start = async () => {
    if (/errorpage/.test(location.search)) return broken(); const u = here(); if (!u) return;
    for (let i = 0; i < 10 && !signal.aborted; i++) { if (getInfo()) return kick(); if (err) return broken(u.id); await new Promise((r) => setTimeout(r, 200)); } kick();
  };
  start();
})();
