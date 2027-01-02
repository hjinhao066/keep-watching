// 后台：唯一能改列表的地方，所有改动串行，几个标签页同时操作也不会互相盖掉
importScripts('core.js', 'log.js', 'conf.js', 'i18n.js', 'en.js', 'yt-core.js', 'later.js', 'follow.js', 'hot-core.js', 'ads.js', 'ai.js', 'llm.js', 'yt-ai.js', 'sb.js', 'bak.js');
BQ.log.watch(self, 'bg');   // 没接住的错记在本机 errlog，哪儿都不发
const C = BQ.core, L = chrome.storage.local, S = chrome.storage.session;
const QMAX = 500, HMAX = 1000, PENDING_MS = 90e3;
const PAGES = ['https://www.bilibili.com/*', 'https://search.bilibili.com/*', 'https://space.bilibili.com/*', 'https://t.bilibili.com/*'];
const VIDEOS = ['https://www.bilibili.com/*video/*'];
// 两个站各有一份列表、历史和「正在放的标签页」，互不相干，逻辑是同一套。B 站的键名（q、h:）不能动，老数据在里面
const BILI = { name: 'bili', C, qk: 'q', hk: 'h:', sk: '', videos: VIDEOS, pages: PAGES, main: ['page.js', 'heart-page.js'], css: ['cover.css'], js: ['core.js', 'log.js', 'conf.js', 'i18n.js', 'en.js', 'ads.js', 'ai.js', 'learn.js', 'skip.js', 'pop.js', 'cards.js', 'timer.js', 'heart.js', 'panel.js', 'hot.js', 'content.js'] };
const YT = { name: 'yt', C: BQ.yt, qk: 'yq', hk: 'yh:', sk: 'y:', mini: true, videos: ['https://www.youtube.com/watch*', 'https://www.youtube.com/live/*'], pages: ['https://www.youtube.com/*'], main: ['yt-page.js'], css: ['cover.css', 'yt-cover.css'], js: ['core.js', 'log.js', 'conf.js', 'i18n.js', 'en.js', 'yt-core.js', 'yt-ai.js', 'sb.js', 'ai.js', 'skip.js', 'pop.js', 'cards.js', 'timer.js', 'panel.js', 'yt-content.js'] };

