const t = require('node:test'), a = require('node:assert/strict'), later = require('../src/later.js'), core = require('../src/core.js'), ytc = require('../src/yt-core.js');
const MIN = 60e3, T0 = Date.UTC(2026, 11, 20), SEC = T0 / 1000;   // 样例全是编的
const bv = (n) => 'BV1' + String(n).padStart(9, 'a'), yv = (n) => 'v' + String(n).padStart(10, '0');
const entry = (n, at, o) => ({ aid: n, bvid: bv(n), title: '片' + n, pic: 'http://i0.hdslb.com/bfs/archive/' + n + '.jpg', duration: 100 + n, owner: { mid: 1, name: 'UP' + n }, add_at: at, progress: 0, videos: 1, state: 0, ...o });
const json = (j, status = 200) => ({ status, ok: status < 400, text: async () => JSON.stringify(j) });
const toview = (...list) => json({ code: 0, data: { count: list.length, list: list.sort((x, y) => y.add_at - x.add_at) } });

// 一台假电脑：存储和时钟跨「后台重启」保留，worker() 是新叫醒的后台
const rig = (site = 'bili', { qmax = 500 } = {}) => {
  const yt = site === 'yt', db = {}, qk = yt ? 'yq' : 'q', hk = yt ? 'yh:' : 'h:', R = { db, t: T0, hits: 0, opts: [], hk, res: null };
  const copy = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
  R.L = { get: async (k) => { const o = {}; for (const x of k === null ? Object.keys(db) : [].concat(k)) if (Object.hasOwn(db, x)) o[x] = copy(db[x]); return o; }, set: async (o) => { Object.assign(db, copy(o)); } };
  R.worker = (more) => {
    let chain = Promise.resolve(); const lock = (fn) => { const r = chain.then(fn, fn); chain = r.catch(() => {}); return r; }; R.lock = lock;
    return later({ site, C: yt ? ytc : core, L: R.L, lock, getQ: async () => copy(db[qk]) || [], setQ: (q) => R.L.set({ [qk]: q }), hk, qmax, now: () => R.t, fetch: async (u, o) => { R.hits++; R.url = u; R.opts.push(o); const r = typeof R.res === 'function' ? await R.res() : R.res; if (r instanceof Error) throw r; return r; }, ...more });
  };
  R.q = () => (db[qk] || []).map((x) => x.id); R.put = (...ids) => { db[qk] = ids.map((id) => ({ id, t: 'x', c: '', d: 1, u: '', a: 1 })); };
  R.saw = (id, at, o) => { db[hk + id] = { id, t: 'x', s: 0, pd: 100, at, done: 1, ...o }; };
  R.go = async (res, w = R.w) => { R.t += 40 * MIN; if (res !== undefined) R.res = res; return w.sync({}); };
  R.w = R.worker(); return R;
};

