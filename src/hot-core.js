// 高播放名单。B 站分区榜能按「分区＋日期段」查播放量排行：慢慢攒一份近一年的，首页拿它筛（500 万、1000 万、2000 万），也挑几个混进推荐。只读公开数据，不带登录
// 一年有上万条，存在插件自己的 IndexedDB 里，不占 storage.local 那 10 MB（排队、看过都在那儿）；storage.local 里只留一个「又攒到新的了」的记号
(() => {
  const HOUR = 36e5, DAY = 24 * HOUR, MIN = 3e6, MINS = [5e6, 1e7, 2e7], DAYS = [7, 30, 60, 90, 120, 150, 180, 365], PS = 50, MAXREQ = 6, BIG = 3e5, CHAT = 100, AGAIN = 21 * DAY;
  // 全部子分区，出高播放多的在前（2026-12 逐个数过）。冷门的不用删：没出过 300 万的自己会降成几天一查
  const TIDS = [138, 130, 201, 17, 216, 182, 228, 183, 243, 47, 250, 27, 219, 218, 161, 124, 65, 254, 95, 220, 76, 171, 212, 236, 215, 193, 24, 253, 164, 22, 257, 208, 242, 232, 259, 252, 184, 20, 237, 29, 241, 71, 122, 200, 159, 244, 249, 267, 240, 162, 21, 85, 238, 25, 251, 207, 230, 205, 86, 221, 121, 213, 176, 172, 239, 229, 26, 233, 31, 126, 203, 173, 157, 245, 222, 214, 235, 28, 158, 75, 231, 30, 210, 246, 248, 199, 137, 258, 209, 198, 154, 260, 247, 59, 255, 266, 264, 206, 136, 265, 227, 19, 156, 262, 263, 127, 204];
  // 每个分区分几段查（几天前到几天前）。接口一次最多 92 天。low：存多少播放以上的；ttl：隔多久重查 [出过 300 万的, 没出过的]，越早的播放量越不动
  const SPAN = [
    { a: 0, b: 30, low: MIN, ttl: [20 * HOUR, 5 * DAY] }, { a: 25, b: 60, low: 5e6, ttl: [4 * DAY, 10 * DAY] }, { a: 55, b: 120, low: 5e6, ttl: [15 * DAY, 30 * DAY] },
    { a: 115, b: 200, low: 5e6, ttl: [30 * DAY, 40 * DAY] }, { a: 195, b: 280, low: 5e6, ttl: [40 * DAY, 40 * DAY] }, { a: 275, b: 366, low: 5e6, ttl: [40 * DAY, 40 * DAY] }];
  const SPILL = 45 * DAY;   // 刚滑出这一段的先留着：后一段隔好些天才重查，不留就会空出一截
  const LIMITED = [-412, -352, -799, -509];
  const ymd = (t) => new Date(t + 8 * HOUR).toISOString().slice(0, 10).replaceAll('-', '');   // B 站按北京时间切日
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#34': '"', nbsp: ' ' }, plain = (s) => String(s || '').replace(/&(amp|lt|gt|quot|#39|#34|nbsp);/g, (_, k) => ENT[k]);
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  // av 数字编号，v 播放量，b 弹幕，r 弹幕加评论，m 谁发的（编号），at 哪天发的
  const parse = (x, C) => {
    const o = x && C.cleanItem({ id: x.bvid, t: plain(x.title), c: x.pic, d: +x.duration, u: plain(x.author) }), v = +x?.play, at = Date.parse(String(x?.pubdate).replace(' ', 'T') + '+08:00'); if (!o || !(v >= 0) || !(at > 0)) return null;
    const b = +x.video_review || 0; return { id: o.id, av: +x.id || 0, t: o.t, c: o.c, d: o.d, u: o.u, m: +x.mid || 0, v, b, r: b + (+x.review || 0), at };
  };

  const idb = () => {
    const db = () => new Promise((yes, no) => { const r = indexedDB.open('jzk-hot', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
    const run = async (mode, f) => { const d = await db(); try { return await new Promise((yes, no) => { const t = d.transaction('kv', mode), q = f(t.objectStore('kv')); t.oncomplete = () => yes(q?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
    return { all: async () => { const [ks, vs] = [await run('readonly', (s) => s.getAllKeys()), await run('readonly', (s) => s.getAll())]; return Object.fromEntries(ks.map((k, i) => [k, vs[i]])); }, set: (o) => run('readwrite', (s) => { for (const [k, v] of Object.entries(o)) s.put(v, k); }) };   // 一次 set 要么全成、要么都没动
  };

  const make = ({ L, S, C, box = idb(), hk = 'h:', rank, signals = async () => null, on = async () => true, fetch: get = (...a) => globalThis.fetch(...a), now = Date.now, gap = 1500, tids = TIDS, rnd = Math.random }) => {
    const GIVEN = 'hot:given', TICK = 'hot:tick', jobs = SPAN.flatMap((_, w) => tids.map((tid) => ({ tid, w, k: tid + ':' + w })));
    const rest = () => new Promise((r) => setTimeout(r, gap)), read = async (k) => obj((await L.get(k))[k]);
    // 名单在内存里留一份，后台被收走了再从库里读。idx：每个分区每段查到什么程度；xs：查到的
    let mem = null; const pool = () => (mem ||= (async () => { const o = obj(await box.all()); return { idx: obj(o.idx), xs: Object.fromEntries(Object.entries(o).filter(([k, v]) => k !== 'idx' && Array.isArray(v))) }; })().catch((e) => { mem = null; throw e; }));
    const save = async (k, r, xs) => { const p = await pool(), idx = { ...p.idx, [k]: r }; await box.set({ idx, ...(xs && { [k]: xs }) }); p.idx = idx; if (xs) p.xs[k] = xs; await L.set({ [TICK]: now() }).catch(() => {}); };
    const cool = async () => { const s = await S.get(['coolUntil', 'hot:cool']); return Math.max(s.coolUntil || 0, s['hot:cool'] || 0) > now(); };

    const ask = async (tid, a, b, pn) => {
      let r, j; try { r = await get(`https://api.bilibili.com/x/web-interface/newlist_rank?main_ver=v3&search_type=video&view_type=hot_rank&copy_right=-1&new_web_tag=1&order=click&cate_id=${tid}&page=${pn}&pagesize=${PS}&time_from=${a}&time_to=${b}`, { credentials: 'omit', signal: AbortSignal.timeout(15e3) }); if (r.status === 412 || r.status === 429) return { err: 'limit' }; } catch { return { err: 'net' }; }
      try { j = await r.json(); } catch { return { err: r.status >= 500 ? 'net' : 'bad' }; } if (LIMITED.includes(j?.code)) return { err: 'limit' };
      const d = j?.data, xs = d?.result ?? []; return j?.code !== 0 || !Number.isFinite(d?.numResults) || !Array.isArray(xs) ? { err: 'bad' } : { total: d.numResults, n: xs.length, xs: xs.map((x) => parse(x, C)).filter(Boolean) };
    };
    // 一个分区的一段。太大的分区它只在最近几天里排，最早那条离起点还远，就从那天往前接着问；一趟问不完的记下问到哪天、第几页（b、pn），下一趟接着
    const scan = async ({ tid, w }, at0) => {
      const t = now(), { a: near, b: far, low } = SPAN[w], from = t - far * DAY, a = ymd(from), got = new Map(); let b = at0?.b || ymd(t - near * DAY), pn = at0?.pn || 1, more = b >= a, top = 0, old = at0?.old || Infinity;
      for (let i = 0; i < MAXREQ && more; i++) {
        if (i) { await rest(); if (await cool()) return { err: 'cool' }; } const r = await ask(tid, a, b, pn); if (r.err) return r;
        for (const x of r.xs) { top = Math.max(top, x.v); old = Math.min(old, x.at); if (x.v >= low) got.set(x.id, x); }
        if (r.n >= PS && r.xs.at(-1)?.v >= low && pn < 40) { pn++; continue; }
        if (!(r.total > BIG && old - from > 3 * DAY && old < Infinity)) { more = false; break; }
        const day = Date.parse(b.replace(/(....)(..)(..)/, '$1-$2-$3T00:00:00+08:00')); b = ymd(Math.min(old, day - HOUR)); pn = 1; old = Infinity; more = b >= a;
      }
      return { xs: [...got.values()], top, ...(more && { go: { b, pn, old } }) };
    };

    const stale = (j, r, t) => !r || !(r.at <= t) || t - r.at >= SPAN[j.w].ttl[r.top >= MIN ? 0 : 1];
    const shun = new Map();   // 连不上的先绕开半小时，别堵住后面的
    const due = (idx, t) => { const js = jobs.filter(({ k }) => !(shun.get(k) > t)); return [0, 1].map((w) => js.find((j) => j.w === w && stale(j, idx[j.k], t))).find(Boolean) || js.find(({ w, k }) => w < 2 && idx[k]?.go) || js.find((j) => stale(j, idx[j.k], t) || idx[j.k].go); };   // 近两个月的先查全，再一段一段往前
    const loop = async () => {
      for (let bad = 0, off = 0; ;) {
        if (!(await on()) || await cool()) return; const { idx, xs: had } = await pool(), t = now(), j = due(idx, t); if (!j) return; await rest();
        const was = idx[j.k], go = was?.go && !stale(j, was, t) ? was.go : null, r = await scan(j, go); if (r.err === 'cool') return; if (r.err === 'net') { shun.set(j.k, now() + HOUR / 2); if (++off > 2) return; continue; } off = 0; if (r.err === 'limit') return S.set({ coolUntil: now() + 6e5, 'hot:cool': now() + HOUR });
        if (r.err) { await save(j.k, { at: t - SPAN[j.w].ttl[was?.top >= MIN ? 0 : 1] + 6 * HOUR, top: was?.top || 0 }); if (++bad > 2) return S.set({ 'hot:cool': now() + 6 * HOUR }); continue; }   // 认不出：旧的留着，这个分区过六小时再说
        bad = 0; const far = t - SPAN[j.w].b * DAY, part = r.go || go, have = new Set(r.xs.map((x) => x.id)), xs = r.xs.concat((had[j.k] || []).filter((x) => x && !have.has(x.id) && (x.at < far ? x.at > far - SPILL : part)));   // 分几趟问的，别处查到的留着；一趟问完的整份换，只留刚滑出去的
        await save(j.k, { at: go ? was.at : t, top: xs.reduce((m, x) => Math.max(m, x.v), r.top), ...(r.go && { go: r.go }) }, xs);
      }
    };
    let busy = null; const run = () => (busy ||= loop().catch(() => S.set({ 'hot:cool': now() + HOUR })).catch(() => {}).finally(() => { busy = null; }));

    const all = async () => { const m = new Map(); for (const xs of Object.values((await pool()).xs)) for (const x of xs) if (x?.id && !(m.get(x.id)?.v >= x.v)) m.set(x.id, x); return [...m.values()]; };
    const seen = async () => new Set((await C.names(L, (k) => k.startsWith(hk))).map((k) => k.slice(hk.length)));
    // k：0 正常，1 几乎没人发弹幕评论（多半是刷的、投的），2 看过。先按它排，再按播放量
    const list = async ({ min, days } = {}) => {
      const [xs, sn, { idx }, c] = await Promise.all([all(), seen(), pool(), cool()]), t = now(), pick = (m, d) => xs.filter((x) => x.v >= m && t - x.at < d * DAY), n = {}; for (const m of MINS) for (const d of DAYS) n[m + '/' + d] = pick(m, d).length;
      const items = MINS.includes(min) && DAYS.includes(days) ? pick(min, days).map((x) => ({ ...x, k: sn.has(x.id) ? 2 : x.r < CHAT ? 1 : 0 })).sort((a, b) => a.k - b.k || b.v - a.v) : []; return { ok: 1, n, left: jobs.filter(({ w, k }) => SPAN[w].a < (DAYS.includes(days) ? days : 30) && (!idx[k] || idx[k].go)).length, cool: c, items };   // left：这个时间段里还有几处没查完
    };
    // 挑 n 个混进推荐：按口味排，从前面的里随便抽，给过的三周内不再给。drop：页面手里攒着、但已经看过的
    let line = Promise.resolve(); const mix = (m) => (line = line.catch(() => {}).then(async () => {
      const have = Array.isArray(m?.have) ? m.have : [], n = Math.min(20, Math.max(0, Math.floor(+m?.n) || 0)), [xs, sn, was, sig] = await Promise.all([all(), seen(), read(GIVEN), signals().catch(() => null)]), t = now();
      const given = Object.fromEntries(Object.entries(was).filter(([, at]) => t - at < AGAIN)), ok = xs.filter((x) => x.v >= MIN && x.r >= CHAT * 3 && t - x.at < 30 * DAY && !sn.has(x.id) && !given[x.id] && !have.includes(x.id));
      const best = rank(ok.map((x) => ({ ...x, pub: x.at })), sig, t).slice(0, Math.max(40, n * 3)), out = []; while (out.length < n && best.length) { const { score: _s, why: _w, pub: _p, ...x } = best.splice(Math.floor(rnd() ** 1.5 * best.length), 1)[0]; out.push(x); }
      if (out.length) await L.set({ [GIVEN]: { ...given, ...Object.fromEntries(out.map((x) => [x.id, t])) } }); return { ok: 1, items: out, drop: have.filter((id) => sn.has(id)) };
    }));
    return { run, list, mix, all, forget: () => { mem = null; } };   // forget：丢掉内存里那份，测试直接改库之后用
  };
  const hot = { make, parse, ymd, MINS, DAYS, TIDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = hot; else globalThis.BQ = Object.assign(globalThis.BQ || {}, { hot });
})();