let chain = Promise.resolve();
const lock = (fn) => { const r = chain.then(fn, fn); chain = r.catch(() => {}); return r; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// 刚醒第一件事：看列表和「看过」还在不在，丢了就从备份补。排在所有改动前面，最多等 5 秒
const bak = BQ.bak.make({ L, C }), woke = lock(() => Promise.race([bak.heal(), wait(5000)])); chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local') bak.seen(ch); });
const site = ({ name, C, qk, hk, sk, mini, pages, videos: VIDEOS }) => {
const getQ = async () => { const q = (await L.get(qk))[qk]; return Array.isArray(q) ? q.filter((x) => x?.id) : []; };
const setQ = (q, more) => L.set({ ...more, [qk]: q });   // more：要和列表一起存的。一次写完，要么都成、要么都没动
const getS = async (k) => (await S.get(sk + k))[sk + k], putS = (o) => S.set(Object.fromEntries(Object.entries(o).map(([k, v]) => [sk + k, v]))), delS = (...ks) => S.remove(ks.map((k) => sk + k));
// 正在放的还在列表里，挂着记号 on（core.js 的 hold、loose）。left(x, 标签页)：谁不放哪条了
const loose = async (q, left) => { const ks = q.filter((x) => x.on).map((x) => hk + x.id); if (!ks.length) return q; const o = await L.get(ks); return C.loose(q, left, Object.fromEntries(ks.map((k) => [k.slice(hk.length), o[k]]))); };
// 记号还作不作数：标签页没了、去了别处的就摘掉，浏览器被强杀、重开全靠它。刚取走、新页面还没到的先不动（pending，到了就记 in）；页面一时没应声也先不动
const holds = async (tab, id) => {
  const t = await chrome.tabs.get(tab).catch(() => null); if (!t) return false; if (t.discarded) return false; const pd = await getS('pending'), ours = (mini ? isYT : isBili)(t.url); const going = pd?.tab === tab && pd.id === id && !pd.in && Date.now() - pd.at < (ours && t.status === 'complete' && !t.pendingUrl ? 8e3 : PENDING_MS); if (going && (ours || C.parseUrl(t.pendingUrl || '')?.id === id)) return true; const u = C.parseUrl(t.url || '')?.id; if (u) return u === id; if (t.discarded || !ours) return false;
  return Promise.race([chrome.tabs.sendMessage(tab, { type: 'where' }).then((r) => r?.id === id, () => false), wait(300).then(() => true)]);   // 小窗、番剧页：地址看不出来，问页面
};
const sweep = () => lock(async () => { const q = await getQ(), no = new Set(); for (const x of q) for (const t in x.on || {}) if (!await holds(+t, x.id)) no.add(x.id + '/' + t); const n = await loose(q, (x, t) => no.has(x.id + '/' + t)); if (n !== q) await setQ(n); });

// 这个标签页里放着哪条。YouTube 的小窗：地址早就不是视频页了，里面还在放，得问页面自己
const WIDE = mini ? pages : VIDEOS, idIn = async (t) => C.parseUrl(t.url || '')?.id || (mini && !t.discarded && await Promise.race([chrome.tabs.sendMessage(t.id, { type: 'where' }).then((r) => r?.id, () => ''), wait(300)])) || '';

// ---- 列表 ----
const ops = {
  // re：正放着时又点了加号、想再看一遍的。记着是哪几个标签页，它们手上这遍放完不算数，换了片才清
  add: ({ item, front }) => lock(async () => {
    const it = C.cleanItem(item); if (!it) return { error: 'bad' };
    const q = await getQ(); if (q.length >= QMAX && !q.some((x) => x.id === it.id)) return { error: 'full' };
    const old = q.find((x) => x.id === it.id && x.on), { on: _o, ...was } = old ? { ...old, re: Object.keys(old.on).map(Number) } : it;   // 正放着的又特意排一遍：照你说的摆进去
    await setQ(C.add(old ? q.filter((x) => x !== old) : q, was, front)); enrich(); return { ok: 1 };
  }),
  remove: ({ id }) => lock(async () => {
    const q = await getQ(), index = q.findIndex((x) => x.id === id); if (index < 0) return { ok: 1, items: [] }; const k = hk + id, h = (await L.get(k))[k], hid = C.half(h) && { hid: 1 };   // 看了一截又移出的，别马上从「没看完」里冒出来
    await setQ(q.filter((x) => x.id !== id), hid && { [k]: { ...h, ...hid } }); return { ok: 1, items: [{ item: q[index], index, ...hid }] };
  }),
  saved: ({ n }) => lock(async () => { if (!Number.isFinite(n)) return { error: 'bad' }; await L.set({ saved: Math.max(0, ((await L.get('saved')).saved || 0) + n) }); return { ok: 1 }; }),   // 跳广告一共省了多少秒
  hi: (_, tab) => { again().catch(() => {}); if (tab) lock(async () => { const pd = await getS('pending'); if (pd?.tab === tab.id && !pd.in) await putS({ pending: { ...pd, in: 1 } }); }).then(() => wait(1000)).then(sweep).catch(() => {}); return { ok: 1, tab: tab?.id || 0 }; },   // 页面一打开就叫醒后台，顺带看有没有新版；这个标签页以前放的是别的，就是走开了
  opts: async () => { await chrome.runtime.openOptionsPage(); return { ok: 1 }; },
  clear: () => lock(async () => { const q = await getQ(), o = await L.get(q.map((x) => hk + x.id)), put = {}; for (const k in o) if (C.half(o[k])) put[k] = { ...o[k], hid: 1 }; await setQ([], put); return { ok: 1, items: q.map((item, index) => ({ item, index, ...(put[hk + item.id] && { hid: 1 }) })) }; }),
  restore: ({ items }) => lock(async () => {
    const q = await getQ(); let on = 0;
    for (const { item, index } of items || []) { const it = C.cleanItem(item); if (it && !q.some((x) => x.id === it.id)) q.splice(Math.min(index, q.length), 0, item.on ? (on++, { ...it, on: { ...item.on } }) : it); }
    const ks = (items || []).filter((x) => x.hid).map((x) => hk + x.item.id), o = ks.length ? await L.get(ks) : {}; for (const k in o) { const { hid: _h, ...h } = o[k]; o[k] = h; } await setQ(q.slice(0, QMAX), o); if (on) sweep(); return { ok: 1 };   // 正放着的那条也一起清掉过：记号带回来，再看一眼还作不作数
  }),
  move: ({ id, before }) => lock(async () => { await setQ(C.move(await getQ(), id, before)); return { ok: 1 }; }),

  // 取下一条。播完自动来取的，先看有没有别的标签页正在出声，有就不抢
  // from：这一页正放着的。cur：它还没来得及记上（刚打开），也算。从列表里放起来的：放完了拿掉；你跳过去的排到最后，不然两条之间来回倒
  next: ({ reason, cur, from, fin }, tab) => lock(async () => {
    const q = await getQ(), was = q.find((x) => x.id === from), mine = !!was && (!!cur || !!was.on?.[tab.id]), end = reason === 'ended' || !!fin, pd = await getS('pending'), mid = !end && pd?.tab === tab.id && pd.id !== from && q.some((x) => x.id === pd.id && x.on?.[tab.id]) ? pd.id : ''; if (end && mine) await setQ(q.filter((x) => x !== was));
    if (reason === 'ended') for (const t of await chrome.tabs.query({ audible: true, url: WIDE })) if (t.id !== tab.id && (!mini || await idIn(t))) return { skip: 1 };
    return give(await take(null, tab.id, { at: from, from: mid || (mine && !end ? from : ''), skip: !end && !was ? from : '', more: reason !== 'ended' }), tab.id);
  }),
  // 只看不取：下一个会是哪条、从哪儿开始，给页面提前准备用
  peek: ({ cur }) => lock(async () => { const it = C.rest(await getQ()).find((x) => !x.x && x.id !== cur); if (!it) return { empty: 1 }; const k = hk + it.id; return { id: it.id, ...resumeOf(it, (await L.get(k))[k]) }; }),
  // 提前准备时就发现放不了：从列表拿掉，「看过」里留底
  dead: ({ id }) => lock(async () => { const q = await getQ(), it = q.find((x) => x.id === id); if (!it) return { none: 1 }; await setQ(q.filter((x) => x.id !== id), await buried(it)); return { ok: 1, t: it.t || it.id }; }),
  take: ({ id }, tab) => lock(async () => { const mineQ = (await getQ()).some((x) => x.id === id); return give(await take(id, tab.id), tab.id, !mineQ); }),
  // 取走了、页面却因为没网没换成：记号摘掉，它还在原来的地方，刚留的底也收掉
  back: ({ id }, tab) => lock(async () => { const pd = await getS('pending'); if (!pd || pd.tab !== tab.id || pd.id !== id) return { none: 1 }; const k = hk + id, h = (await L.get(k))[k], q = await getQ(), n = C.loose(q, (x, t) => x.id === id && t === tab.id); if (n !== q) await setQ(n); if (h && !h.s && !h.pd && !h.done && !h.x) await L.remove(k); await delS('pending'); return { ok: 1 }; }),
  // 刚放的这条 B 站说看不了（删了、审核中、地区限制）：在「看过」里标上没放成，接着放下一条
  broken: ({ id }, tab) => lock(async () => {
    const pd = await getS('pending'), age = Date.now() - (pd?.at || 0); if (!pd || pd.tab !== tab.id || age > PENDING_MS || (id ? pd.id !== id : age < 1500)) return { none: 1 };
    const k = hk + pd.id, h = (await L.get(k))[k]; await setQ((await getQ()).filter((x) => x.id !== pd.id), h && !h.done ? { [k]: { ...h, x: 1, at: Date.now() } } : {});
    const skipped = [...((await getS('skipped')) || []), pd.t || pd.id]; await delS('pending'); const stop = skipped.length >= C.maxSkip, r = stop ? null : await take(null, tab.id);
    if (r) await putS({ skipped }); else await delS('skipped'); return { ...give(r, tab.id), skipped, stop };
  }),
  // 真的放起来了：排着的就挂上记号（不管是从哪个入口打开的），看完才拿掉；这个标签页以前放的那条就算走开了。out：直播、已经看完的，直接拿掉
  watched: ({ id, out }, tab) => lock(async () => {
    const q = await getQ(), n = C.again(await loose(q, (x, t) => t === tab.id && x.id !== id), id, tab.id), m = n.some((x) => x.id === id && x.re?.includes(tab.id)) ? n : !out ? C.hold(n, id, tab.id) : n.some((x) => x.id === id) ? n.filter((x) => x.id !== id) : n; if (m !== q) await setQ(m);
    await putS({ player: tab.id }); const pd = await getS('pending'); if (pd && pd.tab === tab.id) await delS('pending', 'skipped');
    return { ok: 1 };
  }),
  mine: ({ id }, tab) => lock(async () => { const pd = await getS('pending'); const mine = !!pd && pd.tab === tab.id && (!id || pd.id === id) && Date.now() - pd.at < PENDING_MS; return { ok: 1, mine, id: mine ? pd.id : '', skipped: mine ? await getS('skipped') : null }; }),
  open: ({ id, base }, tab) => lock(async () => {
    const old = await playerTab(tab.id), r = await take(id, old?.id); if (!r) return { empty: 1 };
    const url = C.videoUrl(r.item.id, { ...r.resume, base });
    if (old) {
      give(r, old.id); await chrome.tabs.update(old.id, { active: true }); await chrome.windows.update(old.windowId, { focused: true }).catch(() => {});
      const ok = await Promise.race([chrome.tabs.sendMessage(old.id, { type: 'play', ...r }).catch(() => null), wait(1500)]);
      if (!ok) await chrome.tabs.update(old.id, { url });
    } else { const t = await chrome.tabs.create({ url, index: tab.index + 1, openerTabId: tab.id, windowId: tab.windowId }); give(r, t.id); const q = await getQ(), n = C.hold(q, r.item.id, t.id); if (n !== q) await setQ(n); }
    return { ok: 1 };
  }),
  focus: async ({ tab: to }, tab) => { const t = to ? await chrome.tabs.get(to).catch(() => null) : await playerTab(tab.id); if (!t) return { none: 1 }; await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }).catch(() => {}); return { ok: 1 }; },
  // cur：这一页正放着的。列表空着时顺带说「没看完」最上面是哪条，按「下一个」就放它
  // held：排着的那条停在别的标签页里，首页上给个回去的按钮，免得以为丢了
  status: async ({ cur }, tab) => { await sweep(); const o = (await getQ()).flatMap((x) => Object.keys(x.on || {}).map((t) => ({ id: x.id, t: x.t, tab: +t, at: x.on[t] }))).filter((x) => x.tab !== tab.id).sort((a, b) => b.at - a.at)[0]; const t = await playerTab(tab.id), h = cur && !C.rest(await getQ()).length && await top(tab.id, cur); return { others: (await spare(tab)).length, playing: !!(t && t.audible), open: await others(tab.id), held: o || null, half: h ? { id: h.id, t: h.t } : null }; },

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

// 「稍后再看」和「关注」：各自取数、节流、出错安静退出，这里只接线
const kit = { site: name, C, L, qk, hk, qmax: QMAX, lock, getQ, setQ, fetch: (...x) => fetch(...x), now: Date.now }, lat = BQ.later(kit), fol = BQ.follow(kit);
Object.assign(ops, {
  later: async ({ force }) => { const r = await lat.sync({ force }); if (r.n) enrich(); return r; }, bring: async () => { const r = await lat.bring(); if (r.n) enrich(); return r; }, laterOff: () => lat.dismiss(),
  unadd: ({ ids, old }) => lock(async () => { const no = new Set(ids || []); await setQ((await getQ()).filter((x) => !no.has(x.id))); return { ok: 1 }; }).then(() => (old ? lat.back(ids) : { ok: 1 })),   // 撤销刚才成批加进来的；old：是搬旧的那次
  follow: ({ force }) => fol.list({ force }), followHide: ({ id }) => fol.hide(id), followShow: ({ id }) => fol.unhide(id),
});

const stub = (it) => ({ id: it.id, t: it.t, c: it.c, d: it.d, u: it.u, p: it.p || 1, n: 1, s: 0, pd: 0, at: Date.now(), done: 0 });
const buried = async (it) => { const k = hk + it.id, h = (await L.get(k))[k]; return h?.done ? {} : { [k]: { ...(h || stub(it)), x: 1, at: Date.now() } }; };
const resumeOf = (it, h) => { const r = C.resumeAt(h); if (r.p === 1 && !r.s && it.p > 1) r.p = it.p; return r; };
const others = async (tab) => (await Promise.all((await chrome.tabs.query({ url: WIDE })).filter((x) => x.id !== tab).map(idIn))).filter(Boolean);   // 别的标签页里开着哪些
const top = async (tab, cur) => { const no = new Set([cur, ...(await getQ()).map((x) => x.id), ...await others(tab)]); return C.halves(Object.values(await C.some(L, (k) => k.startsWith(hk))).filter((x) => x?.id), no)[0]; };   // 「没看完」最上面那条，和面板摆的一样
// 从列表取一条给这个标签页放：挂上记号、在「看过」里留底，它还在列表里，中途关掉也找得回来
// from：跳过去的那条，排到最后。skip：跳过去的不在列表里，「没看完」里往后放。more：列表空了就接着放「没看完」最上面那条。at：这一页正放着的
async function take(id, tab, { at, from, skip, more } = {}) {
  const q0 = await getQ(), put = {}; let q = tab ? await loose(q0, (x, t) => t === tab && x.id !== id && x.id !== from) : q0, it;   // 留底和列表一起写：要么都成，要么都没动
  if (id) it = q.find((x) => x.id === id);
  else { const saw = new Set(C.rest(q0).map((x) => x.id)); for (const x of C.rest(q).sort((a, b) => saw.has(b.id) - saw.has(a.id))) { if (x.id === from) continue; if (!x.x) { it = x; break; } Object.assign(put, await buried(x)); q = q.filter((y) => y !== x); } if (!it && more) it = await top(tab, at); }   // 眼前看到排第一的先放，刚走开的那条排它后面。x = 已确认放不了：留底、跳过
  const k = hk + (id || it?.id), h = (await L.get(k))[k];
  if (!it && id && h) it = h;
  if (!it) { if (!id) await setQ(q, put); return null; }
  if (!h) put[k] = stub(it);
  const w = from && q.find((x) => x.id === from); if (w) { const n = C.loose(q, (x, t) => x === w && t === tab), x = n.find((y) => y.id === from); q = x.on ? n : [...n.filter((y) => y !== x), x]; }
  if (skip) { const s = hk + skip, o = (await L.get(s))[s]; if (o && !o.done && !o.x) put[s] = { ...o, sk: Date.now() }; }
  await setQ(tab ? C.hold(C.again(q, it.id), it.id, tab) : q, put);
  return { item: { id: it.id, t: it.t }, resume: resumeOf(it, h) };
}
function give(r, tabId, out) { if (!r) return { empty: 1 }; putS({ player: tabId, pending: { tab: tabId, id: r.item.id, t: r.item.t, at: Date.now(), ...(out && { out: 1 }) } }); return r; }   // out：从「看过」里点的，本来就不在列表里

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
let enriching = false; const again = async () => { if (!enriching && await getS('enr')) enrich(); };
async function enrich() {
  if (enriching) return; enriching = true;
  try {
    const tried = new Set();
    for (let i = 0; i < 40; i++) {
      const it = (await getQ()).find((x) => !tried.has(x.id) && !x.x && !(x.t && x.c && (x.d || C.lookup))); if (!it) break; tried.add(it.id);
      await putS({ enr: 1 }); if ((await getS('coolUntil')) > Date.now()) return;   // enr：还没补完的记号。歇够了、后台重新醒来，下次打开页面接着补
      if (C.lookup) { const v = await C.lookup(it.id); if (v) await lock(async () => setQ((await getQ()).map((x) => (x.id !== it.id ? x : { ...x, t: x.t || C.cleanTitle(v.t), u: x.u || v.u || '' })))); await wait(500); continue; }
      const j = await fetch('https://api.bilibili.com/x/web-interface/view?bvid=' + it.id, { signal: AbortSignal.timeout(8000) }).then((r) => r.json()).catch(() => null);
      if (!j || j.code === -412 || j.code === -352 || j.code === -799) { await putS({ coolUntil: Date.now() + 6e5 }); return; }
      const bad = [-404, 62002, 62004, 62012].includes(j.code), v = j.data; if (!bad && !v) continue;
      await lock(async () => setQ((await getQ()).map((x) => (x.id !== it.id ? x : bad ? { ...x, x: 1 } : { ...x, t: x.t || C.cleanTitle(v.title), c: x.c || C.cleanCover(v.pic), d: x.d || v.duration || 0, u: x.u || v.owner?.name || '' }))));
      await wait(500);
    }
    await delS('enr');
  } finally { enriching = false; }
}
// 看完了（不管是放完、停在结尾、拖到底）：从列表里拿掉。特意又排了一遍的没有记号，留着
const fin = (ch) => { const d = new Map(Object.entries(ch).filter(([k, v]) => k.startsWith(hk) && v.newValue?.done && v.newValue.at !== v.oldValue?.at).map(([k, v]) => [k.slice(hk.length), v.newValue.at])); if (d.size) lock(async () => { const q = await getQ(), n = q.filter((x) => !(x.on && d.get(x.id) >= Math.min(...Object.values(x.on)))); if (n.length < q.length) await setQ(n); }).catch(() => {}); };
sweep().catch(() => {});   // 后台每次醒来对一遍：上次浏览器是怎么没的都不要紧
return { ops, take, getQ: async () => C.rest(await getQ()), setQ, tabTitle, sweep, fin, signals: fol.signals };
};
const bili = site(BILI), yt = site(YT), { ops, take, getQ, setQ, tabTitle } = bili;
// ---- Haiku 先读一遍字幕（只管 B 站）：排着的读两遍，关注页的读一遍，正在看的插队 ----
// 背后是谁由 llm.js 看设置决定
const hub = BQ.llm.hub({ L, own: !!BQ.own, change: () => { ai.wake(); yai.wake(); planAI(); planY(); } });
const ai = BQ.ai.make({ L, fetch: (...x) => fetch(...x), now: Date.now, sign: BQ.ads.sign, findSub: BQ.ads.findSub, open: hub.open, cool: { get: async () => (await S.get('coolUntil')).coolUntil || 0, set: (t) => S.set({ coolUntil: t }) } });
// 1.6.0、1.6.1 读的那些没查「有没有细想」，清掉重读
chrome.runtime.onInstalled.addListener(async ({ reason, previousVersion: v }) => { if (reason === 'update' && /^1\.6\.[01]$/.test(v || '')) await L.remove(Object.keys(await L.get(null)).filter((k) => k.startsWith('ai:'))); });
let planT = 0; const planAI = () => { clearTimeout(planT); planT = setTimeout(async () => ai.plan((await getQ()).filter((x) => !x.x).slice(0, 60).map((x) => ({ id: x.id, p: x.p || 1 }))), 1200); };
{ const { hi, follow } = ops; ops.hi = (m, tab) => { planAI(); return hi(m, tab); }; ops.follow = async (m) => { const r = await follow(m); if (r?.ok) ai.want((r.items || []).slice(0, 30).map((x) => ({ id: x.id, p: 1, n: 1, pri: 2 }))); return r; }; }
ops.ai = ({ id, p }) => { const u = C.parseUrl('https://www.bilibili.com/video/' + id); if (u?.id) ai.want([{ id: u.id, p: p > 1 ? Math.floor(p) : 1, n: 2, pri: 0 }]); planAI(); return { ok: 1 }; };

