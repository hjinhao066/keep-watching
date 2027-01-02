// 在 YouTube 页面自己的环境里跑：只有这里碰得到它的播放器和路由。和 yt-content.js 用 DOM 事件传 JSON 字符串。页面开着 Trusted Types，这里不许写 innerHTML
(() => {
  document.dispatchEvent(new CustomEvent('bq:kill-page'));
  const ac = new AbortController(), { signal } = ac; document.addEventListener('bq:kill-page', () => ac.abort(), { signal });
  const emit = (o) => document.dispatchEvent(new CustomEvent('bq:evt', { detail: JSON.stringify(o) }));
  const app = () => document.querySelector('ytd-app'), player = () => document.querySelector('#movie_player'), flexy = () => document.querySelector('ytd-watch-flexy');
  const mini = () => !!app()?.hasAttribute('miniplayer-is-active'), urlId = () => (location.pathname === '/watch' ? new URLSearchParams(location.search).get('v') : location.pathname.match(/^\/live\/([\w-]{11})/)?.[1]) || '';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // 播放器里现在是哪一条。id 对不上地址栏的，由 content 那边等
  const info = () => {
    const p = player(), v = p?.getVideoData?.(), r = p?.getPlayerResponse?.(), d = r?.videoDetails; if (!v?.video_id) return null;
    const same = d?.videoId === v.video_id, live = !!(v.isLive || (same && d.isLive)); return { id: v.video_id, t: v.title || (same && d.title) || '', u: v.author || (same && d.author) || '', pd: live ? 0 : +p.getDuration?.() || 0, live };
  };
  // 这一页放不放得了：换片时看 YouTube 自己带回来的结果，直接打开的看页面里那份
  let last = null, moved = false;   // last：最近一次页内换片的结果
  const status = () => {
    const id = urlId(); if (!id) return null; if (last?.id === id) return last; if (moved) return null;
    const r = player()?.getPlayerResponse?.() || window.ytInitialPlayerResponse; return r?.playabilityStatus && (!r.videoDetails || r.videoDetails.videoId === id) ? { id, ps: pick(r.playabilityStatus) } : null;
  };
  const pick = (s) => ({ status: s.status, reason: s.reason, messages: s.messages });
  document.addEventListener('yt-navigate-finish', (e) => {
    moved = true; const r = e.detail?.response?.playerResponse, id = urlId(); last = id && r?.playabilityStatus ? { id, ps: pick(r.playabilityStatus) } : null; emit({ type: 'page', status: last });
    const p = player(), was = inMini; if (!mini()) inMini = '';
    if (id && was && id !== was && p?.getVideoData?.().video_id === was) setTimeout(() => { if (urlId() === id && p.getVideoData().video_id === was) go(was, p.getCurrentTime?.() || 0); }, 150);   // 小窗里换过片，放大时 YouTube 会打开旧的那页：带到正在放的这条。要等它这一趟走完再发，不然会卡住
  }, { signal });

  // ---- 页内换片：YouTube 自己点链接也是发这个事件，标题、评论、推荐、地址一起换 ----
  let own = null, inMini = '';
  const go = (id, s) => {
    const watch = { videoId: id }; if (s > 0) watch.startTimeSeconds = Math.floor(s);
    own = { commandMetadata: { webCommandMetadata: { url: `/watch?v=${id}${s > 0 ? `&t=${Math.floor(s)}s` : ''}`, webPageType: 'WEB_PAGE_TYPE_WATCH', rootVe: 3832 } }, watchEndpoint: watch };
    app().dispatchEvent(new CustomEvent('yt-navigate', { bubbles: true, composed: true, detail: { endpoint: own } }));
  };
  // 播完那一下 YouTube 也会接自己的下一个（播放列表、合辑是立刻接）：先按住它。content 说不接，再放它走
  let holdTill = 0, holdFrom = 0, held = null, touched = 0; for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, () => { touched = Date.now(); }, { capture: true, passive: true, signal });
  document.addEventListener('yt-navigate', (e) => {
    giveBack(true); if (e.detail?.endpoint && e.detail.endpoint === own) return;
    if (Date.now() < holdTill && !(touched > holdFrom && Date.now() - touched <= 1000)) { held = e.detail; e.stopImmediatePropagation(); return; }
    turn++; emit({ type: 'switched', id: '' });   // 用户自己点了别的：让位
  }, { capture: true, signal });
  window.addEventListener('popstate', () => { giveBack(true); turn++; emit({ type: 'switched', id: '' }); }, { signal });   // 按了后退
  const release = () => { holdTill = 0; const d = held; held = null; if (d) app()?.dispatchEvent(new CustomEvent('yt-navigate', { bubbles: true, composed: true, detail: d })); };

  let turn = 0;
  async function sw({ id, s, url, user }) {
    giveBack(true); const my = ++turn, p = player(), hard = () => { if (navigator.onLine === false) return emit({ type: 'failed', id }); emit({ type: 'hard' }); location.assign(url); }; held = null; if (holdTill) holdTill = Date.now() + 3000;
    if (!app() || !p?.getVideoData) return hard();
    const rate = p.getPlaybackRate?.() || 1, r0 = p.getPlayerResponse?.(), now = () => p.getVideoData()?.video_id;
    if (mini()) { inMini = id; p.loadVideoById({ videoId: id, startSeconds: s || 0 }); }   // 小窗里放着、人在逛别的页：就在小窗里换，不把人拽走
    else if (now() === id && urlId() === id) { p.seekTo(s || 0, true); p.playVideo(); return emit({ type: 'switched', id }); }
    else go(id, s);
    const at = () => inMini === id || urlId() === id; let bad = false;
    for (let t0 = Date.now(); ; await wait(100)) {
      if (my !== turn) return; if (at() && last?.id === id && last.ps.status !== 'OK') { bad = true; break; }   // 放不了：content 收到 page 事件会接着跳
      const r = inMini === id && p.getPlayerResponse?.(); if (r && r !== r0 && r.playabilityStatus && r.playabilityStatus.status !== 'OK') { last = { id, ps: pick(r.playabilityStatus) }; emit({ type: 'page', status: last }); bad = true; break; }   // 小窗里换片没有导航事件，自己看
      if (at() && now() === id && p.querySelector('video')?.readyState >= 1) break; if (inMini === id && Date.now() - t0 > (s > 0 ? 5000 : 11000)) { inMini = ''; t0 = Date.now(); go(id, s); }   // 小窗里从中间接着放，偶尔一直缓冲不出来：改成正常打开那一页
      if (Date.now() - t0 > 12000) return hard();
    }
    holdTill = 0; if (bad) return emit({ type: 'switched', id });
    if (Math.abs((p.getPlaybackRate?.() || 1) - rate) > 0.01 && !p.classList.contains('ad-showing')) p.setPlaybackRate?.(rate);
    if (p.querySelector('video').paused && !p.classList.contains('ad-showing')) p.playVideo?.();
    if (inMini === id) { const i = info(), set = (q, t) => { const e = document.querySelector(q); if (e && t) e.textContent = t; }; set('ytd-miniplayer .ytdMiniplayerInfoBarTitle span', i?.t); set('ytd-miniplayer .ytdMiniplayerInfoBarSubtitleText', i?.u); }   // 小窗下面的标题 YouTube 不会自己换
    if (user && !document.fullscreenElement && !mini()) { const r = p.getBoundingClientRect(); if (r.bottom < 80) window.scrollTo({ top: 0, behavior: 'smooth' }); }
    emit({ type: 'switched', id });
  }

  // ---- 字幕：听播放器自己取回来的那份。他开着字幕就等它自然发；没开就短暂打开、藏着，拿到马上关回去。不自己造请求 ----
  let sour = 0;   // 字幕接口上次回错误（限流之类）的时候
  const owns = new Map(), base = (x) => String(x || '').split(/[-.]/)[0].toLowerCase();   // owns：原声那种话的字幕，按视频号
  const heard = new Map(), empty = new Set(), XP = XMLHttpRequest.prototype, open0 = XP.open;
  const hear = (id, x, u) => {
    if (x.status !== 200) { sour = Date.now(); if (loan?.id === id) giveBack(); return; }   // 被限流、出错：不等于没字幕，过会儿再说
    let j = null; try { j = x.responseType === 'json' ? x.response : JSON.parse(typeof x.response === 'string' ? x.response : new TextDecoder().decode(x.response)); } catch {}
    const events = (Array.isArray(j?.events) ? j.events : []).filter((e) => Array.isArray(e?.segs) && !e.aAppend).map((e) => ({ tStartMs: e.tStartMs, segs: [{ utf8: e.segs.map((s) => s?.utf8 || '').join('') }] }));
    const q = new URL(u, location.href).searchParams; if (loan?.id === id && loan.own) { if (loan.own === base(q.get('lang')) && !q.get('tlang')) { owns.set(id, { lang: loan.own, events: (Array.isArray(j?.events) ? j.events : []).filter((e) => Array.isArray(e?.segs) && !e.aAppend).map((e, i) => ({ ...events[i], dDurationMs: e.dDurationMs })) }); if (owns.size > 5) owns.delete(owns.keys().next().value); } return; }   // 替实时字幕借的：只交给它，别的照旧
    if (loan?.id === id) giveBack(); if (!events.length) { empty.add(id); return; } heard.set(id, events); if (heard.size > 5) heard.delete(heard.keys().next().value); emit({ type: 'caps', id, events });
  };
  const open1 = function (m, u) { try { if (!signal.aborted && /\/api\/timedtext\?/.test(String(u))) { const id = new URL(u, location.href).searchParams.get('v'); if (id) this.addEventListener('load', () => { if (!signal.aborted) hear(id, this, String(u)); }, { once: true }); } } catch {} return open0.apply(this, arguments); };
  XP.open = open1;
  const PREF = 'yt-player-caption-persistence', FAM = [PREF, 'yt-player-sticky-caption', 'yt-player-caption-sticky-language'], adOn = () => !!player()?.classList.contains('ad-showing'), track = () => { const t = player()?.getOption?.('captions', 'track'); return t?.languageCode ? t : null; };
  const pref = () => { try { return localStorage.getItem(PREF); } catch { return null; } };
  // 播放器记着的三样：开没开（两条）、上次用哪种语言。借之前记下来，还的时候照原样放回去；snap 出来的是一串字，好比较
  const snap = () => { try { return JSON.stringify(FAM.map((k) => localStorage.getItem(k))); } catch { return ''; } };
  const put = (s) => { try { JSON.parse(s).forEach((v, i) => { const k = FAM[i]; if (v === null) localStorage.removeItem(k); else if (localStorage.getItem(k) !== v) localStorage.setItem(k, v); }); } catch {} };
  const veil = new CSSStyleSheet(); veil.replaceSync('.ytp-caption-window-container{opacity:0!important}'); const hideCC = (on) => { document.adoptedStyleSheets = [...document.adoptedStyleSheets.filter((s) => s !== veil), ...(on ? [veil] : [])]; };
  let loan = null, back = null, ccAt = 0;   // loan：借着字幕的那一趟 { id, was 原来记着的三样, mod 字幕模块原来在不在 }；back：刚还完、还要补写一次的那趟；ccAt：你上次自己动字幕
  // 还回去。正放着贴片广告就等它放完；换片、你自己要动字幕时（now）当场还
  const giveBack = (now) => {
    const l = loan, p = player(); if (!l) return; clearTimeout(l.t); if (!now && adOn()) { l.t = setTimeout(giveBack, 300); return; }
    loan = null; back = l; try { if (l.cur) p.setOption('captions', 'track', l.cur); else if (track()) p.setOption('captions', 'track', {}); if (!l.mod) p.unloadModule?.('captions'); } catch {} put(l.was); const at = Date.now();
    setTimeout(() => { if (!loan) hideCC(false); if (!loan && !track() && ccAt < at) put(l.was); if (back === l) back = null; }, 400);   // 播放器可能晚一拍才记下「关」
  };
  const mineCC = (e) => (e.type === 'keydown' ? /^c$/i.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey && !e.composedPath()[0]?.closest?.('input, textarea, [contenteditable]:not([contenteditable=false])') : !!e.target.closest?.('.ytp-subtitles-button, .ytp-settings-button, .ytp-settings-menu'));
  for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, (e) => { if (!mineCC(e)) return; if (loan) { giveBack(true); hideCC(false); } ccAt = Date.now(); }, { capture: true, signal });
  // 别的标签页改了这三样（这个事件只有别的页写才会来）：以新的为准，别拿旧的盖回去
  window.addEventListener('storage', (e) => { const i = FAM.indexOf(e.key), l = loan || back; if (i < 0 || !l) return; try { const w = JSON.parse(l.was); w[i] = e.newValue; l.was = JSON.stringify(w); } catch {} }, { signal });
  window.addEventListener('pagehide', () => giveBack(true), { signal });
  signal.addEventListener('abort', () => { giveBack(true); hideCC(false); if (XP.open === open1) XP.open = open0; });
  const until = async (fn, ms) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await wait(100)) { const r = fn(); if (r) return r; } return null; };
  // 回话：caps 事件里带 events＝拿到了；none＝没字幕或者回来是空的；fail＝这会儿不能动，过会儿再说
  async function caps(id) {
    const say = (o) => emit({ type: 'caps', id, ...o }), p = player(), good = () => !signal.aborted && !adOn() && Date.now() >= holdTill && p.getVideoData?.()?.video_id === id, done = () => heard.has(id) || empty.has(id);
    if (heard.has(id)) return say({ events: heard.get(id) }); if (empty.has(id)) return say({ none: 1 }); if (loan || !p?.getOption || !good()) return say({ fail: 1 });
    const r = p.getPlayerResponse?.(); if (r?.videoDetails?.videoId !== id) return say({ fail: 1 }); if (!r.captions?.playerCaptionsTracklistRenderer?.captionTracks?.length) return say({ none: 1 });
    // 他一直开着字幕，只是播放器还没把字幕装好：等它，不然会当成没开，借完给他关了
    if (!track() && /\btrue\b/.test(pref() || '')) { await until(() => track() || done() || !good(), 2500); if (done()) return say(heard.has(id) ? { events: heard.get(id) } : { none: 1 }); if (loan || !good()) return say({ fail: 1 }); }
    if (track()) { await until(() => done() || !good(), 2500); if (!done() && good() && track()) { p.setOption('captions', 'reload', true); await until(() => done() || !good(), 6000); } }   // 他自己开着：原样再取一次，什么都不改
    else {
      const l = loan = { id, was: snap(), mod: !!p.getOptions?.()?.includes?.('captions') }, keep = () => { if (snap() !== l.was) put(l.was); }, still = () => { if (loan !== l) return false; keep(); return good(); }; hideCC(true);   // keep：借着的时候也不留「开」的记录，不然这会儿关标签、另开一条，就真给他开上了
      try { p.loadModule?.('captions'); const list = await until(() => { if (!still()) return []; const x = p.getOption('captions', 'tracklist', { includeAsr: true }); return x?.length ? x : null; }, 3000);
        const asr = list?.find((t) => t.kind === 'asr'), b = (t) => t.languageCode.split('-')[0], t = list?.length && ((asr && list.find((t) => t.kind !== 'asr' && b(t) === b(asr))) || asr || list.find((t) => /^(zh|en)/.test(t.languageCode)) || list[0]);
        if (t && still()) { p.setOption('captions', 'track', t); keep(); await until(() => done() || !still(), 6000); } } catch {}
      if (loan === l) giveBack();
    }
    if (!heard.has(id)) say(empty.has(id) ? { none: 1 } : { fail: 1, ...(Date.now() - sour < 12e3 && { later: 1 }) });
  }

  // 实时字幕要的是原声那种话的字幕。他可能正开着中文译文：藏着换过去取一份，拿到马上换回他原来那条。没有就回 none，它自己去听
  // fail 里带 wait：不是借不到，是还没轮到（跳广告的 AI 正借着、在放广告、正在换片），等一等就行
  async function capsOwn(id) {
    const say = (o) => emit({ type: 'caps', own: 1, id, ...o, ...(o.fail && (loan || adOn() || Date.now() < holdTill) && { wait: 1 }) }), p = player(), good = () => !signal.aborted && !adOn() && Date.now() >= holdTill && p.getVideoData?.()?.video_id === id;
    if (owns.has(id)) return say(owns.get(id)); if (loan || !p?.getOption || !good()) return say({ fail: 1 });
    const r = p.getPlayerResponse?.(); if (r?.videoDetails?.videoId !== id) return say({ fail: 1 }); const ts = r.captions?.playerCaptionsTracklistRenderer?.captionTracks || [], heardIn = base(p.getAudioTrack?.()?.getLanguageInfo?.()?.id), lang = (heardIn !== 'und' && heardIn) || base(ts.find((t) => t.kind === 'asr')?.languageCode) || (new Set(ts.map((t) => base(t.languageCode))).size === 1 && base(ts[0].languageCode) !== 'zh' && base(ts[0].languageCode));   // 没有自动生成的、又只有一种外语：就当是原声
    const mine = ts.filter((t) => base(t.languageCode) === lang), want = mine.find((t) => t.kind !== 'asr') || mine[0]; if (!lang || !want) return say({ none: 1 });
    if (!track() && /\btrue\b/.test(pref() || '')) { await until(() => track() || !good(), 2500); if (loan || !good()) return say({ fail: 1 }); if (!track()) return say({ none: 1 }); }   // 他开着字幕、播放器还没装好：等它；等不来就不借，借了会给他关掉
    const cur = track(), l = loan = { id, own: lang, was: snap(), mod: !!p.getOptions?.()?.includes?.('captions'), cur }, still = () => { if (loan !== l) return false; if (snap() !== l.was) put(l.was); return good(); }, same = (a, b) => a.languageCode === b.languageCode && (a.kind || '') === (b.kind || ''); hideCC(true);
    try { if (!cur) p.loadModule?.('captions'); const list = await until(() => { if (!still()) return []; const x = p.getOption('captions', 'tracklist', { includeAsr: true }); return x?.length ? x : null; }, 3000), t = list?.find((x) => same(x, want));
      if (t && still()) { if (cur && same(cur, t) && !cur.translationLanguage) p.setOption('captions', 'reload', true); else p.setOption('captions', 'track', t); await until(() => owns.has(id) || !still(), 5000); } } catch {}
    if (loan === l) giveBack(); say(owns.get(id) || { fail: 1 });
  }

  document.addEventListener('bq:cmd', (e) => {
    let m; try { m = JSON.parse(e.detail); } catch { return; }
    if (m.op === 'info') emit({ type: 'info', info: info(), status: status() });
    if (m.op === 'switch') sw(m);
    if (m.op === 'hold') { holdFrom = Date.now(); holdTill = holdFrom + 3000; held = null; }
    if (m.op === 'release') release();
    if (m.op === 'play') player()?.playVideo?.();
    if (m.op === 'caps') m.own ? capsOwn(m.id) : caps(m.id); if (m.op === 'capsOff') giveBack();
  }, { signal });
})();
