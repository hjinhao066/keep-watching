const t = require('node:test'), a = require('node:assert/strict'), c = require('../src/yt-core.js'), Z = 'jNQXAC9IVRw';
t('YouTube 地址识别', () => {
  for (const x of [`https://www.youtube.com/watch?v=${Z}`, `/watch?v=${Z}&t=12s`, `https://m.youtube.com/watch?app=desktop&v=${Z}`, `/live/${Z}?si=x`, `/watch?v=${Z}&list=PL1&index=3`]) a.equal(c.parseUrl(x)?.id, Z, x);
  for (const x of ['https://www.youtube.com/', '/watch', '/watch?v=short', `/watch?v=${Z}x`, `https://evil.com/watch?v=${Z}`, `https://notyoutube.com/watch?v=${Z}`, `https://www.youtube.com.evil.com/watch?v=${Z}`, `/shorts/${Z}`, `/embed/${Z}`, `/playlist?list=x&v=${Z}`, 'javascript:1', '', null]) a.equal(c.parseUrl(x), null, String(x));
  a.equal(c.videoUrl(Z), `https://www.youtube.com/watch?v=${Z}`); a.equal(c.videoUrl(Z, { p: 1, s: 61.8, base: '' }), `https://www.youtube.com/watch?v=${Z}&t=61s`);
});
t('封面：Shorts 算，整个播放列表和合辑不算，列表里的单个视频算', () => {
  a.equal(c.cardUrl(`/shorts/${Z}`).id, Z); a.equal(c.cardUrl(`/watch?v=${Z}&pp=abc`).id, Z); a.equal(c.cardUrl(`/watch?v=${Z}&list=PL1&index=2`).id, Z);
  for (const x of [`/watch?v=${Z}&list=PL1`, `/watch?v=${Z}&list=RD${Z}&start_radio=1`, '/shorts/', '/shorts/abc', '/@x/shorts']) a.equal(c.cardUrl(x), null, x);
});
t('清洗：编号、标题、封面', () => {
  const o = c.cleanItem({ id: Z, t: ' a\n b - YouTube', c: 'https://evil.com/x.jpg', d: 19.4, u: ' jawed ', p: 3 }); a.deepEqual({ ...o, a: 0 }, { id: Z, t: 'a b', c: `https://i.ytimg.com/vi/${Z}/mqdefault.jpg`, d: 19, u: 'jawed', a: 0 });
  for (const x of [null, {}, { id: 'BV1gE1ZzLE8B' }, { id: '"><img src=x' }, { id: Z + '/' }]) a.equal(c.cleanItem(x), null); a.equal(c.cleanItem({ id: Z, d: Infinity }).d, 0); a.equal(c.cleanItem({ id: Z, d: NaN }).d, 0);
  a.equal(c.cleanTitle('How YouTube - works'), 'How YouTube - works'); a.equal(c.cleanCover('//i.ytimg.com/vi/' + Z + '/hq720.jpg?sqp=1'), `https://i.ytimg.com/vi/${Z}/mqdefault.jpg`); a.equal(c.cleanCover('javascript:1'), '');
});
t('放不了和要验证真人分得开', () => {
  a.equal(c.verdict({ status: 'OK' }), 'ok'); a.equal(c.verdict(null), ''); for (const s of ['ERROR', 'UNPLAYABLE', 'LOGIN_REQUIRED', 'LIVE_STREAM_OFFLINE', 'CONTENT_CHECK_REQUIRED', 'AGE_CHECK_REQUIRED']) a.equal(c.verdict({ status: s, reason: 'x' }), 'bad');
  a.equal(c.verdict({ status: 'LOGIN_REQUIRED', messages: ['This is a private video. Please sign in to verify that you may see it.'] }), 'bad');
  for (const r of ['Sign in to confirm you’re not a bot', '请登录，以便我们确认您不是机器人', 'Connectez-vous pour confirmer que vous n’êtes pas un robot', 'Melde dich an, um zu bestätigen, dass du kein Bot bist']) a.equal(c.verdict({ status: 'LOGIN_REQUIRED', reason: r }), 'wall');
});
t('共用的那些没被改坏：续播、没看完、合计', () => { a.deepEqual(c.resumeAt({ s: 300, pd: 600 }), { p: 1, s: 300 }); a.ok(c.half({ pd: 600, s: 300, at: Date.now() })); a.equal(c.fmtTotal([{ d: 600 }, { d: 0 }]), '10分钟+'); a.equal(require('../src/core.js').parseUrl('/video/av170001').id, 'BV17x411w7KC'); });
