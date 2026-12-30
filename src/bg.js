// 后台：唯一能改列表的地方，所有改动串行，几个标签页同时操作也不会互相盖掉
importScripts('core.js', 'yt-core.js');
const C = BQ.core, L = chrome.storage.local, S = chrome.storage.session;
const QMAX = 500, HMAX = 1000, PENDING_MS = 90e3;
const PAGES = ['https://www.bilibili.com/*', 'https://search.bilibili.com/*', 'https://space.bilibili.com/*', 'https://t.bilibili.com/*'];
const VIDEOS = ['https://www.bilibili.com/*video/*'];
// 两个站各有一份列表、历史和「正在放的标签页」，互不相干，逻辑是同一套。B 站的键名（q、h:）不能动，老数据在里面
const BILI = { C, qk: 'q', hk: 'h:', sk: '', videos: VIDEOS, pages: PAGES, main: ['page.js'], css: ['cover.css'], js: ['core.js', 'ads.js', 'skip.js', 'cards.js', 'panel.js', 'content.js'] };
const YT = { C: BQ.yt, qk: 'yq', hk: 'yh:', sk: 'y:', mini: true, videos: ['https://www.youtube.com/watch*', 'https://www.youtube.com/live/*'], pages: ['https://www.youtube.com/*'], main: ['yt-page.js'], css: ['cover.css', 'yt-cover.css'], js: ['core.js', 'yt-core.js', 'cards.js', 'panel.js', 'yt-content.js'] };

