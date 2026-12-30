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
    if (e.detail?.endpoint && e.detail.endpoint === own) return;
    if (Date.now() < holdTill && !(touched > holdFrom && Date.now() - touched <= 1000)) { held = e.detail; e.stopImmediatePropagation(); return; }
    turn++; emit({ type: 'switched', id: '' });   // 用户自己点了别的：让位
  }, { capture: true, signal });
  window.addEventListener('popstate', () => { turn++; emit({ type: 'switched', id: '' }); }, { signal });   // 按了后退
  const release = () => { holdTill = 0; const d = held; held = null; if (d) app()?.dispatchEvent(new CustomEvent('yt-navigate', { bubbles: true, composed: true, detail: d })); };

  let turn = 0;
  async function sw({ id, s, url, user }) {
    const my = ++turn, p = player(), hard = () => { if (navigator.onLine === false) return emit({ type: 'failed' }); emit({ type: 'hard' }); location.assign(url); }; held = null; if (holdTill) holdTill = Date.now() + 3000;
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

  document.addEventListener('bq:cmd', (e) => {
    let m; try { m = JSON.parse(e.detail); } catch { return; }
    if (m.op === 'info') emit({ type: 'info', info: info(), status: status() });
    if (m.op === 'switch') sw(m);
    if (m.op === 'hold') { holdFrom = Date.now(); holdTill = holdFrom + 3000; held = null; }
    if (m.op === 'release') release();
    if (m.op === 'play') player()?.playVideo?.();
  }, { signal });
})();