// ---- YouTube：正在放的，页面把播放器取到的字幕递过来，读两遍；排着的、关注页的取视频页读一遍。和 B 站共用小程序那根线，被限流各歇各的 ----
const yr = BQ.ytAI.reader({ fetch: (...x) => fetch(...x), now: Date.now, verdict: BQ.yt.verdict, cool: { get: async () => (await S.get('y:aiCool'))['y:aiCool'] || 0, set: (t) => S.set({ 'y:aiCool': t }) } });
const yai = BQ.ai.make({ L, now: Date.now, link: ai.link, pre: 'yai:', read: yr.lines, has: yr.has, plans: 1, lang: () => (BQ.own ? 'zh' : BQ.i18n.lang()) }), sb = BQ.sb.make({ fetch: (...x) => fetch(...x), now: Date.now });
let ytOn = true, planYT = 0; const planY = () => { clearTimeout(planYT); planYT = setTimeout(async () => { await confOK; if (ytOn) yai.plan((await yt.getQ()).filter((x) => !x.x).slice(0, 30).map((x) => ({ id: x.id, p: 1 }))); }, 1200); };
const confOK = BQ.conf.watch((c) => { const was = ytOn; ytOn = c.ai.yt; if (!ytOn) yai.stop(); else if (!was) planY(); }).catch(() => {});
{ const o = yt.ops, { hi, follow } = o, ID = /^[\w-]{11}$/; o.hi = (m, tab) => { planY(); return hi(m, tab); }; o.follow = async (m) => { const r = await follow(m); await confOK; if (r?.ok && ytOn) yai.want((r.items || []).slice(0, 20).map((x) => ({ id: x.id, p: 1, n: 1, pri: 2 }))); return r; };
  o.ai = async ({ id, lines, title, up, dur }) => { await confOK; if (!ytOn || !ID.test(id || '')) return { ok: 0 }; const ls = BQ.ytAI.tidy(lines), full = ls.length >= 6; if (full) yr.give(id, { title: String(title || '').slice(0, 200), up: String(up || '').slice(0, 60), dur: dur > 0 && dur < 1e6 ? Math.round(dur) : 0, lines: ls }); if (full && dur > 0) { const k = 'yai:' + id, r = (await L.get(k))[k]; if (r?.dur > 0 && Math.abs(r.dur - dur) > 3) await L.remove(k); }   // 片子后来剪过，以前读的不作数
    yai.want([{ id, p: 1, n: full ? 2 : 1, pri: 0 }]); return { ok: 1 }; };
  o.sb = ({ id, dur }) => (ID.test(id || '') && dur > 0 ? sb.get(id, dur) : { ok: 0, segs: [] }); }