t('第一次只记住现状：一个都不搬，只报旧的有几个', async () => {
  const R = rig(), r = await R.go(toview(entry(1, SEC - 9e6), entry(2, SEC - 8e6), entry(3, SEC - 7e6)));
  a.deepEqual(r, { ok: true, n: 0, items: [], old: 3, left: 0, login: true }); a.deepEqual(R.q(), []);
  a.equal(R.url, 'https://api.bilibili.com/x/v2/history/toview'); a.equal(R.opts[0].credentials, 'include'); a.ok(!R.opts[0].method || R.opts[0].method === 'GET');
});
t('之后手机上新加的，按加进去的先后接到列表末尾；同一秒加的也不乱', async () => {
  const R = rig(); R.put(bv(90)); await R.go(toview(entry(1, SEC)));
  R.res = json({ code: 0, data: { count: 5, list: [entry(5, SEC + 30), entry(4, SEC + 20), entry(3, SEC + 20), entry(2, SEC + 10), entry(1, SEC)] } });
  const r = await R.go(); a.equal(r.n, 4); a.equal(r.old, 1); a.deepEqual(R.q(), [90, 2, 3, 4, 5].map(bv));
  a.deepEqual(r.items.map((x) => [x.item.id, x.index]), [[bv(2), 1], [bv(3), 2], [bv(4), 3], [bv(5), 4]]);
  a.deepEqual(R.db.q[1], { id: bv(2), t: '片2', c: 'https://i0.hdslb.com/bfs/archive/2.jpg', d: 102, u: 'UP2', a: R.t });
  a.equal((await R.go()).n, 0);
});
t('一开始是空的，后来加的第一个就要收', async () => {
  for (const empty of [{ count: 0, list: [] }, { count: 0, list: null }, { count: 0 }]) { const R = rig(); a.equal((await R.go(json({ code: 0, data: empty }))).ok, true); a.equal((await R.go(toview(entry(1, SEC)))).n, 1); }
});
t('搬过的移出、看完都不再冒出来；手机上重新加了才再收', async () => {
  const R = rig(); await R.go(toview(entry(1, SEC))); await R.go(toview(entry(1, SEC), entry(2, SEC + 5), entry(3, SEC + 6))); a.equal(R.q().length, 2);
  R.put(); R.saw(bv(3), R.t); let r = await R.go(); a.equal(r.n, 0); a.equal(r.old, 1); a.deepEqual(R.q(), []);
  const again = R.t / 1000 + 60; R.t += 2 * MIN; r = await R.go(toview(entry(1, SEC), entry(2, again), entry(3, again + 1))); a.equal(r.n, 2); a.deepEqual(R.q(), [bv(2), bv(3)]);
  R.put(); a.equal((await R.go()).n, 0);
});
t('接口给了两份一样的：只收一份', async () => { const R = rig(); await R.go(toview()); a.equal((await R.go(toview(entry(1, SEC + 1), entry(1, SEC + 2)))).n, 1); a.equal((await R.go()).n, 0); a.deepEqual(R.q(), [bv(1)]); });
t('旧的在手机上重新加了，也算新的', async () => { const R = rig(); await R.go(toview(entry(1, SEC), entry(2, SEC + 1))); const r = await R.go(toview(entry(1, SEC + 99), entry(2, SEC + 1))); a.equal(r.n, 1); a.equal(r.old, 1); a.deepEqual(R.q(), [bv(1)]); });
t('已经在列表里的不重复；加了之后在电脑上看完的不收；加之前看完的照收', async () => {
  const R = rig(); await R.go(toview()); R.put(bv(1)); R.saw(bv(2), (SEC + 500) * 1000); R.saw(bv(3), (SEC - 500) * 1000);
  const r = await R.go(toview(entry(1, SEC + 1), entry(2, SEC + 2), entry(3, SEC + 3))); a.equal(r.n, 1); a.deepEqual(R.q(), [bv(1), bv(3)]);
  R.put(); delete R.db['h:' + bv(2)]; a.equal((await R.go()).n, 0);
});
t('失效的、没有 bvid 的、番剧跳过；字段缺的不炸', async () => {
  const R = rig(); await R.go(toview()); const list = [entry(1, SEC + 1, { state: -4 }), entry(2, SEC + 2, { bvid: '' }), entry(3, SEC + 3, { bvid: '<img>' }), entry(4, SEC + 4, { redirect_url: 'https://www.bilibili.com/bangumi/play/ep1' }), null, 7, { bvid: bv(5), add_at: SEC + 5 }, entry(6, SEC + 6, { owner: null, pic: null, title: null, duration: 'x' })];
  const r = await R.go(json({ code: 0, data: { count: 8, list } })); a.equal(r.ok, true); a.deepEqual(R.q(), [bv(5), bv(6)]); a.equal(R.db.q[1].d, 0);
  a.equal((await R.go(toview(entry(1, SEC + 1)))).n, 1);   // 审核完又能放了：补收
});
t('旧的个数：不算在列表里的、搬过的、看完的（电脑上或 B 站上）', async () => {
  const R = rig(); R.put(bv(1)); R.saw(bv(2), T0 + 1); R.saw(bv(3), (SEC - 100) * 1000);
  const all = [entry(1, SEC), entry(2, SEC), entry(3, SEC), entry(4, SEC, { progress: -1 }), entry(5, SEC, { progress: 105 }), entry(6, SEC, { progress: -1, videos: 3 }), entry(7, SEC, { state: -4 }), entry(8, SEC, { progress: 30 })];
  a.equal((await R.go(toview(...all))).old, 3);   // 3 看完后又加的、6 多 P 只看完一 P、8 看了一截
  R.put(); a.equal((await R.go()).old, 3);        // 1 从列表移出去了，不变成旧的
  R.put(bv(8)); a.equal((await R.w.sync({})).old, 2);   // 没到时间、没去取，个数也是现算的
});
t('bring：旧的按先后全搬进来，之后不再提示', async () => {
  const R = rig(); R.put(bv(9)); await R.go(toview(entry(1, SEC - 3), entry(2, SEC - 2), entry(3, SEC - 1, { progress: -1 })));
  const r = await R.w.bring(); a.equal(r.ok, true); a.equal(r.n, 2); a.equal(r.left, 0); a.deepEqual(R.q(), [bv(9), bv(1), bv(2)]); a.deepEqual(r.items.map((x) => x.index), [1, 2]);
  R.put(); const s = await R.go(); a.equal(s.old, 0); a.equal(s.n, 0); a.equal((await R.w.bring()).n, 0);
});
t('bring 连点两下只搬一次；第一次来就点也行', async () => {
  const R = rig(); R.res = toview(entry(1, SEC), entry(2, SEC + 1)); const [x, y] = await Promise.all([R.w.bring(), R.w.bring()]); a.deepEqual(R.q(), [bv(1), bv(2)]); a.equal(R.hits, 1); a.deepEqual(x, y); a.equal((await R.w.bring()).n, 0); a.equal(R.q().length, 2);
});
t('dismiss：不想搬，记住，重启也不提示；新加的照收', async () => {
  const R = rig(); await R.go(toview(entry(1, SEC), entry(2, SEC + 1))); a.equal((await R.w.dismiss()).ok, true); a.equal((await R.w.sync({})).old, 0);
  const r = await R.go(toview(entry(1, SEC), entry(2, SEC + 1), entry(3, SEC + 2)), R.worker()); a.equal(r.old, 0); a.equal(r.n, 1);
});
t('列表满了：放不下的不丢，腾出地方下次接着收', async () => {
  const R = rig('bili', { qmax: 3 }); R.put(bv(90), bv(91)); await R.go(toview());
  let r = await R.go(toview(entry(1, SEC + 1), entry(2, SEC + 2), entry(3, SEC + 3))); a.equal(r.n, 1); a.equal(r.left, 2); a.deepEqual(R.q(), [bv(90), bv(91), bv(1)]);
  R.put(bv(91)); r = await R.go(); a.equal(r.n, 2); a.equal(r.left, 0); a.deepEqual(R.q(), [bv(91), bv(2), bv(3)]);
});
t('列表满了 bring：剩下的还算旧的，能再搬', async () => {
  const R = rig('bili', { qmax: 2 }); await R.go(toview(entry(1, SEC), entry(2, SEC + 1), entry(3, SEC + 2))); let r = await R.w.bring(); a.equal(r.n, 2); a.equal(r.left, 1); a.equal((await R.w.sync({})).old, 1);
  R.put(); r = await R.w.bring(); a.equal(r.n, 1); a.deepEqual(R.q(), [bv(3)]);
});
t('节流：平时 5 分钟、force 20 秒；重启后台也作数', async () => {
  const R = rig(); await R.go(toview(entry(1, SEC))); const at = async (ms, force, w = R.w) => { R.t += ms; await w.sync({ force }); return R.hits; };
  a.equal(await at(4 * MIN), 1); a.equal(await at(2 * MIN), 2); a.equal(await at(19e3, true), 2); a.equal(await at(2e3, true), 3); a.equal(await at(1e3, true, R.worker()), 3); a.equal(await at(4 * MIN, false, R.worker()), 3); a.equal(await at(2 * MIN, false, R.worker()), 4);
  a.equal((await R.w.sync()).ok, true);
});
t('几个标签页同时来只取一次，结果一样，不重复', async () => {
  const R = rig(); await R.go(toview()); R.t += 40 * MIN; let open; R.res = () => new Promise((r) => { open = () => r(toview(entry(1, SEC + 1))); });
  const all = [R.w.sync({}), R.w.sync({ force: true }), R.w.sync({})]; await new Promise((r) => setTimeout(r, 5));
  let free = 0; await R.lock(async () => { free = 1; }); a.equal(free, 1);   // 等网络的时候不占着锁
  const w2 = R.worker(); a.equal((await w2.sync({})).n, 0);   // 后台刚被停掉重启：上一次的还没回来，也不再取
  open(); const rs = await Promise.all(all); a.equal(R.hits, 2); a.deepEqual(R.q(), [bv(1)]); for (const r of rs) a.equal(r.n, 1);
});
t('取到一半后台被停掉：过了间隔能接着来，东西不丢', async () => {
  const R = rig(); await R.go(toview()); R.t += 40 * MIN; R.res = () => new Promise(() => {}); R.w.sync({}); await new Promise((r) => setTimeout(r, 5));
  a.equal((await R.go(toview(entry(1, SEC + 1)), R.worker())).n, 1);
});
t('没登录：不报错、不动记录，登录后接着来', async () => {
  const R = rig(); let r = await R.go(json({ code: -101, message: '账号未登录' })); a.deepEqual(r, { ok: false, n: 0, items: [], old: 0, left: 0, login: false }); a.equal((await R.w.sync({})).login, false);
  await R.go(toview(entry(1, SEC))); r = await R.go(json({ code: -101 })); a.equal(r.login, false); a.equal(r.old, 0);
  r = await R.go(toview(entry(1, SEC), entry(2, SEC + 1))); a.equal(r.n, 1); a.equal(r.old, 1); a.equal(r.login, true);
});
t('被限流歇 10 分钟：force、bring、重启都不去取', async () => {
  for (const bad of [json({}, 412), json({ code: -412 }), json({ code: -352 }), json({ code: -799 }), json({}, 429)]) {
    const R = rig(); await R.go(toview(entry(1, SEC))); a.equal((await R.go(bad)).ok, false); const n = R.hits; R.res = toview(entry(1, SEC), entry(2, SEC + 1));
    R.t += 9 * MIN; a.equal((await R.w.sync({ force: true })).ok, false); a.equal((await R.w.bring()).ok, false); a.equal((await R.worker().sync({ force: true })).old, 1); a.equal(R.hits, n);
    R.t += 2 * MIN; a.equal((await R.w.sync({ force: true })).n, 1);
  }
});
t('断网、不是 JSON、格式变了、存储坏了：安静退出，不动列表和记录', async () => {
  const R = rig(); await R.go(toview(entry(1, SEC), entry(2, SEC + 1))); await R.go(toview(entry(1, SEC), entry(2, SEC + 1), entry(3, SEC + 2))); const q = R.q();
  for (const bad of [new Error('net'), { status: 200, ok: true, text: async () => '<html>' }, { status: 200, ok: true, text: async () => { throw new Error('cut'); } }, json({}, 502), json(null), json([]), json({ code: 0 }), json({ code: 0, data: null }), json({ code: 0, data: { list: [] } }), json({ code: 0, data: { count: 5, list: [] } }), json({ code: 0, data: { count: 5, list: {} } }), json({ code: -400 }), undefined, null]) {
    R.t += 40 * MIN; R.res = bad; const r = await R.w.sync({}); a.equal(r.ok, false); a.equal(r.n, 0); a.equal(r.old, 2); a.equal(r.login, true); a.deepEqual(R.q(), q); a.equal((await R.w.bring()).ok, false);
  }
  R.put(); a.equal((await R.go(toview(entry(1, SEC), entry(2, SEC + 1), entry(3, SEC + 2)))).n, 0);
  const B = rig(); B.res = toview(entry(1, SEC)); const w = B.worker({ L: { get: async () => { throw new Error('io'); }, set: async () => {} } }); for (const r of [await w.sync({}), await w.bring(), await w.dismiss()]) a.equal(r.ok, false);
});
t('存列表失败：不算搬过，下次还能收', async () => {
  const R = rig(); await R.go(toview()); R.res = toview(entry(1, SEC + 1)); R.t += 40 * MIN; a.equal((await R.worker({ setQ: async () => { throw new Error('quota'); } }).sync({})).ok, false); a.equal((await R.go()).n, 1);
});
t('存储里是旧格式：当成第一次来，不倒灌', async () => {
  for (const old of ['x', 5, [], null, { ids: ['a'] }, { v: 0, m: {} }, { v: 1, m: [] }, { v: 1, m: 'x', tried: 'y', cool: {} }]) { const R = rig(); R.db.later = old; const r = await R.go(toview(entry(1, SEC), entry(2, SEC + 1))); a.equal(r.ok, true, JSON.stringify(old)); a.equal(r.n, 0); a.equal(r.old, 2); }
});
t('电脑时钟往回拨：不会卡住不取', async () => { const R = rig(); await R.go(toview()); R.t -= 5 * 864e5; R.res = toview(entry(1, SEC + 1)); a.equal((await R.w.sync({})).n, 1); await R.go(json({ code: -412 })); R.t -= 864e5; R.res = toview(entry(1, SEC + 1), entry(2, SEC + 2)); a.equal((await R.w.sync({})).n, 1); });
t('从没见过、但加得比第一次还早的：不当新的塞进来，算旧的', async () => { const R = rig(); await R.go(toview(entry(1, SEC), entry(2, SEC - 50))); const r = await R.go(toview(entry(1, SEC), entry(2, SEC - 50), entry(3, SEC - 100))); a.equal(r.n, 0); a.equal(r.old, 3); });
t('存储不会一直涨，丢掉的是早就不在页面上的', async () => {
  const R = rig('bili', { qmax: 1e5 }); await R.go(toview(entry(1, SEC))); for (let k = 0; k < 4; k++) await R.go(toview(entry(1, SEC), ...Array.from({ length: 900 }, (_, i) => entry(1000 * (k + 1) + i, SEC + 1000 * (k + 1) + i))));
  a.equal(R.q().length, 3600); a.ok(Object.keys(R.db.later.m).length <= 2000); R.put(); const r = await R.go(); a.equal(r.n, 0); a.equal(r.old, 1);
});

