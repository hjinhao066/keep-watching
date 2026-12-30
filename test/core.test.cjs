const t = require('node:test'), a = require('node:assert/strict'), c = require('../src/core.js');
t('BV/av 互转对得上真实数据', () => {
  for (const [b, v] of [['BV1gE1ZzLE8B', 117863465615436], ['BV1JU2wz3Exb', 117864807859777], ['BV1je2WzcEtq', 117861922177409], ['BV1FZ2MzbE1B', 117869018875366], ['BV1Xt2PzYEwc', 117867676834250], ['BV17x411w7KC', 170001]]) { a.equal(c.bv2av(b), v); a.equal(c.av2bv(v), b); }
  for (const x of ['', null, 'BV1', 'BV1gE1ZzLE8B0', 'BV10OIl000000']) a.equal(c.bv2av(x), 0);
  for (const x of ['', '0', '-1', '1e5', null]) a.equal(c.av2bv(x), '');
});
t('视频地址识别', () => {
  a.deepEqual(c.parseUrl('https://www.bilibili.com/zh-Hans/video/BV1gE1ZzLE8B?trackid=1'), { id: 'BV1gE1ZzLE8B', p: 1, base: '/zh-Hans' });
  a.deepEqual(c.parseUrl('//www.bilibili.com/video/BV1gE1ZzLE8B/?p=3'), { id: 'BV1gE1ZzLE8B', p: 3, base: '' });
  a.deepEqual(c.parseUrl('/th/video/av170001'), { id: 'BV17x411w7KC', p: 1, base: '/th' });
  a.equal(c.parseUrl('https://www.bilibili.com/video/BV1gE1ZzLE8B/?p=abc').p, 1); a.equal(c.parseUrl('https://www.bilibili.com/video/BV1gE1ZzLE8B/?p=-2').p, 1);
  for (const x of ['https://www.bilibili.com/', 'https://evil.com/video/BV1gE1ZzLE8B', 'https://notbilibili.com/video/BV1gE1ZzLE8B', 'https://www.bilibili.com/bangumi/play/ss1', 'https://live.bilibili.com/1', 'javascript:1', '', 'https://www.bilibili.com/video/BV1gE1ZzLE8Bxx/']) a.equal(c.parseUrl(x), null, x);
  a.equal(c.videoUrl('BV1gE1ZzLE8B', { p: 2, s: 61.8, base: '/zh-Hans' }), 'https://www.bilibili.com/zh-Hans/video/BV1gE1ZzLE8B/?p=2&t=61');
});
t('时长', () => {
  a.equal(c.parseDur('10:01'), 601); a.equal(c.parseDur('1:02:30'), 3750); a.equal(c.parseDur('00:02/07:49'), 469); a.equal(c.parseDur(' 01:10:19 '), 4219);
  for (const x of ['', '4742', '97.2万', '12-08', null, '直播']) a.equal(c.parseDur(x), 0);
  a.equal(c.fmtDur(601), '10:01'); a.equal(c.fmtDur(3750), '1:02:30'); a.equal(c.fmtDur(NaN), '0:00');
  a.equal(c.fmtTotal([{ d: 600 }, { d: 3750 }, { d: 0 }]), '1小时12分+'); a.equal(c.fmtTotal([{ d: 3600 }]), '1小时'); a.equal(c.fmtTotal([{ d: 30 }]), '1分钟'); a.equal(c.fmtTotal([{ d: 0 }]), ''); a.equal(c.fmtTotal([]), '');
});
t('按本地日期分组：跨午夜、跨年', () => {
  const now = new Date(2027, 0, 1, 0, 30).getTime();
  a.equal(c.dayLabel(new Date(2027, 0, 1, 0, 1), now), '今天'); a.equal(c.dayLabel(new Date(2026, 11, 31, 23, 59), now), '昨天'); a.equal(c.dayLabel(new Date(2026, 11, 30, 23, 59), now), '2026年12月30日'); a.equal(c.dayLabel(now + 6e4, now), '今天');
});
t('列表：重复、插队、移动、重放', () => {
  const A = { id: 'A' }, B = { id: 'B' }, C = { id: 'C' }, ids = (q) => q.map((x) => x.id).join('');
  let q = [A, B, C]; a.equal(ids(c.add(q, { id: 'B' })), 'ABC'); a.equal(ids(c.add(q, { id: 'C' }, true)), 'CAB'); a.equal(ids(c.add([], A)), 'A');
  a.equal(ids(c.move([B, C], 'C', 'B')), 'CB'); a.equal(ids(c.move(c.move(q, 'C', 'A'), 'C', 'A')), 'CAB'); a.equal(ids(c.move(q, 'A', null)), 'BCA');
  a.equal(ids(c.move(q, 'A', 'Z')), 'ABC'); a.equal(ids(c.move(q, 'Z', 'A')), 'ABC'); a.equal(ids(c.move(q, 'A', 'A')), 'ABC'); a.equal(ids(q), 'ABC');
});
t('清洗：坏封面、坏标题', () => {
  a.equal(c.cleanCover('//i0.hdslb.com/bfs/archive/a.jpg@336w_190h_1c.webp'), 'https://i0.hdslb.com/bfs/archive/a.jpg'); a.equal(c.cleanCover('http://i2.hdslb.com/bfs/a.jpg'), 'https://i2.hdslb.com/bfs/a.jpg');
  for (const x of ['javascript:alert(1)', 'data:image/png;base64,xx', 'https://evil.com/i0.hdslb.com/a.jpg', '']) a.equal(c.cleanCover(x), '');
  a.equal(c.cleanTitle('某视频_哔哩哔哩_bilibili'), '某视频'); a.equal(c.cleanItem({ id: 'x' }), null); a.equal(c.cleanItem({ id: 'BV1gE1ZzLE8B', d: -1 }).d, 0);
});
t('续播位置', () => {
  a.deepEqual(c.resumeAt({ s: 300, pd: 600, p: 2 }), { p: 2, s: 300 }); a.deepEqual(c.resumeAt({ s: 300, done: 1 }), { p: 1, s: 0 }); a.deepEqual(c.resumeAt({ s: 9, pd: 600 }), { p: 1, s: 0 }); a.deepEqual(c.resumeAt({ s: 590, pd: 600 }), { p: 1, s: 0 }); a.deepEqual(c.resumeAt(undefined), { p: 1, s: 0 });
});
t('没看完的判断、剩余时间', () => {
  const now = Date.now(), h = (o) => ({ id: 'x', at: now, pd: 600, s: 300, p: 1, n: 1, done: 0, ...o });
  a.ok(c.half(h())); a.ok(c.half(h({ pd: 100, s: 26 }))); a.ok(c.half(h({ n: 3, p: 2, s: 5 }))); a.ok(c.half(h({ n: 3, p: 1, s: 599 })), '后面还有分 P');
  for (const o of [{ done: 1 }, { x: 1 }, { hid: 1 }, { s: 0 }, { s: 20 }, { s: 590 }, { pd: 0 }, { at: now - 31 * 864e5 }]) a.equal(c.half(h(o)), false, JSON.stringify(o)); a.equal(c.half(null), false);
  a.equal(c.left({ d: 600 }, h()), 300); a.equal(c.left({ d: 600 }, null), 600); a.equal(c.left({ d: 0 }, null), 0); a.equal(c.left({ d: 9000 }, h({ n: 5 })), 8100); a.equal(c.left({ d: 9000 }, h({ n: 5, p: 3, s: 0 })), 5400);
  a.deepEqual(c.resumeAt(h({ n: 3, p: 1, s: 599 })), { p: 2, s: 0 }, '这一 P 放完了接下一 P'); a.deepEqual(c.resumeAt({ n: 3, p: 2, s: 0, pd: 8 }), { p: 2, s: 0 }, '很短的 P 刚打开，不算放完'); a.deepEqual(c.resumeAt(h({ n: 3, p: 3, s: 599 })), { p: 3, s: 0 });
  a.equal(c.frac(h({ n: 4, p: 3 })), 0.625); a.equal(c.frac(h()), 0.5); a.equal(c.frac(h({ done: 1 })), 0); a.equal(c.frac(null), 0);
  for (const [s, x] of [[59.6, '1 分钟'], [3599, '1 小时'], [7185, '2 小时'], [7170, '2 小时'], [10795, '3 小时']]) a.equal(c.fmtLeft(s), x); const d0 = new Date(2026, 0, 5, 23, 50).getTime(); a.equal(c.clock(d0, d0), '23:50'); a.equal(c.clock(d0 + 12e5, d0), '明天 0:10');
  a.equal(c.fmtLeft(20), '20 秒'); a.equal(c.fmtLeft(89), '1 分钟'); a.equal(c.fmtLeft(3600), '1 小时'); a.equal(c.fmtLeft(5400), '1 小时 30 分');
});
