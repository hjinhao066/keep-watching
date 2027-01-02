const t = require('node:test'), a = require('node:assert/strict'), C = require('../src/core.js'), Y = require('../src/yt-core.js'), follow = require('../src/follow.js');
const { rank, words, learn, ago, readYT } = follow, H = 36e5, D = 24 * H, NOW = Date.parse('2026-12-29T12:00:00Z');
const bv = (n) => 'BV1' + String(n).padStart(9, '0'), yv = (n) => 'yt' + String(n).padStart(9, '0'), ids = (xs) => xs.map((x) => x.id);

// ---- 假的存储、网络、时钟 ----
const store = (init = {}) => { const m = structuredClone(init); return { m, get: async (k) => structuredClone(k == null ? m : Object.fromEntries([k].flat().filter((x) => x in m).map((x) => [x, m[x]]))), set: async (o) => { Object.assign(m, structuredClone(o)); }, remove: async (k) => { for (const x of [k].flat()) delete m[x]; } }; };
const res = (body, status = 200) => ({ ok: status < 400, status, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });
const av = (n, o = {}) => ({ type: 'DYNAMIC_TYPE_AV', modules: { module_author: { mid: 1, name: o.u ?? 'UP' + n, pub_ts: o.ts ?? String(Math.floor((NOW - (o.h ?? n) * H) / 1000)) }, module_dynamic: { major: { archive: { bvid: bv(n), aid: '1', cover: 'http://i0.hdslb.com/bfs/x.jpg', title: o.t ?? `片子${n}`, duration_text: o.d ?? '10:00', badge: { text: o.b ?? '投稿视频' } } } } } });
const feed = (items, more = false, offset = '') => ({ code: 0, data: { has_more: more, offset, items } });
const past = (n, o = {}) => ({ title: o.t ?? '旧片', history: { bvid: bv(n) }, author_name: o.u ?? '旧UP', view_at: Math.floor((NOW - (o.h ?? 30) * H) / 1000), progress: o.p ?? 300, duration: o.d ?? 600, tag_name: o.tag ?? '' });
const hist = (list, cursor = { max: 0, view_at: 0 }) => ({ code: 0, data: { cursor, list } });
const rig = ({ site = 'bili', L = store(), on = {}, clock = { t: NOW } } = {}) => {
  const log = [], yt = site === 'yt', r = { L, log, clock, on };
  const fetch = async (url, opt = {}) => { log.push({ url, opt }); const k = /feed\/all/.test(url) ? 'feed' : /history\/cursor/.test(url) ? 'hist' : /feed\/subscriptions/.test(url) ? 'sub' : 'other', f = on[k] ?? (k === 'hist' ? hist([]) : feed([])), v = typeof f === 'function' ? await f(url, log.length) : f; if (v instanceof Error) throw v; return v.text ? v : res(v); };
  r.make = () => follow({ site, C: yt ? Y : C, L, hk: yt ? 'yh:' : 'h:', qk: yt ? 'yq' : 'q', fetch, now: () => clock.t, gap: 0 });
  r.n = (k) => log.filter((x) => x.url.includes(k)).length; return Object.assign(r, r.make());
};
const seen = (id, o = {}) => ({ id, t: o.t ?? '', c: '', d: o.d ?? 600, u: o.u ?? '', s: o.s ?? 300, pd: o.pd ?? 600, at: NOW - (o.h ?? 24) * H, done: o.done ?? 0, ...(o.x ? { x: 1 } : {}) });
const it = (n, o = {}) => ({ id: bv(n), t: o.t ?? `片子${n}`, c: '', d: o.d ?? 600, u: o.u ?? 'UP' + n, pub: NOW - (o.h ?? 5) * H });
const sig = (recs, hid = {}) => ({ ...learn(recs, NOW), hid: new Map(Object.entries(hid)) });