// ---- YouTube ----  下面三种条目的形状照 12-29 不登录抓的公开播放列表页（lockupViewModel、shortsLockupViewModel），playlistVideoRenderer 是老格式
const lock1 = (n, o = {}) => ({ lockupViewModel: { contentId: yv(n), contentType: 'LOCKUP_CONTENT_TYPE_VIDEO', contentImage: { thumbnailViewModel: { overlays: [{ thumbnailBottomOverlayViewModel: { badges: [{ thumbnailBadgeViewModel: { text: o.badge ?? '1:02:03' } }] } }, { x: { videoId: yv(n) } }] } }, metadata: { lockupMetadataViewModel: { title: { content: '片' + n }, metadata: { contentMetadataViewModel: { metadataRows: [{ metadataParts: [{ text: { content: '频道' + n } }] }] } } } }, rendererContext: { commandContext: { onTap: { innertubeCommand: { watchEndpoint: { videoId: yv(n), playlistId: o.list === undefined ? 'WL' : o.list } } } } } } });
const pvr = (n, o) => ({ playlistVideoRenderer: { videoId: yv(n), title: { runs: [{ text: '片' }, { text: String(n) }] }, lengthSeconds: '75', shortBylineText: { runs: [{ text: '频道' + n }] }, isPlayable: true, navigationEndpoint: { watchEndpoint: { videoId: yv(n), playlistId: 'WL' } }, ...o } });
const shorts = (n) => ({ richItemRenderer: { content: { shortsLockupViewModel: { onTap: { innertubeCommand: { reelWatchEndpoint: { videoId: yv(n), playlistId: 'WL' } } }, overlayMetadata: { primaryText: { content: '片' + n } } } } } });
const more = { continuationItemViewModel: { trigger: 'x' } }, wrap = (contents, o = {}) => ({ status: 200, ok: true, text: async () => `<html><script nonce="x">var ytInitialData = ${JSON.stringify({ responseContext: { mainAppWebResponseContext: { loggedOut: false, datasyncId: 'me||' } }, contents, ...o }).replace(/</g, '\\u003c')};</script><script>var x = {};</script>` });
const tabs = (...sections) => ({ twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: { content: { sectionListRenderer: { contents: sections } } } }] } });
const wl = (...items) => wrap(tabs({ itemSectionRenderer: { contents: items } }, more));   // 小列表后面也跟着一个「往下加载」，那是推荐，不是列表没给全
const who = (id, ...items) => wrap(tabs({ itemSectionRenderer: { contents: items } }), { responseContext: { mainAppWebResponseContext: { datasyncId: id } } });
const none = wl({ messageRenderer: { text: { simpleText: 'No videos' } } });

