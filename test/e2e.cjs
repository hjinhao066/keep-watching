// node test/e2e.cjs [组名…]；每组一个独立浏览器
const A = require('node:assert/strict'), mock = require('./mock.cjs'), H = require('./h.cjs'), C = require('../src/core.js');
const W = 'https://www.bilibili.com'; let M, h; const I = (i) => M.id(i), IT = (...n) => n.map((i) => ({ id: I(i), t: M.VID[I(i)]?.title || '没了的视频', c: '', d: 480, u: 'UP', a: 1 }));
const tests = [], T = (g, name, fn) => tests.push({ g, name, fn });
const btn = (p, i) => p.locator(`.feed-card:has(a[href*="${I(i)}"]) .bq-add`), root = (p) => p.locator('bq-root');
const open = async (url) => { const p = await h.ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); await p.goto(url.startsWith('http') ? url : W + url); await p.waitForSelector('bq-root', { state: 'attached' }); return p; };
const vid = (p) => p.evaluate(() => { const v = document.querySelector('video'); return { id: location.pathname.match(/BV\w+/)?.[0], t: v.currentTime, paused: v.paused, ended: v.ended, rate: v.playbackRate, h1: document.querySelector('h1').textContent, cm: document.querySelector('#comments').textContent, mark: window.__mark, ev: window.__ev }; });
const playing = (p, i, ms) => h.until(async () => { const v = await vid(p); return v.id === I(i) && v.h1 === M.VID[I(i)].title && !v.paused && v.t > 0.05 && v; }, ms || 12000, '放到视频' + i);
const toEnd = (p) => p.evaluate(() => { const v = document.querySelector('video'); v.currentTime = 7.4; }), reset = async (q = []) => { await h.sw.evaluate(async () => { await chrome.storage.local.clear(); await chrome.storage.session.clear(); }); await h.setQ(q); for (const p of h.ctx.pages().slice(1)) await p.close(); };

T('cards', '悬停出现、按先后编号、再点移出、不跳页', async () => {
  const p = await open('/'); await h.until(() => p.locator('.bq-add').count().then((n) => n === 25)); const b = btn(p, 1);
  A.equal(await b.evaluate((e) => getComputedStyle(e).opacity), '0'); await p.locator('.feed-card').nth(1).hover(); await h.until(() => b.evaluate((e) => getComputedStyle(e).opacity === '1'));
  for (const i of [1, 4, 2]) { await btn(p, i).click(); } await h.until(async () => (await h.ids()).join() === [I(1), I(4), I(2)].join()); await h.until(async () => (await btn(p, 2).textContent()) === '3');
  await btn(p, 1).click(); await h.until(async () => (await btn(p, 4).textContent()) === '1'); A.equal(await btn(p, 1).textContent(), ''); await btn(p, 5).click({ modifiers: ['Shift'] }); await h.until(async () => (await h.ids())[0] === I(5));
  A.equal(p.url(), W + '/'); A.equal(h.ctx.pages().length, 2); A.deepEqual(p.errs, []);
});
T('cards', '读到的标题/时长/UP/封面', async () => {
  const p = await open('/'); await btn(p, 3).click(); await btn(p, 9).click(); const q = await h.until(async () => { const q = await h.q(); return q.length === 2 && q; });
  A.deepEqual({ ...q[0], a: 0 }, { id: I(3), t: '视频3 短标题', d: 469, u: 'UP3', c: 'https://i0.hdslb.com/bfs/archive/3.jpg', a: 0 }); A.ok(q[1].t.startsWith('<img')); A.equal(M.S.api, 0, '封面读得全就不该问接口');
  await root(p).locator('.round').last().click(); await p.waitForTimeout(300); A.equal(await p.evaluate(() => window.__xss), undefined);
});
T('cards', 'av 链接和 BV 是同一个；换一换换了链接、复制来的卡片都认得', async () => {
  const p = await open('/'); await btn(p, 7).click(); await h.until(async () => (await h.ids())[0] === I(7));
  await p.evaluate(([a, b]) => { document.querySelector(`a.bili-video-card__image--link[href*="${a}"]`).href = '/video/' + b; }, [I(2), I(30)]); await h.until(() => btn(p, 30).count()); await btn(p, 30).click(); await h.until(async () => (await h.ids()).includes(I(30))); A.ok(!(await h.ids()).includes(I(2)));
  await p.evaluate((a) => { const c = document.querySelector(`a[href*="${a}"]`).closest('.feed-card'); const n = c.cloneNode(true); c.replaceWith(n); }, I(11)); await p.waitForTimeout(500); A.equal(await btn(p, 11).count(), 1); await btn(p, 11).click(); await h.until(async () => (await h.ids()).includes(I(11)));
});
T('cards', 'BiliPlus 换一换再退回：卡片摘走又插回来，按钮和序号都在', async () => {
  await reset(IT(12, 13)); const p = await open('/'); await h.until(async () => (await btn(p, 13).textContent()) === '2');
  await p.evaluate((ids) => { window.__old = ids.map((i) => document.querySelector(`.feed-card:has(a[href*="${i}"])`)); window.__new = __old.map((o) => { const n = document.createElement('div'); n.className = 'feed-card'; o.replaceWith(n); return n; }); }, [I(12), I(13), I(14)]); await p.waitForTimeout(500);
  await p.evaluate(() => __new.forEach((n, i) => n.replaceWith(__old[i]))); await h.until(async () => (await btn(p, 13).count()) === 1 && (await btn(p, 13).textContent()) === '2'); await btn(p, 14).click(); await h.until(async () => (await h.ids()).length === 3); A.equal(await p.locator('.bq-add').count(), 25);
});
T('cards', '两个标签页同时狂加 24 个，一个不丢；键盘能加', async () => {
  const [a, b] = await Promise.all([open('/'), open('/')]); const hit = (p, from) => p.evaluate(([ids]) => { for (const i of ids) document.querySelector(`.feed-card:has(a[href*="${i}"]) .bq-add`).click(); }, [Array.from({ length: 12 }, (_, k) => I(from + k)).filter((x) => x !== I(7))]);
  await Promise.all([hit(a, 0), hit(b, 12)]); await h.until(async () => (await h.ids()).length === 23); A.equal(new Set(await h.ids()).size, 23); await h.until(async () => (await a.locator('.bq-on').count()) === 23);
  await btn(a, 24).focus(); await a.keyboard.press('Enter'); await h.until(async () => (await h.ids()).length === 24);
});
T('cards', '接口被限流：照样加得进、放得了，不反复打接口', async () => {
  M.S.mode = '412'; M.S.api = 0; const p = await open('/'); await p.evaluate((i) => { const c = document.querySelector(`.feed-card:has(a[href*="${i}"])`); c.querySelector('.dur').remove(); }, I(5)); await btn(p, 5).click(); await btn(p, 6).click(); await h.until(async () => (await h.ids()).length === 2); await p.waitForTimeout(700); await btn(p, 8).click(); await p.waitForTimeout(400); A.equal(M.S.api, 1);
  M.S.mode = 'ok'; await h.sw.evaluate(() => chrome.storage.session.remove('coolUntil')); await btn(p, 10).click(); await h.until(async () => (await h.q()).find((x) => x.id === I(5))?.d === 321); M.S.api = 0;
});

