// YouTube 版的串联：封面按钮、面板、播放器。和 content.js 分工一样；没有分 P、没有跳软广，多了广告、小窗、单页跳转
(() => {
  document.dispatchEvent(new CustomEvent('bq:kill'));   // 更新后旧脚本还在，让它先退场
  const ac = new AbortController(), { signal } = ac, C = BQ.core, L = chrome.storage.local, H = 'yh:';
  document.addEventListener('bq:kill', () => ac.abort(), { signal });
  const on = (t, fn, o = {}) => document.addEventListener(t, fn, { signal, ...o });
  const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
  const send = (m) => new Promise((res) => { if (!alive()) { ac.abort(); return res(null); } try { chrome.runtime.sendMessage(m, (r) => { void chrome.runtime.lastError; res(r ?? null); }); } catch { res(null); } });
  const cmd = (o) => document.dispatchEvent(new CustomEvent('bq:cmd', { detail: JSON.stringify(o) }));

  let q = [], info = null, status = null, W = null, busy = 0, asked = 0;   // W：这个标签页正在看的那条
  const getInfo = () => { info = status = null; cmd({ op: 'info' }); return info; };   // 事件同步触发，返回时已经填好
  const box = () => document.querySelector('#movie_player'), video = () => box()?.querySelector('video'), ad = () => !!box()?.classList.contains('ad-showing');
  // 正在看哪条：视频页看地址；右下角小窗里放着、人在逛别的页，就看小窗里是哪条
  const mini = () => !!document.querySelector('ytd-app')?.hasAttribute('miniplayer-is-active');
  const here = () => { const u = C.parseUrl(location.href); if (u || !mini()) return u; const id = getInfo()?.id; return id ? { id, p: 1, base: '' } : null; };

  // ---- 换片 ----
  const go = ({ item, resume }, user) => { busy = Date.now() + 6000; cmd({ op: 'switch', id: item.id, s: resume.s, url: C.videoUrl(item.id, resume), user }); };
  const next = async (reason, fresh) => {   // fresh：放完了还没记上过（刚点开就拖到底）
    const now = Date.now(), end = reason === 'ended'; if (end ? busy > now : now - asked < 700) return; asked = now; busy = now + 6000; if (end) cmd({ op: 'hold' });
    const w = W, from = here()?.id, r = await send({ type: 'next', reason, cur: !fresh && (W?.on || W?.off) ? '' : from });
    if (r?.item) { if (!end) w?.on ? hide(w) : hideOld(from); return go(r, !end); } busy = 0; if (end) cmd({ op: 'release' });   // 我们不接，就让 YouTube 照它自己的来
    if (!end) ui.say(r?.empty ? '列表空了' : '没换成，刷新页面再试');
  };
  const hide = (w) => { w.hid = 1; w.hidAt = w.acc; };   // 你按「下一个」跳过去的，不再摆进「没看完」
  const hideOld = async (id) => { if (!id) return; const k = H + id, x = (await L.get(k))[k]; if (x && !x.done && !x.hid) await L.set({ [k]: { ...x, hid: 1 } }); };   // 刚接着放、还没记上就跳走的：改存着的那条
  const play = async (id) => {
    if (!here()) { const r = await send({ type: 'open', id, base: '' }); if (!r?.ok) ui.say(r?.empty ? '列表空了' : '没打开，刷新页面再试'); return; }
    const r = await send({ type: 'take', id }); r?.item ? go(r, true) : ui.say('没换成，刷新页面再试');
  };
  const skipText = (a) => (a.length > 1 ? `${a.length} 个放不了，已跳过` : `《${a[0].slice(0, 24)}》放不了，已跳过`);
  // 从列表里放起来的这条放不了：接着放下一个。你自己点开的不插手（后台认得出来）
  let failing = ''; const fail = async (s) => {
    const v = C.verdict(s?.ps); if (v !== 'bad' && v !== 'wall') return; if (failing === s.id) return; failing = s.id; busy = Date.now() + 6000;
    if (v === 'wall') { busy = 0; const m = await send({ type: 'mine', id: s.id }); if (m?.mine) ui.say('YouTube 要先验证你是真人，列表停在这'); failing = ''; return; }
    const r = await send({ type: 'broken', id: s.id }); failing = ''; busy = 0; if (!r || r.none || r.error) return;
    ui.say(r.stop ? `连着 ${r.skipped.length} 个都放不了，先停在这，剩下的还在列表里` : skipText(r.skipped)); if (r.item) go(r);
  };
  on('bq:evt', (e) => {
    let m; try { m = JSON.parse(e.detail); } catch { return; }
    if (m.type === 'info') { info = m.info; status = m.status; }
    if (m.type === 'switched' || m.type === 'hard') busy = 0;
    if (m.type === 'failed') { busy = 0; ui.say('没网，没换成'); }
    if (m.type === 'page') { fail(m.status); screen(); ui.redraw(); setTimeout(() => { if (!signal.aborted) lift(); }, 1000); }
  });

  const ui = BQ.panel({ signal, a: {
    send, play, next: () => next('key'), start: () => play(null), focusPlayer: () => send({ type: 'focus' }), onVideo: () => !!here(), base: () => '', cur: () => here()?.id || '',
    playing: () => { const v = here() && !ad() && video(); return v && v.duration > 0 && v.duration < 1e6 ? { left: Math.max(0, v.duration - v.currentTime), rate: v.playbackRate || 1, on: !v.paused } : null; },
    history: async () => Object.entries(await L.get(null)).filter(([k]) => k.startsWith(H)).map(([, v]) => v),
    delHistory: (ids) => L.remove(ids.map((x) => H + x)), putHistory: (xs) => L.set(Object.fromEntries(xs.map((x) => [H + x.id, x]))),
    remember: (v) => { if (here()) try { sessionStorage.setItem('bq-open', v ? '1' : ''); } catch {} },
  } });

  // ---- 封面 ----
  const LINKS = 'a[href*="/watch?v="], a[href*="/shorts/"]', PRE = 'ytd-video-preview', idOf = (a) => C.cardUrl(a.href)?.id, txt = (e) => e?.textContent.trim() || '';
  // 从卡片上读标题、时长、频道。悬停预览是浮在封面上的另一个盒子，要回去找它底下那张卡
  const read = (a) => {
    const id = idOf(a); if (!id) return null; if (a.closest(PRE)) a = [...document.querySelectorAll(LINKS)].find((x) => idOf(x) === id && !x.closest(PRE) && x.querySelector('img')) || a;
    let card = a; for (let i = 0, e = a; e && i < 9 && e !== document.body; i++, e = e.parentElement) { if (new Set([...e.querySelectorAll(LINKS)].map(idOf).filter(Boolean)).size > 1) break; card = e; }
    const t = card.querySelector('h3[title], #video-title[title]')?.title || txt(card.querySelector('#video-title, h3')) || card.querySelector('a[title]')?.title || '';
    let d = 0; for (const e of card.querySelectorAll('span, div')) if (!e.childElementCount) d = Math.max(d, C.parseDur(e.textContent));
    const rows = card.querySelectorAll('.ytContentMetadataViewModelMetadataRow, .yt-content-metadata-view-model__metadata-row');   // 第一行是频道名；频道自己的页面上只有一行「多少次观看」，频道名看页头
    const u = txt(card.querySelector('ytd-channel-name #text, ytd-channel-name a')) || (rows.length > 1 ? txt(rows[0].querySelector('span')) : /^\/(@|channel\/|c\/|user\/)/.test(location.pathname) ? txt(document.querySelector('yt-page-header-view-model h1')) : '');
    return C.cleanItem({ id, t, d, u });
  };
  const cards = BQ.cards({ signal, site: {
    links: LINKS, read, skip: `#movie_player, ${PRE}, ytd-ad-slot-renderer, ytd-macro-markers-list-item-renderer`, quiet: '.html5-video-player',
    size: (b) => (b.offsetHeight < 165 ? 's' : ''),
    extra: (put) => { for (const e of document.querySelectorAll(PRE)) { const a = e.querySelector('a.ytdVideoPreviewMediaContainerLink, a#media-container-link, a.yt-simple-endpoint'); if (a) put(e.querySelector('.ytdVideoPreviewVideoPreviewContainer, #video-preview-container') || e, a); } },
  }, onToggle: async (item, has, front) => {
    const r = await send(has && !front ? { type: 'remove', id: item.id } : { type: 'add', item, front });
    if (!r?.ok) ui.say(r?.error === 'full' ? '列表满了（500 个）' : '没加上，刷新页面再试');
  } });

  const setQ = (x) => { q = x || []; cards.setQueue(q); ui.setQueue(q); };
  const changed = (ch, area) => {
    if (area !== 'local') return; if (ch.yq) setQ(ch.yq.newValue); const hs = Object.entries(ch).filter(([k]) => k.startsWith(H)); if (!hs.length) return;
    const mine = W && ch[H + W.id]; if (mine) { if (!mine.newValue) { W.off = W.on; W.on = false; } else if (W.off) { W.on = true; W.off = false; } else if (mine.newValue.hid && !W.hid) hide(W); else if (!mine.newValue.hid && mine.oldValue?.hid && W.hid) delete W.hid; }   // 正在放的这条被你删了：别再写回去；撤销了再接着记
    ui.historyChanged(hs);
  };
  chrome.storage.onChanged.addListener(changed);
  const onMsg = (m, _s, reply) => { if (m?.type === 'toggle') { ui.toggle(); reply({ ok: 1 }); } if (m?.type === 'where') reply({ id: here()?.id || '' }); if (m?.type === 'play' && here()) { go(m, true); reply({ ok: 1 }); } };
  chrome.runtime.onMessage.addListener(onMsg);
  signal.addEventListener('abort', () => { try { chrome.storage.onChanged.removeListener(changed); chrome.runtime.onMessage.removeListener(onMsg); } catch {} });

  // ---- 记进度、播完接下一个。片头片中的广告和正片用同一个 video，广告那几秒一概不算 ----
  const main = (v) => v?.tagName === 'VIDEO' && !!v.closest('#movie_player');
  let last = 0, wrote = 0, loadedAt = 0; const over = () => W && W.pd > 0 && W.s > W.pd - 3;
  const save = (done) => { if (!W?.on || !alive()) return; wrote = Date.now(); const { on: _o, off: _f, acc: _a, hidAt: _h, live, ...e } = W; L.set({ [H + W.id]: { ...e, ...(live ? { s: 0 } : {}), at: Date.now(), done: done ? 1 : 0 } }).catch(() => {}); };   // 直播没有「看到哪儿」
  const tick = (v) => {
    const t = v.currentTime, d = t - last; last = t; if (ad()) return;
    const u = C.parseUrl(location.href); if (!W || (u ? W.id !== u.id : !mini())) {
      const i = getInfo(), h = u || here(); if (!i || !h || i.id !== h.id || (!i.live && Math.abs(i.pd - v.duration) > 5 && Date.now() - loadedAt < 4000)) return;
      save(over()); W = { id: i.id, t: C.cleanTitle(i.t), c: C.cleanCover(`https://i.ytimg.com/vi/${i.id}/`), d: Math.round(i.pd) || 0, u: i.u || '', p: 1, n: 1, s: 0, pd: Math.round(i.pd) || 0, on: false, acc: 0, live: i.live };
      const w = W, k = H + w.id; L.get(k).then((r) => { if (r[k]?.hid && !w.hid) { w.hid = 1; w.hidAt = 0; } }).catch(() => {});   // 划掉过的，再看够 5 秒才重新算
    }
    W.s = t; if (d > 0 && d < 3) W.acc += d; if (W.hid && W.acc > W.hidAt + 5) delete W.hid;   // 划掉之后又接着看了
    if (!W.on && !W.off && W.acc >= 3) { W.on = true; save(); send({ type: 'watched', id: W.id }); ui.redraw(); }
    if (W.on && Date.now() - wrote > 5000) save(over());
  };
  on('timeupdate', (e) => { if (main(e.target)) tick(e.target); }, { capture: true });
  on('emptied', (e) => { if (main(e.target)) { save(over()); W = null; last = 0; loadedAt = Date.now(); } }, { capture: true });
  on('pause', (e) => { if (main(e.target) && !ad()) save(over()); }, { capture: true });
  window.addEventListener('pagehide', () => save(over()), { signal });

  let endedFor = '';
  const ended = () => {
    const v = video(); if (!v || ad()) return; const i = getInfo(), u = here(); if (!i || !u || i.id !== u.id) return;
    const fresh = !W || (!W.on && !W.off); if (W && W.id === u.id) { W.s = W.pd; if (!W.off) W.on = true; save(true); } if (!q.length) return;
    const key = u.id + '/' + v.currentSrc; if (endedFor === key && busy > Date.now()) return; endedFor = key; next('ended', fresh);
  };
  on('ended', (e) => { if (main(e.target)) ended(); }, { capture: true });

  // ---- 快捷键、全屏 ----
  window.addEventListener('keydown', (e) => {
    if (!e.shiftKey || e.code !== 'KeyN' || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing || !q.length || !here()) return;   // 列表空着的时候，Shift+N 还是 YouTube 自己的「下一个」
    const t = e.composedPath()[0]; if (e.target === ui.host && ui.typing()) return;
    if (t?.matches?.('input, textarea, select') || t?.isContentEditable) return;
    e.preventDefault(); e.stopImmediatePropagation(); next('key');
  }, { capture: true, signal });
  // YouTube 全屏的是整个页面，面板留在原处就看得见。播放器偶尔不发 ended（片尾广告），看它自己的「放完了」标记补上
  let seen = null, wasEnd = false; const mo = new MutationObserver(() => { const e = !!seen?.classList.contains('ended-mode') && !ad(); if (e && !wasEnd) setTimeout(() => { if (!signal.aborted && seen?.classList.contains('ended-mode') && busy < Date.now()) ended(); }, 300); wasEnd = e; });
  // 小窗开了、关了，按钮跟着让位、落回
  let appEl = null; const miniMo = new MutationObserver(() => { lift(); setTimeout(() => { if (!signal.aborted) lift(); }, 400); });
  const screen = () => {
    const y = document.querySelector('ytd-app'); if (y && y !== appEl) { miniMo.disconnect(); appEl = y; miniMo.observe(y, { attributes: true, attributeFilter: ['miniplayer-is-active'] }); }
    const c = box(); if (c && c !== seen) { mo.disconnect(); seen = c; wasEnd = c.classList.contains('ended-mode'); mo.observe(c, { attributes: true, attributeFilter: ['class'] }); }
    const fe = document.fullscreenElement, to = fe && fe.tagName !== 'VIDEO' && !fe.contains(document.documentElement) ? fe : document.documentElement; if (ui.host.parentElement !== to) to.append(ui.host);
    ui.setScreen(!!here() && !!fe); lift();
  };
  // 右下角有小窗：按钮和面板都让到它上面去
  // Shorts 滑动页右边有一对上下箭头，窗口矮的时候会撞上：和 B 站那排按钮一样让开
  const arrows = () => { const rs = [...document.querySelectorAll('#navigation-button-up, #navigation-button-down')].map((e) => e.getBoundingClientRect()).filter((r) => r.height); if (!rs.length) return null; const top = Math.min(...rs.map((r) => r.top)), bottom = Math.max(...rs.map((r) => r.bottom)); return { top, bottom, height: bottom - top, left: Math.min(...rs.map((r) => r.left)), right: Math.max(...rs.map((r) => r.right)) }; };
  const lift = () => { ui.dodge(arrows()); if (document.fullscreenElement) return ui.lift(0, 140);   // 全屏时右下角还有 YouTube 自己的一排「赞、评论、分享」
    const r = mini() ? box()?.closest('ytd-miniplayer')?.querySelector('.ytdMiniplayerComponentContent, #player-container')?.getBoundingClientRect() || box()?.getBoundingClientRect() : null, y = r && r.height > 0 && r.right > innerWidth - 420 ? Math.round(innerHeight - r.top + 12) : 0; ui.lift(y && innerHeight - y > 330 ? y : 0, y && innerHeight - y > 120 ? y : 0);
  };
  on('fullscreenchange', screen); on('loadedmetadata', () => { screen(); ui.redraw(); }, { capture: true }); on('ratechange', (e) => { if (main(e.target)) ui.foot(); }, { capture: true }); window.addEventListener('resize', () => setTimeout(lift, 200), { signal }); signal.addEventListener('abort', () => { mo.disconnect(); miniMo.disconnect(); }); screen();

  send({ type: 'hi' });   // 叫醒后台，顺带看有没有新版
  L.get('yq').then((r) => { if (!signal.aborted) setQ(r.yq); });
  try { if (here() && sessionStorage.getItem('bq-open')) ui.show(true); } catch {}
  // 从列表打开的新标签页：放不了就接着跳；没自己放起来，替你按一次播放。你动过手就不再管
  const start = async () => {
    const u = here(); if (!u) return; let hands = false; for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, () => { hands = true; }, { capture: true, once: true, signal });
    let m = null; for (let i = 0, still = 0, n = 0; i < 40 && !hands && !signal.aborted; i++, await new Promise((r) => setTimeout(r, 400))) {
      if (here()?.id !== u.id) return; getInfo(); if (C.verdict(status?.ps) === 'bad' || C.verdict(status?.ps) === 'wall') return fail(status);
      const v = video(); if (v?.ended) return; if (v && !v.paused && v.currentTime > 0) { if (++still > 4) return; continue; } still = 0;
      if (v?.paused && v.readyState >= 2 && n < 3) { m ||= await send({ type: 'mine', id: u.id }); if (!m?.mine) return; n++; cmd({ op: 'play' }); }
    }
  };
  start();
})();