t('YouTube：空着开始，后来加的收进来；三种格式都认', async () => {
  for (const mk of [lock1, pvr, shorts]) {
    const R = rig('yt'); let r = await R.go(none); a.deepEqual(r, { ok: true, n: 0, items: [], old: 0, left: 0, login: true }); r = await R.go(wl(mk(1))); a.equal(r.n, 1); r = await R.go(wl(mk(3), mk(2), mk(1))); a.equal(r.n, 2);
    a.deepEqual(R.q(), [yv(1), yv(2), yv(3)]); a.equal(R.db.yq[0].t, '片1'); a.equal(R.db.yq[0].d, mk === lock1 ? 3723 : mk === pvr ? 75 : 0); if (mk !== shorts) a.equal(R.db.yq[0].u, '频道1'); a.equal(R.url, 'https://www.youtube.com/playlist?list=WL'); a.equal(R.opts[0].credentials, 'include');
  }
});
t('YouTube：老格式外面还包一层也认；放不了的跳过；直播没有时长', async () => {
  const R = rig('yt'); await R.go(none); const r = await R.go(wl({ playlistVideoListRenderer: { contents: [pvr(1, { isPlayable: false }), pvr(2)] } }, lock1(3, { badge: 'LIVE' }))); a.equal(r.n, 2); a.deepEqual(R.q(), [yv(3), yv(2)]); a.equal(R.db.yq[0].d, 0);
});
t('YouTube：第一次有旧的只记住；bring 从早到晚搬；移出不再来', async () => {
  const R = rig('yt'); a.equal((await R.go(wl(lock1(3), lock1(2), lock1(1)))).old, 3); const r = await R.w.bring(); a.equal(r.n, 3); a.deepEqual(R.q(), [yv(1), yv(2), yv(3)]); R.put(); const s = await R.go(); a.equal(s.n + s.old, 0);
});
t('YouTube：新加的排在最后（用户改过排序）也按先后', async () => { const R = rig('yt'); await R.go(wl(lock1(1))); await R.go(wl(lock1(1), lock1(2), lock1(3))); a.deepEqual(R.q(), [yv(2), yv(3)]); });
t('YouTube：从「稍后观看」拿掉又重新加，再收；一次冒回来一大把是页面没给全，不收', async () => {
  const R = rig('yt'); await R.go(none); await R.go(wl(lock1(1))); R.put(); R.saw(yv(1), R.t); await R.go(none); a.equal((await R.go(wl(lock1(1)))).n, 1);
  const B = rig('yt'), many = Array.from({ length: 20 }, (_, i) => lock1(i + 1)); await B.go(wl(...many)); await B.go(none); const r = await B.go(wl(...many)); a.equal(r.n, 0); a.equal(r.old, 20);
});
t('YouTube：加了之后在电脑上看完的不收；以前看完、现在又加的照收', async () => { const R = rig('yt'); await R.go(none); R.saw(yv(1), R.t - 864e5); R.saw(yv(2), R.t + MIN); await R.go(wl(lock1(2), lock1(1))); a.deepEqual(R.q(), [yv(1)]); });
t('YouTube：超过 100 个只给前 100：删掉一个后露出来的老的不当新的', async () => {
  const R = rig('yt'), big = (from, n) => Array.from({ length: n }, (_, i) => lock1(from + i)); await R.go(wl(...big(1, 100), more)); let r = await R.go(wl(...big(2, 100), more)); a.equal(r.n, 0);
  r = await R.go(wl(lock1(900), ...big(2, 99), more)); a.equal(r.n, 1); a.deepEqual(R.q(), [yv(900)]); r = await R.go(wl(...big(10, 95))); a.equal(r.n, 0);
  const G = rig('yt'); await G.go(wl(...big(1, 100))); a.equal((await G.go(wl(...big(2, 100)))).n, 0);   // 满 100 个却没有「往下加载」的记号，也当没给全
});
t('YouTube：推荐的视频不收；换了账号当第一次来，不倒灌', async () => {
  const R = rig('yt'); await R.go(wl(lock1(1))); a.equal((await R.go(wl(lock1(1), lock1(7, { list: null }), lock1(8, { list: 'PLother' })))).n, 0);
  const r = await R.go(who('other||', lock1(20), lock1(21))); a.equal(r.n, 0); a.equal(r.old, 2); a.ok(!JSON.stringify(R.db.ylater).includes('other')); a.equal((await R.go(who('other||', lock1(22), lock1(20), lock1(21)))).n, 1);
});
t('YouTube：没登录、认不出格式都不清记录', async () => {
  const R = rig('yt'); await R.go(wl(lock1(1), lock1(2))); const keep = JSON.stringify(R.db.ylater.m); const page = (x) => ({ status: 200, ok: true, text: async () => x });
  const out = wrap(undefined, { responseContext: { mainAppWebResponseContext: { loggedOut: true } }, alerts: [{ alertRenderer: { type: 'ERROR' } }] }); let r = await R.go(out); a.equal(r.ok, false); a.equal(r.login, false);
  for (const bad of [page(''), page('<html>no data'), page('var ytInitialData = {"a":'), page('var ytInitialData = null;</script>'), wrap(undefined), wrap({}), wrap({ somethingNew: [1] }), wrap(tabs({ itemSectionRenderer: { contents: [{ brandNewCard: { videoId: yv(5) } }] } })), wl(lock1(7, { list: 'PLother' })), wl({ lockupViewModel: { contentId: yv(1), rendererContext: {} } }), wrap(tabs({ itemSectionRenderer: { contents: [] } }), { alerts: [{ alertRenderer: { type: 'ERROR' } }] }), json({}, 500), new Error('net')]) { r = await R.go(bad); a.equal(r.ok, false); a.equal(r.n, 0); a.equal(JSON.stringify(R.db.ylater.m), keep); }
  r = await R.go(wl(lock1(1), { brandNewCard: { watchEndpoint: { videoId: yv(2), playlistId: 'WL' } } })); a.equal(r.ok, true); a.equal((await R.go(wl(lock1(1), lock1(2)))).n, 0);   // 只认出一半：没认出的不当成被拿掉
  a.equal((await R.go(wl(lock1(3), lock1(1), lock1(2)))).n, 1);
});
t('YouTube：平时 30 分钟、force 60 秒', async () => {
  const R = rig('yt'); await R.go(none); const at = async (ms, force) => { R.t += ms; await R.w.sync({ force }); return R.hits; }; a.equal(await at(29 * MIN), 1); a.equal(await at(2 * MIN), 2); a.equal(await at(59e3, true), 2); a.equal(await at(2e3, true), 3);
});
t('两个站的记录分开存，不碰历史的键', async () => { const R = rig(), Y = rig('yt'); await R.go(toview(entry(1, SEC))); await Y.go(wl(lock1(1))); a.deepEqual(Object.keys(R.db), ['later']); a.deepEqual(Object.keys(Y.db), ['ylater']); });