T('play', '首页开始看 → 新标签页；播完无缝接下一个，倍速保持，页面没刷新', async () => {
  await reset(IT(1, 2, 3)); const p = await open('/'); await root(p).locator('.round').last().click(); const [v] = await Promise.all([h.ctx.waitForEvent('page'), root(p).locator('.main').click()]); await playing(v, 1); A.deepEqual(await h.ids(), [I(2), I(3)]);
  await v.evaluate(() => { window.__mark = 1; document.querySelector('video').playbackRate = 1.5; }); const t0 = Date.now(); await toEnd(v); const s = await playing(v, 2); A.equal(s.mark, 1); await h.until(async () => (await vid(v)).rate === 1.5, 600, '倍速恢复'); A.match(s.cm, /oid=1002$/); A.ok(Date.now() - t0 < 3000, '衔接用了 ' + (Date.now() - t0)); A.deepEqual(await h.ids(), [I(3)]);
  await toEnd(v); await playing(v, 3); A.deepEqual(await h.ids(), []); const H1 = await h.hist(I(1)); A.equal(H1.done, 1); A.equal(H1.t, M.VID[I(1)].title);
  await toEnd(v); await v.waitForTimeout(1500); A.equal((await vid(v)).id, I(3), '列表空了不该乱跳'); await playing(v, 45, 8000);
});
T('play', '关了「自动开播」：从列表打开的会替你按播放；自己打开的不碰；你按了暂停就不再碰', async () => {
  await reset(IT(1)); M.S.start = false; try { const p = await open('/'); await root(p).locator('.round').last().click(); const [v] = await Promise.all([h.ctx.waitForEvent('page'), root(p).locator('.main').click()]); await playing(v, 1, 4000); await v.mouse.click(400, 300); await v.evaluate(() => { document.querySelector('video').pause(); }); await v.waitForTimeout(1500); A.equal((await vid(v)).paused, true, '你自己暂停的，不替你按回去'); await v.close();
    const w = await open('/video/' + I(2)); await w.waitForTimeout(1800); A.equal((await vid(w)).paused, true); await w.close();
    M.S.shy = true; await h.setQ(IT(3)); const o = await open('/'); await root(o).locator('.round').last().click(); const [x] = await Promise.all([h.ctx.waitForEvent('page'), root(o).locator('.main').click()]); await h.until(async () => { const s = await vid(x); return !s.paused && s.t > 1.5; }, 7000, '播放器初始化时又暂停了一次，要替它再按');
    await x.waitForTimeout(1200); await x.evaluate(() => { document.querySelector('video').pause(); }); await x.waitForTimeout(1500); A.equal((await vid(x)).paused, true, '已经稳稳放着的，之后不再管'); } finally { M.S.start = true; M.S.shy = false; }
});
T('play', '播完事件连发两次只前进一格；Shift+N 切换，评论框里不触发', async () => {
  await reset(IT(1, 2, 3, 4)); const v = await open('/video/' + I(0)); await playing(v, 0); await v.evaluate(() => { const x = document.querySelector('video'); x.pause(); x.dispatchEvent(new Event('ended')); x.dispatchEvent(new Event('ended')); }); await playing(v, 1); A.deepEqual(await h.ids(), [I(2), I(3), I(4)]);
  await v.locator('textarea').focus(); await v.keyboard.press('Shift+N'); await v.waitForTimeout(500); A.equal(await v.locator('textarea').inputValue(), 'N'); A.equal((await h.ids()).length, 3); await v.evaluate(() => document.activeElement.blur()); await v.keyboard.press('Shift+N'); await v.keyboard.press('Shift+N'); await playing(v, 2); A.deepEqual(await h.ids(), [I(3), I(4)]);
});
T('play', '全屏里播完接下一个，不退出全屏；全屏有「下一个」', async () => {
  await reset(IT(2, 3)); const v = await open('/video/' + I(0)); await playing(v, 0); await v.locator('.bpx-player-container').click(); await v.evaluate(() => { document.querySelector('.bpx-player-container').onclick = (e) => e.currentTarget.requestFullscreen(); }); await v.locator('.bpx-player-container').click(); await h.until(() => v.evaluate(() => !!document.fullscreenElement));
  await v.evaluate(() => { document.querySelector('.bpx-player-container').onclick = () => { window.__leak = 1; }; window.__vc = 0; }); await toEnd(v); await playing(v, 2); A.ok(await v.evaluate(() => !!document.fullscreenElement && document.fullscreenElement.contains(document.querySelector('bq-root'))));
  const dockOp = () => root(v).evaluate((e) => getComputedStyle(e.shadowRoot.querySelector('.dock')).opacity); await h.until(async () => await dockOp() === '0', 6000, '不动鼠标会收起');
  const mv = async (n) => { await v.mouse.move(700, 450); const b = await root(v).locator('.round').nth(n).boundingBox(); await v.mouse.move(b.x + 22, b.y + 22, { steps: 12 }); }; await mv(1); A.equal(await v.evaluate(() => document.querySelector('.bpx-player-container').dataset.ctrlHidden), 'true'); await v.waitForTimeout(3300); A.equal(await dockOp(), '1', '鼠标停在按钮上就一直在'); await v.mouse.down(); await v.mouse.up(); await h.until(() => root(v).locator('.panel').isVisible(), 2000, '真鼠标点开列表'); A.equal(await v.evaluate(() => window.__vc || 0), 0, '没有点穿到视频'); A.equal((await vid(v)).paused, false);
  await root(v).locator('.head .ic').last().click(); await h.until(async () => !(await root(v).locator('.panel').isVisible())); await mv(0); await v.mouse.down(); await v.mouse.up(); await playing(v, 3); LAP('3'); A.equal(await v.evaluate(() => window.__leak), undefined, '点按钮不能点到播放器'); await v.evaluate(() => document.exitFullscreen()); await h.until(() => v.evaluate(() => document.querySelector('bq-root').parentElement === document.documentElement));
});
T('smooth', '下一个提前准备好：换片不等网络，空档很短，画面停在最后一帧不露黑，用完就收拾干净', async () => {
  await reset(IT(1, 2)); const v = await open('/video/' + I(0)); await playing(v, 0); M.S.log.length = 0; await v.evaluate(() => { window.__mark = 1; window.__g = []; const V = document.querySelector('video'); for (const t of ['ended', 'emptied', 'playing']) V.addEventListener(t, () => window.__g.push([t, performance.now()])); const see = () => { const l = document.querySelector('.bpx-player-loading-panel'); if (l && getComputedStyle(l).visibility !== 'hidden') window.__g.push(['black', performance.now()]); requestAnimationFrame(see); }; see(); new MutationObserver((l) => l.forEach((m) => { m.addedNodes.forEach((n) => n.matches?.('[data-bq-hold]') && window.__g.push(['hold', performance.now()])); m.removedNodes.forEach((n) => n.matches?.('[data-bq-hold]') && window.__g.push(['unhold', performance.now()])); })).observe(V.parentElement, { childList: true }); });
  await h.until(() => ['提前:资料1', '提前:地址1', '视频:akamaized-30080', '视频:akamaized-30280'].every((x) => M.S.log.includes(x)), 9000, '提前准备'); await v.waitForTimeout(200); await toEnd(v); await h.until(async () => (await vid(v)).id === I(1) && !(await vid(v)).paused); await v.waitForTimeout(700);
  const g = await v.evaluate(() => window.__g), at = (n) => g.find((x) => x[0] === n)?.[1], gap = g.filter((x) => x[0] === 'playing').at(-1)[1] - at('ended'); A.ok(gap < 400, '空档 ' + gap); A.ok(at('hold') <= at('emptied'), '先定格再清空'); A.equal(at('black'), undefined, 'B 站的黑色加载面板露出来了'); A.ok(at('unhold') > at('emptied')); A.deepEqual(M.S.log.filter((x) => /^页面:.*1$/.test(x)), [], '资料和地址都不用再问'); A.ok(await v.evaluate(() => window.__mark === 1 && /native code/.test(XMLHttpRequest.prototype.open) && !document.querySelector('[data-bq-hold]')));
});
T('smooth', '拖动换了下一个：准备的也跟着换；准备不了（被限流）就照常走网络', async () => {
  await reset(IT(1, 2)); const v = await open('/video/' + I(0)); await playing(v, 0); await h.until(() => M.S.log.includes('提前:地址1'), 9000); M.S.log.length = 0; await h.setQ(IT(2, 1)); await h.until(() => M.S.log.includes('提前:地址2') && M.S.log.includes('视频:akamaized-30080'), 6000, '换成准备 2'); await v.waitForTimeout(100); M.S.log.length = 0; await v.keyboard.press('Shift+N'); await playing(v, 2); A.deepEqual(M.S.log.filter((x) => /^页面:/.test(x)), []);
  M.S.mode = '412'; try { M.S.log.length = 0; await v.evaluate(() => { document.querySelector('video').currentTime = 0; }); await h.until(() => M.S.log.includes('提前:资料1'), 9000); await v.keyboard.press('Shift+N'); await playing(v, 1); A.deepEqual(M.S.log.filter((x) => /^页面:/.test(x)), ['页面:资料1', '页面:地址1']); } finally { M.S.mode = 'ok'; }
});
T('smooth', '提前就发现放不了：先拿掉、留底、说一声，播完直接接能放的', async () => {
  await reset([...IT(66), ...IT(67), ...IT(4)]); const v = await open('/video/' + I(0)); await playing(v, 0); await v.evaluate(() => { window.__mark = 1; }); await h.until(async () => (await h.ids()).join() === I(4), 9000, '两个都拿掉'); A.equal((await h.hist(I(66))).x, 1); A.equal((await h.hist(I(67))).x, 1); A.match(await root(v).locator('.toast').textContent(), /放不了/);
  await toEnd(v); const s = await playing(v, 4); A.equal(s.mark, 1);
});
T('play2', '多 P 放完全部才接列表；B 站没接下一 P 时由列表接', async () => {
  await reset(IT(5, 6)); const v = await open('/video/' + I(20)); await playing(v, 20); for (const p of [2, 3]) { await toEnd(v); await h.until(() => v.evaluate((p) => location.search.includes('p=' + p) && document.querySelector('video').currentTime > 0.05 && !document.querySelector('video').ended, p)); A.equal((await h.ids()).length, 2); } await v.waitForTimeout(300); await toEnd(v); await playing(v, 5);
  for (const x of ['?noauto', '?noauto&noplayerapi']) { await reset(IT(6)); const w = await open('/video/' + I(20) + x); await playing(w, 20); await toEnd(w); await h.until(() => w.evaluate(() => /p=2/.test(location.search) && document.querySelector('video').currentTime > 0.05 && !document.querySelector('video').ended), 9000, 'B 站没接下一 P，插件替它接 ' + x); A.deepEqual(await h.ids(), [I(6)]); }
});
T('play2', '接到分 P 大于 1 的（看到一半的 P2）：全屏、倍速、位置都对，不刷新', async () => {
  await reset(IT(20, 5)); await h.sw.evaluate(([k, x]) => chrome.storage.local.set({ [k]: x }), ['h:' + I(20), { id: I(20), t: '三个 P', c: '', d: 24, u: 'x', p: 2, n: 3, s: 0, pd: 8, at: 1, done: 0 }]);
  const v = await open('/video/' + I(0)); await playing(v, 0); await v.evaluate(() => { window.__mark = 3; document.querySelector('video').playbackRate = 2; document.querySelector('.bpx-player-container').onclick = (e) => e.currentTarget.requestFullscreen(); }); await v.locator('.bpx-player-container').click(); await v.keyboard.press('Shift+N'); await playing(v, 20);
  await h.until(async () => (await vid(v)).rate === 2, 800, '倍速'); A.ok(await v.evaluate(() => !!document.fullscreenElement && window.__mark === 3 && /p=2/.test(location.search)));
});
T('play2', '换片途中自己点了别的推荐：听用户的，不拽回来；慢网连按两次不丢倍速', async () => {
  await reset(IT(2, 3)); const v = await open('/video/' + I(0) + '?slow=1500'); await playing(v, 0); await v.evaluate(() => { window.__mark = 1; }); await v.keyboard.press('Shift+N'); await v.waitForTimeout(500); await v.evaluate((id) => { const c = [...document.querySelectorAll('.video-page-card-small')].find((e) => e.innerHTML.includes(id)); const x = c.__vue__; x.$options.methods.pathTo.call({ item: { aid: 1041, bvid: id } }); }, I(41)); await v.waitForTimeout(6500); const s = await vid(v); A.equal(s.id, I(41)); A.equal(s.mark, 1);
  await reset(IT(2, 3)); const w = await open('/video/' + I(0) + '?slow=1500'); await playing(w, 0); await w.evaluate(() => { document.querySelector('video').playbackRate = 2; }); await w.keyboard.press('Shift+N'); await w.waitForTimeout(800); await w.keyboard.press('Shift+N'); await playing(w, 3); await h.until(async () => (await vid(w)).rate === 2, 800, '倍速');
});
T('play2', '试看片段（播放器时长对不上）也记历史、也会离开列表', async () => {
  await reset(IT(22, 5)); const v = await open('/video/' + I(22)); await h.until(async () => (await h.ids()).join() === I(5), 7600); const s = await vid(v); A.ok(s.id === I(22) && !s.ended); A.ok((await h.hist(I(22))).s > 2);
});
T('play2', '放不了的视频：连着两个也很快跳过，留在「看过」标没放成，下一页说清跳过了谁', async () => {
  await reset([...IT(66), ...IT(67), ...IT(4)]); const v = await open('/video/' + I(0)); await playing(v, 0); const t0 = Date.now(); await v.keyboard.press('Shift+N'); await h.until(() => v.url().includes(I(4)), 12000, '跳过'); const ms = Date.now() - t0; await playing(v, 4); A.ok(ms < 7000, '用了 ' + ms); A.deepEqual(await h.ids(), []); A.equal((await h.hist(I(66))).x, 1); A.equal((await h.hist(I(67))).x, 1);
  await h.until(async () => /2 个放不了/.test(await root(v).locator('.toast').textContent())); await openPanel(v); await root(v).locator('.tab').last().click(); await h.until(async () => /没放成/.test(await row(v, 66).locator('small').textContent()));
});
T('play2', '首页直接开始看，第一个就放不了；全都放不了时停下并说明；读不到错误标记时靠踢回首页兜底', async () => {
  await reset([...IT(66), ...IT(4)]); const p = await open('/'); await root(p).locator('.round').last().click(); const [v] = await Promise.all([h.ctx.waitForEvent('page'), root(p).locator('.main').click()]); await h.until(() => v.url().includes(I(4)), 6000); await playing(v, 4); await v.close();
  await h.setQ(IT(67)); const w = await open('/video/' + I(0)); await playing(w, 0); await w.keyboard.press('Shift+N'); await h.until(async () => /放不了/.test(await root(w).locator('.toast').textContent()), 9000); A.equal((await h.hist(I(67))).x, 1); await w.close();
  M.S.noerr = true; try { await h.setQ([...IT(66), ...IT(5)]); const x = await open('/video/' + I(0)); await playing(x, 0); await x.keyboard.press('Shift+N'); await h.until(() => x.url().includes(I(5)), 12000, '兜底'); } finally { M.S.noerr = false; }
});
T('play2', '你自己点开一个没了的视频：不插手，不动列表', async () => {
  await reset(IT(4)); const v = await h.ctx.newPage(); await v.goto(W + '/video/' + I(66)); await v.waitForTimeout(1500); A.ok(v.url().includes(I(66))); A.deepEqual(await h.ids(), [I(4)]);
});
T('play2', '另一个标签页正在出声：这页播完不抢；从别处打开列表里的视频会自动离开列表', async () => {
  await reset(IT(5, 6)); const a = await open('/video/' + I(0)); await playing(a, 0); const b = await open('/video/' + I(5)); await playing(b, 5); await b.evaluate(() => { document.querySelector('video').loop = true; }); await h.until(async () => (await h.ids()).join() === I(6)); const aud = await h.sw.evaluate(async () => (await chrome.tabs.query({ audible: true })).length);
  if (!aud) return '后台浏览器不报出声，这条待真机验'; await toEnd(a); await a.waitForTimeout(1500); A.deepEqual(await h.ids(), [I(6)]); A.equal((await vid(a)).id, I(0));
});
T('play', '列表里的视频刚打开就按下一个：不会又放它自己；看着的这条重新排进来则会再放', async () => {
  await reset(IT(1, 2)); const v = await open('/video/' + I(1)); await h.until(async () => (await vid(v)).t > 0.05); await v.keyboard.press('Shift+N'); await playing(v, 2); A.deepEqual(await h.ids(), []); await h.until(() => h.hist(I(2)).then((x) => x?.s > 2)); await h.setQ(IT(2)); await v.evaluate(() => { document.querySelector('video').currentTime = 6; }); await v.keyboard.press('Shift+N'); await h.until(async () => (await vid(v)).t < 2, 3000); A.deepEqual(await h.ids(), []);
});
T('play2', '互动视频不自动接；没看完的点回去接着看', async () => {
  await reset(IT(5)); const v = await open('/video/' + I(21)); await playing(v, 21); await toEnd(v); await v.waitForTimeout(1200); A.equal((await vid(v)).id, I(21));
  await h.sw.evaluate(([k, x]) => chrome.storage.local.set({ [k]: x }), ['h:' + I(8), { id: I(8), t: '看一半', c: '', d: 600, u: 'x', p: 1, n: 1, s: 0, pd: 600, at: Date.now(), done: 0 }]); await h.sw.evaluate((k) => chrome.storage.local.get(k).then((r) => chrome.storage.local.set({ [k]: { ...r[k], s: 200 } })), 'h:' + I(8));
  A.deepEqual(await h.sw.evaluate((id) => take(id).then((r) => r.resume), I(8)), { p: 1, s: 200 });
});

