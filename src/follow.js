// 关注的人新发的：只给一份排好序的短名单，绝不自动进列表。只读，不改账号里的任何东西
(() => {
  const MIN = 6e4, HOUR = 36e5, DAY = 864e5, LIMIT = 10 * MIN, TOP = 20, PER_UP = 2;
  // 各项最多能加多少分，合起来排：谁发的 > 题材 > 新不新 > 时长。
  // 单靠「谁发的」排不出来（看得最多的 UP 半个月也就几次），所以题材像、又新的，能赢过只看过一次的 UP；常看的 UP 旧一天，仍排在不认识的新片前面
  const W = {
    up: 3, topic: 2, fresh: 1.5,
    dur: 0.5,         // 只用来分高下，盖不过前三样
    hide: 0.6,        // 划掉一次扣这么多，最多算 4 次：往后排，不是拉黑
    bounce: -0.3,     // 点开就走：可能只是没空，所以一次只抵看进去的三成
    floor: -0.3,      // 点开就走再多次，也只扣到这一项的三成
    own: 1.5,         // 插件自己记的比 B 站记的准
    fade: 30 * DAY, half: DAY,   // 口味一个月淡一半；新片一天淡一半
  };
  // soft：没取成时隔多久再试；days：多旧的还算新发的。YouTube 一页 3MB，取得稀一点
  const SITES = { bili: { ttl: 10 * MIN, soft: 10e3, days: 3 }, yt: { ttl: 30 * MIN, soft: MIN, days: 7 } };

  // ---- 标题拆词：汉字两个两个切（「显卡」这类词 Chrome 自带的分词认不全），英文按词 ----
  const CUT = /[的了是我你他她它们在和与就都也很这那哪吗呢吧啊呀哦被把让个着给从什么怎第集期]/, HAN = /^\p{Script=Han}$/u;
  const STOP = new Set('年度 盘点 推荐 现场 全球 全国 中国 网络 网友 事件 计划 场面 名场 高能 一期 特别 回应 官方 首次 突然 直接 一直 我们 你们 他们 我的 你的 一个 一次 一天 一下 一口 口气 视频 合集 最新 今天 现在 已经 可以 如何 为何 为啥 时候 自己 真是 竟然 居然 到底 终于 全网 教你 必看 分钟 小时 不要 不是 没有 还有 还是 就是 这样 知道 大家 看完 看看 开始 如果 因为 所以 但是 原来 其实 真正 最强 史上 日常 综合 the an and or of to in on for with is are was be this that how what why when who you your my me we it its from at by vs ep part official video new full all not no do did can get got just best top first day one two make made time more most ever every here there now then than if so up out over about into after will have has they he she his her'.split(' '));
  const words = (title) => {
    const t = String(title || ''), out = [], put = (w, i, j) => { if (!STOP.has(w)) out.push({ w, i, j }); };
    for (const m of t.matchAll(/\p{Script=Han}+|\p{Script=Katakana}[\p{Script=Katakana}ー]+|\p{Script=Hangul}+|[a-z]+|\d+/giu)) {
      const s = m[0], i = m.index;
      if (HAN.test(s[0])) { for (let k = 0; k + 1 < s.length; k++) if (!CUT.test(s[k]) && !CUT.test(s[k + 1])) put(s.slice(k, k + 2), i + k, i + k + 2); }
      else if (/^\d/.test(s)) { if (s.length > 3 && !/^(19|20)\d\d$/.test(s)) put(s, i, i + s.length); }   // 型号留下，集数、价钱、年份不要
      else if (s.length > 1) { const w = s.toLowerCase(); put(w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w, i, i + s.length); }
    }
    return out;
  };

  // ---- 从看过的里学口味。返回 {up, word: Map(名字 → {w 分量, n 真看进去几次}), dur: 各档时长看进去的分量} ----
  const EDGE = [240, 600, 1200, 2400], slot = (d) => { const i = EDGE.findIndex((x) => d < x); return i < 0 ? EDGE.length : i; };
  const bump = (m, k, w, n) => { if (!k) return; const o = m.get(k) || { w: 0, n: 0 }; m.set(k, { w: o.w + w, n: o.n + n }); };
  // 看进去了 1，点开就走 -1，说不准 0（没放成的、没加载出来的、看了半分钟的）
  const verdict = (h) => { if (h.done) return 1; if (h.x || !(h.pd > 0) || !Number.isFinite(h.s)) return 0; return h.p > 1 || h.s >= 60 || h.s >= h.pd * 0.3 ? 1 : h.s < 15 ? -1 : 0; };
  const learn = (recs, now, k = 1) => {
    const up = new Map(), word = new Map(), dur = [0, 0, 0, 0, 0];
    for (const h of recs || []) {
      const v = h && verdict(h); if (!v) continue;
      const w = k * (v > 0 ? 1 : W.bounce) * 0.5 ** (Math.max(0, now - (+h.at || 0)) / W.fade), n = v > 0 ? 1 : 0;
      bump(up, h.u, w, n); for (const x of new Set(words(h.t).map((y) => y.w))) bump(word, x, w, n);
      for (const x of words(h.tag)) bump(word, x.w, w / 2, 0);   // 分区名太笼统：帮着排，算一半，不拿去当「常看」的理由
      if (n && h.d > 0) dur[slot(h.d)] += w;
    }
    return { up, word, dur };
  };
  const pack = ({ up, word, dur }) => { const f = (m, n) => [...m].sort((a, b) => Math.abs(b[1].w) - Math.abs(a[1].w)).slice(0, n).map(([k, o]) => [k, +o.w.toFixed(3), o.n]); return { up: f(up, 400), word: f(word, 1200), dur: dur.map((x) => +x.toFixed(3)) }; };
  const merge = (s, p) => { for (const k of ['up', 'word']) for (const e of Array.isArray(p?.[k]) ? p[k] : []) if (Array.isArray(e) && Number.isFinite(e[1])) bump(s[k], e[0], e[1], +e[2] || 0); s.dur = s.dur.map((x, i) => x + (+p?.dur?.[i] || 0)); return s; };

  // ---- 打分 ----
  const sat = (x, k = 1) => Math.max(W.floor, x / (Math.abs(x) + k));   // 越看越多，加分越来越少
  let seg; const cuts = (t) => { try { seg ||= new Intl.Segmenter('zh', { granularity: 'word' }); return new Set([...seg.segment(t)].map((x) => x.index).concat(t.length)); } catch { return new Set(); } };
  // 「常看『机械键盘』」：把挨着的词连起来念，两头要落在词的边上，免得念出「器学」这种半截话
  const topicWhy = (t, hits) => {
    const spans = []; for (const h of hits) { const z = spans.at(-1); if (z && h.i < z.j) { z.j = h.j; z.v += h.v; z.n = Math.max(z.n, h.n); } else spans.push({ ...h }); }
    if (!spans.length) return ''; const ok = cuts(t), z = spans.filter((x) => ok.has(x.i) && ok.has(x.j) && x.j - x.i <= 14 && (x.n > 2 || x.j - x.i > 2 || !HAN.test(t[x.i]))).sort((a, b) => b.v - a.v)[0]; return z ? `常看「${t.slice(z.i, z.j)}」` : '';
  };
  const often = (o) => o?.n > 1 && o.w >= 1;   // 看进去两次以上、而且不是很久以前的，才敢说「常看」
  const rank = (items, signals, now) => {
    const { up = new Map(), word = new Map(), dur = [], hid = new Map() } = signals || {}, xs = (items || []).map((x) => ({ x, t: String(x.t || ''), ws: words(x.t) }));
    const df = new Map(); for (const { ws } of xs) for (const w of new Set(ws.map((y) => y.w))) df.set(w, (df.get(w) || 0) + 1);
    const total = dur.reduce((a, b) => a + b, 0), most = Math.max(...dur, 0), n = Math.log(xs.length + 1);
    const out = xs.map(({ x, t, ws }) => {
      const who = up.get(x.u), hits = [], had = new Set(); let topic = 0;
      for (const y of ws) { const o = word.get(y.w); if (!o) continue; const v = sat(o.w, 2) * (1 - Math.log(df.get(y.w)) / n); if (!had.has(y.w)) topic += v; had.add(y.w); if (v > 0 && often(o)) hits.push({ ...y, v, n: o.n }); }   // 这批新片里到处都有的词，分不出高下，少算
      const age = x.pub > 0 ? Math.max(0, now - x.pub) : DAY;   // 不知道哪天发的，当一天前
      const score = W.up * (who ? sat(who.w) : 0) + W.topic * sat(topic) + W.fresh * 0.5 ** (age / W.half)
        + (total >= 3 ? W.dur * (x.d > 0 ? dur[slot(x.d)] / most : 0.5) : 0) - W.hide * Math.min(4, hid.get(x.u) || 0);
      return { ...x, score, why: often(who) ? '常看' : topicWhy(t, hits) || (who?.n && who.w > 0 ? '看过 TA 的' : '') };
    }).sort((a, b) => b.score - a.score);
    const per = new Map(); return out.filter(({ u }) => { if (!u) return true; const c = (per.get(u) || 0) + 1; per.set(u, c); return c <= PER_UP; }).slice(0, TOP);
  };

  // ---- YouTube 订阅页 ----
  const UNIT = [[/秒|sec(?:ond)?s?|s/, 1e3], [/分钟|分鐘|分|min(?:ute)?s?|m/, MIN], [/小时|小時|時間|h(?:ou)?rs?|hours?|h/, HOUR], [/天|日|days?|d/, DAY], [/周|週間|週|星期|weeks?|w/, 7 * DAY], [/个月|個月|[かカヶケ]月|months?|mo/, 30 * DAY], [/年|years?|yrs?|y/, 365 * DAY]].map(([r, ms]) => [new RegExp(`(\\d+)\\s*(?:${r.source})\\s*(?:前|ago\\b)`, 'i'), ms]);
  // 「3小时前」「8 days ago」→ 毫秒；认不出 -1
  const ago = (s) => { for (const [r, ms] of UNIT) { const m = String(s || '').match(r); if (m) return m[1] * ms; } return -1; };
  const pick = (o, key, out = []) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === key) out.push(v); else pick(v, key, out); } return out; };
  const readYT = (html, at, C) => {
    if (/"LOGGED_IN"\s*:\s*false/.test(html)) return { err: 'login' };
    const m = /ytInitialData(?:"\])?\s*=\s*(?=\{)/.exec(html), i = m ? m.index + m[0].length : 0; let d; try { d = JSON.parse(html.slice(i, html.indexOf(';</script>', i))); } catch { return { err: 'bad' }; }
    const locks = pick(d, 'lockupViewModel').filter((x) => x?.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO'), items = []; let timed = 0;
    for (const x of locks) {
      const meta = x.metadata?.lockupMetadataViewModel, d = Math.max(0, ...pick(x.contentImage, 'thumbnailBadgeViewModel').map((b) => C.parseDur(b?.text))); if (!d) continue; timed++;   // 直播、预告、Shorts 的角标都不是时长
      if (/^\/shorts\//.test(x.rendererContext?.commandContext?.onTap?.innertubeCommand?.commandMetadata?.webCommandMetadata?.url || '') || pick(meta, 'badgeViewModel').some((b) => /MEMBERS/.test(b?.badgeStyle))) continue;
      const rows = (pick(meta, 'metadataRows')[0] || []).map((r) => (r?.metadataParts || []).filter((p) => p?.text?.content)).filter((r) => r.length), tail = rows.length > 1 ? rows.slice(1) : rows, one = rows[0]?.[0];   // 登录后的新版只有一行：频道、播放量、时间；频道自己的页面也是一行，但没有频道名
      const old = Math.max(-1, ...tail.flat().map((p) => { const v = ago(p.accessibilityLabel); return v < 0 ? ago(p.text.content) : v; }));
      items.push({ id: x.contentId, t: meta?.title?.content, d, u: rows.length > 1 || (one && rows[0].length > 1 && !one.leadingIcon && !one.accessibilityLabel) ? one.text.content : '', pub: old < 0 ? 0 : at - old });
    }
    // 一条都读不出：是真没有，还是改版了？页面上连个视频、连句「没有内容」都找不到的，当改版，别把旧名单冲掉
    if (!timed && (locks.length > 4 || (!locks.length && !['shortsLockupViewModel', 'messageRenderer', 'backgroundPromoRenderer'].some((k) => pick(d, k).length)))) return { err: 'bad' };
    return { items };
  };

  const follow = ({ site = 'bili', C, L, hk, qk, fetch: get = (...a) => globalThis.fetch(...a), now = Date.now, gap = 200 }) => {
    const S = SITES[site], KEY = 'follow:' + site, TASTE = KEY + ':taste', HID = KEY + ':hid', obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), arr = (x) => (Array.isArray(x) ? x : []);
    const read = async (k) => obj((await L.get(k))[k]), clean = (x) => { const o = C.cleanItem(x); return o && { id: o.id, t: o.t, c: o.c, d: o.d, u: o.u, pub: x.pub > 0 ? +x.pub : 0 }; };
    const line = () => { let c = Promise.resolve(); return (fn) => { const r = c.then(fn, fn); c = r.catch(() => {}); return r; }; }, one = line(), hidLine = line();   // 几处同时来就排队：后到的看见刚取过，不会再取
    const uniq = (xs) => { const m = new Map(); for (const x of xs) if (x && !m.has(x.id)) m.set(x.id, x); return [...m.values()]; }, recent = (x) => !x.pub || now() - x.pub < S.days * DAY;

    // 取一个网址。err：net 没连上，limit 被限流，login 没登录，bad 认不出
    const load = async (url, ms, json) => {
      let r, s; try { r = await get(url, { credentials: 'include', signal: AbortSignal.timeout(ms) }); s = r.status === 412 || r.status === 429 ? '' : await r.text(); } catch { return { err: 'net' }; }
      if (r.status === 412 || r.status === 429) return { err: 'limit' }; if (!r.ok) return { err: 'bad' }; if (!json) return { html: s };
      let j; try { j = JSON.parse(s); } catch { return { err: 'bad' }; }
      return [-412, -352, -799].includes(j?.code) ? { err: 'limit' } : j?.code === -101 ? { err: 'login' } : j?.code === 0 && j.data ? { data: j.data } : { err: 'bad' };
    };
    const rest = () => gap && new Promise((r) => setTimeout(r, gap));

    const biliFeed = async (going) => {
      let offset = '', out = [];
      for (let page = 1; page <= 5; page++) {
        if (page > 1) await rest();
        const r = await load(`https://api.bilibili.com/x/polymer/web-dynamic/v1/feed/all?type=video&page=${page}&timezone_offset=480&platform=web&features=itemOpusStyle${offset ? '&offset=' + encodeURIComponent(offset) : ''}`, 8000, true), list = r.data?.items;
        if (r.err || !Array.isArray(list)) return { err: r.err || 'bad', items: out };
        if (page === 1) going?.(); let old = false;
        for (const x of list) {
          const m = obj(obj(x).modules), v = m.module_dynamic?.major?.archive, pub = Number(m.module_author?.pub_ts) * 1000 || 0; if (pub && !recent({ pub })) old = true;
          if (x?.type !== 'DYNAMIC_TYPE_AV' || !v || x.basic?.is_only_fans || /充电|付费|预告|专属/.test(v.badge?.text || '')) continue;
          out.push({ id: v.bvid, t: v.title, c: v.cover, d: C.parseDur(v.duration_text), u: m.module_author?.name, pub });
        }
        if (old || !r.data.has_more || !r.data.offset || r.data.offset === offset) break; offset = String(r.data.offset);
      }
      return { items: out };
    };
    const ytFeed = async () => { const r = await load('https://www.youtube.com/feed/subscriptions', 15e3); return r.err ? r : readYT(r.html, now(), C); };

    // B 站账号的观看记录：一天取一次，只存算好的分量；另存三天内看过的编号，手机上看过的就不再推
    const taste = async () => {
      const old = await read(TASTE), age = now() - old.at; if (age >= 0 && age < DAY) return;
      const own = new Set((await C.names(L, (k) => k.startsWith(hk))).map((k) => k.slice(hk.length))), recs = []; let max = 0, at = 0, err;
      for (let i = 0; i < 8; i++) {
        if (i) await rest();
        const r = await load(`https://api.bilibili.com/x/web-interface/history/cursor?ps=30&type=archive&max=${max}&view_at=${at}`, 8000, true), list = r.data?.list; if (r.err || !Array.isArray(list)) { err = r.err || 'bad'; break; }
        for (const x of list) if (x?.history?.bvid) recs.push({ id: x.history.bvid, t: x.title || '', u: x.author_name || '', s: x.progress, pd: x.duration, d: x.duration, done: x.progress === -1, at: x.view_at * 1000, tag: x.tag_name });
        const c = obj(r.data.cursor), a = Number(c.max) || 0, b = Number(c.view_at) || 0; if (!list.length || !b || (a === max && b === at)) break; max = a; at = b;
      }
      // 只取到一半：有旧的就留旧的，没有就先用这一半，下次重取
      if (recs.length ? !err || !old.at : !err) await L.set({ [TASTE]: { at: err ? 0 : now(), ...pack(learn(recs.filter((x) => !own.has(x.id)), now())), seen: recs.filter((x) => now() - x.at < S.days * DAY).map((x) => x.id) } });
      return err;
    };

    const refresh = async (force) => {
      const st = await read(KEY), t = now(), age = t - st.at, hold = st.next - t;
      if (hold > 0 && hold <= LIMIT) return;                              // 刚失败过、正在歇；时钟乱了、远在将来的不算
      if (age >= 0 && age < (force ? MIN : S.ttl)) return;
      await L.set({ [KEY]: { ...st, next: t + 30e3 } });   // 先占住：取到一半后台被停掉，重新叫醒时不会马上再来一遍。占不住（存储坏了）就不取
      let tp = null;   // 第一页顺利（登录着、没被限流）才去取观看记录，和后面几页同时取：一个接一个要等十几秒
      const r = await (site === 'yt' ? ytFeed() : biliFeed(() => { tp = taste().catch(() => 'bad'); })), got = arr(r.items).map(clean), wait = (e) => now() + (e === 'limit' ? LIMIT : S.soft);
      if (r.err === 'login') { await L.remove(TASTE); return L.set({ [KEY]: { login: false, items: [], next: wait() } }); }   // 换了账号，上一个人的不能再给
      if (r.err) await tp; if (r.err) return L.set({ [KEY]: { ...st, login: true, items: uniq([...got, ...arr(st.items).map(clean)]).filter(recent), err: r.err, next: wait(r.err) } });
      await L.set({ [KEY]: { at: now(), login: true, items: uniq(got).filter(recent) } });
      const e = await tp; if (e === 'limit') await L.set({ [KEY]: { ...(await read(KEY)), next: wait(e) } });
    };

    const like = (mine, acct, hid, t) => { const s = merge(learn(mine.map(([, v]) => v), t, W.own), acct); s.hid = new Map(); for (const x of Object.values(hid)) if (x?.u) s.hid.set(x.u, (s.hid.get(x.u) || 0) + 1); return s; };
    const view = async () => {
      const all = await C.some(L, (k) => k.startsWith(hk) || [KEY, TASTE, HID, qk].includes(k)), st = obj(all[KEY]), acct = obj(all[TASTE]), hid = obj(all[HID]), t = now(); if (st.login === false) return { ok: false, login: false, items: [] };
      const mine = Object.entries(all).filter(([k, v]) => k.startsWith(hk) && v && typeof v === 'object'), skip = new Set([...mine.map(([k]) => k.slice(hk.length)), ...arr(all[qk]).map((x) => x?.id), ...arr(acct.seen), ...Object.keys(hid)]);
      const signals = like(mine, acct, hid, t);
      const items = rank(arr(st.items).map(clean).filter((x) => x && recent(x) && !skip.has(x.id)), signals, t).map(({ score, ...x }) => x); return { ok: items.length > 0 || (st.at > 0 && !st.err), login: true, items };
    };

    return {
      signals: async () => { const all = await C.some(L, (k) => k.startsWith(hk) || [TASTE, HID].includes(k)); return like(Object.entries(all).filter(([k, v]) => k.startsWith(hk) && v && typeof v === 'object'), obj(all[TASTE]), obj(all[HID]), now()); },   // 只读手上有的，不取网
      list: ({ force } = {}) => one(async () => { try { await refresh(force); } catch {} try { return await view(); } catch { return { ok: false, login: true, items: [] }; } }),
      hide: (id) => hidLine(async () => {
        if (!C.cleanItem({ id })) return { error: 'bad' }; const x = arr((await read(KEY)).items).find((y) => y?.id === id), hid = Object.entries({ ...(await read(HID)), [id]: { u: x?.u || '', at: now() } });
        await L.set({ [HID]: Object.fromEntries(hid.filter(([, v]) => now() - v?.at < 90 * DAY).sort((a, b) => b[1].at - a[1].at).slice(0, 500)) }); return { ok: 1 };
      }).catch((e) => ({ error: String(e?.message || e) })),
      unhide: (id) => hidLine(async () => { const hid = await read(HID); if (Object.hasOwn(hid, id)) { delete hid[id]; await L.set({ [HID]: hid }); } return { ok: 1 }; }).catch((e) => ({ error: String(e?.message || e) })),
    };
  };

  Object.assign(follow, { rank, words, learn, ago, readYT });
  if (typeof module !== 'undefined' && module.exports) module.exports = follow; else globalThis.BQ = Object.assign(globalThis.BQ || {}, { follow });
})();
