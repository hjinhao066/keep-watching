const t = require('node:test'), a = require('node:assert/strict'), crypto = require('crypto'), A = require('../src/ads.js'), F = require('./fx/ads.cjs');
const near = (x, y, d, m) => a.ok(Math.abs(x - y) <= d, `${m || ''} ${x} 应在 ${y}±${d}`);
t('弹幕报时间：各种写法都认得，看着像的不认', () => {
  for (const [s, T] of [['空降01:58', 118], ['跳伞：01：57', 117], ['跳伞1.58', 118], ['指路7:23', 443], ['空降 1:02:03', 3723], ['跳到5分30秒', 330], ['五分二十', 320], ['12:56', 776], ['广告到两分十五秒结束', 135]]) a.equal(A.hint(s, 0)?.T, T, s);
  a.equal(A.hint('向右6下', 60)?.T, 90);
  for (const s of ['比分3:2', '现在凌晨2:30了还在看', '武德4年', '1.5倍速', '666', '2026.12.4', '空降成功', '1:75', '']) a.equal(A.hint(s, 0), null, s);
});
t('字幕里的插播：起止都对，正片一点不碰', () => { const r = A.detect({ dur: 142, subs: F.subsAd }); a.equal(r.length, 1); a.ok(r[0].auto && r[0].ad); near(r[0].a, F.adAt, 3, '起'); near(r[0].b, F.adEnd, 3, '止'); a.ok(r[0].b <= F.adEnd + 0.5, '不能跳进正片'); });
t('整期评测、揭露骗局、纯故事：不当成广告', () => {
  a.deepEqual(A.detect({ dur: 350, subs: F.subsReview }).filter((x) => x.auto), []); a.deepEqual(A.detect({ dur: 175, subs: F.subsExpose }).filter((x) => x.auto), []); a.deepEqual(A.detect({ dur: 60 * 5, subs: F.line(0, [...F.STORY, ...F.STORY, ...F.STORY]) }), []);
});
t('弹幕：几个人报同一个时间又有人喊广告才自动跳；只有人说「跳伞」不自动', () => {
  const bg = Array.from({ length: 60 }, (_, i) => [60 + i, '哈哈哈' + i, 'b' + i]);
  const ad = [[66, '空降01:58', 'a'], [67, '跳伞1.58', 'b'], [68, '跳伞：01：57', 'c'], [70, '恭喜接广', 'd'], [74, '接到广告了', 'e'], [75, '让他恰', 'f'], ...bg], r = A.detect({ dur: 451, dms: ad }); a.equal(r.length, 1); a.ok(r[0].auto); near(r[0].a, 65, 1.5); near(r[0].b, 118, 1);
  const no = A.detect({ dur: 451, dms: [[60, '空降2:39', 'a'], [61, '跳伞2:39', 'b'], [62, '2:40', 'c'], ...bg] }); a.ok(no.length === 1 && !no[0].auto && !no[0].ad, '没有广告证据，只给按钮');
  a.deepEqual(A.detect({ dur: 451, dms: [[60, '空降2:39', 'a'], ...bg] }), [], '一个人说的不算'); a.deepEqual(A.detect({ dur: 451, dms: [[60, '空降2:39', 'a'], [62, '空降2:39', 'a'], ...bg] }), [], '同一个人刷两遍也不算');
});
t('落点有两种说法：听人多的', () => { const bg = Array.from({ length: 30 }, (_, i) => [60 + i, '哈' + i, 'b' + i]); const r = A.detect({ dur: 451, dms: [[70, '空降02:07', 'a'], [71, '跳伞2:17', 'b'], [72, '跳伞2:19', 'c'], [73, '空降2:19', 'd'], [75, '恭喜接广', 'e'], [76, '恭喜接广', 'f'], ...bg] }); a.equal(r.length, 1); near(r[0].b, 139, 2); });
t('加起来超过四成：是整期商单，不自动跳', () => { const r = A.detect({ dur: 100, points: [{ from: 10, to: 40, content: '广告' }, { from: 50, to: 80, content: '广告' }] }); a.equal(r.length, 2); a.ok(r.every((x) => !x.auto)); });
t('UP 主自己标的广告章节', () => { const r = A.detect({ dur: 600, points: [{ from: 0, to: 60, content: '开场' }, { from: 60, to: 100, content: '恰饭时间' }, { from: 100, to: 600, content: '广告是怎么拍的' }] }); a.equal(r.length, 1); a.equal(r[0].a, 60); a.equal(r[0].b, 100); a.ok(r[0].auto); });
t('脏数据不崩', () => { for (const x of [{}, { dur: 0 }, { dur: NaN }, { dur: 500, subs: [[1, 2, '']], dms: [[NaN, '1:00', '']], heat: {}, points: [{}] }]) a.ok(Array.isArray(A.detect(x))); for (const b of [[10, 200, 1], [200], Array(50).fill(255), [...Buffer.from('{"code":-352,"message":"-352"}')], [...Buffer.from('<!DOCTYPE html>出错了')]]) a.equal(A.parseDm(new Uint8Array(b).buffer).length, 0); const g = F.dm([[1, '甲', 'x'], [2, '乙', 'y']]), cut = A.parseDm(new Uint8Array(g.subarray(0, g.length - 3)).buffer); a.ok(cut.length >= 1 && cut[0][1] === '甲', '前面完整的还留着'); });
t('弹幕包解得开，签名对得上', () => {
  const b = F.dm([[66.5, '空降01:58', 'x1'], [3700, '后面的', 'x2']]); a.deepEqual(A.parseDm(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), [[66.5, '空降01:58', 'x1'], [3700, '后面的', 'x2']]);
  for (const s of ['', 'abc', '中文测试', 'x'.repeat(55), 'x'.repeat(56), 'y'.repeat(64), 'z'.repeat(1000)]) a.equal(A.md5(s), crypto.createHash('md5').update(s).digest('hex'));
  a.ok(A.sign({ foo: '114', bar: '514', zab: 1919810 }, '7cd084941338484aae1ad9425b84077c', '4932caff0ff746eab6f01bf08b70ac45', 1702204169).endsWith('w_rid=8f6f2b5b3d485fe1886cec6a0be8c5d4'));
});

