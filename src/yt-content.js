// YouTube 版的串联：封面按钮、面板、播放器。和 content.js 分工一样；没有分 P，多了广告、小窗、单页跳转；口播广告先问 SponsorBlock，没有再听 AI 的
(() => {
  BQ.log?.watch(window, 'yt'); document.dispatchEvent(new CustomEvent('bq:kill'));   // 更新后旧脚本还在，让它先退场
  const ac = new AbortController(), { signal } = ac, C = BQ.core, L = chrome.storage.local, H = 'yh:', tr = (...x) => BQ.t(...x);
  document.addEventListener('bq:kill', () => ac.abort(), { signal });
  const on = (t, fn, o = {}) => document.addEventListener(t, fn, { signal, ...o });
  const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
  const send = (m) => new Promise((res) => { if (!alive()) { ac.abort(); return res(null); } try { chrome.runtime.sendMessage(m, (r) => { void chrome.runtime.lastError; res(r ?? null); }); } catch { res(null); } });
  const cmd = (o) => document.dispatchEvent(new CustomEvent('bq:cmd', { detail: JSON.stringify(o) }));

  let q = [], info = null, status = null, W = null, busy = 0, asked = 0, playingQ = false;   // q：眼下排着的（正放着的不算）。playingQ：有排着的正放着。W：这个标签页正在看的那条
  const getInfo = () => { info = status = null; cmd({ op: 'info' }); return info; };   // 事件同步触发，返回时已经填好
  const box = () => document.querySelector('#movie_player'), video = () => box()?.querySelector('video'), ad = () => !!box()?.classList.contains('ad-showing');
  // 正在看哪条：视频页看地址；右下角小窗里放着、人在逛别的页，就看小窗里是哪条
  const mini = () => !!document.querySelector('ytd-app')?.hasAttribute('miniplayer-is-active');
  const here = () => { const u = C.parseUrl(location.href); if (u || !mini()) return u; const id = getInfo()?.id; return id ? { id, p: 1, base: '' } : null; };

  // ---- 换片 ----
  const go = ({ item, resume }, user) => { busy = Date.now() + 6000; cmd({ op: 'switch', id: item.id, s: resume.s, url: C.videoUrl(item.id, resume), user }); };
  // 没网：先别从列表里取，取了也放不了。放完那一刻断的，十分钟内网回来就接上（再久就不突然出声了）
  let later = null; window.addEventListener('online', () => { const x = later; later = null; if (x && Date.now() - x.at < 6e5) setTimeout(() => { if (!signal.aborted) x.go(); }, 1500); }, { signal });
  const offline = (go) => { if (navigator.onLine !== false) return false; ui.say(tr('没网，没换成')); if (go) later = { go, at: Date.now() }; return true; };
  // 取走了才断网：那条还排着；眼前这条接着放，不算跳过
  const failed = (id) => { busy = 0; ui.say(tr('没网，没换成')); send({ type: 'back', id }); if (!W) return; if (W.sk) { delete W.sk; W.mv = 1; } if (W.on) began(); };
  // 放起来了：后台给排着的那条挂上记号。直播没有「没看完」，放起来就离开列表
  const began = (out) => { send({ type: 'watched', id: W.id, ...((out || W.live) && { out: 1 }) }); };
  const away = () => { if (playingQ && alive()) L.set({ bye: Date.now() }).catch(() => {}); };   // 走了、页内跳走了、小窗关了：叫后台看一眼，放到一半的回列表。去别的网站时发消息送不到，写存储送得到
  const next = async (reason, fresh) => {   // fresh：放完了还没记上过（刚点开就拖到底）
    const now = Date.now(), end = reason === 'ended'; if (end ? busy > now : now - asked < 700) return; if (offline(end && (() => { if (video()?.ended && !ad()) next(reason, fresh); }))) { if (end) wait(); return; } asked = now; busy = now + 6000; if (end) cmd({ op: 'hold' });
    const w = W, from = here()?.id || '', r = await send({ type: 'next', reason, from, cur: !fresh && (W?.on || W?.off) ? '' : from, ...((W?.live || (W?.id === from && C.near(W))) && { fin: 1 }) });
    if (r?.item) { if (!end && w?.on) { w.sk = Date.now(); w.mv = 1; } return go(r, !end); } busy = 0; if (end) cmd({ op: 'release' });   // 我们不接，就让 YouTube 照它自己的来
    if (!end) ui.say(r?.empty ? tr('列表空了') : tr('没换成，刷新页面再试'));
  };
  const wait = () => { if (!later || signal.aborted || !video()?.ended || Date.now() - later.at > 6e5) return; cmd({ op: 'hold' }); setTimeout(wait, 2000); };   // 没网时按住 YouTube 自己的连播，等网回来
  const play = async (id) => {
    if (offline()) return;
    if (!here()) { const r = await send({ type: 'open', id, base: '' }); if (!r?.ok) ui.say(r?.empty ? tr('列表空了') : tr('没打开，刷新页面再试')); else for (const v of document.querySelectorAll('video')) if (!v.paused && !v.muted) v.pause(); return; }   // 这一页正响着的（Shorts、频道预告片）停下，不然两边一起响
    await save(over()); const r = await send({ type: 'take', id }); r?.item ? go(r, true) : ui.say(tr('没换成，刷新页面再试'));
  };
  const skipText = (a) => (a.length > 1 ? tr('{n} 个放不了，已跳过', { n: a.length }) : tr('《{t}》放不了，已跳过', { t: a[0].slice(0, 24) }));
  // 从列表里放起来的这条放不了：接着放下一个。你自己点开的不插手（后台认得出来）
  let failing = ''; const fail = async (s) => {
    const v = C.verdict(s?.ps); if (v !== 'bad' && v !== 'wall') return; if (failing === s.id) return; failing = s.id; busy = Date.now() + 6000;
    if (v === 'wall') { busy = 0; const m = await send({ type: 'mine', id: s.id }); if (m?.mine) ui.say(tr('YouTube 要先验证你是真人，列表停在这')); failing = ''; return; }
    await drop(s.id); failing = '';
  };
  const drop = async (id) => {
    const r = await send({ type: 'broken', id }); busy = 0; if (!r || r.none || r.error) return;
    ui.say(r.stop ? tr('连着 {n} 个都放不了，先停在这，剩下的还在列表里', { n: r.skipped.length }) : skipText(r.skipped)); if (r.item) go(r);
  };
  on('bq:evt', (e) => {
    let m; try { m = JSON.parse(e.detail); } catch { return; }
    if (m.type === 'info') { info = m.info; status = m.status; }
    if (m.type === 'switched' || m.type === 'hard') busy = 0;
    if (m.type === 'failed') failed(m.id);
    if (m.type === 'caps' && !m.own) onCaps(m);
    if (m.type === 'page') { timer.gone(); fail(m.status); screen(); ui.redraw(); setTimeout(() => { if (!signal.aborted) { lift(); away(); } }, 1000); }
  });

  let tabId = 0; const timer = BQ.timer({ me: () => tabId, write: (x) => { L.set({ lim: x }).catch(() => {}); }, offer: (...x) => ui.offer(...x), next: () => (here() ? next('key') : play(null)), finish: () => { if (!W) return; W.s = W.pd; W.mv = 1; if (!W.on && !W.off) { W.on = true; began(1); } save(true); } });   // 到点停。停在结尾前一瞬间，也算看完
  const Y = 'yai:', shelf = BQ.shelf({ L, hk: H, signal, onAi: (o) => aiKeys(o), redraw: () => ui.redraw() }), ais = { get: shelf.ai }; let conf = null; const aiOf = (id) => (conf?.ai.yt ? ais.get(Y + id) : null), mine = (r) => !!r && (BQ.i18n.own || !r.n || (r.lang || 'zh') === BQ.i18n.lang()), told = (id) => { const r = aiOf(id); return mine(r) ? r : null; };   // AI 读过的：键 → 结果。mine：那句话是现在这种语言写的（自用版的 AI 只写中文）；不是就先不摆，等重读，广告段照用
  const ui = BQ.panel({ signal, a: {
    ai: (id) => told(id), nowAi: () => (W && here()?.id === W.id ? told(W.id) : null), seek: (t, cid) => { const v = W && cid === W.id && here()?.id === W.id && !ad() && video(); if (v) { v.currentTime = t; if (v.paused) v.play().catch(() => {}); } }, setAd: (v) => L.set({ set: { ...set, ad: v } }),
    send, play, next: () => next('key'), start: () => play(null), focusPlayer: (tab) => send({ type: 'focus', tab }), onVideo: () => !!here(), base: () => '', cur: () => here()?.id || '',
    playing: () => { const v = here() && !ad() && video(); return v && v.duration > 0 && v.duration < 1e6 ? { left: Math.max(0, v.duration - v.currentTime), rate: v.playbackRate || 1, on: !v.paused } : null; },
    history: shelf.history,
    setLimit: (k) => { timer.set(k); ui.foot(); }, limit: () => timer.state(),
    delHistory: (ids) => L.remove(ids.map((x) => H + x)), putHistory: (xs) => L.set(Object.fromEntries(xs.map((x) => [H + x.id, x]))),
    remember: (v) => { if (here()) try { sessionStorage.setItem('bq-open', v ? '1' : ''); } catch {} },
  } });

  // ---- 跳口播广告：和 B 站同一套、同一个开关。撤销过的段记在 yad:，下次打开也不跳 ----
  let set = { ad: true }, saved = 0, adAt = 0; const opts = () => ui.setOpts({ ad: set.ad, saved }), NO = 'yad:';
  const learn = { hints: async (w) => { const s = (await L.get(NO + w.id))[NO + w.id]?.s; return Array.isArray(s) ? { segs: s.map((x) => ({ ...x, no: true })), intro: 0 } : null; }, weak: async () => null, mark: async () => null,
    no: async (w, s) => { const k = NO + w.id, old = (await L.get(k))[k]?.s; await L.set({ [k]: { s: [...(Array.isArray(old) ? old : []), { a: s.a, b: s.b }].slice(-20), at: Date.now() } }); const all = await BQ.shelf.some(L, NO); if (all.length > 400) await L.remove(all.sort((a, b) => b[1].at - a[1].at).slice(400).map(([x]) => x)); } };
  const skip = BQ.skip({ signal, ui: { offer: (...x) => ui.offer(...x), pop: BQ.pop({ signal, seat: () => document.querySelector('#movie_player') }) }, learn, first: true, past: true, auto: () => set.ad, saved: (n) => send({ type: 'saved', n }), combine: BQ.sb.blend(BQ.ai.combine), load: async (w, _s, got) => { if (!conf?.sb.on) { got([]); return true; } const r = await send({ type: 'sb', id: w.id, dur: w.dur }); got(r?.segs || []); return !!r?.ok; } });
  const stale = (r) => r?.dur > 0 && W.pd > 0 && Math.abs(r.dur - W.pd) > 3;   // 读完以后片子又剪过：时间对不上，不能拿来跳，得重读
  let mid = null;   // 片中插广告前，你是不是正拖在口播里看：插完回来接着算，不然会把你跳走
  const feed = () => { const r = W && aiOf(W.id); if (r && !r.about && !stale(r)) skip.ai(W.id, r); }, openSkip = (h) => { const v = video(); if (!W || !conf || W.live || !v) return; const hand = mid?.id === W.id && adAt > mid.at ? mid.hand : h ?? null; mid = null; skip.open({ id: W.id, cid: W.id, dur: v.duration || W.pd, up: W.u, tag: conf.sb.on ? '' : '-', hand }); feed(); };
  // ---- 字幕递给 AI ----
  let cap = null, askAt = 0, noAI = true;   // cap：正在放的这条的字幕要到没有。got 里没有 lines＝没字幕，只能看简介
  const askAI = () => {
    askAt = Date.now(); if (noAI || !W || W.live || !(W.pd > 60) || !conf?.ai.yt) return; const id = W.id; if (!shelf.known(Y + id)) { shelf.pull(Y + id).then(() => { if (!signal.aborted && W?.id === id && shelf.known(Y + id)) askAI(); }); return; } const r0 = ais.get(Y + id), r = mine(r0) ? r0 : null; if (r && !r.about && !stale(r) && (r.n >= 3 || (r.n >= 2 && !r.doubt))) return;
    if (cap?.id !== id) cap = { id, n: 0, wait: 0 }; const g = cap.got; if (g) { if (g.lines || !(r?.n || r?.none)) send({ type: 'ai', id, lines: g.lines, title: W.t, up: W.u, dur: W.pd }); return; }
    if (cap.n >= 3 || Date.now() - cap.wait < 2e4) return; cap.n++; cap.wait = Date.now(); cmd({ op: 'caps', id });
  };
  const onCaps = (m) => {
    if (W && m.id !== W.id) return; if (m.events) { if (cap?.id === m.id && cap.got?.lines) return; const lines = BQ.ytAI.json3(m); cap = { id: m.id, n: 9, wait: 0, got: lines.length >= 6 ? { lines } : {} }; }
    if (cap?.id !== m.id) return; if (m.none) cap.got ||= {}; if (m.fail && !cap.got) { if (m.later && (cap.late = (cap.late || 0) + 1) > 1 && cap.late < 6) { cap.n = 0; cap.wait = Date.now() + 7e4; setTimeout(() => { if (!signal.aborted && cap?.id === m.id && W?.id === m.id) askAI(); }, 91e3); return; } cap.wait = 0; if (cap.n < 3) { setTimeout(() => { if (!signal.aborted && cap?.id === m.id && W?.id === m.id) askAI(); }, 5000); return; } cap.got = {}; } askAI();
  };
  const aiKeys = (o) => { const ks = Object.keys(o); if (!ks.length) return; if (W && ks.includes(Y + W.id)) feed(); if (conf?.ai.yt) ui.aiChanged(ks.map((k) => k.slice(1))); };   // 面板认的是 ai: 开头的

  BQ.i18n.on(() => askAI(), signal);   // 换了语言：正在放的重读一遍

  // ---- 封面 ----
  const LINKS = 'a[href*="/watch?v="], a[href*="/shorts/"]', PRE = 'ytd-video-preview', idOf = (a) => C.cardUrl(a.href)?.id, txt = (e) => e?.textContent.trim() || '';
  // 从卡片上读标题、时长、频道。悬停预览是浮在封面上的另一个盒子，要回去找它底下那张卡
  const read = (a) => {
    const id = idOf(a); if (!id) return null; if (a.closest(PRE)) a = [...document.querySelectorAll(LINKS)].find((x) => idOf(x) === id && !x.closest(PRE) && x.querySelector('img')) || a;
    let card = a; for (let i = 0, e = a; e && i < 9 && e !== document.body; i++, e = e.parentElement) { if (new Set([...e.querySelectorAll(LINKS)].map(idOf).filter(Boolean)).size > 1) break; card = e; }
    const t = card.querySelector('h3[title], #video-title[title]')?.title || txt(card.querySelector('#video-title, h3')) || card.querySelector('a[title]')?.title || '';
    let d = 0; for (const e of card.querySelectorAll('span, div')) if (!e.childElementCount) d = Math.max(d, C.parseDur(e.textContent));
    const rows = card.querySelectorAll('.ytContentMetadataViewModelMetadataRow, .yt-content-metadata-view-model__metadata-row');   // 旧版第一行是频道名；登录后的新版频道名、播放量、时间挤在一行；频道自己的页面上没有频道名，看页头
    const u = txt(card.querySelector('ytd-channel-name #text, ytd-channel-name a')) || (rows.length > 1 ? txt(rows[0].querySelector('span')) : /^\/(@|channel\/|c\/|user\/)/.test(location.pathname) ? txt(document.querySelector('yt-page-header-view-model h1')) : rows[0]?.children.length > 2 ? txt(rows[0].firstElementChild) : '');
    return C.cleanItem({ id, t, d, u });
  };
  const cards = BQ.cards({ signal, site: {
    links: LINKS, read, skip: `#movie_player, ${PRE}, ytd-ad-slot-renderer, ytd-macro-markers-list-item-renderer`, quiet: '.html5-video-player',
    size: (b) => (b.offsetHeight < 165 ? 's' : ''),
    extra: (put) => { for (const e of document.querySelectorAll(PRE)) { const a = e.querySelector('a.ytdVideoPreviewMediaContainerLink, a#media-container-link, a.yt-simple-endpoint'); if (a) put(e.querySelector('.ytdVideoPreviewVideoPreviewContainer, #video-preview-container') || e, a); } },
  }, onToggle: async (item, has, front) => {
    const r = await send(has && !front ? { type: 'remove', id: item.id } : { type: 'add', item, front });
    if (!r?.ok) ui.say(r?.error === 'full' ? tr('列表满了（500 个）') : tr('没加上，刷新页面再试'));
  } });

  const setQ = (x) => { q = C.rest(x || []); playingQ = !!x?.some((y) => y.on); cards.setQueue(q); ui.setQueue(q, x || []); };
  const changed = (ch, area) => {
    if (area !== 'local') return; const air = Object.fromEntries(Object.entries(ch).filter(([k]) => k.startsWith(Y)).map(([k, v]) => [k, v.newValue])); shelf.put(air); aiKeys(air); if (ch.set || ch.saved) { if (ch.set) set = { ad: true, ...ch.set.newValue }; if (ch.saved) saved = ch.saved.newValue || 0; opts(); } if (ch.yq) setQ(ch.yq.newValue); if (ch.lim) { timer.load(ch.lim.newValue); ui.foot(); }
    if (ch.aioff) { noAI = !!ch.aioff.newValue; if (noAI) cmd({ op: 'capsOff' }); else askAI(); }   // 没接 AI 就不去借字幕
    const hs = Object.entries(ch).filter(([k]) => k.startsWith(H)); if (!hs.length) return; shelf.changed(hs);
    const mine = W && ch[H + W.id]; if (mine) { if (!mine.newValue) { W.off = W.on; W.on = false; gone = W.off ? W.id : ''; } else if (W.off) { W.on = true; W.off = false; gone = ''; began(); } else if (mine.newValue.hid && !W.hid) { W.hid = 1; W.hidAt = W.acc; } else if (!mine.newValue.hid && mine.oldValue?.hid && W.hid) delete W.hid; }   // 正在放的这条被你删了：别再写回去；撤销了再接着记
    ui.historyChanged(hs);
  };
  chrome.storage.onChanged.addListener(changed); window.addEventListener('pageshow', (e) => { if (!e.persisted) return; shelf.forget(); if (W?.on) began(); }, { signal }); on('resume', shelf.forget);
  const onMsg = (m, _s, reply) => { if (m?.type === 'toggle') { ui.toggle(); reply({ ok: 1 }); } if (m?.type === 'where') reply({ id: here()?.id || '' }); if (m?.type === 'play' && here()) { go(m, true); reply({ ok: 1 }); } };
  chrome.runtime.onMessage.addListener(onMsg);
  signal.addEventListener('abort', () => { try { chrome.storage.onChanged.removeListener(changed); chrome.runtime.onMessage.removeListener(onMsg); } catch {} });

  // ---- 记进度、播完接下一个。片头片中的广告和正片用同一个 video，广告那几秒一概不算 ----
  const main = (v) => v?.tagName === 'VIDEO' && !!v.closest('#movie_player');
  let last = 0, wrote = 0, loadedAt = 0, gone = ''; const over = () => W && W.pd > 0 && W.s > W.pd - 3;
  const save = (done) => { if (!W?.on || !W.mv || !alive()) return; W.mv = 0; wrote = Date.now(); const { on: _o, off: _f, acc: _a, hidAt: _h, mv: _m, live, ...e } = W; return L.set({ [H + W.id]: { ...e, ...(live ? { s: 0 } : {}), at: Date.now(), done: done ? 1 : 0 } }).catch(() => {}); };   // 直播没有「看到哪儿」
  const tick = (v) => {
    const t = v.currentTime, d = t - last; last = t; if (ad()) { adAt = Date.now(); return; }
    const u = C.parseUrl(location.href); if (!W || (u ? W.id !== u.id : !mini())) {
      const i = getInfo(), h = u || here(); if (!i || !h || i.id !== h.id || (!i.live && Math.abs(i.pd - v.duration) > 5 && Date.now() - loadedAt < 4000)) return;
      save(over()); W = { id: i.id, t: C.cleanTitle(i.t), c: C.cleanCover(`https://i.ytimg.com/vi/${i.id}/`), d: Math.round(i.pd) || 0, u: i.u || '', p: 1, n: 1, s: 0, pd: Math.round(i.pd) || 0, on: false, off: gone === i.id, acc: 0, live: i.live }; gone = W.off ? gone : '';   // 放着时被你删掉的，插完广告、重新开头都别再记回去
      const w = W, k = H + w.id; L.get(k).then((r) => { if (r[k]?.hid && !w.hid) { w.hid = 1; w.hidAt = 0; } }).catch(() => {});   // 划掉过的，再看够 5 秒才重新算
      openSkip(); askAI(); ui.redraw();
    }
    skip.tick(v); W.s = t; if (d) W.mv = 1; timer.tick(v, W.id); if (d > 0 && d < 3 * Math.max(1, v.playbackRate)) W.acc += d; if (W.hid && W.acc > W.hidAt + 5) delete W.hid;   // 划掉之后又接着看了
    if (!W.on && !W.off && W.acc >= 3 && busy < Date.now()) { W.on = true; save(); began(); ui.redraw(); }
    if (W.on && Date.now() - wrote > 5000) save(!v.paused && over()); if (Date.now() - askAt > 6e4) askAI();   // 刚才没读成的，过一分钟再问一声
  };
  const other = (v) => v?.tagName === 'VIDEO' && !!v.closest('#shorts-player');   // Shorts：不记进度，到点停照样管
  on('timeupdate', (e) => { if (main(e.target)) tick(e.target); else if (other(e.target)) timer.tick(e.target, location.pathname); }, { capture: true });
  on('emptied', (e) => { if (main(e.target)) { save(over()); if (W) mid = { id: W.id, hand: skip.hand(), at: Date.now() }; W = null; last = 0; loadedAt = Date.now(); skip.stop(); } if (main(e.target) || other(e.target)) timer.gone(); }, { capture: true });
  on('seeking', (e) => { if (main(e.target) && !ad() && Date.now() - adAt > 1500) skip.seeking(e.target); }, { capture: true });   // 广告刚完那一下是播放器自己跳回正片
  on('pause', (e) => { if (main(e.target) && !ad()) save(over()); if (other(e.target) || (main(e.target) && !ad())) timer.paused(); }, { capture: true });
  on('play', (e) => { if (other(e.target) || (main(e.target) && !ad())) timer.played(); }, { capture: true });
  window.addEventListener('pagehide', () => { save(over()); away(); }, { signal });

  let endedFor = '';
  const ended = (e) => {
    const v = video(); if (!v || ad()) return; const i = getInfo(), u = here(); if (!i || !u || i.id !== u.id) return;
    const fresh = !W || (!W.on && !W.off); if (W && W.id === u.id) { W.s = W.pd; W.mv = 1; if (!W.off) W.on = true; save(true); } if (timer.ended(v)) { e?.stopImmediatePropagation(); return cmd({ op: 'hold' }); } if (!q.length) return;
    const key = u.id + '/' + v.currentSrc; if (endedFor === key && busy > Date.now()) return; endedFor = key; next('ended', fresh);
  };
  on('ended', (e) => { if (main(e.target)) ended(e); else if (other(e.target) && timer.ended(e.target)) e.stopImmediatePropagation(); }, { capture: true });

  // ---- 快捷键、全屏 ----
  window.addEventListener('keydown', (e) => {
    if (!e.shiftKey || e.code !== 'KeyN' || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing || !q.length || !here()) return;   // 列表空着的时候，Shift+N 还是 YouTube 自己的「下一个」
    if (ui.typing(e)) return;
    e.preventDefault(); e.stopImmediatePropagation(); next('key');
  }, { capture: true, signal });
  // YouTube 全屏的是整个页面，面板留在原处就看得见。播放器偶尔不发 ended（片尾广告），看它自己的「放完了」标记补上
  let seen = null, wasEnd = false; const mo = new MutationObserver(() => { const e = !!seen?.classList.contains('ended-mode') && !ad(); if (e && !wasEnd) setTimeout(() => { if (!signal.aborted && seen?.classList.contains('ended-mode') && busy < Date.now()) ended(); }, 300); wasEnd = e; });
  // 小窗开了、关了，按钮跟着让位、落回
  let appEl = null; const miniMo = new MutationObserver(() => { lift(); setTimeout(() => { if (!signal.aborted) { lift(); away(); } }, 400); });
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

  send({ type: 'hi' }).then((r) => { tabId = r?.tab || 0; });   // 叫醒后台，顺带看有没有新版
  L.get(['yq', 'lim', 'set', 'saved']).then((r) => { if (signal.aborted) return; timer.load(r.lim); set = { ad: true, ...r.set }; saved = r.saved || 0; opts(); setQ(r.yq); });
  // 以前读过没有，askAI 自己先查：读过的就不用去动字幕了。开关一变马上照新的来
  L.get('aioff').then((o) => { if (signal.aborted) return; noAI = !!o.aioff; return BQ.conf.watch((c) => { const was = conf; conf = c; if (was && was.sb.on === c.sb.on && was.ai.yt === c.ai.yt) return; if (was?.ai.yt && !c.ai.yt) cmd({ op: 'capsOff' }); openSkip(skip.hand()); askAI(); ui.redraw(); }, signal); }).catch(() => {});
  try { if (here() && sessionStorage.getItem('bq-open')) ui.show(true); } catch {}
  // 从列表打开的新标签页：放不了就接着跳；没自己放起来，替你按一次播放。你动过手就不再管
  const start = async () => {
    const u = here(); if (!u) return; let hands = false; for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, () => { hands = true; }, { capture: true, once: true, signal });
    let m = null; for (let i = 0, still = 0, n = 0, dud = 0; i < 50 && !hands && !signal.aborted; i += document.hidden ? 0 : 1, await new Promise((r) => setTimeout(r, 400))) {
      if (here()?.id !== u.id) return; getInfo(); if (C.verdict(status?.ps) === 'bad' || C.verdict(status?.ps) === 'wall') return fail(status);
      const v = video(); if (v?.ended || timer.held()) return; dud = box()?.querySelector('.ytp-error')?.offsetHeight > 0 ? dud + 1 : 0; if ((dud > 7 || (i === 49 && (v?.error || v?.networkState === 3))) && !v?.readyState && !ad() && navigator.onLine !== false) return drop(u.id);   // 报错盖着 3 秒，或者 20 秒了视频自己报失败：放不了。只是还在下的（网慢、标签页没露过面，Chrome 先不加载）接着等，接着放下一个（不是从列表来的，后台不理）
      if (v && !v.paused && v.currentTime > 0) { if (++still > 4) return; continue; } still = 0;
      if (v?.paused && v.readyState >= 2 && n < 3) { m ||= await send({ type: 'mine', id: u.id }); if (!m?.mine) return; n++; cmd({ op: 'play' }); }
    }
  };
  start();
})();