// ---- B 站高播放：首页一开就接着攒名单，两个开关都关了就不攒 ----
C.names(L, (k) => /^hot:(?:idx$|\d)/.test(k)).then((ks) => ks.length && L.remove(ks)).catch(() => {});   // 1.7.27 把名单放在 storage.local，挪走了
const hot = BQ.hot.make({ L, S, C, rank: BQ.follow.rank, signals: bili.signals, on: async () => { const h = (await BQ.conf.read(L)).home; return h.on && (h.hot || h.mix); } });
Object.assign(ops, { hot: (m) => { hot.run(); return hot.list(m); }, hotMix: (m) => { hot.run(); return hot.mix(m); } });

const isYT = (u) => /^https:\/\/www\.youtube\.com\//.test(u || ''), isBili = (u) => /^https:\/\/(?:[\w-]+\.)?bilibili\.com\//.test(u || '');

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const s = !sender.tab || sender.frameId ? null : isYT(sender.url) ? yt : isBili(sender.url) ? bili : null, op = s && Object.hasOwn(s.ops, m?.type) && s.ops[m.type]; if (!op) return false;   // 歌词那份脚本在所有网站都有，别处来的一概不许动列表
  Promise.resolve(op(m, sender.tab)).then((r) => reply(r ?? { ok: 1 }), (e) => reply({ error: String(e?.message || e) }));
  selfUpdate(); return true;
});