// ---- 打分 ----
t('没有观看数据：按时间排，不编理由', () => {
  const r = rank([it(1, { h: 9 }), it(2, { h: 1 }), it(3, { h: 40 }), it(4, { h: 3 })], sig([]), NOW); a.deepEqual(ids(r), [2, 4, 1, 3].map(bv)); a.ok(r.every((x) => x.why === ''));
  a.deepEqual(ids(rank([it(1, { h: 9 }), it(2, { h: 1 })], {}, NOW)), [2, 1].map(bv)); a.deepEqual(rank([], sig([]), NOW), []);
});
t('常看的 UP 旧一天也排在不认识的新片前面；只点开过一次的不算常看', () => {
  const s = sig([seen(bv(90), { u: '老张', t: '甲' }), seen(bv(91), { u: '老张', t: '乙' }), seen(bv(92), { u: '小李', t: '丙', s: 100 })]);
  const r = rank([it(1, { u: '路人', h: 1 }), it(2, { u: '老张', h: 26 }), it(3, { u: '小李', h: 26 })], s, NOW); a.equal(r[0].id, bv(2)); a.equal(r[0].why, '常看'); a.equal(r.find((x) => x.u === '小李').why, '看过 TA 的'); a.equal(r.find((x) => x.u === '路人').why, '');
});
t('UP 不认识、题材像的往前排，理由写得出是哪个词', () => {
  const s = sig([seen(bv(90), { u: 'A', t: '机械键盘怎么选' }), seen(bv(91), { u: 'B', t: '五百元机械键盘横评' }), seen(bv(92), { u: 'C', t: '番茄炒蛋' })]);
  const r = rank([it(1, { u: 'X', t: '新疆自驾第三天', h: 2 }), it(2, { u: 'Y', t: '自己焊一把机械键盘', h: 8 }), it(3, { u: 'Z', t: '番茄的一百种吃法', h: 8 })], s, NOW);
  a.equal(r[0].id, bv(2)); a.equal(r[0].why, '常看「机械键盘」'); a.equal(r.find((x) => x.u === 'Z').why, '', '只看过一次的题材不说常看');
  a.equal(rank([it(1, { t: 'My New Keyboards Setup' })], sig([seen(bv(8), { t: 'Keyboard sounds' }), seen(bv(9), { t: 'best KEYBOARD' })]), NOW)[0].why, '常看「Keyboards」');
});
t('理由里的词不能是切坏的半截', () => {
  const s = sig([seen(bv(90), { t: '机器学习入门' }), seen(bv(91), { t: '机器学习实战' })]);
  a.equal(rank([it(1, { t: '仪器学校参观' })], s, NOW)[0].why, ''); a.equal(rank([it(1, { t: '机器学会做饭' })], s, NOW)[0].why, ''); a.match(rank([it(1, { t: '机器学习是什么' })], s, NOW)[0].why, /机器学习/);
});
t('点开就走只是轻微扣分：同样新的排后面，新一天以上就压不住', () => {
  const s = sig([seen(bv(90), { u: '标题党', t: '甲', s: 4 })]); a.deepEqual(ids(rank([it(1, { u: '标题党', h: 5 }), it(2, { u: '路人', h: 5 })], s, NOW)), [2, 1].map(bv));
  a.deepEqual(ids(rank([it(1, { u: '标题党', h: 1 }), it(2, { u: '路人', h: 60 })], s, NOW)), [1, 2].map(bv));
  const mix = sig([seen(bv(90), { u: '老张', t: '甲' }), seen(bv(91), { u: '老张', t: '乙', s: 4 })]); a.equal(rank([it(1, { u: '路人', h: 5 }), it(2, { u: '老张', h: 5 })], mix, NOW)[0].u, '老张', '看进去一次、点开就走一次，还是比不认识的强');
  const many = sig(Array.from({ length: 40 }, (_, i) => seen(bv(90 + i), { u: '标题党', t: '震惊' + i, s: 4 }))); a.equal(rank([it(1, { u: '标题党', h: 1 }), it(2, { u: '路人', h: 70 })], many, NOW)[0].id, bv(1), '点开就走再多次也不等于拉黑');
});
t('没放成的、没加载出来的不算点开就走；看到三成的短片算看进去', () => {
  const f = (o) => learn([{ ...seen(bv(1), { u: 'A', t: '甲' }), ...o }], NOW).up.get('A'); a.equal(f({ s: 0, pd: 0 }), undefined); a.equal(f({ s: 0, x: 1 }), undefined); a.equal(f({ s: 30, pd: 600 }), undefined, '看了半分钟说明不了什么');
  a.equal(f({ s: 20, pd: 50 }).n, 1); a.equal(f({ s: 0, done: 1 }).n, 1); a.equal(f({ s: 5, pd: 600, p: 3, n: 5 }).n, 1, '看到第 3 P 了'); a.ok(f({ s: 5, pd: 600 }).w < 0);
});
t('同一个 UP 最多两条，认不出 UP 的不算同一个；最多 20 条', () => {
  const s = sig([seen(bv(90), { u: '老张' }), seen(bv(91), { u: '老张' })]), r = rank([1, 2, 3, 4].map((n) => it(n, { u: '老张', h: n })).concat(it(5, { u: '路人', h: 60 }), [6, 7, 8].map((n) => it(n, { u: '', h: 50 }))), s, NOW);
  a.equal(r.filter((x) => x.u === '老张').length, 2); a.deepEqual(ids(r).slice(0, 2), [1, 2].map(bv)); a.equal(r.filter((x) => !x.u).length, 3); a.equal(rank(Array.from({ length: 50 }, (_, i) => it(i + 1)), sig([]), NOW).length, 20);
});
t('划掉过几次的 UP 往后排，不是拉黑', () => {
  const xs = [it(1, { u: '烦人', h: 1 }), it(2, { u: '路人', h: 20 })]; a.equal(rank(xs, sig([]), NOW)[0].u, '烦人'); const r = rank(xs, sig([], { 烦人: 3 }), NOW); a.deepEqual(r.map((x) => x.u), ['路人', '烦人']);
});
t('习惯看的时长：看过够多次才算数', () => {
  const s = sig([1, 2, 3, 4].map((n) => seen(bv(80 + n), { u: 'U' + n, t: '甲乙'[n % 2], d: 300, pd: 300 }))); a.equal(rank([it(1, { d: 5400 }), it(2, { d: 320 })], s, NOW)[0].id, bv(2));
});
t('怪名字、怪数据不崩', () => {
  const s = sig([null, 5, {}, { id: bv(1) }, seen(bv(2), { u: '__proto__', t: 'constructor toString' }), seen(bv(3), { u: 'constructor', t: null })]);
  const r = rank([it(1, { u: '__proto__', t: 'constructor' }), it(2, { u: 'toString', t: '😀😀' }), { id: bv(3), t: undefined, u: undefined, pub: 0, d: NaN }, { ...it(4), pub: NOW + 9 * D }], s, NOW); a.equal(r.length, 4); a.ok(r.every((x) => typeof x.why === 'string')); a.equal(r.find((x) => x.u === 'toString').why, '');
});
t('很久以前看过两次，不能说成常看', () => {
  const s = sig([seen(bv(90), { u: '老张', t: '机械键盘入门', h: 24 * 200 }), seen(bv(91), { u: '老张', t: '机械键盘进阶', h: 24 * 210 })]); a.deepEqual(rank([it(1, { u: '老张' }), it(2, { t: '机械键盘横评' })], s, NOW).map((x) => x.why).sort(), ['', '看过 TA 的']);
});
t('这批新片里到处都有的词分不出高下，少见的词更算数', () => {
  const s = sig([seen(bv(90), { t: '游戏' }), seen(bv(91), { t: '键盘' })]), r = rank([it(1, { t: '游戏一', h: 4 }), it(2, { t: '键盘', h: 6 }), ...[3, 4, 5, 6, 7, 8].map((n) => it(n, { t: '游戏' + n, h: 30 }))], s, NOW); a.equal(r[0].id, bv(2));
});
t('B 站的分区名帮着排序，但不拿来当理由', () => {
  const s = sig([1, 2, 3].map((n) => ({ ...seen(bv(90 + n), { t: '甲' + n }), tag: '天文' }))), r = rank([it(1, { t: '煮面' }), it(2, { t: '天文观测一夜' })], s, NOW); a.deepEqual(r.map((x) => [x.id, x.why]), [[bv(2), ''], [bv(1), '']]);
});
t('标题拆词', () => {
  const w = (x) => words(x).map((y) => y.w); a.deepEqual(w('RTX5090 显卡'), ['rtx', '5090', '显卡']); a.deepEqual(w('我的键盘'), ['键盘']); a.deepEqual(w('2026 第3集 100元 the how'), []); a.deepEqual(w(''), []); a.deepEqual(w(null), []); a.ok(w('黑神话悟空').includes('悟空'));
});

