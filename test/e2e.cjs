// node test/e2e.cjs [组名…]；每组一个独立浏览器
const A = require('node:assert/strict'), mock = require('./mock.cjs'), H = require('./h.cjs'), C = require('../src/core.js');
const W = 'https://www.bilibili.com'; let M, h; const I = (i) => M.id(i), IT = (...n) => n.map((i) => ({ id: I(i), t: M.VID[I(i)]?.title || '没了的视频', c: '', d: 480, u: 'UP', a: 1 }));
const tests = [], T = (g, name, fn) => tests.push({ g, name, fn });
const btn = (p, i) => p.locator(`.feed-card:has(a[href*="${I(i)}"]) .bq-add`), root = (p) => p.locator('bq-root');
const open = async (url) => { const p = await h.ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); await p.goto(url.startsWith('http') ? url : W + url); await p.waitForSelector('bq-root', { state: 'attached' }); return p; };
const vid = (p) => p.evaluate(() => { const v = document.querySelector('video'); return { id: location.pathname.match(/BV\w+/)?.[0], t: v.currentTime, paused: v.paused, ended: v.ended, rate: v.playbackRate, h1: document.querySelector('h1').textContent, cm: document.querySelector('#comments').textContent, mark: window.__mark, ev: window.__ev }; });
const playing = (p, i, ms) => h.until(async () => { const v = await vid(p); return v.id === I(i) && v.h1 === M.VID[I(i)].title && !v.paused && v.t > 0.05 && v; }, ms || 12000, '放到视频' + i);
const toEnd = (p) => p.evaluate(() => { const v = document.querySelector('video'); v.currentTime = 7.4; }), reset = async (q = []) => { await h.sw.evaluate(async () => { Object.assign(ops, globalThis.real); globalThis.real = null; await chrome.storage.local.clear(); await chrome.storage.session.clear(); }); await h.setQ(q); for (const p of h.ctx.pages().slice(1)) await p.close(); };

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
  await v.locator('textarea').focus(); await v.keyboard.press('Shift+N'); await v.waitForTimeout(500); A.equal(await v.locator('textarea').inputValue(), 'N'); A.equal((await h.ids()).length, 3); await v.evaluate(() => document.activeElement.blur()); await v.keyboard.press('Shift+N'); await v.keyboard.press('Shift+N'); await playing(v, 2); A.deepEqual(await h.ids(), [I(3), I(4), I(1)], '跳过去的 1 没看完，排到最后');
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
  await h.until(async () => /2 个放不了/.test(await root(v).locator('.toast').textContent())); await openPanel(v); await root(v).locator('.tab').nth(1).click(); await h.until(async () => /没放成/.test(await row(v, 66).locator('small').textContent()));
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
  await reset(IT(1, 2)); const v = await open('/video/' + I(1)); await h.until(async () => (await vid(v)).t > 0.05); await v.keyboard.press('Shift+N'); await playing(v, 2); A.deepEqual(await h.ids(), [I(1)], '没看完，排到最后'); await h.until(() => h.hist(I(2)).then((x) => x?.s > 2)); await h.setQ(IT(2)); await v.evaluate(() => { document.querySelector('video').currentTime = 6; }); await v.keyboard.press('Shift+N'); await h.until(async () => (await vid(v)).t < 2, 3000); A.deepEqual(await h.ids(), []);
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
  await p.evaluate(() => document.activeElement.blur()); await root(p).locator('.tab').nth(1).click(); A.equal(await p.evaluate(() => document.activeElement.tagName), 'BODY'); await root(p).locator('.tab').first().focus(); await p.keyboard.press('Escape'); await root(p).locator('.panel').waitFor({ state: 'hidden' });
});
T('panel', '看过：自动记录、按天分组、搜索、删除撤销、点回去、再排进列表', async () => {
  await reset(); const v = await open('/video/' + I(3)); await playing(v, 3); await h.until(async () => (await h.hist(I(3)))?.s > 2); const now = Date.now(); await h.sw.evaluate((x) => chrome.storage.local.set(x), Object.fromEntries([[10, 0, 1], [11, 864e5, 0], [12, 864e5 * 3, 0]].map(([i, ago, done]) => ['h:' + I(i), { id: I(i), t: '老视频' + i, c: '', d: 600, u: '阿婆' + i, p: 1, n: 1, s: 125, pd: 600, at: now - ago - 1000, done }])));
  await openPanel(v); await root(v).locator('.tab').nth(1).click(); await h.until(async () => (await order(v)).length === 4); A.equal(await root(v).locator('.day').first().textContent(), '今天'); A.ok((await root(v).locator('.day').count()) >= 3); A.match(await row(v, 11).locator('small').textContent(), /看到 2:05/); A.match(await row(v, 10).locator('small').textContent(), /看完/);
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
const loopVid = async (i) => { const v = await open('/video/' + I(i)); await playing(v, i); await v.evaluate(() => { document.querySelector('video').loop = true; }); await h.until(() => h.hist(I(i)), 6000); return v; }, openH = async (v) => { await openPanel(v); await root(v).locator('.tab').nth(1).click(); await h.until(() => root(v).locator('.row').count()); };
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
  const p = await open('/'); await openPanel(p); const t = Date.now(); await root(p).locator('.tab').nth(1).click(); await h.until(async () => (await root(p).locator('.row').count()) === 1000); A.ok(Date.now() - t < 1500, '用了 ' + (Date.now() - t)); await h.sw.evaluate(async () => setQ(Array.from({ length: 500 }, (_, i) => ({ id: C.av2bv(9e6 + i), t: 'x', c: 'x', d: 1, u: '' })))); await root(p).locator('.ic[aria-label="关闭"]').click(); await btn(p, 1).click(); await h.until(async () => /满了/.test(await root(p).locator('.toast').textContent()));
});
T('look', '各宽度截图量数：不压 B 站自带按钮、不横溢、深浅色底色对', async () => {
  const dir = process.env.SHOTS; await reset(IT(9, 1, 2, 3, 4, 5, 6, 8, 10, 11)); const out = [];
  for (const [w, hh, dark, url, black] of [[1280, 720, 1, '/', 1], [1280, 720, 1, `/video/${I(0)}`, 1], [1280, 720, 0, '/'], [1440, 900, 1, '/?dark=1'], [1920, 1080, 0, '/'], [1720, 980, 1, `/video/${I(0)}?dark=1`], [1280, 720, 0, `/video/${I(0)}`]]) {
    await h.sw.evaluate((black) => chrome.storage.local.set({ conf: { look: { black } } }), !!black);   // 开着整站纯黑，面板跟着黑；关掉就看网页本身的深浅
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
T('half', '按「下一个」跳过去的：随手点开的还在「没看完」；排着的没看完，换走了回列表最前', async () => {
  await reset(IT(31, 32)); const v = await open('/video/' + I(30)); await playing(v, 30); await v.evaluate(() => { document.querySelector('video').currentTime = 60; }); await v.waitForTimeout(4000); await v.keyboard.press('Shift+N'); await playing(v, 31); await v.evaluate(() => { document.querySelector('video').currentTime = 70; }); await v.waitForTimeout(4000);
  await openPanel(v); await h.until(async () => (await half(v).count()) === 1, 6000, '跳过的 30 在「没看完」'); A.match(await half(v).first().textContent(), /视频30/); await root(v).locator(`.row.q[data-id="${I(32)}"]`).click(); await playing(v, 32); await v.mouse.move(200, 200); await h.until(async () => (await root(v).locator('.row.q').count()) === 1, 9000, '换走的 31 摆回来'); A.deepEqual(await h.ids(), [I(31)]); A.equal(await half(v).count(), 1); A.match(await half(v).first().textContent(), /视频30/); A.ok(!(await h.hist(I(30))).hid);
  await root(v).locator('.tab').nth(1).click(); await root(v).locator('.chip').first().click(); await h.until(async () => (await root(v).locator('.row').count()) === 2, 5000, '「看过」里筛没看完能找到两条');
});
T('half', '列表里看过一截的显示进度；「下一个就放它」顶到最前；有「没看完」时拖动照样准', async () => {
  await reset(IT(1, 2, 3, 4)); await putH(H30(35, 60), H30(36, 70), H30(37, 80), H30(3, 90), H30(38, 149), H30(39, 60, { done: 1 }), H30(34, 60, { x: 1 })); const p = await open('/'); await openPanel(p); const o = () => root(p).locator('.row.q').evaluateAll((r) => r.map((x) => x.dataset.id)); A.equal(await half(p).count(), 2); A.match(await root(p).locator('.day').first().textContent(), /全部/);
  A.match(await root(p).locator(`.row.q[data-id="${I(3)}"] small`).textContent(), /剩 1 分钟/); await root(p).locator(`.row.q[data-id="${I(3)}"] .act button`).first().click(); await h.until(async () => (await o()).join() === [3, 1, 2, 4].map(I).join()); A.equal(await root(p).locator('.row.q').first().locator('[data-k=top]').getAttribute('aria-disabled'), 'true', '已经第一个的顶按钮是灰的');
  await root(p).locator('.body').evaluate((b) => { b.scrollTop = 999; });   // 先滚到底：半截露在外面的行一拖就会自动滚，量好的位置就不准了
  const a = await root(p).locator(`.row.q[data-id="${I(4)}"]`).boundingBox(), b = await root(p).locator(`.row.q[data-id="${I(1)}"]`).boundingBox(); await p.mouse.move(a.x + 150, a.y + 30); await p.mouse.down(); await p.mouse.move(a.x + 150, a.y, { steps: 4 }); await p.mouse.move(a.x + 150, b.y + 10, { steps: 6 }); await p.mouse.up(); await h.until(async () => (await h.ids()).join() === [3, 4, 1, 2].map(I).join()); A.deepEqual(p.errs, []);
  await half(p).first().locator('.act button').first().click(); await h.until(async () => (await h.ids()).at(-1) === I(35)); await h.until(async () => !(await half(p).evaluateAll((r) => r.map((x) => x.dataset.id))).includes(I(35)));
});

const lim = (x) => h.sw.evaluate((x) => chrome.storage.local.set({ lim: x }), x), getLim = () => h.sw.evaluate(async () => (await chrome.storage.local.get('lim')).lim);
T('lim', '放完这个就停：停在结尾，不接下一个，也不让 B 站自己连播；点「接着放下一个」才放', async () => {
  await reset(IT(2, 3)); const v = await open('/video/' + I(1)); await playing(v, 1); await openPanel(v); const c = root(v).locator('.lim .chip').nth(2); await c.click(); await h.until(async () => (await getLim())?.one === 1); A.equal(await c.getAttribute('aria-pressed'), 'true');
  await v.evaluate(() => { document.querySelector('video').currentTime = 6; }); await h.until(async () => (await vid(v)).paused, 6000, '停下'); await v.waitForTimeout(2500); const s = await vid(v); A.equal(s.id, I(1)); A.equal(s.paused, true); A.deepEqual(await h.ids(), [I(2), I(3)]); A.equal((await h.hist(I(1))).done, 1); A.equal(await getLim(), null);
  A.match(await root(v).locator('.ask').textContent(), /先停在这/); await root(v).locator('.ask button').click(); await playing(v, 2); await v.waitForTimeout(400); A.equal(await root(v).locator('.ask').isVisible(), false); A.deepEqual(v.errs, []);
});
T('lim', '到点就停，进度留着；「再看 10 分钟」接着放；再点一下亮着的是取消', async () => {
  await reset(IT(2)); const v = await open('/video/' + I(30)); await playing(v, 30); const now = Date.now(); await lim({ at: now + 1500, m: 30, set: now }); await h.until(async () => (await vid(v)).paused, 6000, '停下'); await v.waitForTimeout(800); const s = await vid(v); A.equal(s.id, I(30)); A.deepEqual(await h.ids(), [I(2)]);
  A.match(await root(v).locator('.ask').textContent(), /到点了/); await root(v).locator('.ask button').click(); await h.until(async () => !(await vid(v)).paused); const l = await getLim(); A.ok(l.at - Date.now() > 590e3 && l.at - Date.now() <= 600e3); await openPanel(v); A.match(await root(v).locator('.lim span').textContent(), /还剩 10 分钟/);
  const c = root(v).locator('.lim .chip').first(); await c.click(); await h.until(async () => (await getLim()) === null); await c.click(); await h.until(async () => (await getLim())?.m === 30); A.match(await root(v).locator('.lim span').textContent(), /还剩 30 分钟/); await c.click(); await h.until(async () => (await getLim()) === null); A.equal(await root(v).locator('.lim span').textContent(), '到点停');
});
T('lim', '在首页设的，视频页里也算；没设的时候照样接着放', async () => {
  await reset(IT(1, 2)); const p = await open('/'); await openPanel(p); await root(p).locator('.lim .chip').nth(2).click(); await h.until(async () => (await getLim())?.one === 1); const [v] = await Promise.all([h.ctx.waitForEvent('page'), root(p).locator('.main').click()]); await playing(v, 1); await toEnd(v); await h.until(async () => (await vid(v)).paused, 6000, '停下'); await v.waitForTimeout(1500); A.equal((await vid(v)).id, I(1));
  await v.locator('video').evaluate((x) => { x.currentTime = 1; return x.play(); }); await v.waitForTimeout(3600); await toEnd(v); await playing(v, 2);
});
const fake = (o) => h.sw.evaluate((o) => { globalThis.real ||= { ...ops }; globalThis.calls = [];   // reset 时换回真的，不然后面的组一直拿到假名单
  for (const [k, v] of Object.entries(o)) ops[k] = async (m) => { calls.push([k, m.id || m.force || '']); return v; }; }, o), calls = (k) => h.sw.evaluate((k) => calls.filter((x) => x[0] === k), k);
T('fol', '关注：第三页，不自动进列表；加号排进去就从这页消失；不想看的能撤销；点标题马上放', async () => {
  await reset(IT(9)); await fake({ follow: { ok: true, login: true, items: [1, 2, 3].map((i) => ({ ...IT(i)[0], pub: Date.now() - i * 36e5, why: i === 1 ? '常看' : '' })) }, followHide: { ok: 1 }, followShow: { ok: 1 } });
  const p = await open('/'); await openPanel(p); await root(p).locator('.tab').nth(2).click(); await h.until(() => root(p).locator('.row').count().then((n) => n === 3)); A.deepEqual(await h.ids(), [I(9)]); A.match(await row(p, 1).locator('small').textContent(), /^常看 · UP · 1 小时前$/);
  A.equal(await root(p).locator('.foot').isVisible(), false); await row(p, 1).locator('[data-k=plus]').click(); await h.until(async () => (await h.ids()).join() === [I(9), I(1)].join()); await h.until(() => root(p).locator('.row').count().then((n) => n === 2));
  await row(p, 2).locator('[data-k=x]').click(); await h.until(() => root(p).locator('.row').count().then((n) => n === 1)); A.deepEqual(await calls('followHide'), [['followHide', I(2)]]); await root(p).locator('.toast button').click(); await h.until(async () => (await calls('followShow')).length === 1);
  const [v] = await Promise.all([h.ctx.waitForEvent('page'), row(p, 3).locator('p').click()]); await playing(v, 3); A.deepEqual(p.errs, []);
});
T('fol', '没登录、取不到、空的各说各的；「稍后再看」新加的说一声能撤销，旧的给按钮搬、不搬了就收起', async () => {
  await reset(IT(9)); await fake({ follow: { ok: true, login: false, items: [] }, later: { ok: true, login: true, n: 0, items: [], old: 24 }, bring: { ok: true, n: 2, left: 0, items: IT(1, 2).map((item, index) => ({ item, index })) }, laterOff: { ok: 1 } });
  const p = await open('/'); await openPanel(p); const o = root(p).locator('.old'); await h.until(() => o.count()); A.match(await o.textContent(), /稍后再看」里的 24 个/); await o.locator('.tool').click(); await h.until(async () => /搬了 2 个/.test(await root(p).locator('.toast').textContent())); A.equal(await o.count(), 0);
  await root(p).locator('.tab').nth(2).click(); await h.until(async () => /登录 B 站/.test(await root(p).locator('.empty').textContent())); await fake({ follow: { ok: false }, later: { ok: true, n: 1, old: 3, items: IT(4).map((item, index) => ({ item, index })) }, laterOff: { ok: 1 } }); await h.setQ(IT(9, 4)); await p.close();
  const p2 = await open('/'); await h.until(async () => /新加的 1 个排进来了/.test(await root(p2).locator('.toast').textContent()), 6000, '说一声'); await root(p2).locator('.toast button').click(); await h.until(async () => (await h.ids()).join() === I(9)); await openPanel(p2); await h.until(() => root(p2).locator('.old').count()); await root(p2).locator('.old [data-k=x]').click(); await h.until(async () => (await calls('laterOff')).length === 1); A.equal(await root(p2).locator('.old').count(), 0);
});
const ask = (p) => root(p).locator('.ask'), jumpTo = (p, t) => p.evaluate((t) => { document.querySelector('video').currentTime = t; }, t), stopped = (p) => p.evaluate(() => (document.querySelector('#movie_player video') || document.querySelector('video')).paused);
T('lim2', 'B 站和 YouTube 同时在放：到点两个都停；停过之后新开的不拦', async () => {
  await reset(); const v = await open('/video/' + I(30)), y = await open('https://www.youtube.com/watch?v=' + M.Y.id(30)); await playing(v, 30); await h.until(() => y.evaluate(() => { const x = document.querySelector('#movie_player video'); return !x.paused && x.currentTime > 1; }), 9000); const n = Date.now(); await lim({ at: n + 900, m: 30, set: n - 18e5 });
  await h.until(async () => (await stopped(v)) && (await stopped(y)), 6000, '两个都停'); A.match(await ask(v).textContent(), /到点了/); A.match(await ask(y).textContent(), /到点了/); const z = await open('/video/' + I(31)); await playing(z, 31); await z.waitForTimeout(1500); A.equal(await stopped(z), false); A.deepEqual([...v.errs, ...y.errs, ...z.errs], []);
});
T('lim2', '「放完这个」跟着标签页：关了就作废，别的视频放完照样接；别的页上不亮', async () => {
  await reset(IT(3)); const a = await open('/video/' + I(30)); await playing(a, 30); await a.waitForTimeout(700); await openPanel(a); await root(a).locator('.lim .chip').nth(2).click(); await h.until(async () => (await getLim())?.pg > 0); const b = await open('/video/' + I(1)); await playing(b, 1); await openPanel(b); A.equal(await root(b).locator('.lim .chip').nth(2).getAttribute('aria-pressed'), 'false'); await toEnd(b); await playing(b, 3); A.ok((await getLim())?.one); await a.close(); await h.until(async () => (await getLim()) === null, 3000, '关了就作废');
});
T('lim2', '番剧页、「稍后再看」连播页：到点照停', async () => {
  for (const u of ['/list/watchlater?i=30', '/bangumi/play/ep1?i=30']) { await reset(); const p = await open(u); await h.until(async () => (await vid(p)).t > 0.5); const n = Date.now(); await lim({ at: n + 300, m: 30, set: n - 18e5 }); await h.until(() => stopped(p), 4000, u); A.match(await ask(p).textContent(), /到点了/); await ask(p).locator('button').click(); await h.until(async () => !(await stopped(p))); A.deepEqual(p.errs, []); }
});
T('lim2', '多 P：停在 P1，点「接着放下一个」放的是 P2；拖到最末也不会自己跳 P2', async () => {
  await reset(IT(3)); const v = await open('/video/' + I(20)); await h.until(async () => (await vid(v)).t > 1); await lim({ one: 1, set: Date.now() }); await v.waitForTimeout(600); await jumpTo(v, 8); await h.until(() => stopped(v), 4000); await v.waitForTimeout(3200); A.ok(!/p=2/.test(v.url()), v.url()); A.equal((await vid(v)).id, I(20)); await ask(v).locator('button').click(); await h.until(() => /p=2/.test(v.url()), 6000, '接 P2'); A.deepEqual(await h.ids(), [I(3)]);
});
T('fix', '「再看 10 分钟」之后按钮亮着，点一下就取消；关注页上清空不会清掉「看过」；列表满了说一声', async () => {
  await reset(); M.S.feed = [[1, '老周', 1], [2, '老周', 2]]; await putH(H30(35, 60)); const p = await open('/'), n = Date.now(); await lim({ at: n + 6e5, m: 10, set: n }); await openPanel(p); const c = root(p).locator('.lim .chip').first(); A.equal(await c.textContent(), '10 分'); A.equal(await c.getAttribute('aria-pressed'), 'true'); await c.click(); await h.until(async () => (await getLim()) === null); A.equal(await c.textContent(), '30 分');
  await root(p).locator('.tab').nth(1).click(); await root(p).locator('.row').first().waitFor(); await root(p).locator('.tab').nth(2).evaluate((t) => { t.click(); t.closest('.head').querySelector('[data-k=trash]').click(); }); await p.waitForTimeout(500); A.ok(await h.sw.evaluate((k) => chrome.storage.local.get(k).then((r) => !!r[k]), 'h:' + I(35)));
  await h.until(async () => (await order(p)).length === 2); await h.setQ(Array.from({ length: 500 }, (_, i) => ({ id: C.av2bv(90000 + i), t: 'x', c: '', d: 9, u: '', a: 1 }))); await p.waitForTimeout(300); await root(p).locator('.row').first().locator('.t, b, span').first().click().catch(() => {}); await h.until(async () => /列表满了/.test(await root(p).locator('.toast').textContent()), 3000); M.S.feed = null;
});
T('fix', '名单更新时鼠标停在上面：不在手底下换行，移开再换；「移出」的撤销不被「新加的」顶掉', async () => {
  await reset(IT(5, 6)); M.S.feed = [[1, '老周', 2], [2, '老周', 3]]; let p = await open('/'); await openPanel(p); await root(p).locator('.tab').nth(2).click(); await h.until(async () => (await order(p)).length === 2); await h.sw.evaluate(async () => { const k = 'follow:bili', x = (await chrome.storage.local.get(k))[k]; await chrome.storage.local.set({ [k]: { ...x, at: Date.now() - 36e5 } }); });
  M.S.feed = [[4, '小吴', 0.1], [1, '老周', 2], [2, '老周', 3]]; M.S.feedMs = 1500; await root(p).locator('.tab').nth(0).click(); await root(p).locator('.tab').nth(2).click(); await root(p).locator('.row').first().hover(); const was = await order(p); await p.waitForTimeout(3300); A.deepEqual(await order(p), was); await p.mouse.move(5, 5); await h.until(async () => (await order(p)).length === 3); M.S.feed = null; M.S.feedMs = 0; await p.close();
  const t = Math.floor(Date.now() / 1000); M.S.toview = [[1, t - 9000]]; await h.sw.evaluate(() => chrome.storage.local.remove('later')); p = await open('/'); await h.until(async () => (await h.sw.evaluate(async () => (await chrome.storage.local.get('later')).later))?.m, 6000); await openPanel(p); M.S.toview = [[2, t + 5], [1, t - 9000]]; await h.sw.evaluate(async () => { const x = (await chrome.storage.local.get('later')).later; await chrome.storage.local.set({ later: { ...x, tried: 0 } }); }); await row(p, 5).locator('[data-k=x]').click(); await h.until(async () => /已移出/.test(await root(p).locator('.toast').textContent())); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await h.until(async () => (await h.ids()).includes(I(2)), 4000); A.match(await root(p).locator('.toast').textContent(), /已移出/); await h.until(async () => /新加的 1 个/.test(await root(p).locator('.toast').textContent()), 9000); M.S.toview = null;
});
T('later', '手机上加一个，电脑列表里自己出现：旧的不动；撤销、看完都不会又冒出来；没登录不吭声', async () => {
  const t0 = Math.floor(Date.now() / 1000) - 9e6; await reset(IT(9)); M.S.toview = null; let p = await open('/'); await openPanel(p); await p.waitForTimeout(600); A.equal(await root(p).locator('.old').count(), 0); A.equal(await root(p).locator('.toast').isVisible(), false); await p.close();
  await reset(IT(9)); M.S.toview = [[1, t0], [2, t0 + 5]]; p = await open('/'); await openPanel(p); await h.until(() => root(p).locator('.old').count()); A.match(await root(p).locator('.old').textContent(), /里的 2 个/); A.deepEqual(await h.ids(), [I(9)]);
  const again = async () => { await h.sw.evaluate(async () => { const s = (await chrome.storage.local.get('later')).later; s.tried = 0; await chrome.storage.local.set({ later: s }); }); await p.close(); p = await open('/'); };
  M.S.toview.push([3, Math.floor(Date.now() / 1000)]); await again(); await h.until(async () => (await h.ids()).join() === [I(9), I(3)].join(), 8000, '新加的进来'); A.match(await root(p).locator('.toast').textContent(), /新加的 1 个排进来了/); A.equal((await h.q())[1].t, M.VID[I(3)].title);
  await root(p).locator('.toast button').click(); await h.until(async () => (await h.ids()).join() === I(9)); await again(); await p.waitForTimeout(3400); A.deepEqual(await h.ids(), [I(9)], '撤销过的不再进来');
  await openPanel(p); await root(p).locator('.old .tool').click(); await h.until(async () => (await h.ids()).join() === [I(9), I(1), I(2)].join()); await root(p).locator('.toast button').click(); await h.until(async () => (await h.ids()).join() === I(9)); await h.until(() => root(p).locator('.old').count().then((n) => n === 1), 3000, '按钮回来'); A.deepEqual(p.errs, []); M.S.toview = null;
});
T('later', '关注页走真链路：常看的人排前面，看过的不出现；划掉的重开也不回来；没登录给一句话', async () => {
  await reset(IT(9)); M.S.feed = [[1, '路人', 1], [2, '老周', 5], [3, '路人乙', 2], [4, '老周', 6]]; const now = Date.now(); await h.sw.evaluate((xs) => chrome.storage.local.set(Object.fromEntries(xs.map((x) => ['h:' + x.id, x]))), [20, 21, 22, 3].map((i) => ({ id: I(i), t: '旧片', c: '', d: 480, u: '老周', p: 1, n: 1, s: 470, pd: 480, at: now - 864e5, done: 1 })));
  let p = await open('/'); await openPanel(p); await root(p).locator('.tab').nth(2).click(); await h.until(async () => (await order(p)).length === 3); A.deepEqual(await order(p), [I(2), I(4), I(1)]); A.match(await row(p, 2).locator('small').textContent(), /^常看 · 老周 · 5 小时前$/);
  await row(p, 1).locator('[data-k=x]').click(); await h.until(async () => (await order(p)).length === 2); await p.close(); p = await open('/'); await openPanel(p); await root(p).locator('.tab').nth(2).click(); await h.until(async () => (await order(p)).length > 0); A.deepEqual(await order(p), [I(2), I(4)]); A.deepEqual(await h.ids(), [I(9)]); A.deepEqual(p.errs, []); await p.close();
  M.S.feed = null; await reset(); p = await open('/'); await openPanel(p); await root(p).locator('.tab').nth(2).click(); await h.until(async () => /登录 B 站/.test(await root(p).locator('.empty').textContent()));
});
T('half2', '接着放不到 3 秒就跳走：还排着，放到最后；划掉的又点进去看几秒，还是划掉的，看久了才算', async () => {
  await reset(IT(31, 32)); await putH(H30(31, 60), H30(34, 60, { hid: 1 })); const v = await open('/video/' + I(30)); await playing(v, 30); await v.waitForTimeout(800); await v.keyboard.press('Shift+N'); await playing(v, 31); await v.waitForTimeout(750); await v.keyboard.press('Shift+N'); await playing(v, 32); await h.until(async () => (await h.ids()).join() === I(31), 4000, '31 排到最后'); A.ok(!(await h.hist(I(31))).hid); await v.close();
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
const told = (p) => p.locator('bq-pop .p');   // 跳完在画面里弹的那句，「撤销」也在里面
const adOpen = async (i) => { M.S.ads.length = 0; const v = await open('/video/' + I(i)); await playing(v, i); await h.until(() => M.S.ads.includes('弹幕' + i), 5000, '取弹幕'); await v.waitForTimeout(3200); return v; };
const clean = () => { M.S.subs = {}; M.S.dm = {}; M.S.points = {}; M.S.wrong = false; };
T('ads', '放到广告自动跳过去、说一声、能撤销；撤销后老实放完', async () => {
  clean(); M.S.subs[30] = F.subsAd; const v = await adOpen(30), say = () => told(v).textContent();
  await seek(v, F.adAt - 6); await v.waitForTimeout(300); A.ok((await at(v)) < F.adAt, '没到就不该跳'); await h.until(async () => (await at(v)) >= F.adEnd - 4, 12000, '跳过去'); A.ok((await at(v)) < F.adEnd + 2, '没跳进正片 ' + (await at(v))); A.match(await say(), /^已跳过 2\d 秒广告/); A.equal(await v.evaluate(() => document.querySelector('video').paused), false); await h.until(async () => (await saved()) > 20);
  await told(v).locator('button').click(); await h.until(async () => (await at(v)) < F.adAt + 4); await v.waitForTimeout(2500); const t = await at(v); A.ok(t > F.adAt - 2 && t < F.adAt + 9, '撤销后接着放广告，不再跳 ' + t); await h.until(async () => (await saved()) < 3); A.match(await root(v).locator('.ask').textContent(), /像广告跳到 1:2\d/); await root(v).locator('.ask button').click(); await h.until(async () => (await at(v)) >= F.adEnd - 4); A.deepEqual(v.errs, []);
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
  clean(); M.S.subs[30] = F.subsAd; await h.setQ(IT(1, 2, 3)); const v = await adOpen(30); await openPanel(v); await seek(v, F.adAt - 2); await v.waitForTimeout(300); await root(v).locator('.head [data-k=trash]').click(); await h.until(async () => (await h.ids()).length === 0); await h.until(async () => (await at(v)) >= F.adEnd - 4);
  await root(v).locator('.toast button').click(); await h.until(async () => (await h.ids()).length === 3, 3000, '清空还能撤销'); await told(v).locator('button').click(); await h.until(async () => (await at(v)) < F.adAt + 4); await v.waitForTimeout(3300); await seek(v, F.adAt - 3); await v.waitForTimeout(5000); const t = await at(v); A.ok(t < F.adAt + 5, '撤销过的不再跳 ' + t); A.deepEqual(v.errs, []);
});
T('ads3', '片尾是广告：跳到离结尾 5 秒，来得及撤销；换到下一个后提示收掉', async () => {
  clean(); M.S.points[30] = [{ from: 100, to: 150, content: '恰饭时间' }]; await h.setQ(IT(33)); const v = await adOpen(30); await seek(v, 98); await h.until(async () => (await at(v)) > 140); A.ok((await at(v)) < 147, '不能一下跳到头'); await told(v).locator('button').click(); await h.until(async () => (await at(v)) < 104); await v.waitForTimeout(1500); await seek(v, 148.5); await playing(v, 33); await v.waitForTimeout(600); A.equal(await root(v).locator('.ask').isVisible(), false); A.ok((await at(v)) < 20);
});
const flagOf = (p) => root(p).locator('.ads [data-k=flag]'), adKeys = () => h.sw.evaluate(async () => Object.fromEntries(Object.entries(await chrome.storage.local.get(null)).filter(([k]) => /^ad/.test(k)))), forget = () => h.sw.evaluate(async () => { const k = Object.keys(await chrome.storage.local.get(null)).filter((k) => /^ad/.test(k)); if (k.length) await chrome.storage.local.remove(k); });
T('ads3', '标广告：认不出就点两下圈出来，马上记住；重开页面自动跳；撤销过就不再跳', async () => {
  clean(); await forget(); let v = await adOpen(30); await openPanel(v); A.equal(await flagOf(v).getAttribute('title'), '这里是广告'); await seek(v, 60); await v.waitForTimeout(400); await flagOf(v).click(); A.match(await root(v).locator('.ask').textContent(), /看到广告结束时再点一下/); A.equal(await flagOf(v).getAttribute('title'), '广告到这里结束'); A.equal(await flagOf(v).getAttribute('aria-pressed'), 'true');
  await seek(v, 90); await v.waitForTimeout(400); await flagOf(v).click(); A.match(await root(v).locator('.ask').textContent(), /记住了，下次到这儿自动跳/); A.equal(await flagOf(v).getAttribute('title'), '这里是广告'); await h.until(async () => Object.keys(await adKeys()).some((k) => k.startsWith('ad:'))); A.deepEqual(v.errs, []); await v.close();
  v = await adOpen(30); await seek(v, 57); await h.until(async () => (await at(v)) > 88, 8000, '重开之后自动跳'); A.ok((await at(v)) < 95); await told(v).locator('button').click(); await h.until(async () => (await at(v)) < 64); await v.waitForTimeout(700); await v.close();
  v = await adOpen(30); await seek(v, 57); await v.waitForTimeout(5500); A.ok((await at(v)) < 68, '撤销过的重开也不跳 ' + (await at(v))); A.deepEqual(v.errs, []);
});
T('ads3', '标广告：有字幕时点一下就圈好整段并跳过去；标错了撤销，存的东西也退回去', async () => {
  clean(); await forget(); M.S.subs[30] = F.subsAd; await set('set', { ad: false }); const v = await adOpen(30); await openPanel(v); await seek(v, F.adAt + 8); await v.waitForTimeout(500); await flagOf(v).click(); await h.until(async () => (await at(v)) >= F.adEnd - 4, 4000, '点一下就跳'); A.ok((await at(v)) < F.adEnd + 3); A.match(await told(v).textContent(), /^记住了，已跳过 \d+ 秒广告/); A.equal(await root(v).locator('.ask').isVisible(), false, '角落里不再说一遍');
  await h.until(async () => Object.keys(await adKeys()).length === 3); await told(v).locator('button').click(); await h.until(async () => (await at(v)) < F.adAt + 12); await h.until(async () => !Object.keys(await adKeys()).some((k) => k.startsWith('ad:'))); const p = await open('/'); await openPanel(p); A.equal(await flagOf(p).isVisible(), false, '首页没有旗子'); await set('set', { ad: true }); A.deepEqual(v.errs, []);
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
  clean(); M.S.subs[30] = F.subsAd; await h.setQ(IT(33)); const v = await adOpen(30); await v.evaluate(() => document.querySelector('.bpx-player-container').requestFullscreen()); await seek(v, F.adAt - 1); await h.until(async () => (await at(v)) >= F.adEnd - 4); A.ok(await v.evaluate(() => { const r = document.querySelector('bq-pop').shadowRoot.querySelector('.p').getBoundingClientRect(); return !!document.fullscreenElement && r.width > 50 && r.right <= innerWidth && r.bottom <= innerHeight; }));
  await seek(v, 148); await playing(v, 33); await v.waitForTimeout(3300); await seek(v, F.adAt - 1); await v.waitForTimeout(2500); A.ok((await at(v)) < F.adAt + 5, '下一个视频没有广告'); A.ok(await v.evaluate(() => !!document.fullscreenElement));
});

// ---- AI 先读一遍：真插件、真小程序，只有 claude 是假的 ----
const plain = Array.from({ length: 30 }, (_, i) => [i * 5, i * 5 + 4, '正片第' + i + '句，讲点别的']), title = (i) => M.VID[I(i)].title, aiOf = (i) => h.sw.evaluate(async (k) => (await chrome.storage.local.get(k))[k], 'ai:' + I(i)), rowT = (p, i) => root(p).locator(`.row[data-id="${I(i)}"]`);
T('ai', '排进来就自己读两遍：那一行多一句话，行高不变；没字幕的不读；重开面板还在', async () => {
  clean(); await reset(); M.S.subs[1] = M.S.subs[2] = plain; h.answers({ [title(1)]: { say: '结论是别买，<b>省钱</b>', key: [], ads: [] } }); const p = await open('/'); await openPanel(p); await h.setQ(IT(1, 2, 3)); await rowT(p, 1).waitFor(); const h0 = (await rowT(p, 1).boundingBox()).height, h3 = (await rowT(p, 3).boundingBox()).height;
  await h.until(async () => (await aiOf(1))?.n === 2 && (await aiOf(2))?.n === 2 && (await aiOf(3))?.none, 15000, '读完'); await h.until(() => rowT(p, 1).locator('.say').count(), 3000, '那句话'); A.equal(await rowT(p, 1).locator('.say').textContent(), '结论是别买，<b>省钱</b>'); A.equal(await rowT(p, 3).locator('.say').count(), 0);
  A.equal((await rowT(p, 1).boundingBox()).height, h0, '话晚到，行高不能变'); A.equal(h0, h3); A.deepEqual(h.asked().sort(), [title(1), title(1), title(2), title(2)].sort()); await p.reload(); await openPanel(p); await h.until(() => rowT(p, 2).locator('.say').count(), 3000, '重开还在'); await p.waitForTimeout(1800); A.equal(h.asked().length, 4, '读过的不重读'); A.deepEqual(p.errs, []);
});
T('ai', '软植入：字幕里没有广告词，AI 两遍都认定就自动跳；重点点一下跳过去；撤销后不再跳', async () => {
  clean(); await reset(); M.S.subs[30] = plain; h.answers({ [title(30)]: { say: '讲的是番茄', key: [{ at: 120, what: '结论在这儿' }], ads: [{ lead: 50, show: 60, end: 90, brand: '爱回收', sure: 95 }] } });
  const v = await adOpen(30); await h.until(async () => (await aiOf(30))?.n === 2, 12000, '读完两遍'); await seek(v, 47); await v.waitForTimeout(100); await h.until(async () => (await at(v)) >= 89, 9000, '从铺垫就跳到广告后面'); A.ok((await at(v)) < 96); await h.until(async () => /^已跳过 \d+ 秒爱回收广告/.test(await told(v).textContent()));
  await told(v).locator('button').click(); await h.until(async () => (await at(v)) < 60, 3000, '退回去'); await v.waitForTimeout(1500); A.ok((await at(v)) < 65, '撤销后不再跳');
  await openPanel(v); await h.until(() => root(v).locator('.now').count(), 3000, '正在放的讲了什么'); A.equal(await root(v).locator('.now p').textContent(), '讲的是番茄'); A.match(await root(v).locator('.pt').textContent(), /2:00\s*结论在这儿/); await root(v).locator('.pt').click(); await h.until(async () => (await at(v)) >= 119.5, 3000, '跳到重点'); A.deepEqual(v.errs, []); await v.close();
});
T('ai', '老规则认错的：AI 两遍都说没广告，就不跳；只读到一遍、把握不大的给按钮', async () => {
  clean(); await reset(IT(30)); M.S.subs[30] = F.subsAd; h.answers({ [title(30)]: { say: '在讲别人怎么打广告', key: [], ads: [] } }); const p = await open('/'); await h.until(async () => (await aiOf(30))?.n === 2, 12000, '先读好'); await p.close(); const v = await adOpen(30); await seek(v, F.adAt - 1); await v.waitForTimeout(3500); A.ok((await at(v)) < F.adAt + 8, '不该跳 ' + await at(v)); await v.close();
  await reset(); M.S.subs[32] = plain; h.answers({ [title(32)]: { say: 's', key: [], ads: [{ lead: 60, show: 60, end: 90, brand: 'x', sure: 65 }] } }); const w = await adOpen(32); await h.until(async () => (await aiOf(32))?.n === 2, 12000, '读完'); await seek(w, 59); await h.until(() => root(w).locator('.ask').isVisible(), 5000, '给按钮'); A.match(await root(w).locator('.ask').textContent(), /像广告.*1:30/); A.ok((await at(w)) < 70); await w.close();
});
// 换人挑虫找到的：先写进存储，不等 AI
const putAI = (i, say, ads = [], key = []) => h.sw.evaluate(([k, v]) => chrome.storage.local.set({ [k]: v }), ['ai:' + I(i), { at: Date.now(), cid: (1000 + i) * 10 + 1, dur: 150, n: 2, say, key, ads, whole: '', rs: [] }]), one = [{ lead: 60, a: 60, b: 90, sure: 95, who: 'x', auto: true }];
T('ai', '撤销过的那段，关了再从中间续播不会又被跳走；自己标过的，切走再切回来还是跳', async () => {
  clean(); await reset(); M.S.subs[30] = plain; await putAI(30, '讲30', one); let v = await adOpen(30); await seek(v, 58); await h.until(async () => (await at(v)) >= 89, 5000, '自动跳'); await told(v).locator('button').click(); await h.until(async () => (await at(v)) < 65, 3000, '退回去'); await v.waitForTimeout(400); await v.close();
  v = await open('/video/' + I(30) + '?t=70'); await playing(v, 30); await v.waitForTimeout(3000); const t = await at(v); A.ok(t > 69 && t < 80, '不该跳 ' + t); await v.close();
  await reset(IT(33)); M.S.subs[33] = plain; await putAI(30, '讲30'); await putAI(33, '讲33'); v = await adOpen(30); await openPanel(v); await seek(v, 60); await v.waitForTimeout(400); await flagOf(v).click(); await seek(v, 90); await v.waitForTimeout(400); await flagOf(v).click(); await v.waitForTimeout(300);
  await rowT(v, 33).click(); await playing(v, 33); await v.waitForTimeout(500); await h.setQ(IT(30)); await rowT(v, 30).click(); await playing(v, 30); await v.waitForTimeout(3500); await seek(v, 57); await h.until(async () => (await at(v)) >= 89, 7000, '标过的还跳'); A.deepEqual(v.errs, []); await v.close();
});
T('ai', 'B 站头两次塞了别人的字幕：再问一次拿到对的，老规则和 AI 都照常', async () => {
  clean(); await reset(); M.S.subs[34] = F.subsAd; M.S.wrong = 2; h.answers({ [title(34)]: { say: '讲的是34', key: [], ads: [] } }); const v = await open('/video/' + I(34)); await playing(v, 34); await h.until(async () => (await aiOf(34))?.n === 2, 15000, '读完'); A.equal((await aiOf(34)).say, '讲的是34'); await h.until(() => M.S.ads.filter((x) => x === '字幕34').length >= 4, 5000, '两边都问到了对的'); A.equal(M.S.wrong, 0); A.deepEqual(v.errs, []); await v.close();
});
T('ai', '换了一个放，「正在放的讲了什么」跟着换，不留上一条的重点', async () => {
  clean(); await reset(IT(33, 31)); await putAI(30, '讲的是甲', [], [[120, '甲的重点']]); await putAI(33, '讲的是乙'); const v = await adOpen(30); await openPanel(v); await h.until(() => root(v).locator('.now').count()); await rowT(v, 33).click(); await playing(v, 33); await h.until(async () => (await root(v).locator('.now p').textContent({ timeout: 100 })) === '讲的是乙', 2500, '换成乙'); A.equal(await root(v).locator('.pt').count(), 0);
  await rowT(v, 31).click(); await playing(v, 31); await h.until(async () => !(await root(v).locator('.now').count()), 2500, '没读过的不留旧的'); A.deepEqual(v.errs, []); await v.close();
});
T('ai', '回答不合格的：半小时内不再读，后台被收走重来也记得', async () => {
  clean(); await reset(); M.S.subs[1] = plain; h.answers({ [title(1)]: { say: '', key: [], ads: [] } }); const n = h.asked().length; await h.setQ(IT(1)); const p = await open('/'); await h.until(async () => (await aiOf(1))?.fail === 1, 12000, '记下失败'); const m = h.asked().length; A.equal(m - n, 2);
  const c = await h.ctx.newCDPSession(p), { targetInfos } = await c.send('Target.getTargets'), t = targetInfos.find((x) => x.type === 'service_worker' && /bg\.js/.test(x.url)); await c.send('Target.closeTarget', { targetId: t.targetId }); await p.waitForTimeout(500); await p.reload(); await p.waitForTimeout(4000); A.equal(h.asked().length, m, '不重读'); await p.close();
});
T('ai', '关注页：没排进来的也有一句话，只读一遍', async () => {
  clean(); await reset(); for (const i of [21, 22]) M.S.subs[i] = plain; M.S.feed = [[21, '甲', 1], [22, '乙', 2]]; h.answers({}); const n = h.asked().length, p = await open('/'); await openPanel(p); await root(p).getByRole('tab', { name: '关注' }).click(); await rowT(p, 21).waitFor(); await h.until(async () => (await rowT(p, 21).locator('.say').count()) && (await rowT(p, 22).locator('.say').count()), 12000, '那句话'); A.equal((await aiOf(21)).n, 1); A.equal(h.asked().length - n, 2); M.S.feed = null; A.deepEqual(p.errs, []);
});

(async () => {
  const want = process.argv.slice(2), only = process.env.ONLY; if (want.includes('ai') && want.length > 1) { console.error('ai 组要单独跑：它会给整轮装上假 Haiku，别的组的视频会被它说成没广告'); process.exit(2); } M = await mock(); h = await H({ port: M.port, ai: want.includes('ai') }); let bad = 0;
  for (const t of tests.filter((t) => (!want.length || want.includes(t.g)) && (!only || t.name.includes(only)))) { const t0 = Date.now(); try { await reset(); const r = await t.fn(); console.log(`✔ [${t.g}] ${t.name} ${Date.now() - t0}ms${r ? ' ⚠ ' + r : ''}`); } catch (e) { bad++; console.log(`✖ [${t.g}] ${t.name}\n    ${(e.message || e).split('\n').slice(0, 14).join('\n    ')}\n    ${(e.stack || '').split('\n').find((l) => /e2e\.cjs/.test(l)) || ''}`); } }
  await h.close(); M.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('起不来', e); process.exit(2); });