let pruneTimer = 0;
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'local') return;
  bili.fin(ch); yt.fin(ch); if (ch.bye) recheck(300); if (ch.lim || ch.q || ch.yq) heed().catch(() => {}); if (ch.q || ch.yq) badge(); if (ch.q) planAI(); if (ch.yq) planY();
  if (Object.entries(ch).some(([k, v]) => /^y?h:/.test(k) && !v.oldValue)) { clearTimeout(pruneTimer); pruneTimer = setTimeout(prune, 3000); }
});
// 「放完这个就停」跟着那个标签页走：标签页关了、浏览器重开了就作废
const dropLim = async (is) => { const x = (await L.get('lim')).lim; if (x?.one && x.pg && is(x.pg)) await L.set({ lim: null }); };
// 一直挂着的话，随便关个网页都会把睡着的后台叫醒。刚醒先挂上（叫醒它的那一下才收得到），看清没设「放完这个就停」、也没有正放着的排着的，就撤；撤了 Chrome 就不再为它叫醒
// 关掉的标签页最后那一笔进度可能还在路上，等一下再摘记号
let heeds = 0; const recheck = (ms) => wait(ms).then(() => Promise.all([bili.sweep(), yt.sweep()])).catch(() => {}), shut = (id) => { dropLim((pg) => pg === id); recheck(600); };
const heed = async () => { const n = ++heeds, r = await L.get(['lim', 'q', 'yq']); if (n === heeds) chrome.tabs.onRemoved[(r.lim?.one && r.lim.pg) || ['q', 'yq'].some((k) => Array.isArray(r[k]) && r[k].some((x) => x?.on)) ? 'addListener' : 'removeListener'](shut); };
chrome.tabs.onRemoved.addListener(shut); heed().catch(() => {}); chrome.runtime.onStartup.addListener(() => dropLim(() => true));
async function prune() {
  const all = await C.names(L);
  for (const { hk } of [BILI, YT]) await C.trim(L, (k) => k.startsWith(hk), HMAX, { all, before: bak.auto });
  if (await L.getBytesInUse(null) > 8e6) for (const p of ['ai:', 'yai:']) await C.trim(L, (k) => k.startsWith(p), 100, { all });   // 一共只有 10 MB：快满了先丢 AI 读过的（能再读），别等到列表存不进去
}
// 图标上是两个站加起来的个数，悬停看各有几个
async function badge(n) {
  const [b, y] = n || [(await bili.getQ()).length, (await yt.getQ()).length]; chrome.action.setBadgeBackgroundColor({ color: '#FB7299' }); chrome.action.setBadgeText({ text: b + y ? String(b + y) : '' });
  chrome.action.setTitle({ title: [BQ.t('接着看#插件名'), b && BQ.t('B 站 {n} 个', { n: b }), y && BQ.t('YouTube {n} 个', { n: y })].filter(Boolean).join(' · ') });
}