// ---- B 站 ----
t('B 站：翻页、三天以内、时间是字符串、去掉充电付费和预告、去重', async () => {
  const p1 = [av(1, { h: 1 }), av(2, { b: '充电专属' }), av(3, { b: '付费' }), av(4, { b: '直播预告' }), av(5, { b: '合作' }), { type: 'DYNAMIC_TYPE_DRAW', modules: {} }, { ...av(6), basic: { is_only_fans: true } }], p2 = [av(1, { h: 1 }), av(7, { h: 50 }), av(8, { h: 80 })];
  const r = rig({ on: { feed: (u) => (/page=1\b/.test(u) ? feed(p1, true, 'abc==') : feed(p2, true, 'z')) } }), o = await r.list();
  a.deepEqual([o.ok, o.login], [true, true]); a.deepEqual(ids(o.items), [1, 5, 7].map(bv)); a.equal(r.n('feed/all'), 2, '翻到三天前就停'); a.match(r.log[1].url, /page=2\b/); a.match(r.log[1].url, /offset=abc%3D%3D/);
  const x = o.items[0]; a.deepEqual(Object.keys(x).sort(), ['c', 'd', 'id', 'pub', 't', 'u', 'why']); a.deepEqual([x.d, x.pub, x.c, x.u], [600, NOW - H, 'https://i0.hdslb.com/bfs/x.jpg', 'UP1']);
  for (const l of r.log) { a.equal(l.opt.credentials, 'include'); a.ok(!l.opt.method && !l.opt.body, '只读'); a.match(l.url, /^https:\/\/api\.bilibili\.com\/x\/(polymer\/web-dynamic\/v1\/feed\/all|web-interface\/history\/cursor)\?/); }
});
t('B 站：最多翻 5 页；没有下一页的记号就停', async () => {
  let n = 0; const r = rig({ on: { feed: () => feed([av(++n, { h: 1 })], true, 'o' + n) } }); await r.list(); a.equal(r.n('feed/all'), 5);
  const q = rig({ on: { feed: feed([av(1)], true, '') } }); await q.list(); a.equal(q.n('feed/all'), 1);
  const z = rig({ on: { feed: feed([av(1, { h: 1 })], true, 'k') } }); await z.list(); a.equal(z.n('feed/all'), 2, '记号不动就别再翻');
});
t('看过的、在列表里的、划掉的不出现；B 站自己记的「看过」（手机上看的）也算', async () => {
  const L = store({ 'h:x': null, ['h:' + bv(1)]: seen(bv(1)), q: [{ id: bv(2) }, null] }), r = rig({ L, on: { feed: feed([1, 2, 3, 4, 5].map((n) => av(n))), hist: hist([past(3, { h: 1 })]) } });
  a.deepEqual(ids((await r.list()).items), [4, 5].map(bv)); a.deepEqual(await r.hide(bv(4)), { ok: 1 }); a.deepEqual(ids((await r.list()).items), [bv(5)]); a.deepEqual(ids((await r.make().list()).items), [bv(5)], '后台重启过也记得'); await r.unhide(bv(4)); a.deepEqual(ids((await r.list()).items), [4, 5].map(bv));
});
t('观看记录：排得进来、一天取一次、最多 8 页、不存标题', async () => {
  let n = 0; const list = () => [past(100 + ++n, { u: '老张', t: '显微镜下的蚂蚁', p: -1, tag: '自然' })], r = rig({ on: { feed: feed([av(1, { h: 1 }), av(2, { u: '老张', h: 20 })]), hist: () => hist(list(), { max: n, view_at: 1000 - n, business: 'archive' }) } });
  const o = await r.list(); a.equal(o.items[0].u, '老张'); a.equal(o.items[0].why, '常看'); a.equal(r.n('history/cursor'), 8); a.match(r.log.at(-1).url, /max=7&view_at=993\b/); a.ok(!JSON.stringify(r.L.m).includes('显微镜下的蚂蚁'));
  r.clock.t += 20 * H; await r.make().list(); a.equal(r.n('history/cursor'), 8); r.clock.t += 5 * H; await r.list(); a.equal(r.n('history/cursor'), 16);
});
t('观看记录的翻页记号不动：不死循环', async () => { const r = rig({ on: { feed: feed([av(1)]), hist: hist([past(9)], { max: 5, view_at: 5 }) } }); await r.list(); a.ok(r.n('history/cursor') <= 2); });
t('两边都有的以插件自己记的为准', async () => {
  const L = store({ ['h:' + bv(50)]: seen(bv(50), { u: '老张', t: '甲', s: 3 }) }), r = rig({ L, on: { feed: feed([av(1, { u: '老张', h: 1 }), av(2, { h: 1 })]), hist: hist([past(50, { u: '老张', p: 500 })]) } }); const o = await r.list(); a.equal(o.items.find((x) => x.u === '老张').why, ''); a.equal(o.items[0].id, bv(2));
});
t('缓存：10 分钟；force 60 秒；后台重启后照样算；两处同时来只取一次；时钟往回拨会重取', async () => {
  const r = rig({ on: { feed: feed([av(1)]) } }); await Promise.all([r.list(), r.list({ force: true }), r.list()]); a.equal(r.n('feed/all'), 1); const go = async (ms, o, n) => { r.clock.t += ms; const x = await r.make().list(o); a.equal(x.items.length, 1); a.equal(r.n('feed/all'), n); };
  await go(59e3, { force: true }, 1); await go(2e3, {}, 1); await go(0, { force: true }, 2); await go(9 * 6e4, undefined, 2); await go(61e3, {}, 3); await go(-5 * H, {}, 4);
});
for (const [name, bad] of [['412', res('<html>', 412)], ['-412', { code: -412 }], ['-352', { code: -352 }], ['-799', { code: -799 }]]) t(`限流 ${name}：给旧的，歇 10 分钟，重启、force 都不破例`, async () => {
  const r = rig({ on: { feed: feed([av(1)]) } }); await r.list(); r.on.feed = bad; r.clock.t += 11 * 6e4; const o = await r.list(); a.deepEqual([o.ok, o.login, ids(o.items)], [true, true, [bv(1)]]); const n = r.log.length;
  r.clock.t += 9 * 6e4; await r.make().list({ force: true }); a.equal(r.log.length, n); r.clock.t += 2 * 6e4; r.on.feed = feed([av(2)]); a.deepEqual(ids((await r.make().list()).items), [bv(2)]);
});
t('第一次就被限流：不成功也不报错，观看记录也不去问', async () => { const r = rig({ on: { feed: { code: -352 } } }), o = await r.list(); a.deepEqual([o.ok, o.login, o.items], [false, true, []]); a.equal(r.n('history'), 0); });
t('观看记录被限流：名单照给，十分钟内不再问', async () => {
  const r = rig({ on: { feed: feed([av(1)]), hist: { code: -799 } } }); const o = await r.list(); a.equal(o.items.length, 1); r.clock.t += 2 * 6e4; await r.list({ force: true }); a.equal(r.log.length, 2);
});
t('翻到一半被限流：前面的留下，后面用旧的补', async () => {
  const r = rig({ on: { feed: feed([av(1, { h: 1 }), av(2, { h: 30 })]) } }); await r.list(); r.clock.t += 11 * 6e4; r.on.feed = (u) => (/page=1\b/.test(u) ? feed([av(3, { h: 0 })], true, 'k') : { code: -412 }); a.deepEqual(ids((await r.list()).items), [3, 1, 2].map(bv));
});
t('头一回取就断在第二页：有几条给几条', async () => { const r = rig({ on: { feed: (u) => (/page=1\b/.test(u) ? feed([av(1)], true, 'k') : new TypeError('x')) } }), o = await r.list(); a.deepEqual([o.ok, ids(o.items)], [true, [bv(1)]]); });
t('取到一半后台被停掉：重新叫醒不会马上再来一遍，半分钟后可以', async () => {
  const r = rig({ on: { feed: () => new Promise(() => {}) } }); r.list(); await new Promise((f) => setTimeout(f, 20)); a.equal(r.log.length, 1); r.on.feed = feed([av(1)]); const b = r.make(); a.equal((await b.list()).ok, false); a.equal(r.log.length, 1); r.clock.t += 31e3; a.equal((await b.list()).items.length, 1);
});
t('没登录：说没登录，不给上一个账号的旧名单，登录后很快能取到', async () => {
  const r = rig({ on: { feed: feed([av(1)]), hist: hist([past(9)]) } }); await r.list(); r.clock.t += 11 * 6e4; r.on.feed = { code: -101 }; const o = await r.list(); a.deepEqual([o.ok, o.login, o.items], [false, false, []]); a.deepEqual((await r.make().list()).login, false); a.ok(!('follow:bili:taste' in r.L.m), '上一个账号的口味也清掉');
  r.clock.t += 15e3; r.on.feed = feed([av(2)]); const p = await r.list(); a.deepEqual([p.ok, p.login, ids(p.items)], [true, true, [bv(2)]]);
});
t('断网、不是 JSON、字段缺、空列表：安静', async () => {
  for (const bad of [new TypeError('Failed to fetch'), res('<!doctype html>'), res('', 502), res('null'), { code: 0 }, { code: 0, data: { items: 'x' } }, { code: -400 }]) { const r = rig({ on: { feed: bad } }), o = await r.list(); a.deepEqual([o.ok, o.items], [false, []], JSON.stringify(bad)); }
  const half = [null, 5, {}, { type: 'DYNAMIC_TYPE_AV' }, { type: 'DYNAMIC_TYPE_AV', modules: { module_author: null, module_dynamic: { major: null } } }, { type: 'DYNAMIC_TYPE_AV', modules: { module_dynamic: { major: { archive: { bvid: bv(7), title: '只有标题' } } } } }, { type: 'DYNAMIC_TYPE_AV', modules: { module_dynamic: { major: { archive: { bvid: 'evil"><' } } } } }];
  const r = rig({ on: { feed: feed(half), hist: { code: 0, data: { list: [null, {}, { history: {} }, { history: { bvid: bv(8) }, title: null }] } } } }), o = await r.list(); a.deepEqual(o.items, [{ id: bv(7), t: '只有标题', c: '', d: 0, u: '', pub: 0, why: '' }]);
  const e = await rig({ on: { feed: feed([]) } }).list(); a.deepEqual([e.ok, e.items], [true, []]);
});
t('断网后十几秒就能再试', async () => { const r = rig({ on: { feed: new TypeError('x') } }); await r.list(); await r.list(); a.equal(r.log.length, 1); r.clock.t += 11e3; r.on.feed = feed([av(1)]); a.equal((await r.list()).items.length, 1); });
t('存储里是旧格式、存不进去、读不出来：不崩', async () => {
  for (const junk of [5, 'x', [], { items: 'x', at: 'y', next: {} }, { items: [null, { id: 1 }], at: NOW, up: 3 }]) { const r = rig({ L: store({ 'follow:bili': junk, 'follow:bili:taste': junk, 'follow:bili:hid': junk, q: junk, ['h:' + bv(3)]: 5 }), on: { feed: feed([av(1)]) } }); r.clock.t += 11 * 6e4; a.deepEqual(ids((await r.list()).items), [bv(1)], JSON.stringify(junk)); a.deepEqual(await r.hide(bv(1)), { ok: 1 }); }
  const L = store(); L.set = async () => { throw Error('QUOTA'); }; const r = rig({ L, on: { feed: feed([av(1)]) } }); a.equal((await r.list()).ok, false); a.ok((await r.hide(bv(1))).error); a.equal(r.log.length, 0, '存不了就记不住取过没有，干脆不取，免得越取越勤');
  const M = store(); M.get = async () => { throw Error('坏了'); }; const o = await rig({ L: M }).list(); a.deepEqual([o.ok, o.items], [false, []]);
});
t('划掉：同时划两条都记住；划三次的 UP 往后；不认识的编号不收；三个月后忘掉', async () => {
  const r = rig({ on: { feed: feed([av(1, { u: '烦人', h: 1 }), av(2, { u: '烦人', h: 1 }), av(3, { u: '烦人', h: 1 }), av(4, { u: '烦人', h: 1 }), av(5, { h: 20 })]) } }); await r.list(); await Promise.all([r.hide(bv(1)), r.hide(bv(2)), r.hide(bv(3)), r.hide(bv(3))]); a.deepEqual(ids((await r.list()).items), [5, 4].map(bv));
  for (const x of ['', null, '__proto__', 'BV1', yv(1)]) a.ok((await r.hide(x)).error); r.clock.t += 95 * D; await r.hide(bv(8)); a.deepEqual(Object.keys(r.L.m['follow:bili:hid']), [bv(8)]);
});
t('只写自己的键，不碰列表和「看过」', async () => {
  const L = store({ q: [{ id: bv(2) }], ['h:' + bv(3)]: seen(bv(3)) }), r = rig({ L, on: { feed: feed([av(1)]) } }), before = structuredClone(L.m); await r.list(); await r.hide(bv(1)); a.deepEqual(L.m.q, before.q); a.deepEqual(L.m['h:' + bv(3)], before['h:' + bv(3)]); for (const k of Object.keys(L.m)) a.ok(k in before || k.startsWith('follow:bili'), k);
});
t('一千条「看过」加一百条新片，算得快', async () => {
  const m = {}; for (let i = 0; i < 1000; i++) m['h:' + bv(5000 + i)] = seen(bv(5000 + i), { u: 'U' + (i % 200), t: `第${i}期 机械键盘与显微镜下的蚂蚁世界观察记录`, h: i }); const r = rig({ L: store(m), on: { feed: feed(Array.from({ length: 100 }, (_, i) => av(i + 1, { h: i / 2, t: `蚂蚁观察${i}` }))) } }), s = performance.now(); a.equal((await r.list()).items.length, 20); a.ok(performance.now() - s < 1000);
});

