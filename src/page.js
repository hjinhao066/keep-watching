// 在 B 站页面自己的环境里跑：只有这里碰得到它的播放器和路由。和 content.js 用 DOM 事件传 JSON 字符串
(() => {
  document.dispatchEvent(new CustomEvent('bq:kill-page'));
  const ac = new AbortController(); document.addEventListener('bq:kill-page', () => ac.abort(), { signal: ac.signal });
  const emit = (o) => document.dispatchEvent(new CustomEvent('bq:evt', { detail: JSON.stringify(o) }));
  const store = () => document.querySelector('#app')?.__vue__?.$store?.state;
  const video = () => document.querySelector('#bilibili-player video, .bpx-player-container video');

  const info = () => {
    const s = store(), v = s?.videoData; if (!v?.bvid) return null;
    const p = Math.max(1, +new URLSearchParams(location.search).get('p') || +s.p || 1);
    return { id: v.bvid, sid: s.bvid, t: v.title, c: v.pic, d: v.duration, u: v.owner?.name, p, n: v.videos || v.pages?.length || 1, pd: v.pages?.[p - 1]?.duration || v.duration, cid: v.pages?.[p - 1]?.cid || v.cid || 0, branch: !!v.rights?.is_stein_gate, up: !!v.is_upower_exclusive };
  };

  // B 站自己换片都走 RELOAD_VIDEO 事件，页面不刷新，标题、评论、弹幕跟着换。事件总线拿不到，就借它两个会发这个事件的方法：
  // 工具栏的 toggleDialog 能带分 P；推荐卡片的 pathTo 只能从 P1 开始，当备用
  const isReload = (f) => typeof f === 'function' && /RELOAD_VIDEO/.test(f.toString());
  let bar = null, card = null;
  const findBar = () => { const go = (c, n) => { const f = c?.$options?.methods?.toggleDialog; if (isReload(f) && /interactionSettings/.test(f.toString())) return f; if (n < 12) for (const k of c?.$children || []) { const r = go(k, n + 1); if (r) return r; } return null; }; return (bar ||= go(document.querySelector('#app')?.__vue__, 0)); };
  const findCard = () => { if (!card) for (const e of document.querySelectorAll('.video-page-card-small')) { const f = e.__vue__?.$options?.methods?.pathTo; if (isReload(f)) { card = f; break; } } return card; };
  const reload = (id, aid, p) => {
    const b = findBar(); if (b) { b.call({ dialogType: 'interactionSettings', dialogVisible: true, p, currentCid: undefined, videoData: { aid, bvid: id }, $route: { query: {} } }); return true; }
    const c = p === 1 && findCard(); if (c) { c.call({ isPressCommand: false, index: 0, item: { aid, bvid: id, redirect_url: '', ai_rcmd: { trackid: '' } } }); return true; }
    return false;
  };
  const until = (fn, ms) => new Promise((res) => { const t0 = Date.now(); const tick = () => { let ok = false; try { ok = fn(); } catch {} if (ok) return res(true); if (Date.now() - t0 > ms) return res(false); setTimeout(tick, 120); }; tick(); });

  const pOf = () => +store()?.p || 1;

  // ---- 提前准备：上一个还在放，就把下一个的资料、播放地址、开头几秒拿好。换片时这几步本来要一个等一个，约 1.4 秒 ----
  const API = 'https://api.bilibili.com/x/', DEAD = [-404, 62002, 62004, 62012], RISK = [-352, -412, -509, -799], FRESH = 40 * 60e3;   // 播放地址约 2 小时过期，40 分钟就重拿
  const ready = new Map(), dud = new Map(); let job = null; const keyOf = (w) => w.id + '/' + w.p;
  const drop = (k) => { const w = ready.get(k); if (w) { URL.revokeObjectURL(w.detail); URL.revokeObjectURL(w.play); ready.delete(k); } };
  ac.signal.addEventListener('abort', () => { job?.ac.abort(); [...ready.keys()].forEach(drop); });
  // 现在这个视频用的是哪一档（文件名末尾的数字，同一档在每个视频里都一样）：下一个多半也用这一档
  const used = { v: [], a: [] };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) { const n = e.name.match(/-1-(\d+)\.m4s/)?.[1]; if (n) { const k = /^302\d\d$/.test(n) ? 'a' : 'v'; if (used[k][0] !== n) used[k] = [n, ...used[k].filter((x) => x !== n)].slice(0, 2); } } }).observe({ type: 'resource', buffered: true });
  const suffix = (r) => r?.baseUrl?.match(/-1-(\d+)\.m4s/)?.[1];
  // m4s 的目录（sidx）：查从第 s 秒开始看要取哪一段
  const segAt = (buf, s, base) => { const d = new DataView(buf); if (d.getUint32(4) !== 0x73696478) return base; const v = d.getUint8(8), ts = d.getUint32(16); let o = v ? 36 : 28, off = base + (v ? d.getUint32(32) : d.getUint32(24)), t = 0; const n = d.getUint16(o + 2 - 0); o += 4; for (let i = 0; i < n && o + 12 <= buf.byteLength; i++, o += 12) { const dur = d.getUint32(o + 4) / ts; if (t + dur > s) return off; t += dur; off += d.getUint32(o) & 0x7fffffff; } return base; };
  // 被限流就歇 10 分钟，和跳广告那边共用一个记号（ads.js 的 COOL）；这条本来就没法提前准备的（番剧、互动视频、不给地址），40 分钟内不再问
  const COOL = 'bq-ads-cool', cooling = () => { try { return +sessionStorage.getItem(COOL) > Date.now(); } catch { return false; } }, limited = () => { try { sessionStorage.setItem(COOL, Date.now() + 6e5); } catch {} };
  const prep = async (w, signal) => {
    const no = () => { dud.set(keyOf(w), Date.now() + FRESH); if (dud.size > 50) dud.delete(dud.keys().next().value); };
    const text = async (u) => { const r = await fetch(API + u, { credentials: 'include', signal }); if (r.status === 412) { limited(); throw Error('limited'); } const t = r.ok ? await r.text() : ''; if (RISK.includes(JSON.parse(t || 'null')?.code)) { limited(); throw Error('limited'); } return t; }, blob = (t) => URL.createObjectURL(new Blob([t], { type: 'application/json; charset=utf-8' }));
    const dt = await text(`web-interface/view/detail?aid=${w.aid}&bvid=${w.id}&need_view=1`), dj = JSON.parse(dt || 'null'); if (DEAD.includes(dj?.code)) return emit({ type: 'dead', id: w.id });
    const view = dj?.data?.View; if (!view) return; if (view.bvid !== w.id || view.redirect_url || view.rights?.is_stein_gate) return no(); const cid = view.pages?.[w.p - 1]?.cid || view.cid; if (!cid) return no();
    let qn = 0; try { qn = +JSON.parse(localStorage.bpx_player_profile).media.quality || 0; } catch {}
    const pt = await text(`player/playurl?avid=${w.aid}&bvid=${w.id}&cid=${cid}&qn=${qn}&fnver=0&fnval=4048&fourk=1&from_client=BROWSER&need_fragment=false`), pj = JSON.parse(pt || 'null'), dash = pj?.data?.dash; if (!dash?.video?.length) { if (pj?.code && view.is_upower_exclusive) emit({ type: 'dead', id: w.id }); else if (pj) no(); return; }   // 充电专属、又不给播放地址：先拿掉，免得轮到它时黑屏、退出全屏
    for (const r of [...dash.video, ...(dash.audio || [])]) { const us = [r.baseUrl, ...(r.backupUrl || [])], i = us.findIndex((x) => /\.akamaized\.net\//.test(x)); if (i > 0) { us.unshift(...us.splice(i, 1)); r.baseUrl = r.base_url = us[0]; r.backupUrl = r.backup_url = us.slice(1); } }   // B 站给的几个下载源里，能进浏览器缓存的排前面，不然提前下了也白下
    ready.set(keyOf(w), { ...w, cid, detail: blob(dt), play: blob(JSON.stringify(pj)), at: Date.now() });
    // 开头几秒按平时的方式下载一遍，留在浏览器缓存里，播放器来取时直接命中
    const pick = (list, ids) => { const hit = ids.map((n) => list.find((r) => suffix(r) === n)).filter(Boolean); return hit.length ? hit : list.slice(0, 1); };
    const load = async (r, sec) => {
      const [, end] = (r.SegmentBase?.indexRange || '0-4000').split('-').map(Number), len = Math.min(5e6, Math.max(2e5, Math.round((r.bandwidth || 1e6) / 8 * sec)));
      const get = (a, b) => fetch(r.baseUrl, { headers: { Range: `bytes=${a}-${b}` }, signal, priority: 'low' }).then((x) => x.arrayBuffer());
      const head = await get(0, end + len); if (w.s > 5) { const [i0] = r.SegmentBase.indexRange.split('-').map(Number), at = segAt(head.slice(i0, end + 1), w.s, end + 1); if (at > end + len) await get(at, at + len); }
    };
    await Promise.all([...pick(dash.video, used.v).map((r) => load(r, 6)), ...pick(dash.audio || [], used.a.slice(0, 1)).map((r) => load(r, 12))]);
  };
  const warm = async (want) => {
    const sig = want.map(keyOf).join(); if (job?.sig === sig && job.busy) return; job?.ac.abort(); const me = job = { sig, busy: true, ac: new AbortController() };
    for (const [k, w] of ready) if (!want.some((x) => keyOf(x) === k) || Date.now() - w.at > FRESH) drop(k);
    for (const w of want) if (!ready.has(keyOf(w)) && !(dud.get(keyOf(w)) > Date.now()) && !cooling() && !me.ac.signal.aborted) await prep(w, me.ac.signal).catch(() => {}); me.busy = false;
  };
  // 换片这几秒里，播放器来要这条的资料和播放地址时，把请求指到准备好的那份。只管这两个请求，各一次；没准备好就照常走网络
  let disarm = () => {};
  const arm = (k) => {
    disarm(); job?.ac.abort(); const w = ready.get(k); if (!w || Date.now() - w.at > FRESH) return; ready.delete(k);
    const left = { detail: w.detail, play: w.play }, P = XMLHttpRequest.prototype, prev = P.open;
    const open = function (m, u, ...r) {
      try {
        const x = new URL(u, location.href), g = (n) => x.searchParams.get(n), mine = g('bvid') === w.id || g('aid') === String(w.aid) || g('avid') === String(w.aid);
        const t = !mine || x.hostname !== 'api.bilibili.com' || !/^get$/i.test(m) ? '' : /\/view\/detail$/.test(x.pathname) ? 'detail' : /\/player\/(wbi\/)?playurl$/.test(x.pathname) && g('cid') === String(w.cid) ? 'play' : '';
        if (t && left[t]) { const b = left[t]; left[t] = ''; Object.defineProperty(this, 'responseURL', { configurable: true, get: () => x.href }); return prev.call(this, m, b, ...r); }
      } catch {}
      return prev.call(this, m, u, ...r);
    };
    P.open = open; const t = setTimeout(() => disarm(), 8000);
    disarm = () => { clearTimeout(t); left.detail = left.play = ''; if (P.open === open) P.open = prev; setTimeout(() => { URL.revokeObjectURL(w.detail); URL.revokeObjectURL(w.play); }, 3000); disarm = () => {}; };
  };
  // 间隙里停在上一个视频的最后一帧，不露黑屏；新画面一出来就淡掉
  let unhold = () => {};
  const hold = () => {
    const v = video(); if (!v || v.readyState < 2 || !v.videoWidth || !v.parentElement) return; unhold();
    const c = document.createElement('canvas'), k = Math.min(1, v.clientWidth * (window.devicePixelRatio || 1) / v.videoWidth); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    try { c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); } catch { return; }
    const s = getComputedStyle(v); c.setAttribute('data-bq-hold', ''); c.style.cssText = `position:absolute;left:${v.offsetLeft}px;top:${v.offsetTop}px;width:${v.offsetWidth}px;height:${v.offsetHeight}px;object-fit:${s.objectFit};transform:${s.transform};background:#000;pointer-events:none;transition:opacity .16s`;
    const box = v.closest('.bpx-player-container'); box?.setAttribute('data-bq-holding', ''); const show = () => box?.removeAttribute('data-bq-holding'), slow = setTimeout(show, 1200);   // B 站「加载中」是一整块黑，先藏着；1.2 秒还没好再让它出来
    v.after(c); let on = true; const off = () => { if (!on) return; on = false; clearTimeout(slow); setTimeout(show, 400); c.style.opacity = '0'; setTimeout(() => c.remove(), 200); }, t = setTimeout(off, 6000);
    v.addEventListener('emptied', () => { v.requestVideoFrameCallback ? v.requestVideoFrameCallback(off) : v.addEventListener('playing', off, { once: true }); }, { once: true }); unhold = () => { clearTimeout(t); off(); }; return true;
  };
  const painted = () => new Promise((r) => { setTimeout(r, 80); requestAnimationFrame(() => requestAnimationFrame(r)); });   // 等定格那一帧真的画到屏幕上，再清空视频，不然会闪一帧黑
  ac.signal.addEventListener('abort', () => { disarm(); unhold(); });
  let turn = 0, rate = 0;   // rate：连着换几个时，记住最初的倍速（B 站每次换片都会重置成 1）。快进用的 8 倍、16 倍不带到下一条
  async function sw({ id, aid, p, s, url, user }) {
    const my = ++turn, hard = () => { rate = 0; disarm(); if (navigator.onLine === false) { unhold(); return emit({ type: 'failed', id }); } emit({ type: 'hard' }); location.assign(url); }, v0 = video(); if (!v0 || !store()) return hard();
    rate ||= v0.playbackRate || 1; if (rate > 4 || rate < 0.5) rate = 1; const from = store().bvid; let armed = false;   // armed：播放地址早就备好了
    if (store().videoData?.bvid === id && from === id) { if (pOf() !== p) { try { window.player.goto(p); } catch { return hard(); } } else { v0.currentTime = s || 0; v0.play()?.catch(() => {}); rate = 0; return emit({ type: 'switched', id }); } }
    else { if (hold()) { await painted(); if (my !== turn) return; } armed = ready.has(id + '/' + p); arm(id + '/' + p); try { if (!reload(id, aid, p)) return hard(); } catch { return hard(); } }
    let got = 0, src = 0, gone = 0;   // 新视频的资料、播放地址什么时候回来的。gone：1 问过了，2 确实没了
    const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name.includes(id) || e.name.includes('aid=' + aid) || e.name.includes('avid=' + aid)) { if (/\/view\/detail/.test(e.name)) got ||= Date.now(); if (/\/playurl/.test(e.name)) src ||= Date.now(); } }); po.observe({ type: 'resource' });
    let seen = false, yielded = false, stuck = false; const loaded = () => store().bvid === id && location.pathname.includes(id) && video()?.readyState >= 1;
    await until(() => {
      if (my !== turn) return true; const now = store().bvid; if (now === id) seen = true; else if (seen || now !== from) return (yielded = true);   // 用户自己又点了别的：让位
      if (loaded()) return pOf() === p;   // 只看视频本身加载好没有。页面资料（videoData）常常在放起来一秒多以后才换，不能等它，更不能因此刷新页面
      if (got && !src && !armed && !gone && Date.now() - got > 1000) { gone = 1; fetch(`${API}web-interface/view/detail?aid=${aid}&bvid=${id}&need_view=1`, { credentials: 'include' }).then((r) => r.json()).then((j) => { if (j.code > 0 || j.code === -403 || DEAD.includes(j.code)) gone = 2; }).catch(() => {}); }   // 资料回来了却一直不见播放地址：是地址慢，还是视频没了（页面就不会去要地址）？问一声
      if (gone === 2) return (stuck = true);
      const t = armed ? got : src; return t && Date.now() - t > 3000 && !(video()?.readyState > 0) && (stuck = true);   // 播放地址早回来了、视频却一点没动静：多半放不了，整页打开看究竟
    }, 9000);
    po.disconnect(); if (my !== turn) return; if (yielded) { rate = 0; disarm(); unhold(); return emit({ type: 'switched', id: '' }); } if (stuck || !loaded()) return hard(); disarm();
    const v = video(), r = rate; rate = 0;
    if (Math.abs(v.playbackRate - r) > 0.01) { try { window.player?.setPlaybackRate?.(r); } catch {} v.playbackRate = r; }
    if (s > 0 && v.currentTime < s && !(s > v.duration - 3)) v.currentTime = s;
    if (v.paused) v.play()?.catch(() => {});
    if (user && !document.fullscreenElement) backToPlayer();
    emit({ type: 'switched', id });
  }
  // 多 P 放完一 P、B 站没自己接（比如关了自动连播）：替它接下一 P
  async function nextP({ p, url }) {
    const my = ++turn; try { window.player.next(); } catch { return location.assign(url); }
    if (!(await until(() => my !== turn || pOf() === p, 3000)) && my === turn) location.assign(url);
  }
  // 自己点了换片、播放器又不在眼前：回到顶上。播完自动接的不滚，免得打断看评论
  const backToPlayer = () => { const r = document.querySelector('#bilibili-player')?.getBoundingClientRect(); if (r && r.bottom < 80) window.scrollTo({ top: 0, behavior: 'smooth' }); };

  document.addEventListener('bq:cmd', (e) => {
    let m; try { m = JSON.parse(e.detail); } catch { return; }
    if (m.op === 'info') emit({ type: 'info', info: info(), err: window.__INITIAL_STATE__?.error?.code || 0 });
    if (m.op === 'switch') sw(m);
    if (m.op === 'nextP') nextP(m);
    if (m.op === 'warm') warm(m.want);
    if (m.op === 'hold') { hold(); arm(m.id + '/' + m.p); }
  }, { signal: ac.signal });
})();