chrome.action.onClicked.addListener(async (tab) => {
  const ok = await chrome.tabs.sendMessage(tab.id, { type: 'toggle' }).catch(() => null);
  if (!ok && !await globalThis.lyricsCard?.(tab)) chrome.tabs.create({ url: 'https://www.bilibili.com/' });
});

// 装上或更新后，已经开着的 B 站、YouTube 标签页不用刷新就能用（旧脚本由新脚本拆掉）
const HOME = { pages: ['https://www.bilibili.com/', 'https://www.bilibili.com/?*', 'https://www.bilibili.com/index.html*', ...['zh-Hans', 'zh-Hant', 'en', 'ja', 'th', 'vi', 'id', 'ms', 'ar', 'pt', 'es', 'tr', 'ru'].flatMap((x) => ['', '/', '?*', '/?*'].map((t) => 'https://www.bilibili.com/' + x + t))], css: ['home.css'], main: ['home-page.js'], js: ['conf.js', 'home.js'] };
const BLACK = { pages: ['www', 'search', 'space', 't', 'message'].map((x) => `https://${x}.bilibili.com/*`), css: ['black.css'], main: [], js: ['conf.js', 'black.js'] };
async function inject() {
  for (const s of [BLACK, BILI, YT, HOME, ...(globalThis.LOUD ? [LOUD] : []), ...(globalThis.HAND ? [HAND] : []), ...(globalThis.UNMARK ? [UNMARK] : [])]) for (const t of await chrome.tabs.query({ url: s.pages })) {
    if (t.discarded) continue; const target = { tabId: t.id, ...(s.frames && { allFrames: true }) };
    if (s.css.length) await chrome.scripting.insertCSS({ target, files: s.css }).catch(() => {});
    if (s.main.length) await chrome.scripting.executeScript({ target, world: 'MAIN', files: s.main }).catch(() => {});
    await chrome.scripting.executeScript({ target, files: s.js }).catch(() => {});
  }
}
chrome.runtime.onInstalled.addListener(inject);