t('搬完点撤销：从列表拿走以后又算旧的，按钮回来；再搬还能搬', async () => {
  const R = rig(); await R.go(toview(entry(1, SEC), entry(2, SEC + 1))); const r = await R.w.bring(); a.equal(r.n, 2); R.put(); a.equal((await R.w.back(r.items.map((x) => x.item.id))).old, 2); a.equal((await R.w.sync({})).old, 2); a.equal((await R.w.bring()).n, 2); a.equal((await R.w.back(null)).ok, true); a.equal((await R.w.back(['没这个'])).ok, true);
});

// ---- 挑虫挑出来的 ----
const dated = (r, ms) => ({ ...r, headers: new Headers({ date: new Date(ms).toUTCString() }) });
t('换了 B 站账号：那边攒的旧的不倒进来，之后新加的照样来', async () => {
  const R = rig(); R.res = () => dated(toview(entry(1, SEC - 9e6)), R.t); await R.go(); await R.go();
  R.res = () => dated(toview(...Array.from({ length: 20 }, (_, i) => entry(100 + i, SEC - 8e6 + i))), R.t); const r = await R.go(); a.equal(r.n, 0); a.equal(r.old, 20); a.deepEqual(R.q(), []);
  R.res = () => dated(toview(entry(100, SEC - 8e6), entry(200, Math.floor(R.t / 1000) - 60)), R.t); a.deepEqual((await R.go()).items.map((x) => x.item.id), [bv(200)]);
});
t('隔了好几天才开电脑：这几天手机上加的都来；列表满了放不下的，腾出地方还会来；电脑的钟不准也不影响', async () => {
  const R = rig('bili', { qmax: 3 }), at = (d) => SEC + d * 86400; R.res = () => dated(toview(entry(1, SEC - 9e6)), T0); await R.go(); R.t += 5 * 864e5; const l = () => dated(toview(entry(1, SEC - 9e6), entry(2, at(1)), entry(3, at(2)), entry(4, at(3)), entry(5, at(4))), T0 + 5 * 864e5);
  R.res = l; let r = await R.go(); a.equal(r.n, 3); a.equal(r.left, 1); R.put(); R.t += 9 * 864e5; r = await R.go(); a.deepEqual(r.items.map((x) => x.item.id), [bv(5)]);
});
t('手机上加了又在手机上看完的不排；多 P 只看完一 P 的照排', async () => { const R = rig(); await R.go(toview(entry(1, SEC))); const r = await R.go(toview(entry(1, SEC), entry(2, SEC + 9, { progress: -1 }), entry(3, SEC + 10, { progress: 103 }), entry(4, SEC + 11, { progress: -1, videos: 3 }), entry(5, SEC + 12, { progress: 30 }))); a.deepEqual(r.items.map((x) => x.item.id), [bv(4), bv(5)]); });
t('正看着的视频点了「稍后再看」：不排进来，免得放完又从头放一遍；看过一半、后来才加的照排', async () => {
  for (const site of ['bili']) { const R = rig(site); await R.go(toview(entry(1, SEC))); R.saw(bv(2), (SEC + 400) * 1000, { done: 0, s: 30 }); R.saw(bv(3), (SEC + 100) * 1000, { done: 0, s: 30 }); const r = await R.go(toview(entry(1, SEC), entry(2, SEC + 300), entry(3, SEC + 300))); a.deepEqual(r.items.map((x) => x.item.id), [bv(3)]); a.equal((await R.go()).n, 0); }
});
const big = (ids, more) => ({ status: 200, ok: true, text: async () => `<script>var ytInitialData = ${JSON.stringify({ responseContext: { mainAppWebResponseContext: { datasyncId: 'a||' } }, contents: { twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: { content: { list: [...ids.map((i) => ({ playlistVideoRenderer: { videoId: yv(i), title: { simpleText: 't' + i }, lengthSeconds: '100', navigationEndpoint: { watchEndpoint: { videoId: yv(i), playlistId: 'WL' } } } })), ...(more ? [{ continuationItemRenderer: {} }] : [])] } } }] } } })};</script>` }), seq = (x, n) => Array.from({ length: n }, (_, i) => x + i);
t('YouTube「稍后观看」有 150 个、只看得到前 100：换排序露出来的旧的不搬；真新加的照样来', async () => {
  for (const mix of [seq(51, 100).reverse(), seq(0, 50).flatMap((k) => [1 + k * 2, 101 + k])]) { const R = rig('yt'); await R.go(big(seq(1, 100), true)); a.equal((await R.go(big(mix, true))).n, 0); a.deepEqual(R.q(), []); a.deepEqual((await R.go(big([500, 501, ...mix.slice(0, 98)], true))).items.map((x) => x.item.id), [yv(501), yv(500)]); }
  const R = rig('yt'); await R.go(big(seq(1, 100), true)); R.saw(yv(300), R.t + 39 * MIN, { done: 0 }); a.deepEqual((await R.go(big([301, 300, ...seq(1, 98)], true))).items.map((x) => x.item.id), [yv(301)], '正看着的不排');
});
