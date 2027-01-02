const { test } = require('node:test'), A = require('node:assert/strict'), C = require('../src/conf.js');
const store = (o = {}) => ({ o, get: async (k) => ({ [k]: o[k] }), set: async (x) => { Object.assign(o, x); } });
test('没存过就是默认；只存改过的；坏值当没有', async () => {
  A.deepEqual(C.full(undefined), C.DEF); A.deepEqual(C.full({ home: { live: 'x' }, heart: 3, zzz: 1 }), C.DEF);
  const L = store(); await C.write(L, 'heart', 'coin', 1); A.deepEqual(L.o.conf, { heart: { coin: 1 } }); await C.write(L, 'heart', 'coin', 2); A.deepEqual(L.o.conf, {});
});
test('同时改两个不互相盖；类型不对、没有的项不写', async () => {
  const L = store(); await Promise.all([C.write(L, 'home', 'live', false), C.write(L, 'sb', 'on', false), C.write(L, 'heart', 'coin', '2'), C.write(L, 'no', 'x', 1)]);
  A.deepEqual(L.o.conf, { home: { live: false }, sb: { on: false } });
});