// 磁盘上的版本变了就自己重载，以后更新不用再点
let lastCheck = 0;
async function selfUpdate() {
  if (!BQ.own || Date.now() - lastCheck < 6e5) return; lastCheck = Date.now();
  const v = await fetch(chrome.runtime.getURL('manifest.json'), { cache: 'no-store' }).then((r) => r.json()).then((j) => j.version).catch(() => null);
  if (!v || v === chrome.runtime.getManifest().version) return;
  // 重载会把设置页关掉：正填着东西就过一分钟再说，没在填就记下来，重载完再开
  const page = chrome.runtime.getURL('options.html'), [o] = await chrome.runtime.getContexts({ contextTypes: ['TAB'] }).then((x) => x.filter((c) => c.documentUrl?.startsWith(page)), () => []);
  if (o && (await Promise.race([chrome.runtime.sendMessage({ type: 'typing' }).catch(() => null), new Promise((r) => setTimeout(r, 1500))]))?.typing) { lastCheck = Date.now() - 54e4; return; }
  if (o) { const t = await chrome.tabs.get(o.tabId).catch(() => null); if (t) await L.set({ reopen: { active: t.active, index: t.index, windowId: t.windowId } }); } await chain; chrome.runtime.reload();
}
L.get('reopen').then(async ({ reopen: r }) => { if (!r) return; await L.remove('reopen'); const url = chrome.runtime.getURL('options.html'); await chrome.tabs.create({ ...r, url }).catch(() => chrome.tabs.create({ url, active: false })); }).catch(() => {});
woke.then(() => badge(bak.lens()), () => badge()); selfUpdate(); BQ.i18n.on(() => { badge(); planY(); });   // 换了语言：图标的提示重写，排着的重读
