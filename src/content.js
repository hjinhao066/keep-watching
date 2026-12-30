// 把封面按钮、面板、播放器串起来
(() => {
  document.dispatchEvent(new CustomEvent('bq:kill'));   // 更新后旧脚本还在，让它先退场
  const ac = new AbortController(), { signal } = ac, C = BQ.core, L = chrome.storage.local;
  document.addEventListener('bq:kill', () => ac.abort(), { signal });
  const on = (t, fn, o = {}) => document.addEventListener(t, fn, { signal, ...o });
  const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
  const send = (m) => new Promise((res) => { if (!alive()) { ac.abort(); return res(null); } try { chrome.runtime.sendMessage(m, (r) => { void chrome.runtime.lastError; res(r ?? null); }); } catch { res(null); } });

  const here = () => C.parseUrl(location.href);
  const base = () => here()?.base ?? (location.pathname.match(/^\/(?:zh-Han[st]|en|th|vi|id|ja|ko|ar|pt|es|tr|ru|ms)(?=\/|$)/)?.[0] || '');
  let q = [], info = null, err = 0, W = null;   // W：这个标签页正在看的那条
  on('bq:evt', (e) => { let m; try { m = JSON.parse(e.detail); } catch { return; } if (m.type === 'info') { info = m.info; err = m.err; } if (m.type === 'switched' || m.type === 'hard') busy = 0; if (m.type === 'dead') send({ type: 'dead', id: m.id }).then((r) => { if (r?.ok) ui.say(skipText([r.t])); }); });
  const cmd = (o) => document.dispatchEvent(new CustomEvent('bq:cmd', { detail: JSON.stringify(o) }));
  const getInfo = () => { info = null; cmd({ op: 'info' }); return info; };   // 事件同步触发，返回时已经填好

  // ---- 换片 ----
  // 自动接的要等这次换完；自己连按的只防手抖，隔 0.7 秒就能再跳
  let busy = 0, asked = 0;
  const go = ({ item, resume }, user) => { busy = Date.now() + 6000; const o = { base: base(), ...resume }; cmd({ op: 'switch', id: item.id, aid: C.bv2av(item.id), p: resume.p, s: resume.s, url: C.videoUrl(item.id, o), user }); };
  const next = async (reason, fresh) => {   // fresh：放完了还没记上过（刚点开就拖到底）
    const now = Date.now(); if (reason === 'ended' ? busy > now : now - asked < 700) return; asked = now; busy = now + 6000;
    const w = W, from = here()?.id, r = await send({ type: 'next', reason, cur: !fresh && (W?.on || W?.off) ? '' : from });
    if (r?.item) { if (reason !== 'ended') w?.on ? hide(w) : hideOld(from); return go(r, reason !== 'ended'); } busy = 0;   // 你按「下一个」跳过去的，不再摆进「没看完」
    if (reason !== 'ended') ui.say(r?.empty ? '列表空了' : '没换成，刷新页面再试');
  };
  const hide = (w) => { w.hid = 1; w.hidAt = w.acc; };
  const hideOld = async (id) => { if (!id) return; const k = 'h:' + id, x = (await L.get(k))[k]; if (x && !x.done && !x.hid) await L.set({ [k]: { ...x, hid: 1 } }); };   // 刚接着放、还没记上就跳走的：改存着的那条
  const play = async (id) => {
    if (!here()) { const r = await send({ type: 'open', id, base: base() }); if (!r?.ok) ui.say(r?.empty ? '列表空了' : '没打开，刷新页面再试'); return; }
    const r = await send({ type: 'take', id }); r?.item ? go(r, true) : ui.say('没换成，刷新页面再试');
  };

  // 提前准备下一个（多 P 的话还有下一 P）：真在放着的标签页才做
  let warmT = 0, warmAt = 0;
  const warm = () => { clearTimeout(warmT); warmT = setTimeout(async () => {
    const v = document.querySelector('.bpx-player-container video'); if (signal.aborted || !W?.on || !v || v.paused || busy > Date.now()) return; warmAt = Date.now();
    const r = await send({ type: 'peek', cur: W.id }), want = []; if (!W) return; if (W.p < W.n) want.push({ id: W.id, p: W.p + 1, s: 0 }); if (r?.id) want.push({ id: r.id, p: r.p, s: r.s }); cmd({ op: 'warm', want: want.map((x) => ({ ...x, aid: C.bv2av(x.id) })) });
  }, 1200); };

  const ui = BQ.panel({ signal, a: {
    send, play, next: () => next('key'), start: () => play(null), focusPlayer: () => send({ type: 'focus' }), onVideo: () => !!here(), base, cur: () => here()?.id || '',
    // 这个标签页里正放的还剩多久、几倍速：算几点能看完
    playing: () => { const v = here() && document.querySelector('.bpx-player-container video'); const rest = W?.n > 1 && W.p < W.n ? W.d * (W.n - W.p) / W.n : 0; return v && v.duration > 0 && v.duration < 1e6 ? { left: Math.max(0, v.duration - v.currentTime) + rest, rate: v.playbackRate || 1, on: !v.paused } : null; },
    history: async () => Object.entries(await L.get(null)).filter(([k]) => k.startsWith('h:')).map(([, v]) => v),
    setAd: (v) => L.set({ set: { ...set, ad: v } }),
    delHistory: (ids) => L.remove(ids.map((x) => 'h:' + x)), putHistory: (xs) => L.set(Object.fromEntries(xs.map((x) => ['h:' + x.id, x]))),
    remember: (v) => { if (here()) try { sessionStorage.setItem('bq-open', v ? '1' : ''); } catch {} },
  } });
  // ---- 跳广告：默认开 ----
  let set = { ad: true }, saved = 0; const opts = () => ui.setOpts({ ad: set.ad, saved });
  const skip = BQ.skip({ signal, ui, auto: () => set.ad, saved: (n) => send({ type: 'saved', n }) });
  const cards = BQ.cards({ signal, onToggle: async (item, has, front) => {
    const r = await send(has && !front ? { type: 'remove', id: item.id } : { type: 'add', item, front });
    if (!r?.ok) ui.say(r?.error === 'full' ? '列表满了（500 个）' : '没加上，刷新页面再试');
  } });

  const setQ = (x) => { const a = q[0]?.id; q = x || []; cards.setQueue(q); ui.setQueue(q); if (q[0]?.id !== a) warm(); };
  const changed = (ch, area) => { if (area !== 'local') return; if (ch.q) setQ(ch.q.newValue); if (ch.set || ch.saved) { if (ch.set) set = { ad: true, ...ch.set.newValue }; if (ch.saved) saved = ch.saved.newValue || 0; opts(); } const hs = Object.entries(ch).filter(([k]) => k.startsWith('h:')); if (!hs.length) return;
    const mine = W && ch['h:' + W.id]; if (mine) { if (!mine.newValue) { W.off = W.on; W.on = false; } else if (W.off) { W.on = true; W.off = false; } else if (mine.newValue.hid && !W.hid) hide(W); else if (!mine.newValue.hid && mine.oldValue?.hid && W.hid) delete W.hid; }   // 正在放的这条被你删了：别再写回去；撤销了再接着记
    ui.historyChanged(hs);
  };
  chrome.storage.onChanged.addListener(changed);
  const onMsg = (m, _s, reply) => { if (m?.type === 'toggle') { ui.toggle(); reply({ ok: 1 }); } if (m?.type === 'play' && here()) { go(m, true); reply({ ok: 1 }); } };
  chrome.runtime.onMessage.addListener(onMsg);
  signal.addEventListener('abort', () => { try { chrome.storage.onChanged.removeListener(changed); chrome.runtime.onMessage.removeListener(onMsg); } catch {} });

  // ---- 记进度、播完接下一个 ----
  // 换片的一两秒里地址、标题、播放器会各说各的，三边对上了才算数，免得把新视频的进度记到旧视频头上
  const main = (v) => v?.tagName === 'VIDEO' && !!here() && !!v.closest('#bilibili-player, .bpx-player-container') && !v.closest('.v-inline-player, .v-recommend-inline-player, .bili-video-card');
  let last = 0, wrote = 0, loadedAt = 0;
  const save = (done) => { if (!W?.on || !alive()) return; wrote = Date.now(); const { on: _o, off: _f, acc: _a, hidAt: _h, ...e } = W; L.set({ ['h:' + W.id]: { ...e, at: Date.now(), done: done ? 1 : 0 } }).catch(() => {}); };
  const tick = (v) => {
    const u = here(), d = v.currentTime - last; last = v.currentTime; if (!u) return;
    if (!W || W.id !== u.id || W.p !== u.p) {
      const i = getInfo(); if (!i || i.id !== u.id || (i.sid && i.sid !== u.id) || (Math.abs(i.pd - v.duration) > 5 && Date.now() - loadedAt < 4000)) return;   // 试看片段的时长永远对不上，稳定 4 秒后也认
      save(); W = { id: i.id, t: C.cleanTitle(i.t), c: C.cleanCover(i.c), d: i.d || 0, u: i.u || '', p: u.p, n: i.n, s: 0, pd: Math.round(v.duration) || 0, on: false, acc: 0 }; const w = W, k = 'h:' + w.id; L.get(k).then((r) => { if (r[k]?.hid && !w.hid) { w.hid = 1; w.hidAt = 0; } }).catch(() => {}); skip.open({ id: i.id, aid: C.bv2av(i.id), cid: i.cid, dur: v.duration });
    }
    skip.tick(v); W.s = v.currentTime; if (d > 0 && d < 3) W.acc += d; if (W.hid && W.acc > W.hidAt + 5) delete W.hid;   // 划掉之后又接着看了
    if (!W.on && !W.off && W.acc >= 3) { W.on = true; save(); send({ type: 'watched', id: W.id }); ui.redraw(); warm(); }
    if (W.on && Date.now() - warmAt > 6e4) { warmAt = Date.now(); warm(); }
    if (W.on && Date.now() - wrote > 5000) save(W.p >= W.n && W.pd > 0 && W.s > W.pd - 3);
  };
  on('timeupdate', (e) => { if (main(e.target)) tick(e.target); }, { capture: true });
  on('emptied', (e) => { if (main(e.target)) { save(W && W.p >= W.n && W.pd > 0 && W.s > W.pd - 3); W = null; last = 0; loadedAt = Date.now(); skip.stop(); } }, { capture: true });
  on('seeking', (e) => { if (main(e.target)) skip.seeking(e.target); }, { capture: true });
  on('pause', (e) => { if (main(e.target)) save(W && W.p >= W.n && W.pd > 0 && W.s > W.pd - 3); }, { capture: true });
  window.addEventListener('pagehide', () => save(W && W.p >= W.n && W.pd > 0 && W.s > W.pd - 3), { signal });

  let endedFor = '';
  on('ended', (e) => {
    const v = e.target; if (!main(v)) return; const i = getInfo(), u = here(); if (!i || i.id !== u.id) return;
    const lastP = u.p >= i.n, fresh = !W || (!W.on && !W.off); if (W) { W.s = W.pd; if (!W.off) W.on = true; save(lastP); } if (!q.length || i.branch) return;
    const key = u.id + '/' + u.p + '/' + v.currentSrc; if (endedFor === key && busy > Date.now()) return; endedFor = key;
    if (lastP) return next('ended', fresh); cmd({ op: 'hold', id: u.id, p: u.p + 1 });
    setTimeout(() => { const n = here(); if (busy < Date.now() && v.isConnected && v.ended && n?.id === u.id && n.p === u.p && !signal.aborted) cmd({ op: 'nextP', p: u.p + 1, url: C.videoUrl(u.id, { p: u.p + 1, base: u.base }) }); }, 2500);   // 多 P 先放完：B 站自己没接下一 P，就替它接
  }, { capture: true });

  // ---- 快捷键、全屏 ----
  window.addEventListener('keydown', (e) => {
    if (!e.shiftKey || e.code !== 'KeyN' || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing || !here()) return;
    const t = e.composedPath()[0]; if (e.target === ui.host && ui.typing()) return;   // 面板是封闭的，外面只看得到 bq-root
    if (t?.matches?.('input, textarea, select') || t?.isContentEditable) return;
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

  send({ type: 'hi' });
  L.get(['q', 'set', 'saved']).then((r) => { if (signal.aborted) return; set = { ad: true, ...r.set }; saved = r.saved || 0; opts(); setQ(r.q); });
  try { if (here() && sessionStorage.getItem('bq-open')) ui.show(true); } catch {}
  // B 站关了「自动开播」时，从列表打开的视频会停着：替你按一次播放。放起来了，或者你自己动过手，就不再管
  const kick = async () => {
    const u = here(); const m = u && await send({ type: 'mine', id: u.id }); if (!m?.mine) return;
    if (m.skipped?.length) ui.say(skipText(m.skipped)); let hands = false; for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, () => { hands = true; }, { capture: true, once: true, signal });
    for (let i = 0, on = 0, off = 0, n = 0; i < 40 && n < 3 && !hands && !signal.aborted; i++) {   // 按一次可能不够（播放器还没准备好），最多按 3 次：B 站自己要它停（没登录弹登录框）就算了
      const v = document.querySelector('#bilibili-player video, .bpx-player-container video'); if (v?.ended) return;
      if (v && !v.paused && v.currentTime > 0) { off = 0; if (++on > 4) return; } else { on = 0; if (v?.paused && v.readyState >= 2 && ++off > 1) { off = 0; n++; await v.play().catch(() => {}); } }
      await new Promise((r) => setTimeout(r, 500));
    }
  };
  const skipText = (a) => (a.length > 1 ? `${a.length} 个放不了，已跳过` : `《${a[0].slice(0, 24)}》放不了，已跳过`);
  // 刚放的这条看不了：错误页一出来就接着放下一个（读不到错误标记的话，等 B 站把页面踢回首页时再接）
  const broken = async (id) => { const r = await send({ type: 'broken', id }); if (!r || r.none || r.error) return; if (r.item) location.replace(C.videoUrl(r.item.id, { base: base(), ...r.resume })); else ui.say(skipText(r.skipped)); };
  const start = async () => {
    if (/errorpage/.test(location.search)) return broken(); const u = here(); if (!u) return;
    for (let i = 0; i < 10 && !signal.aborted; i++) { if (getInfo()) return kick(); if (err) return broken(u.id); await new Promise((r) => setTimeout(r, 200)); } kick();
  };
  start();
})();