// ---- 不能跳掉正片：挑虫挑出来的，每条都真的误跳过 ----
const at = (t, xs, g = 2.6) => xs.map((x, i) => [t + i * g, t + i * g + g - 0.2, x]), story = (x, y) => { const o = []; let i = 0; for (let t = x; t < y; t += 2.4) o.push([t, t + 2.2, F.STORY[i++ % F.STORY.length]]); return o; };
const mix = (dur, ins) => { const o = []; let t = 0; for (const [p, xs] of ins) { o.push(...story(t, p), ...at(p, xs)); t = p + xs.length * 2.6; } return [...o, ...story(t, dur)]; }, bg = (x, y) => Array.from({ length: y - x }, (_, i) => [x + i, '哈哈' + i, 'z' + x + i]);
const adEnd = 220 + F.AD.length * 2.6, auto = (d) => A.detect(d).filter((x) => x.auto), tight = (d, m) => { const r = auto(d); a.equal(r.length, 1, m); a.ok(r[0].a >= 212 && r[0].b <= adEnd + 3, `${m} ${r[0].a}~${r[0].b}，广告是 220~${adEnd}`); };
t('章节名里带「广告」两个字的正片不跳', () => { for (const c of ['为什么现在不接广告', '苹果经典广告回顾', '商务谈判技巧', '如何推广自己的作品', '本期无广告', '广告学入门']) a.deepEqual(A.detect({ dur: 1200, points: [{ from: 300, to: 480, content: c }] }), [], c); for (const c of ['广告', '【广告】', '恰饭时间', '商务合作']) a.equal(auto({ dur: 1200, points: [{ from: 300, to: 360, content: c }] }).length, 1, c); });
t('广告前后正片里碰巧提到牌子、红包：不连着跳', () => {
  for (const w of ['外星人真的存在吗', '过年收到个红包', '他说看看吧']) { tight({ dur: 900, subs: mix(900, [[220, F.AD], [adEnd + 25, [w]]]) }, '后面 ' + w); tight({ dur: 900, subs: mix(900, [[195, [w]], [220, F.AD]]) }, '前面 ' + w); }
  tight({ dur: 900, subs: mix(900, [[220, F.AD], ...[1, 2, 3, 4].map((k) => [adEnd + 25 * k, ['外星人又来了']])]) }, '每隔一会儿提一次');
});
t('弹幕时间和口播对不上：以口播为准', () => {
  const subs = mix(900, [[220, F.AD]]);
  tight({ dur: 900, subs, dms: [[205, '直达8:00看结论', 'a'], ...bg(150, 185)] }, '直达结论'); tight({ dur: 900, subs, dms: [[205, '跳到8:00开打', 'a'], [212, '跳到8:00', 'b'], ...bg(150, 185)] }, '两个人');
  tight({ dur: 900, subs, dms: [[180, '前方广告预警，空降4:08', 'a'], [185, '前方广告 空降4:08', 'b'], ...bg(150, 165)] }, '提前预警'); tight({ dur: 900, subs, dms: [[198, '这是广告吗', 'a'], [199, '广告？', 'b'], ...bg(150, 165)] }, '提前乱猜');
});
t('一个人刷屏、比分、打卡时间：不自动跳', () => {
  a.deepEqual(auto({ dur: 900, dms: [...bg(150, 185), [200, '空降8:00', 'x'], [203, '广告', 'x'], [205, '广告', 'x'], ...bg(210, 250), [481, '空降成功', 'x']] }), []);
  a.deepEqual(auto({ dur: 3600, dms: [[1300, '25:23', 'a'], [1306, '25:21', 'b'], [1340, '赞助商真多', 'c'], [1400, '这广告牌好亮', 'd'], ...bg(1301, 1390)].sort((p, q) => p[0] - q[0]) }), []);
  a.deepEqual(auto({ dur: 900, dms: [[20, '1:23', 'a'], [22, '1:25', 'b'], [30, '没有广告真好', 'c'], [40, '没有广告', 'd'], ...bg(23, 80)].sort((p, q) => p[0] - q[0]) }), []);
});
t('讲甲方、去恰饭、片尾感谢大家：不当成谢金主', () => {
  a.deepEqual(auto({ dur: 900, subs: mix(900, [[300, ['当时那个甲方特别难伺候', '方案改了十几版', '最后还是用第一版', '老板说算了吧', '结果甲方又说预算不够', '问能不能给个折扣', '我们组长当场就笑了', '原价都没赚到钱', '这种甲方你也遇到过吧']]]) }), []);
  a.deepEqual(auto({ dur: 900, subs: mix(900, [[300, ['走咯我们去恰饭', '这家店开了二十年', '老板认得我爸爸', '今天人特别多', '原价三十八一份', '老板说给我们优惠五块', '先恰口饭再说', '这个辣椒好香']]]) }), []);
  a.deepEqual(auto({ dur: 600, subs: [...story(0, 570), ...at(570, ['今天的内容就到这里', '感谢大家对本视频的支持', '参考资料我都放在评论区了', '代码的链接在简介里', '有问题可以给我留言', '点击关注下次再见'])] }), []);
});