let chain = Promise.resolve();
const lock = (fn) => { const r = chain.then(fn, fn); chain = r.catch(() => {}); return r; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const site = ({ C, qk, hk, sk, mini, pages, videos: VIDEOS }) => {
const getQ = async () => (await L.get(qk))[qk] || [];
const setQ = (q) => L.set({ [qk]: q });
const getS = async (k) => (await S.get(sk + k))[sk + k], putS = (o) => S.set(Object.fromEntries(Object.entries(o).map(([k, v]) => [sk + k, v]))), delS = (...ks) => S.remove(ks.map((k) => sk + k));

// 这个标签页里放着哪条。YouTube 的小窗：地址早就不是视频页了，里面还在放，得问页面自己
const WIDE = mini ? pages : VIDEOS, idIn = async (t) => C.parseUrl(t.url || '')?.id || (mini && !t.discarded && await Promise.race([chrome.tabs.sendMessage(t.id, { type: 'where' }).then((r) => r?.id, () => ''), wait(300)])) || '';

// ---- 列表 ----
const ops = {
  add: ({ item, front }) => lock(async () => {
    const it = C.cleanItem(item); if (!it) return { error: 'bad' };
    const q = await getQ(); if (q.length >= QMAX && !q.some((x) => x.id === it.id)) return { error: 'full' };
    await setQ(C.add(q, it, front)); enrich(); return { ok: 1 };
  }),
  remove: ({ id }) => lock(async () => {
    const q = await getQ(), index = q.findIndex((x) => x.id === id); if (index < 0) return { ok: 1, items: [] };
    await setQ(q.filter((x) => x.id !== id)); return { ok: 1, items: [{ item: q[index], index }] };
  }),
  saved: ({ n }) => lock(async () => { if (!Number.isFinite(n)) return { error: 'bad' }; await L.set({ saved: Math.max(0, ((await L.get('saved')).saved || 0) + n) }); return { ok: 1 }; }),   // 跳广告一共省了多少秒
  hi: () => ({ ok: 1 }),   // 页面一打开就叫醒后台，顺带看有没有新版
  clear: () => lock(async () => { const q = await getQ(); await setQ([]); return { ok: 1, items: q.map((item, index) => ({ item, index })) }; }),
  restore: ({ items }) => lock(async () => {
    const q = await getQ();
    for (const { item, index } of items || []) { const it = C.cleanItem(item); if (it && !q.some((x) => x.id === it.id)) q.splice(Math.min(index, q.length), 0, it); }
    await setQ(q.slice(0, QMAX)); return { ok: 1 };
  }),
  move: ({ id, before }) => lock(async () => { await setQ(C.move(await getQ(), id, before)); return { ok: 1 }; }),

  // 取下一条。播完自动来取的，先看有没有别的标签页正在出声，有就不抢
  next: ({ reason, cur }, tab) => lock(async () => {
    if (reason === 'ended') for (const t of await chrome.tabs.query({ audible: true, url: WIDE })) if (t.id !== tab.id && (!mini || await idIn(t))) return { skip: 1 };
    if (cur) await setQ((await getQ()).filter((x) => x.id !== cur));   // 刚打开还没记上的这条，下一个不能又是它自己
    return give(await take(), tab.id);
  }),
  // 只看不取：下一个会是哪条、从哪儿开始，给页面提前准备用
  peek: ({ cur }) => lock(async () => { const it = (await getQ()).find((x) => !x.x && x.id !== cur); if (!it) return { empty: 1 }; const k = hk + it.id; return { id: it.id, ...resumeOf(it, (await L.get(k))[k]) }; }),
  // 提前准备时就发现放不了：从列表拿掉，「看过」里留底
  dead: ({ id }) => lock(async () => { const q = await getQ(), it = q.find((x) => x.id === id); if (!it) return { none: 1 }; await setQ(q.filter((x) => x.id !== id)); await bury(it); return { ok: 1, t: it.t || it.id }; }),
  take: ({ id }, tab) => lock(async () => give(await take(id), tab.id)),
  // 刚放的这条 B 站说看不了（删了、审核中、地区限制）：在「看过」里标上没放成，接着放下一条
  broken: ({ id }, tab) => lock(async () => {
    const pd = await getS('pending'), age = Date.now() - (pd?.at || 0); if (!pd || pd.tab !== tab.id || age > PENDING_MS || (id ? pd.id !== id : age < 1500)) return { none: 1 };
    const k = hk + pd.id, h = (await L.get(k))[k]; if (h && !h.done) await L.set({ [k]: { ...h, x: 1, at: Date.now() } });
    const skipped = [...((await getS('skipped')) || []), pd.t || pd.id]; await delS('pending'); const stop = skipped.length >= C.maxSkip, r = stop ? null : await take();
    if (r) await putS({ skipped }); else await delS('skipped'); return { ...give(r, tab.id), skipped, stop };
  }),
  // 真的放起来了：从列表里拿掉（不管是从哪个入口打开的）
  watched: ({ id }, tab) => lock(async () => {
    const q = await getQ(); if (q.some((x) => x.id === id)) await setQ(q.filter((x) => x.id !== id));
    await putS({ player: tab.id }); const pd = await getS('pending'); if (pd && pd.tab === tab.id) await delS('pending', 'skipped');
    return { ok: 1 };
  }),
  mine: ({ id }, tab) => lock(async () => { const pd = await getS('pending'); const mine = !!pd && pd.tab === tab.id && pd.id === id && Date.now() - pd.at < PENDING_MS; return { ok: 1, mine, skipped: mine ? await getS('skipped') : null }; }),
  open: ({ id, base }, tab) => lock(async () => {
    const r = await take(id); if (!r) return { empty: 1 };
    const url = C.videoUrl(r.item.id, { ...r.resume, base }), old = await playerTab(tab.id);
    if (old) {
      give(r, old.id); await chrome.tabs.update(old.id, { active: true }); await chrome.windows.update(old.windowId, { focused: true }).catch(() => {});
      const ok = await Promise.race([chrome.tabs.sendMessage(old.id, { type: 'play', ...r }).catch(() => null), wait(1500)]);
      if (!ok) await chrome.tabs.update(old.id, { url });
    } else { const t = await chrome.tabs.create({ url, index: tab.index + 1, openerTabId: tab.id, windowId: tab.windowId }); give(r, t.id); }
    return { ok: 1 };
  }),
  focus: async (_, tab) => { const t = await playerTab(tab.id); if (!t) return { none: 1 }; await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }).catch(() => {}); return { ok: 1 }; },
  status: async (_, tab) => { const t = await playerTab(tab.id), vs = await chrome.tabs.query({ url: WIDE }); return { others: (await spare(tab)).length, playing: !!(t && t.audible), open: (await Promise.all(vs.filter((x) => x.id !== tab.id).map(idIn))).filter(Boolean) }; },

  // 把开着的视频标签页收进列表，存好了才关
  collect: (_, tab) => lock(async () => {
    const tabs = await spare(tab), q0 = await getQ(); let q = q0; const done = [];
    const metas = await Promise.all(tabs.map(readTab));
    tabs.forEach((t, i) => {
      const u = C.parseUrl(t.url), it = C.cleanItem({ t: tabTitle(t.title), ...metas[i], id: u.id, p: u.p }); if (!it) return;
      if (q.length >= QMAX && !q.some((x) => x.id === it.id)) return;
      q = C.add(q, it); done.push(t);
    });
    await setQ(q); enrich();
    for (const t of done) await chrome.tabs.remove(t.id).catch(() => {});
    const had = new Set(q0.map((x) => x.id));
    return { ok: 1, n: done.length, left: tabs.length - done.length, urls: done.map((t) => t.url), ids: q.filter((x) => !had.has(x.id)).map((x) => x.id) };
  }),
  uncollect: ({ urls, ids }, tab) => lock(async () => {
    await setQ((await getQ()).filter((x) => !ids.includes(x.id)));
    for (const url of urls) if (C.parseUrl(url)) await chrome.tabs.create({ url, active: false, windowId: tab.windowId });
    return { ok: 1 };
  }),
};

