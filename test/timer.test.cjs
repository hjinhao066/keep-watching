// 到点停：时间、存储、视频全用假的
const { test } = require('node:test'), assert = require('node:assert/strict'), make = require('../src/timer.js');
const rig = (o = {}) => {
  let t = 1e12; const store = {}, offers = [], timers = [];
  const v = { currentTime: 0, duration: 600, playbackRate: 1, paused: false, ended: false, loop: false, pause() { this.paused = true; }, play() { this.paused = false; return Promise.resolve(); }, ...o };
  const T = make({ write: (x) => { store.lim = x; T.load(x); }, offer: (text, label, fn) => offers.push(text && { text, label, fn }), next: () => { store.next = (store.next || 0) + 1; }, now: () => t, later: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, cancel: () => {} });
  return { T, v, store, offers, timers, pass: (s) => { t += s * 1e3; }, at: () => t };
};

test('没设就什么都不管', () => { const r = rig(); r.pass(9999); r.T.tick(r.v); assert.equal(r.v.paused, false); assert.equal(r.T.ended(r.v), false); assert.equal(r.T.state(), null); });
test('30 分钟：没到不动，到点就停，面板上不再亮，给「再看 10 分钟」', () => {
  const r = rig({ duration: 5400 }); r.T.set(30); r.pass(1799); r.T.tick(r.v); assert.equal(r.v.paused, false); assert.equal(r.T.state().left, 1);
  r.pass(1.2); r.T.tick(r.v); assert.equal(r.v.paused, true); assert.equal(r.T.state(), null); assert.match(r.offers.at(-1).text, /到点/);
  r.offers.at(-1).fn(); assert.equal(r.v.paused, false); assert.equal(Math.round(r.T.state().left), 600);
});
test('到点时这个只剩一分多钟：放完再停，不硬切', () => {
  const r = rig({ currentTime: 520 }); r.T.set(30); r.pass(1800.5); r.T.tick(r.v); assert.equal(r.v.paused, false); assert.equal(r.T.state().one, true);
  r.v.currentTime = 598.6; r.T.tick(r.v); assert.equal(r.timers.length, 1); assert.ok(r.timers[0].ms > 900 && r.timers[0].ms < 1400); r.v.currentTime = 599.85; r.timers[0].fn(); assert.equal(r.v.paused, true); assert.equal(r.T.state(), null);
});
test('2 倍速：剩 200 秒的片子实际只要 100 秒，也算放得完', () => { const r = rig({ currentTime: 400, playbackRate: 2 }); r.T.set(30); r.pass(1801); r.T.tick(r.v); assert.equal(r.v.paused, false); });
test('放完这个就停：结尾前一瞬间按暂停，网站自己的连播就没机会抢', () => {
  const r = rig({ currentTime: 100 }); r.T.set('one'); r.T.tick(r.v); assert.equal(r.timers.length, 0);
  r.v.currentTime = 598.9; r.T.tick(r.v); r.T.tick(r.v); assert.equal(r.timers.length, 1, '只排一次'); r.v.currentTime = 599.9; r.timers[0].fn(); assert.equal(r.v.paused, true);
  assert.match(r.offers.at(-1).text, /停/); r.offers.at(-1).fn(); assert.equal(r.store.next, 1, '按钮是接着放下一个');
});
test('没拦在前面、已经放完了：退回一点停住，不接下一个', () => { const r = rig({ currentTime: 600, ended: true }); r.T.set('one'); assert.equal(r.T.ended(r.v), true); assert.ok(r.v.currentTime < 600); assert.equal(r.v.paused, true); assert.equal(r.T.state(), null); r.T.played(); assert.equal(r.T.ended(r.v), false, '只管一次'); });
test('快到结尾时又往回拖：先不停，等真到结尾', () => { const r = rig({ currentTime: 598.8 }); r.T.set('one'); r.T.tick(r.v); r.v.currentTime = 50; r.timers[0].fn(); assert.equal(r.v.paused, false); assert.ok(r.T.state().one); r.v.currentTime = 598.8; r.T.tick(r.v); assert.equal(r.timers.length, 2); });
test('到点时没在放，过了一阵才点开：是自己要看，不拦', () => { const r = rig(); r.T.set(30); r.pass(1800 + 600); r.T.tick(r.v); assert.equal(r.v.paused, false); assert.equal(r.T.state(), null); r.T.tick(r.v); assert.equal(r.v.paused, false); });
test('到点那一刻正暂停着：不弹提示，不动它', () => { const r = rig({ paused: true }); r.T.set(30); r.pass(1801); r.T.tick(r.v); assert.equal(r.offers.filter(Boolean).length, 0); });
test('关了浏览器第二天再开：旧的「放完这个」不算数', () => { const r = rig(); r.T.load({ one: 1, set: r.at() - 13 * 36e5 }); assert.equal(r.T.state(), null); assert.equal(r.T.ended(r.v), false); });
test('存的东西坏了：当没设', () => { for (const x of [null, 1, 'x', {}, { at: 'x', set: 1 }, { at: NaN, set: 1 }, { at: 9e15, set: 1e12 }]) { const r = rig(); r.T.load(x); assert.equal(r.T.state(), null, JSON.stringify(x)); } });
test('取消', () => { const r = rig(); r.T.set(60); assert.ok(r.T.state()); r.T.set(null); assert.equal(r.T.state(), null); r.pass(9999); r.T.tick(r.v); assert.equal(r.v.paused, false); });
test('直播没有结尾：到点就停', () => { const r = rig({ duration: Infinity }); r.T.set(30); r.pass(1801); r.T.tick(r.v); assert.equal(r.v.paused, true); });
test('停下后自己按了播放：提示收起来', () => { const r = rig({ duration: 5400 }); r.T.set(30); r.pass(1801); r.T.tick(r.v); r.v.paused = false; r.T.played(); assert.equal(r.offers.at(-1), null); r.offers.length = 0; r.T.played(); assert.equal(r.offers.length, 0, '不是我们的提示不去动'); });
test('按了暂停还是刚好放到头：迟到的「放完了」也不接下一个；自己再点播放、又放完一遍才接', () => {
  const r = rig({ currentTime: 598.8 }); r.T.set('one'); r.T.tick(r.v); r.v.currentTime = 599.85; r.timers[0].fn(); assert.equal(r.v.paused, true); const n = r.offers.length;
  r.v.currentTime = 600; assert.equal(r.T.ended(r.v), true); assert.ok(r.v.currentTime < 600, '退回一点，网站的连播也停'); assert.equal(r.offers.length, n, '提示不重复'); assert.equal(r.store.next || 0, 0);
  r.T.played(); r.v.currentTime = 600; assert.equal(r.T.ended(r.v), false);
});