const LAP = (s) => process.env.LAP && console.log('   ', s, Date.now() % 1e6);
const row = (p, i) => root(p).locator(`.row[data-id="${I(i)}"]`), order = (p) => root(p).locator('.row').evaluateAll((r) => r.map((x) => x.dataset.id)), openPanel = async (p) => { await root(p).locator('.round').last().click(); await root(p).locator('.panel').waitFor(); };
const drag = async (p, i, dy, steps = 8) => { const b = await row(p, i).boundingBox(); await p.mouse.move(b.x + 180, b.y + 30); await p.mouse.down(); for (let k = 1; k <= steps; k++) await p.mouse.move(b.x + 180, b.y + 30 + (dy * k) / steps); return b; };
T('panel', '拖动排序：上、下、原地；拖完不会误点播放；拖动中列表变了也不乱', async () => {
  await reset(IT(1, 2, 3, 4)); const p = await open('/'); await openPanel(p); const hgt = (await row(p, 1).boundingBox()).height; await drag(p, 4, -hgt * 2); await p.mouse.up(); await h.until(async () => (await h.ids()).join() === [1, 4, 2, 3].map(I).join()); A.deepEqual(await order(p), await h.ids());
  await drag(p, 1, hgt * 5); await p.mouse.up(); await h.until(async () => (await h.ids()).join() === [4, 2, 3, 1].map(I).join()); await drag(p, 2, 10); await p.mouse.up(); await p.waitForTimeout(200); A.equal((await h.ids()).join(), [4, 2, 3, 1].map(I).join()); A.equal(h.ctx.pages().length, 2, '拖完不能打开视频');
  await drag(p, 1, -hgt * 2); await h.sw.evaluate((id) => lock(async () => setQ((await getQ()).filter((x) => x.id !== id))), I(4)); await p.waitForTimeout(200); await p.mouse.up(); await h.until(async () => (await h.ids()).join() === [1, 2, 3].map(I).join() || (await h.ids()).join() === [2, 1, 3].map(I).join()); await p.waitForTimeout(150); A.deepEqual(await order(p), await h.ids());
  await drag(p, 3, -hgt * 2); await p.keyboard.press('Escape'); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(300); A.equal((await h.ids())[2], I(3), 'Esc 取消拖动'); A.equal(h.ctx.pages().length, 2, 'Esc 后松手不能放起来'); A.ok(await root(p).locator('.panel').isVisible());
});
T('panel', '键盘排序、移出撤销、清空撤销、Esc 关闭、鼠标点面板不抢焦点', async () => {
  await reset(IT(1, 2, 3)); const p = await open('/'); await openPanel(p); await row(p, 1).focus(); await p.keyboard.press('Alt+ArrowDown'); await h.until(async () => (await h.ids()).join() === [2, 1, 3].map(I).join()); await p.keyboard.press('Alt+ArrowDown'); await h.until(async () => (await h.ids()).join() === [2, 3, 1].map(I).join());
  await row(p, 3).hover(); await row(p, 3).locator('.act button').last().click(); await h.until(async () => (await h.ids()).length === 2); await root(p).locator('.toast button').click(); await h.until(async () => (await h.ids()).join() === [2, 3, 1].map(I).join());
  await root(p).locator('.ic[aria-label="清空列表"]').click(); await h.until(async () => !(await h.ids()).length); A.match(await root(p).locator('.empty').textContent(), /封面/); await root(p).locator('.toast button').click(); await h.until(async () => (await h.ids()).length === 3);
  await p.evaluate(() => document.activeElement.blur()); await root(p).locator('.tab').last().click(); A.equal(await p.evaluate(() => document.activeElement.tagName), 'BODY'); await root(p).locator('.tab').first().focus(); await p.keyboard.press('Escape'); await root(p).locator('.panel').waitFor({ state: 'hidden' });
});
T('panel', '看过：自动记录、按天分组、搜索、删除撤销、点回去、再排进列表', async () => {
  await reset(); const v = await open('/video/' + I(3)); await playing(v, 3); await h.until(async () => (await h.hist(I(3)))?.s > 2); const now = Date.now(); await h.sw.evaluate((x) => chrome.storage.local.set(x), Object.fromEntries([[10, 0, 1], [11, 864e5, 0], [12, 864e5 * 3, 0]].map(([i, ago, done]) => ['h:' + I(i), { id: I(i), t: '老视频' + i, c: '', d: 600, u: '阿婆' + i, p: 1, n: 1, s: 125, pd: 600, at: now - ago - 1000, done }])));
  await openPanel(v); await root(v).locator('.tab').last().click(); await h.until(async () => (await order(v)).length === 4); A.equal(await root(v).locator('.day').first().textContent(), '今天'); A.ok((await root(v).locator('.day').count()) >= 3); A.match(await row(v, 11).locator('small').textContent(), /看到 2:05/); A.match(await row(v, 10).locator('small').textContent(), /看完/);
  await root(v).locator('input').fill('阿婆11'); await h.until(async () => (await order(v)).length === 1); await v.waitForTimeout(6000); A.equal(await root(v).locator('input').inputValue(), '阿婆11', '进度刷新不能清掉搜索'); A.equal((await order(v)).length, 1); await row(v, 11).hover(); await row(v, 11).locator('.act button').first().click(); await h.until(async () => (await h.ids()).includes(I(11))); await row(v, 11).locator('.act button').last().click(); await h.until(async () => !(await h.hist(I(11)))); await root(v).locator('.toast button').click(); await h.until(() => h.hist(I(11)));
  await root(v).locator('input').fill(''); await v.evaluate(() => { window.__mark = 7; }); await row(v, 12).click(); const s = await playing(v, 12); A.equal(s.mark, 7);
});
T('panel', '一键收标签页：按顺序进列表、关掉、可撤销；固定的和当前页不动', async () => {
  await reset(); const p = await open('/'); for (const i of [3, 1, 2]) await open('/video/' + I(i)); await h.sw.evaluate(async (u) => { const t = (await chrome.tabs.query({})).find((t) => t.url?.includes(u)); await chrome.tabs.update(t.id, { pinned: true }); }, I(2)); for (const x of h.ctx.pages()) if (x.url().includes('/video/')) await x.evaluate(() => document.querySelector('video').pause()); await h.until(() => h.sw.evaluate(async () => !(await chrome.tabs.query({ audible: true })).length), 9000);
  await p.bringToFront(); await openPanel(p); await root(p).locator('.tool').click(); await h.until(async () => (await h.ids()).join() === [3, 1].map(I).join()); await h.until(() => h.ctx.pages().length === 3); const q = await h.q(); A.equal(q[0].t, '视频3 短标题'); A.equal(q[0].d, 8); await root(p).locator('.toast button').click(); await h.until(() => h.ctx.pages().length === 5); A.deepEqual(await h.ids(), []);
});
T('panel', '收进来的 P3 移出再撤销，还是 P3', async () => {
  await reset(); await h.sw.evaluate((x) => ops.restore({ items: [{ index: 0, item: x }] }), { ...IT(20)[0], p: 3 }); A.equal((await h.q())[0].p, 3); await h.sw.evaluate((x) => ops.add({ item: x }), { ...IT(1)[0], p: 'x' }); A.equal((await h.q())[1].p, undefined);
});
const seedH = (...n) => h.sw.evaluate((x) => chrome.storage.local.set(x), Object.fromEntries(n.map((i) => ['h:' + I(i), { id: I(i), t: '视频老' + i, c: '', d: 600, u: 'u' + i, p: 1, n: 1, s: 125, pd: 600, at: Date.now() - i * 6e4, done: 0 }])));
const loopVid = async (i) => { const v = await open('/video/' + I(i)); await playing(v, i); await v.evaluate(() => { document.querySelector('video').loop = true; }); await h.until(() => h.hist(I(i)), 6000); return v; }, openH = async (v) => { await openPanel(v); await root(v).locator('.tab').last().click(); await h.until(() => root(v).locator('.row').count()); };
T('panel2', '边放边用拼音搜「看过」：组字不被进度刷新打断；键盘焦点停在哪个按钮就在哪个', async () => {
  await seedH(10, 11, 12); const v = await loopVid(3); await openH(v); await root(v).locator('input').click(); await v.keyboard.type('shi'); const c = await h.ctx.newCDPSession(v); await c.send('Input.imeSetComposition', { text: 'shipin', selectionStart: 6, selectionEnd: 6 }); const at0 = (await h.hist(I(3))).at; await h.until(async () => (await h.hist(I(3))).at > at0 + 100, 7000); await v.waitForTimeout(300);
  await c.send('Input.imeSetComposition', { text: 'shipin', selectionStart: 6, selectionEnd: 6 }); await c.send('Input.insertText', { text: '视频' }); A.equal(await root(v).locator('input').inputValue(), 'shi视频');
  await root(v).locator('input').fill(''); const del = row(v, 11).locator('.act button').last(); await del.focus(); const at1 = (await h.hist(I(3))).at; await h.until(async () => (await h.hist(I(3))).at > at1 + 100, 7000); await v.waitForTimeout(200); A.ok(await del.evaluate((b) => b.getRootNode().activeElement === b), '焦点还在删除按钮'); await v.keyboard.press('Enter'); await h.until(async () => !(await h.hist(I(11)))); A.equal((await vid(v)).id, I(3)); await v.waitForTimeout(200); A.equal(await root(v).evaluate((e) => e.shadowRoot.activeElement?.closest('.row')?.dataset.id), I(12), '删完焦点到下一条');
});
T('panel2', '视频放着时清空「看过」：不会自己又冒出来；撤销后继续记', async () => {
  await seedH(10, 11); const v = await loopVid(3); await openH(v); await root(v).locator('.ic[aria-label="清空看过"]').click(); await h.until(async () => !(await h.hist(I(3)))); await v.waitForTimeout(5800); A.equal(await h.hist(I(3)), undefined); A.equal(await h.hist(I(10)), undefined); A.match(await root(v).locator('.empty').textContent(), /看过的/);
  await h.sw.evaluate((x) => chrome.storage.local.set(x), { ['h:' + I(3)]: { id: I(3), t: 'x', c: '', d: 8, u: '', p: 1, n: 1, s: 1, pd: 8, at: 1, done: 0 } }); await h.until(async () => (await h.hist(I(3))).at > 1, 7000, '撤销后继续记');
});
T('panel2', '拖到底边：列表滚到头就停；Ctrl+点击不会开始拖', async () => {
  await reset(IT(...Array.from({ length: 30 }, (_, i) => i))); const p = await open('/'); await openPanel(p); const max = await root(p).locator('.body').evaluate((b) => b.scrollHeight - b.clientHeight), b = await root(p).locator('.body').boundingBox(), r0 = await row(p, 1).boundingBox();
  await p.mouse.move(r0.x + 180, r0.y + 30); await p.mouse.down(); await p.mouse.move(r0.x + 180, r0.y + 60, { steps: 4 }); await p.mouse.move(r0.x + 180, b.y + b.height + 30, { steps: 5 }); await p.waitForTimeout(2600); const top = await root(p).locator('.body').evaluate((x) => x.scrollTop); A.ok(top <= max + 1 && top > max - 5, `${top}/${max}`); await p.mouse.up(); await h.until(async () => (await h.ids())[29] === I(1));
  await root(p).locator('.body').evaluate((x) => { x.scrollTop = 0; }); const x = await row(p, 0).boundingBox(), before = (await h.ids()).join(); await p.evaluate(([id, X, Y]) => { const r = document.querySelector('bq-root').shadowRoot.querySelector(`.row[data-id="${id}"]`), o = (y, b) => ({ bubbles: true, composed: true, pointerType: 'mouse', pointerId: 9, clientX: X, clientY: y, button: 0, buttons: b }); r.dispatchEvent(new PointerEvent('pointerdown', o(Y, 1))); window.dispatchEvent(new PointerEvent('pointermove', o(Y + 150, 0))); window.dispatchEvent(new PointerEvent('pointerup', o(Y + 150, 0))); }, [I(0), x.x + 180, x.y + 30]); await p.waitForTimeout(300); A.equal((await h.ids()).join(), before, '右键菜单吞掉松手后不能变成拖动');
});
T('panel2', '收正在加载的标签页：标题是网址时不当标题用', async () => {
  const p = await open('/'); A.deepEqual(await h.sw.evaluate(() => ['www.bilibili.com/video/BV1', '某视频_哔哩哔哩_bilibili'].map(tabTitle)), ['', '某视频_哔哩哔哩_bilibili']); await p.close();
});
T('misc', '更新后重新注入：不刷新页面，只剩一套按钮和面板，还能用', async () => {
  await reset(IT(1)); const p = await open('/'); await h.until(() => p.locator('.bq-add').count()); await h.sw.evaluate(() => inject()); await h.sw.evaluate(() => inject()); await p.waitForTimeout(500); A.equal(await p.locator('bq-root').count(), 1); A.equal(await p.locator('.bq-add').count(), 25); await btn(p, 2).click(); await h.until(async () => (await h.ids()).length === 2); await h.until(async () => (await btn(p, 2).textContent()) === '2');
  const v = await open('/video/' + I(0)); await playing(v, 0); await h.sw.evaluate(() => inject()); await v.waitForTimeout(300); await toEnd(v); await playing(v, 1); await v.waitForTimeout(500); A.deepEqual(await h.ids(), [I(2)]);
});
T('misc', '1000 条历史打开够快；上限自动清最老的；500 个列表满了有提示', async () => {
  await reset(); await h.sw.evaluate(async (base) => { const o = {}; for (let i = 0; i < 1005; i++) { const id = C.av2bv(5e6 + i); o['h:' + id] = { id, t: '历史标题比较长的一条看看' + i, c: '', d: 600, u: 'UP', p: 1, n: 1, s: 100, pd: 600, at: base - i * 6e4, done: 0 }; } await chrome.storage.local.set(o); }, Date.now()); await h.until(() => h.sw.evaluate(async () => Object.keys(await chrome.storage.local.get(null)).filter((k) => k.startsWith('h:')).length === 1000), 9000);
  const p = await open('/'); await openPanel(p); const t = Date.now(); await root(p).locator('.tab').last().click(); await h.until(async () => (await root(p).locator('.row').count()) === 1000); A.ok(Date.now() - t < 1500, '用了 ' + (Date.now() - t)); await h.sw.evaluate(async () => setQ(Array.from({ length: 500 }, (_, i) => ({ id: C.av2bv(9e6 + i), t: 'x', c: 'x', d: 1, u: '' })))); await root(p).locator('.ic[aria-label="关闭"]').click(); await btn(p, 1).click(); await h.until(async () => /满了/.test(await root(p).locator('.toast').textContent()));
});
T('look', '各宽度截图量数：不压 B 站自带按钮、不横溢、深浅色底色对', async () => {
  const dir = process.env.SHOTS; await reset(IT(9, 1, 2, 3, 4, 5, 6, 8, 10, 11)); const out = [];
  for (const [w, hh, dark, url] of [[1280, 720, 0, '/'], [1440, 900, 1, '/?dark=1'], [1920, 1080, 0, '/'], [1720, 980, 1, `/video/${I(0)}?dark=1`], [1280, 720, 0, `/video/${I(0)}`]]) {
    const p = await open(url); await p.setViewportSize({ width: w, height: hh }); await p.waitForTimeout(300); const over = await p.evaluate(() => { const r = (e) => e.getBoundingClientRect(), D = [...document.querySelector('bq-root').shadowRoot.querySelectorAll('.round:not([hidden])')].map(r), N = document.querySelector('.palette-button-wrap, .fixed-sidenav-storage'), n = N && r(N); return D.filter((d) => n && d.right > n.left && d.left < n.right && d.bottom > n.top && d.top < n.bottom).length; }); A.equal(over, 0, w + ' 压住了自带按钮');
    if (dir) await p.screenshot({ path: `${dir}/dock_${w}_${dark}.png` }); await openPanel(p); await p.waitForTimeout(150); const m = await p.evaluate(() => { const s = document.querySelector('bq-root').shadowRoot, P = s.querySelector('.panel'), r = P.getBoundingClientRect(); return { bg: getComputedStyle(P).backgroundColor, in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, ovf: s.querySelector('.body').scrollWidth > s.querySelector('.body').clientWidth, tabs: s.querySelector('.head').scrollWidth > s.querySelector('.head').clientWidth, small: [...s.querySelectorAll('button')].filter((b) => b.offsetParent && (b.offsetWidth < 28 || b.offsetHeight < 28)).map((b) => b.className) }; });
    A.deepEqual(m, { bg: dark ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)', in: true, ovf: false, tabs: false, small: [] }, w + '/' + url); if (dir) await p.screenshot({ path: `${dir}/panel_${w}_${dark}${url.includes('video') ? 'v' : ''}.png` }); await p.close();
  }
});

T('look', '登录后右侧按钮多一排（真站量的尺寸）：悬浮球让开，窗口变矮挪到左边', async () => {
  await reset(IT(1, 2)); const p = await open('/?stack=1'); const hit = () => p.evaluate(() => { const r = (e) => e.getBoundingClientRect(), D = [...document.querySelector('bq-root').shadowRoot.querySelectorAll('.round:not([hidden])')].map(r); return { over: ['.palette-button-wrap', '.feed-roll-btn'].filter((s) => { const n = r(document.querySelector(s)); return D.some((d) => d.right > n.left && d.left < n.right && d.bottom > n.top && d.top < n.bottom); }), out: D.some((d) => d.left < 0 || d.top < 0 || d.right > innerWidth || d.bottom > innerHeight), n: D.length }; });
  for (const [w, hh] of [[1087, 904], [1280, 720], [1440, 900], [1100, 560]]) { await p.setViewportSize({ width: w, height: hh }); await p.waitForTimeout(250); const r = await hit(); A.ok(r.n > 0); A.deepEqual({ over: r.over, out: r.out }, { over: [], out: false }, w + 'x' + hh); }
});
T('look', '往下翻出现小窗播放器：面板让到上面，回顶复位', async () => {
  await reset(IT(1, 2, 3)); const v = await open('/video/' + I(0)); await playing(v, 0); await openPanel(v); const box = () => v.evaluate(() => { const r = document.querySelector('bq-root').shadowRoot.querySelector('.panel').getBoundingClientRect(); return innerHeight - r.bottom; }); A.equal(await box(), 24);
  await v.evaluate(() => { const c = document.querySelector('.bpx-player-container'); c.style.cssText = 'position:fixed;right:85px;bottom:50px;width:360px;height:203px;background:#000'; c.dataset.screen = 'mini'; }); await h.until(async () => (await box()) === 265); await v.evaluate(() => { const c = document.querySelector('.bpx-player-container'); c.style.cssText = 'height:500px'; c.dataset.screen = 'normal'; }); await h.until(async () => (await box()) === 24);
});

// ---- 没看完 ----
const half = (p) => root(p).locator('.row.h'), H30 = (i, s, o = {}) => ({ id: I(i), t: '视频' + i, u: 'UP', c: '', d: 150, pd: 150, s, p: 1, n: 1, at: Date.now() - i * 1000, done: 0, ...o }), putH = (...xs) => h.sw.evaluate((o) => chrome.storage.local.set(o), Object.fromEntries(xs.map((x) => ['h:' + x.id, x])));
T('half', '看一半关掉标签页：下次打开还在「没看完」，带进度，点了接着放；删掉就不再出现，能撤销', async () => {
  const v = await open('/video/' + I(30)); await playing(v, 30); await v.evaluate(() => { document.querySelector('video').currentTime = 60; }); await v.waitForTimeout(4200); const p = await open('/'); await openPanel(p); A.equal(await half(p).count(), 0, '还开着的不摆'); await v.close(); await p.reload(); await p.waitForSelector('bq-root', { state: 'attached' }); await openPanel(p); await h.until(async () => (await half(p).count()) === 1);
  A.match(await half(p).first().textContent(), /视频30.*剩 1 分钟/); await half(p).locator('.act button').last().click(); await h.until(async () => (await half(p).count()) === 0); await root(p).locator('.toast button').click(); await h.until(async () => (await half(p).count()) === 1);
  const [n] = await Promise.all([h.ctx.waitForEvent('page'), half(p).first().click()]); await playing(n, 30); await h.until(async () => (await vid(n)).t > 58, 6000, '接着上次的地方'); A.ok((await vid(n)).t < 75);
});
T('half', '按「下一个」跳过去的不算没看完；换着看的算；看完的不算', async () => {
  await reset(IT(31, 32)); const v = await open('/video/' + I(30)); await playing(v, 30); await v.evaluate(() => { document.querySelector('video').currentTime = 60; }); await v.waitForTimeout(4000); await v.keyboard.press('Shift+N'); await playing(v, 31); await v.evaluate(() => { document.querySelector('video').currentTime = 70; }); await v.waitForTimeout(4000);
  await openPanel(v); A.equal(await half(v).count(), 0, '跳过的 30 不该出现'); await root(v).locator(`.row.q[data-id="${I(32)}"]`).click(); await playing(v, 32); await v.mouse.move(200, 200); await h.until(async () => (await half(v).count()) === 1, 9000, '换走的 31 摆回来'); A.match(await half(v).first().textContent(), /视频31/); A.equal((await h.hist(I(30))).hid, 1);
  await root(v).locator('.tab').last().click(); await root(v).locator('.chip').click(); await h.until(async () => (await root(v).locator('.row').count()) === 2, 5000, '「看过」里筛没看完能找到两条');
});
T('half', '列表里看过一截的显示进度；「下一个就放它」顶到最前；有「没看完」时拖动照样准', async () => {
  await reset(IT(1, 2, 3, 4)); await putH(H30(35, 60), H30(36, 70), H30(37, 80), H30(3, 90), H30(38, 149), H30(39, 60, { done: 1 }), H30(34, 60, { x: 1 })); const p = await open('/'); await openPanel(p); const o = () => root(p).locator('.row.q').evaluateAll((r) => r.map((x) => x.dataset.id)); A.equal(await half(p).count(), 2); A.match(await root(p).locator('.day').first().textContent(), /全部/);
  A.match(await root(p).locator(`.row.q[data-id="${I(3)}"] small`).textContent(), /剩 1 分钟/); await root(p).locator(`.row.q[data-id="${I(3)}"] .act button`).first().click(); await h.until(async () => (await o()).join() === [3, 1, 2, 4].map(I).join()); A.equal(await root(p).locator('.row.q').first().locator('[data-k=top]').getAttribute('aria-disabled'), 'true', '已经第一个的顶按钮是灰的');
  const a = await root(p).locator(`.row.q[data-id="${I(4)}"]`).boundingBox(), b = await root(p).locator(`.row.q[data-id="${I(1)}"]`).boundingBox(); await p.mouse.move(a.x + 150, a.y + 30); await p.mouse.down(); await p.mouse.move(a.x + 150, a.y, { steps: 4 }); await p.mouse.move(a.x + 150, b.y + 10, { steps: 6 }); await p.mouse.up(); await h.until(async () => (await h.ids()).join() === [3, 4, 1, 2].map(I).join()); A.deepEqual(p.errs, []);
  await half(p).first().locator('.act button').first().click(); await h.until(async () => (await h.ids()).at(-1) === I(35)); await h.until(async () => !(await half(p).evaluateAll((r) => r.map((x) => x.dataset.id))).includes(I(35)));
});

T('half2', '接着放不到 3 秒就跳走：也不再摆；划掉的又点进去看几秒，还是划掉的，看久了才算', async () => {
  await reset(IT(31, 32)); await putH(H30(31, 60), H30(34, 60, { hid: 1 })); const v = await open('/video/' + I(30)); await playing(v, 30); await v.waitForTimeout(800); await v.keyboard.press('Shift+N'); await playing(v, 31); await v.waitForTimeout(750); await v.keyboard.press('Shift+N'); await playing(v, 32); await h.until(async () => (await h.hist(I(31))).hid === 1, 4000, '31 该划掉'); await v.close();
  const w = await open('/video/' + I(34)); await playing(w, 34); await w.waitForTimeout(4300); A.equal((await h.hist(I(34))).hid, 1, '只看几秒，还是划掉的'); await h.until(async () => !(await h.hist(I(34))).hid, 9000, '看久了就重新算');
});
T('half2', '键盘顶到最前再按一下回车不会删；鼠标顶不滚走、不抢焦点；双击只顶一条', async () => {
  await reset(IT(1, 2, 3, 4)); const p = await open('/'); await openPanel(p); await root(p).locator(`.row.q[data-id="${I(3)}"] [data-k=top]`).focus(); await p.keyboard.press('Enter'); await h.until(async () => (await h.ids())[0] === I(3)); await p.waitForTimeout(200); await p.keyboard.press('Enter'); await p.keyboard.down('Enter'); for (let i = 0; i < 6; i++) await p.keyboard.down('Enter'); await p.keyboard.up('Enter'); await p.waitForTimeout(300); A.deepEqual(await h.ids(), [3, 1, 2, 4].map(I)); A.equal(new URL(p.url()).pathname, '/');
  await h.setQ(Array.from({ length: 30 }, (_, i) => ({ id: I(i + 1), t: '条' + i, u: 'u', c: '', d: 60, a: 1 }))); await p.evaluate(() => document.querySelector('bq-root').shadowRoot.activeElement?.blur()); await h.until(async () => (await root(p).locator('.row.q').count()) === 30); const sc = (x) => root(p).locator('.body').evaluate((b, x) => { if (x != null) b.scrollTop = x; return b.scrollTop; }, x); await sc(900); const t = await root(p).locator('.row.q').evaluateAll((rs) => { const b = rs[0].closest('.body').getBoundingClientRect(); return rs.find((r) => r.getBoundingClientRect().top > b.top + 60).dataset.id; });
  await root(p).locator(`.row.q[data-id="${t}"] [data-k=top]`).dblclick(); await h.until(async () => (await h.ids())[0] === t); await p.waitForTimeout(250); A.ok(Math.abs((await sc()) - 900) < 3, '滚动位置不动 ' + (await sc())); A.equal((await h.ids())[1], I(1), '双击没顶两条'); A.equal(await p.evaluate(() => document.activeElement.tagName), 'BODY');
});
T('half2', '鼠标停在面板上时，别处关掉的视频不把列表挤下去，鼠标移开才摆出来', async () => {
  await reset(IT(1, 2, 3)); const p = await open('/'); await openPanel(p); const row = root(p).locator(`.row.q[data-id="${I(2)}"]`); await row.hover(); await p.waitForTimeout(1700); const y = (await row.boundingBox()).y; await putH(H30(35, 60)); await p.waitForTimeout(1800); A.equal((await row.boundingBox()).y, y, '手底下别挪'); A.equal(await half(p).count(), 0); await p.mouse.move(100, 300); await h.until(async () => (await half(p).count()) === 1);
  await half(p).first().hover(); await half(p).first().locator('.act button').last().click(); await h.until(async () => (await half(p).count()) === 0, 1500, '自己点的马上生效');
});
T('half2', '看过一截的从列表移出去，不从「没看完」冒出来，撤销都回来；倍速一改「几点看完」跟着变', async () => {
  await reset(IT(35, 33)); await putH(H30(35, 60)); const v = await open('/video/' + I(30)); await playing(v, 30); await openPanel(v); await root(v).locator(`.row.q[data-id="${I(35)}"] [data-k=x]`).click(); await h.until(async () => (await h.ids()).length === 1); await v.waitForTimeout(500); A.equal(await half(v).count(), 0); A.equal((await h.hist(I(35))).hid, 1); await root(v).locator('.toast button').click(); await h.until(async () => (await h.ids()).length === 2); await h.until(async () => !(await h.hist(I(35))).hid);
  await h.setQ([{ id: I(33), t: 'x', c: '', d: 14400, u: 'u', a: 1 }]); const txt = () => root(v).locator('.main').textContent(); await h.until(async () => /看完/.test(await txt())); const a = await txt(); await v.evaluate(() => { document.querySelector('video').playbackRate = 2; }); await h.until(async () => (await txt()) !== a, 2000, '倍速'); await h.setQ([{ id: I(33), t: 'x', c: '', d: 9e5, u: 'u', a: 1 }]); await h.until(async () => !/看完/.test(await txt()), 2000, '太久就不报几点');
});
T('half2', '自己点开的正好是列表第一条，三秒内拖到底：接第二条，不重放；特意再排一遍的照放', async () => {
  await reset(IT(1, 2)); const v = await open('/video/' + I(1)); await playing(v, 1); await toEnd(v); await playing(v, 2, 4000); await h.until(async () => (await h.ids()).length === 0); await v.waitForTimeout(3200); await h.setQ(IT(2, 3)); await toEnd(v); await h.until(async () => (await h.ids()).join() === I(3), 4000); A.ok(v.url().includes(I(2)), '特意再排的同一条，再放一遍');
});

// ---- 跳广告 ----
const F = require('./fx/ads.cjs'), at = (p) => p.evaluate(() => document.querySelector('video').currentTime), seek = (p, t) => p.evaluate((t) => { document.querySelector('video').currentTime = t; }, t), set = (k, v) => h.sw.evaluate(([k, v]) => chrome.storage.local.set({ [k]: v }), [k, v]), saved = () => h.sw.evaluate(async () => (await chrome.storage.local.get('saved')).saved || 0);
const adOpen = async (i) => { M.S.ads.length = 0; const v = await open('/video/' + I(i)); await playing(v, i); await h.until(() => M.S.ads.includes('弹幕' + i), 5000, '取弹幕'); await v.waitForTimeout(3200); return v; };
const clean = () => { M.S.subs = {}; M.S.dm = {}; M.S.points = {}; M.S.wrong = false; };
T('ads', '放到广告自动跳过去、说一声、能撤销；撤销后老实放完', async () => {
  clean(); M.S.subs[30] = F.subsAd; const v = await adOpen(30), say = () => root(v).locator('.ask').textContent();
  await seek(v, F.adAt - 6); await v.waitForTimeout(300); A.ok((await at(v)) < F.adAt, '没到就不该跳'); await h.until(async () => (await at(v)) >= F.adEnd - 4, 12000, '跳过去'); A.ok((await at(v)) < F.adEnd + 2, '没跳进正片 ' + (await at(v))); A.match(await say(), /跳过广告，省了 2\d 秒/); A.equal(await v.evaluate(() => document.querySelector('video').paused), false); await h.until(async () => (await saved()) > 20);
  await root(v).locator('.ask button').click(); await h.until(async () => (await at(v)) < F.adAt + 4); await v.waitForTimeout(2500); const t = await at(v); A.ok(t > F.adAt - 2 && t < F.adAt + 9, '撤销后接着放广告，不再跳 ' + t); await h.until(async () => (await saved()) < 3); A.match(await root(v).locator('.ask').textContent(), /像广告跳到 1:2\d/); await root(v).locator('.ask button').click(); await h.until(async () => (await at(v)) >= F.adEnd - 4); A.deepEqual(v.errs, []);
});
T('ads', '自己拖进广告里看：不跳，给个按钮；放出去按钮就收', async () => {
  clean(); M.S.subs[30] = F.subsAd; const v = await adOpen(30); await seek(v, F.adAt + 8); await v.waitForTimeout(1500); const t = await at(v); A.ok(t < F.adAt + 12, '不该跳 ' + t); A.equal(await root(v).locator('.ask').isVisible(), true); await seek(v, F.adEnd + 5); await h.until(async () => !(await root(v).locator('.ask').isVisible()));
  await seek(v, F.adAt - 2); await h.until(async () => (await at(v)) >= F.adEnd - 4, 8000, '从前面重新放过来还是会跳');
});
T('ads', '关掉开关：只给按钮不自动跳；开关记得住，两个标签页一致', async () => {
  clean(); M.S.subs[30] = F.subsAd; const v = await adOpen(30); await openPanel(v); const sw = root(v).locator('.opt'); A.equal(await sw.getAttribute('aria-checked'), 'true'); await sw.click(); await h.until(async () => (await sw.getAttribute('aria-checked')) === 'false');
  await seek(v, F.adAt - 1); await v.waitForTimeout(2600); A.ok((await at(v)) < F.adAt + 5); A.equal(await root(v).locator('.ask').isVisible(), true); const p = await open('/'); await openPanel(p); A.equal(await root(p).locator('.opt').getAttribute('aria-checked'), 'false');
});
T('ads', '撤销之后往回拖：还是不跳；跳广告的提示不顶掉「清空」的撤销', async () => {
  clean(); M.S.subs[30] = F.subsAd; await h.setQ(IT(1, 2, 3)); const v = await adOpen(30); await openPanel(v); await seek(v, F.adAt - 2); await v.waitForTimeout(300); await root(v).locator('.head .ic').first().click(); await h.until(async () => (await h.ids()).length === 0); await h.until(async () => (await at(v)) >= F.adEnd - 4);
  await root(v).locator('.toast button').click(); await h.until(async () => (await h.ids()).length === 3, 3000, '清空还能撤销'); await root(v).locator('.ask button').click(); await h.until(async () => (await at(v)) < F.adAt + 4); await v.waitForTimeout(3300); await seek(v, F.adAt - 3); await v.waitForTimeout(5000); const t = await at(v); A.ok(t < F.adAt + 5, '撤销过的不再跳 ' + t); A.deepEqual(v.errs, []);
});
T('ads', '片尾是广告：跳到离结尾 5 秒，来得及撤销；换到下一个后提示收掉', async () => {
  clean(); M.S.points[30] = [{ from: 100, to: 150, content: '恰饭时间' }]; await h.setQ(IT(33)); const v = await adOpen(30); await seek(v, 98); await h.until(async () => (await at(v)) > 140); A.ok((await at(v)) < 147, '不能一下跳到头'); await root(v).locator('.ask button').click(); await h.until(async () => (await at(v)) < 104); await v.waitForTimeout(1500); await seek(v, 148.5); await playing(v, 33); await v.waitForTimeout(600); A.equal(await root(v).locator('.ask').isVisible(), false); A.ok((await at(v)) < 20);
});
T('ads2', '只靠弹幕：两人报时间又有人喊广告，自动跳', async () => {
  clean(); const bg = Array.from({ length: 40 }, (_, k) => [50 + k, '哈哈' + k, 'z' + k]); M.S.dm[31] = F.dm([[60, '空降01:35', 'a'], [61, '跳伞1:35', 'b'], [63, '接广了', 'c'], [64, '恭喜恰饭', 'd'], ...bg]); const v = await adOpen(31); await seek(v, 56); await h.until(async () => (await at(v)) >= 94, 9000, '跳到 1:35'); A.ok((await at(v)) < 98);
});
T('ads2', '塞来别的视频的字幕、被限流、短视频：都不跳也不报错，限流后不再问', async () => {
  clean(); M.S.subs[32] = F.subsAd; M.S.wrong = true; const v = await adOpen(32); await seek(v, F.adAt - 1); await v.waitForTimeout(2500); A.ok((await at(v)) < F.adAt + 5, '别人的字幕不能用'); A.deepEqual(v.errs, []); await v.close();
  M.S.wrong = false; M.S.mode = '412'; M.S.ads.length = 0; const w = await open('/video/' + I(30)); await playing(w, 30); await h.until(() => M.S.ads.length); await w.waitForTimeout(1200); const n = M.S.ads.length; A.ok(n <= 2, '第一声限流就停手 ' + n); await w.reload(); await playing(w, 30); await w.waitForTimeout(1500); A.equal(M.S.ads.length, n, '限流后歇着'); M.S.mode = 'ok'; await w.close();
  M.S.ads.length = 0; const s = await open('/video/' + I(1)); await playing(s, 1); await s.waitForTimeout(1500); A.equal(M.S.ads.length, 0, '一分半以下的不查');
});
T('ads2', '全屏里也跳、提示看得见；换下一个视频后旧段落不留', async () => {
  clean(); M.S.subs[30] = F.subsAd; await h.setQ(IT(33)); const v = await adOpen(30); await v.evaluate(() => document.querySelector('.bpx-player-container').requestFullscreen()); await seek(v, F.adAt - 1); await h.until(async () => (await at(v)) >= F.adEnd - 4); A.ok(await v.evaluate(() => { const r = document.querySelector('bq-root').shadowRoot.querySelector('.ask').getBoundingClientRect(); return !!document.fullscreenElement && r.width > 50 && r.right <= innerWidth && r.bottom <= innerHeight; }));
  await seek(v, 148); await playing(v, 33); await v.waitForTimeout(3300); await seek(v, F.adAt - 1); await v.waitForTimeout(2500); A.ok((await at(v)) < F.adAt + 5, '下一个视频没有广告'); A.ok(await v.evaluate(() => !!document.fullscreenElement));
});

(async () => {
  const want = process.argv.slice(2); M = await mock(); h = await H({ port: M.port }); let bad = 0;
  for (const t of tests.filter((t) => !want.length || want.includes(t.g))) { const t0 = Date.now(); try { await reset(); const r = await t.fn(); console.log(`✔ [${t.g}] ${t.name} ${Date.now() - t0}ms${r ? ' ⚠ ' + r : ''}`); } catch (e) { bad++; console.log(`✖ [${t.g}] ${t.name}\n    ${(e.message || e).split('\n').slice(0, 14).join('\n    ')}\n    ${(e.stack || '').split('\n').find((l) => /e2e\.cjs/.test(l)) || ''}`); } }
  await h.close(); M.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('起不来', e); process.exit(2); });