const stub = (it) => ({ id: it.id, t: it.t, c: it.c, d: it.d, u: it.u, p: it.p || 1, n: 1, s: 0, pd: 0, at: Date.now(), done: 0 });
const bury = async (it) => { const k = hk + it.id, h = (await L.get(k))[k]; if (!h?.done) await L.set({ [k]: { ...(h || stub(it)), x: 1, at: Date.now() } }); };
const resumeOf = (it, h) => { const r = C.resumeAt(h); if (r.p === 1 && !r.s && it.p > 1) r.p = it.p; return r; };
// 从列表取走一条，同时在「看过」里留底：标签页中途关掉也找得回来
async function take(id) {
  let q = await getQ(), it;
  if (id) it = q.find((x) => x.id === id);
  else { while (q.length && q[0].x) { await bury(q[0]); q = q.slice(1); } it = q[0]; }   // x = 已确认放不了：留底、跳过
  const k = hk + (id || it?.id), h = (await L.get(k))[k];
  if (!it && id && h) it = h;
  if (!it) { if (!id) await setQ(q); return null; }
  await setQ(q.filter((x) => x.id !== it.id));
  if (!h) await L.set({ [k]: stub(it) });
  return { item: { id: it.id, t: it.t }, resume: resumeOf(it, h) };
}
function give(r, tabId) { if (!r) return { empty: 1 }; putS({ player: tabId, pending: { tab: tabId, id: r.item.id, t: r.item.t, at: Date.now() } }); return r; }

async function playerTab(exceptId) {
  const id = await getS('player'); if (!id || id === exceptId) return null;
  const t = await chrome.tabs.get(id).catch(() => null); return t && await idIn(t) ? t : null;
}
const spare = async (tab) => (await chrome.tabs.query({ url: VIDEOS })).filter((t) => t.id !== tab.id && !t.pinned && !t.audible && t.incognito === tab.incognito && C.parseUrl(t.url || ''));

// 页面还没加载完时标题是一串网址，宁可留空让后台去补
const tabTitle = (t) => (C.tabTitle ? C.tabTitle(t) : /哔哩哔哩/.test(t || '') ? t : '');

// 标签页里已经有现成的视频资料，直接读，不用再问 B 站接口
async function readTab(t) {
  if (t.discarded || t.status !== 'complete') return {};
  const run = chrome.scripting.executeScript({ target: { tabId: t.id }, world: 'MAIN', func: () => {
    const y = document.querySelector('#movie_player')?.getPlayerResponse?.()?.videoDetails; if (y) return { id: y.videoId, t: y.title, d: y.isLive ? 0 : +y.lengthSeconds, u: y.author };
    const v = document.querySelector('#app')?.__vue__?.$store?.state?.videoData || window.__INITIAL_STATE__?.videoData;
    return v && v.bvid ? { id: v.bvid, t: v.title, c: v.pic, d: v.duration, u: v.owner?.name } : null;
  } }).then((r) => r?.[0]?.result).catch(() => null);
  const m = await Promise.race([run, wait(800)]); return m && m.id === C.parseUrl(t.url)?.id ? m : {};
}