// ---- YouTube ----  结构照 12-29 抓的公开页面，内容是编的
const badge = (text, style = 'DEFAULT') => ({ thumbnailBadgeViewModel: { text, badgeStyle: 'THUMBNAIL_OVERLAY_BADGE_STYLE_' + style } }), part = (s, full = s) => ({ text: { content: s }, accessibilityLabel: full });
const lock = (n, o = {}) => ({ richItemRenderer: { content: { lockupViewModel: { contentId: yv(n), contentType: o.type ?? 'LOCKUP_CONTENT_TYPE_VIDEO', contentImage: { thumbnailViewModel: { overlays: [{ thumbnailBottomOverlayViewModel: { badges: [badge(o.d ?? '12:34', o.live ? 'LIVE' : 'DEFAULT')] } }] } }, metadata: { lockupMetadataViewModel: { title: { content: o.t ?? '片子' + n }, metadata: { contentMetadataViewModel: { metadataRows: [...(o.one ? [{ metadataParts: [...(o.u === '' ? [] : [{ text: { content: o.u ?? '频道' + n } }]), { ...part('3.5万', '3.5万次观看'), leadingIcon: {} }, part(o.ago ?? '2小时前')] }] : [{ metadataParts: [part(o.u ?? '频道' + n)] }, { metadataParts: [part('3.5万', '3.5万次观看'), part(o.ago ?? '2小时前')] }]), ...(o.member ? [{ badges: [{ badgeViewModel: { badgeText: '会员专享', badgeStyle: 'BADGE_MEMBERS_ONLY' } }] }] : [])] } } } }, rendererContext: { commandContext: { onTap: { innertubeCommand: { commandMetadata: { webCommandMetadata: { url: (o.path ?? '/watch?v=') + yv(n) } } } } } } } } } });
const page = (items, { login = true } = {}) => `<html><script>ytcfg.set({"LOGGED_IN":${login}});</script><script nonce="x">var ytInitialData = ${JSON.stringify({ contents: { richGridRenderer: { contents: items } } }).replace(/</g, '\\u003c')};</script><script>var ytInitialPlayerResponse = null;</script></html>`;
t('YouTube 登录后的新版：频道、播放量、时间挤在一行，频道照样读得出，每人最多两条才管用', async () => {
  const r = rig({ site: 'yt', on: { sub: res(page([1, 2, 3, 4].map((n) => lock(n, { one: 1, u: n < 4 ? '甲' : '3天前的乙', ago: n + '小时前' })).concat(lock(5, { one: 1, u: '' })))) } }), x = (await r.list()).items; a.equal(x.filter((y) => y.u === '甲').length, 2); a.equal(x.find((y) => y.id === yv(4)).u, '3天前的乙'); a.equal(x.find((y) => y.id === yv(5)).u, ''); a.ok(NOW - x.find((y) => y.id === yv(1)).pub === 36e5);
});
t('理由不说废话：年度、盘点这类到处都有的词不算；两个字的词看进去三次以上才说', () => {
  const s = (...ts) => sig(ts.map((x, i) => seen(bv(50 + i), { t: x, u: 'U' + i }))), why = (x, z) => rank([it(1, { t: x, u: '生人' })], z, NOW)[0].why;
  a.equal(why('年度好片', s('年度总结', '年度人物', '年度歌单', '年度新番')), ''); a.equal(why('春晚彩排', s('春晚红包', '春晚后台')), ''); a.match(why('春晚彩排', s('春晚红包', '春晚后台', '春晚门票')), /春晚/);
});
t('YouTube：频道、时长、发布时间读得出；Shorts、直播、预告、会员专属去掉', async () => {
  const r = rig({ site: 'yt', on: { sub: res(page([lock(1, { t: '标题 </script> "引号"', ago: '3小时前' }), lock(2, { member: true }), lock(3, { d: '直播', live: true }), lock(4, { d: '即将开始', ago: '预定发布时间：2026/12/30 22:30' }), lock(5, { path: '/shorts/', d: '0:30' }), lock(6, { type: 'LOCKUP_CONTENT_TYPE_PLAYLIST' }), lock(7, { ago: '1天前', d: '1:02:30' }), lock(8, { ago: '2周前' })])) } }), o = await r.list();
  a.deepEqual([o.ok, o.login], [true, true]); a.deepEqual(ids(o.items), [1, 7].map(yv)); a.deepEqual(o.items[0], { id: yv(1), t: '标题 </script> "引号"', c: `https://i.ytimg.com/vi/${yv(1)}/mqdefault.jpg`, d: 754, u: '频道1', pub: NOW - 3 * H, why: '' }); a.equal(o.items[1].d, 3750); a.deepEqual(r.log.map((x) => x.url), ['https://www.youtube.com/feed/subscriptions']); a.equal(r.log[0].opt.credentials, 'include');
});
t('YouTube：发布时间的几种写法', () => {
  for (const [s, h] of [['30秒前', 1 / 120], ['5分钟前', 1 / 12], ['5 minutes ago', 1 / 12], ['5m ago', 1 / 12], ['14小时前', 14], ['14 小時前', 14], ['3 時間前', 3], ['2h ago', 2], ['Streamed 8 days ago', 192], ['8d ago', 192], ['直播时间：2天前', 48], ['2 日前', 48], ['3w ago', 504], ['2周前', 336], ['2 週間前', 336], ['1个月前', 720], ['1 か月前', 720], ['2mo ago', 1440], ['1 year ago', 8760], ['17年前', 148920]]) a.equal(ago(s), h * H, s);
  for (const s of ['', null, '1.6K watching', '3.5万次观看', '频道3', 'Scheduled for 12/30/26', 'Hace 2 días', '昨天']) a.equal(ago(s), -1, String(s));
});
t('YouTube：时间写法不认识也留着，时间记 0，按原来的先后排在认得出的旧片前后都不崩', async () => { const r = rig({ site: 'yt', on: { sub: res(page([lock(1, { ago: 'hace 2 horas' }), lock(2, { ago: 'hace 3 horas' })])) } }), o = await r.list(); a.deepEqual(o.items.map((x) => [x.id, x.pub]), [[yv(1), 0], [yv(2), 0]]); });
t('YouTube：用自己的「看过」当信号，不去问 B 站，不混 B 站的记录', async () => {
  const L = store({ ['yh:' + yv(90)]: seen(yv(90), { u: '木工坊', t: '甲' }), ['yh:' + yv(91)]: seen(yv(91), { u: '木工坊', t: '乙' }), ['h:' + bv(1)]: seen(bv(1), { u: '频道1' }), ['h:' + bv(2)]: seen(bv(2), { u: '频道1' }), yq: [{ id: yv(3) }] }), r = rig({ site: 'yt', L, on: { sub: res(page([lock(1), lock(2, { u: '木工坊', ago: '1天前' }), lock(3)])) } }), o = await r.list(); a.deepEqual(o.items.map((x) => [x.id, x.why]), [[yv(2), '常看'], [yv(1), '']]); a.equal(r.log.length, 1);
});
t('YouTube：没登录、改版认不出、429、断网', async () => {
  const no = await rig({ site: 'yt', on: { sub: res(page([], { login: false })) } }).list(); a.deepEqual([no.ok, no.login, no.items], [false, false, []]);
  for (const bad of ['<html>"LOGGED_IN":true</html>', page([]), page([1, 2, 3, 4, 5, 6].map((n) => lock(n, { d: '??' }))), 'var ytInitialData = {"a":;</script>', '']) { const r = rig({ site: 'yt', on: { sub: res(page([lock(1)])) } }); await r.list(); r.clock.t += 31 * 6e4; r.on.sub = res(bad); const o = await r.list(); a.deepEqual([o.ok, o.login, ids(o.items)], [true, true, [yv(1)]], bad.slice(0, 40)); }
  const r = rig({ site: 'yt', on: { sub: res('', 429) } }); a.equal((await r.list()).ok, false); r.clock.t += 9 * 6e4; await r.list({ force: true }); a.equal(r.log.length, 1); r.clock.t += 2 * 6e4; r.on.sub = new TypeError('x'); a.equal((await r.list()).ok, false); a.equal(r.log.length, 2);
});
t('YouTube：缓存 30 分钟，force 60 秒', async () => { const r = rig({ site: 'yt', on: { sub: res(page([lock(1)])) } }); await r.list(); r.clock.t += 29 * 6e4; await r.make().list(); a.equal(r.log.length, 1); await r.list({ force: true }); a.equal(r.log.length, 2); r.clock.t += 30 * 6e4 + 1; await r.list(); a.equal(r.log.length, 3); });
t('像后台那样用 importScripts 装进去，能用', async () => {
  const vm = require('node:vm'), fs = require('node:fs'), g = vm.createContext({ URL, AbortSignal, setTimeout, Intl, fetch: async () => res(page([lock(1)])) }); for (const f of ['core', 'yt-core', 'follow']) vm.runInContext(fs.readFileSync(`${__dirname}/../src/${f}.js`, 'utf8'), g);
  g.L = store(); const o = await vm.runInContext(`BQ.follow({ site: 'yt', C: BQ.yt, L, hk: 'yh:', qk: 'yq' }).list()`, g); a.equal(o.items[0].id, yv(1), '不传 fetch、now 也能跑');
});
