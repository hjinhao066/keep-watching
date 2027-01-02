// 没看完就还排着：挂记号、摘记号、放回哪儿（core.js 的 rest、hold、loose、halves）
const { test } = require('node:test'), A = require('node:assert/strict'), C = require('../src/core.js'), YT = require('../src/yt-core.js');
const now = Date.now(), Q = (...ids) => ids.map((id) => ({ id, t: id })), ids = (q) => q.map((x) => x.id).join(''), H = (s, o = {}) => ({ s, pd: 600, p: 1, n: 1, at: now, done: 0, ...o }), all = () => true;

test('挂上记号：还在列表里、不算排着的；重复挂、没这条都不动', () => {
  const q = Q('a', 'b', 'c'), h = C.hold(q, 'b', 7, now); A.equal(ids(h), 'abc'); A.equal(ids(C.rest(h)), 'ac'); A.deepEqual(h[1].on, { 7: now }); A.equal(q[1].on, undefined, '不改原来那份');
  A.equal(C.hold(h, 'b', 7, now + 5), h); A.equal(C.hold(q, 'z', 7, now), q); A.equal(YT.hold, C.hold);
});
test('走开了：看了一截的回最前面，没看几眼的留在原处，看完的拿掉，都不留记号', () => {
  const q = C.hold(Q('a', 'b', 'c'), 'b', 7, now - 9e4), go = (h) => C.loose(q, all, h && { b: h });
  A.equal(ids(go(H(60))), 'bac'); A.equal(ids(go(H(5))), 'abc'); A.equal(ids(go()), 'abc'); A.equal(ids(go(H(600, { done: 1 }))), 'ac'); A.ok(go(H(60)).every((x) => !x.on));
  A.equal(ids(go(H(60, { hid: 1 }))), 'bac', '以前划掉过、这回又从列表里放起来看了一截');
});
test('只认这一回的：以前看过一截、以前看完过，这回点开就走，留在原处', () => {
  const q = C.hold(Q('a', 'b', 'c'), 'b', 7, now); A.equal(ids(C.loose(q, all, { b: H(60, { at: now - 1000 }) })), 'abc'); A.equal(ids(C.loose(q, all, { b: H(600, { done: 1, at: now - 1000 }) })), 'abc');
});
test('两个标签页放同一条：关一个不动位置、还挂着；都关了才回来', () => {
  const q = C.hold(C.hold(Q('a', 'b', 'c'), 'c', 1, now - 5000), 'c', 2, now - 4000), one = C.loose(q, (x, t) => t === 1, { c: H(60) }); A.equal(ids(one), 'abc'); A.deepEqual(one[2].on, { 2: now - 4000 }); A.equal(ids(C.loose(one, (x, t) => t === 2, { c: H(60) })), 'cab');
});
test('一次走开好几条：刚看的排最前；没变化就还回同一份；坏掉的记号当没有', () => {
  let q = Q('a', 'b', 'c', 'd'); for (const [i, x] of ['b', 'c', 'd'].entries()) q = C.hold(q, x, i + 1, now - 9e4); A.equal(ids(C.loose(q, all, { b: H(60, { at: now - 3 }), c: H(4), d: H(70, { at: now - 1 }) })), 'dbac');
  A.equal(C.loose(q, () => false), q); const bad = [{ id: 'a', on: {} }, { id: 'b' }]; A.equal(ids(C.rest(C.loose(bad, () => false))), 'ab', '不能一直藏着');
});
test('「没看完」的次序：刚看的在前，按「下一个」跳过去的往后放、先跳的先轮到', () => {
  const X = (id, ago, sk) => ({ id, ...H(60, { at: now - ago }), ...(sk && { sk }) }); A.equal(ids(C.halves([X('a', 30), X('b', 10, 2), X('c', 20), X('d', 5, 1), X('e', 1)], new Set(['e']))), 'cadb'); A.equal(ids(C.halves([{ id: 'x', ...H(5) }, { id: 'y', ...H(60, { hid: 1 }) }], new Set())), '');
});