// 封面上没读到标题/时长的，慢慢补；被限流就停 10 分钟，不影响播放
let enriching = false;
async function enrich() {
  if (enriching) return; enriching = true;
  try {
    const tried = new Set();
    for (let i = 0; i < 40; i++) {
      if ((await getS('coolUntil')) > Date.now()) return;
      const it = (await getQ()).find((x) => !tried.has(x.id) && !x.x && !(x.t && x.c && (x.d || C.lookup))); if (!it) return; tried.add(it.id);
      if (C.lookup) { const v = await C.lookup(it.id); if (v) await lock(async () => setQ((await getQ()).map((x) => (x.id !== it.id ? x : { ...x, t: x.t || C.cleanTitle(v.t), u: x.u || v.u || '' })))); await wait(500); continue; }
      const j = await fetch('https://api.bilibili.com/x/web-interface/view?bvid=' + it.id, { signal: AbortSignal.timeout(8000) }).then((r) => r.json()).catch(() => null);
      if (!j || j.code === -412 || j.code === -352 || j.code === -799) { await putS({ coolUntil: Date.now() + 6e5 }); return; }
      const bad = [-404, 62002, 62004, 62012].includes(j.code), v = j.data; if (!bad && !v) continue;
      await lock(async () => setQ((await getQ()).map((x) => (x.id !== it.id ? x : bad ? { ...x, x: 1 } : { ...x, t: x.t || C.cleanTitle(v.title), c: x.c || C.cleanCover(v.pic), d: x.d || v.duration || 0, u: x.u || v.owner?.name || '' }))));
      await wait(500);
    }
  } finally { enriching = false; }
}
return { ops, take, getQ, setQ, tabTitle };
};
const bili = site(BILI), yt = site(YT), { ops, take, getQ, setQ, tabTitle } = bili;
const isYT = (u) => /^https:\/\/www\.youtube\.com\//.test(u || '');

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const { ops } = isYT(sender.url) ? yt : bili, op = Object.hasOwn(ops, m?.type) && ops[m.type]; if (!op || !sender.tab) return false;
  Promise.resolve(op(m, sender.tab)).then((r) => reply(r ?? { ok: 1 }), (e) => reply({ error: String(e?.message || e) }));
  selfUpdate(); return true;
});

let pruneTimer = 0;
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'local') return;
  if (ch.q || ch.yq) badge();
  if (Object.entries(ch).some(([k, v]) => /^y?h:/.test(k) && !v.oldValue)) { clearTimeout(pruneTimer); pruneTimer = setTimeout(prune, 3000); }
});
async function prune() {
  const all = Object.entries(await L.get(null));
  for (const { hk } of [BILI, YT]) await L.remove(all.filter(([k]) => k.startsWith(hk)).sort((a, b) => b[1].at - a[1].at).slice(HMAX).map(([k]) => k));
}
// 图标上是两个站加起来的个数，悬停看各有几个
async function badge() {
  const b = (await bili.getQ()).length, y = (await yt.getQ()).length; chrome.action.setBadgeBackgroundColor({ color: '#FB7299' }); chrome.action.setBadgeText({ text: b + y ? String(b + y) : '' });
  chrome.action.setTitle({ title: ['接着看', b && `B 站 ${b} 个`, y && `YouTube ${y} 个`].filter(Boolean).join(' · ') });
}

chrome.action.onClicked.addListener(async (tab) => {
  const ok = await chrome.tabs.sendMessage(tab.id, { type: 'toggle' }).catch(() => null);
  if (!ok) chrome.tabs.create({ url: 'https://www.bilibili.com/' });
});

// 装上或更新后，已经开着的 B 站、YouTube 标签页不用刷新就能用（旧脚本由新脚本拆掉）
async function inject() {
  for (const s of [BILI, YT]) for (const t of await chrome.tabs.query({ url: s.pages })) {
    if (t.discarded) continue; const target = { tabId: t.id };
    await chrome.scripting.insertCSS({ target, files: s.css }).catch(() => {});
    await chrome.scripting.executeScript({ target, world: 'MAIN', files: s.main }).catch(() => {});
    await chrome.scripting.executeScript({ target, files: s.js }).catch(() => {});
  }
}
chrome.runtime.onInstalled.addListener(inject);

// 磁盘上的版本变了就自己重载，以后更新不用再点
let lastCheck = 0;
async function selfUpdate() {
  if (Date.now() - lastCheck < 6e5) return; lastCheck = Date.now();
  const v = await fetch(chrome.runtime.getURL('manifest.json'), { cache: 'no-store' }).then((r) => r.json()).then((j) => j.version).catch(() => null);
  if (v && v !== chrome.runtime.getManifest().version) { await chain; chrome.runtime.reload(); }
}
badge(); selfUpdate();