// 几个标签页共用一份存储，各有各的编号
const pages = (n = 2, o = {}) => {
  let t = 1e12; const all = [], open = (id = all.length + 1, z = {}) => { const p = { offers: [], timers: [], nexts: 0, v: { currentTime: 0, duration: 5400, playbackRate: 1, paused: false, pause() { this.paused = true; }, play() { this.paused = false; return Promise.resolve(); }, ...o, ...z } }; p.T = make({ me: () => id, write: (x) => { S.lim = x; for (const q of all) q.T.load(x); }, offer: (text, label, fn) => p.offers.push(text && { text, label, fn }), next: () => { p.nexts++; }, now: () => t, later: (fn, ms) => { p.timers.push({ fn, ms }); return p.timers.length; }, cancel: () => {} }); if (S.lim) p.T.load(S.lim); all.push(p); return p; }, S = { lim: null };
  for (let i = 0; i < n; i++) open(); return { all, S, open, pass: (s) => { t += s * 1e3; } };
};
test('两个标签页都在放：到点两个都停；停过之后才新开的不拦；点「再看 10 分钟」只有这一页接着放', () => {
  const g = pages(), [a, b] = g.all; a.T.set(30); g.pass(1799); for (const p of g.all) p.T.tick(p.v, 'x'); g.pass(1.3); a.T.tick(a.v, 'x'); b.T.tick(b.v, 'x'); assert.ok(a.v.paused && b.v.paused); g.pass(20); const c = g.open(); c.T.tick(c.v, 'y'); assert.equal(c.v.paused, false); assert.equal(c.T.state(), null);
  a.offers.at(-1).fn(); a.T.tick(a.v, 'x'); assert.equal(a.v.paused, false); assert.equal(b.v.paused, true); assert.equal(Math.round(c.T.state().left), 600);
});
test('「放完这个」只管点它的那一页：别的页先放完照样接，关了再开别的也不拦', () => {
  const g = pages(), [a, b] = g.all; a.T.tick(a.v, 'x'); b.T.tick(b.v, 'y'); a.T.set('one'); assert.equal(b.T.state(), null, '别的视频页上不亮'); b.v.currentTime = 5399; b.T.tick(b.v, 'y'); assert.equal(b.timers.length, 0); assert.equal(b.T.ended(b.v), false); assert.ok(a.T.state().one); a.v.currentTime = 5400; assert.equal(a.T.ended(a.v), true); assert.equal(g.S.lim, null);
});
test('在首页点「放完这个」：正在放的那页认领，首页一直亮着、能取消', () => { const g = pages(3), [home, a, b] = g.all; home.T.set('one'); a.T.tick(a.v, 'x'); assert.equal(g.S.lim.pg, 2); b.v.currentTime = 5399; b.T.tick(b.v, 'y'); assert.equal(b.timers.length, 0); assert.ok(home.T.state().one); home.T.set(null); assert.equal(a.T.state(), null); });
test('到点时正在放广告或卡住：过了一分半回来照样停；自己早就按了暂停的不拦', () => {
  const g = pages(1), [a] = g.all; a.T.set(30); g.pass(1790); a.T.tick(a.v, 'x'); g.pass(150); a.T.tick(a.v, 'x'); assert.equal(a.v.paused, true);
  const h = pages(1), [b] = h.all; b.T.set(30); h.pass(1700); b.T.tick(b.v, 'x'); b.v.paused = true; b.T.paused(); h.pass(300); b.v.paused = false; b.T.tick(b.v, 'x'); assert.equal(b.v.paused, false);
});
test('到点后等这个放完，中途换了下一个：到此为止，不会整个新的又放一遍', () => { const g = pages(1, { duration: 600 }), [a] = g.all; a.T.set(30); g.pass(1799); a.v.currentTime = 520; a.T.tick(a.v, 'x'); g.pass(2); a.T.tick(a.v, 'x'); assert.equal(a.v.paused, false); g.pass(30); a.v.currentTime = 1; a.v.duration = 3000; a.T.tick(a.v, 'z'); assert.equal(a.v.paused, true); });
test('换页、换视频：提示收起来', () => { const g = pages(1), [a] = g.all; a.T.set(30); g.pass(1801); a.T.tick(a.v, 'x'); a.T.gone(); assert.equal(a.offers.at(-1), null); });
