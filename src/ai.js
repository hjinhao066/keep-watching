// 让 Haiku 先读一遍字幕：一句话讲了什么、重点在第几分钟、广告从哪到哪。
// 每个视频读两遍对着看，两遍都认定的才自动跳；对不上再读第三遍。读不到就当没有，老规则照旧
(() => {
  const node = typeof module !== 'undefined' && module.exports, core = () => (node ? require('./core.js') : globalThis.BQ.core);
  const MAXAD = 180, SHARE = 0.45, AUTO = 80, SHOW = 50, KEEP = 500, MAXR = 3, HOST = '';
  const keyOf = (id, p) => 'ai:' + id + (p > 1 ? '/' + p : '');
  const str = (x, n) => (typeof x === 'string' ? [...x.replace(/[\p{Cc}\u2028-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('') : '');
  const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null), med = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];

  // AI 说的时间必须是真有的字幕行，差 3 秒以上的不要
  const cut = (x, n, en) => { const s = str(x, en ? n * 2 : n); return !en || s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…'; };   // 英文按词截，别留半个词
  const clean = (r, lines, dur, lang) => {
    const en = lang === 'en';
    if (!r || typeof r !== 'object' || !lines?.length) return null; const at = lines.map((x) => x[0]), end = at[at.length - 1];
    const snap = (t) => { if (num(t) == null) return null; let b = at[0]; for (const x of at) if (Math.abs(x - t) < Math.abs(b - t)) b = x; return Math.abs(b - t) <= 3 ? b : null; }, list = (x, n) => (Array.isArray(x) ? x.slice(0, n) : []);
    const ads = []; for (const x of list(r.ads, 12)) {
      let lead = snap(x?.lead), a = snap(x?.show), b = snap(x?.end); if (a == null || b == null) continue; if (lead == null || lead > a || a - lead > 120) lead = a;
      if (b >= end && dur - end <= 15) b = Math.max(b, Math.round(dur) || b);   // 说到最后一行、后面也没多少了：算到片尾。后面还长的可能是没人说话的正片
      if (b - a >= 5) ads.push({ lead, a, b, sure: Math.max(0, Math.min(100, Math.round(num(x.sure) || 0))), who: str(x.brand, 20) });
    }
    const key = []; for (const x of list(r.key, 8)) { const t = snap(x?.at), w = cut(x?.what, en ? 48 : 24, en); if (t != null && w && !key.some((k) => Math.abs(k[0] - t) < 10)) key.push([t, w]); }
    const say = cut(r.say, en ? 100 : 60, en); return say || ads.length ? { say, key: key.slice(0, 3).sort((a, b) => a[0] - b[0]), ads, whole: str(r.whole, 20) } : null;
  };

  // 牌子名要摆给人看：去掉括号、引号、「广告」二字；说不出名字的、写成一句话的，当没有
  const PAIR = ['《》', '「」', '『』', '“”', '‘’', '""'], brand = (s) => {
    let t = (typeof s === 'string' ? s : '').split(/[、，,/／;；（(]/)[0].trim().replace(/[。.]+$/, '').replace(/(品牌|官方|广告|推广)+$/, '').trim();
    for (const [l, r] of PAIR) { if (r === '’' && /[a-z]’[a-z]/i.test(t)) continue; if (t[0] === l && t.at(-1) === r && t.length > 1) t = t.slice(1, -1); else if (l !== r && t.includes(l) !== t.includes(r) || l === r && t.split(l).length === 2) t = t.replace(l, '').replace(r, ''); }   // 整个包着的去掉，剩半个的也去掉，里头成对的留着
    t = t.trim(); const w = [...t].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0);
    return !t || w > 24 || /^(某|没|未(提|知|说|明|指|出现|标)|不(明|详|知|清|确定)|无(法|明确|具体|品牌|牌子|产品)|多(个|家|种)|若干|几个|各种|暂无|其他|具体|品牌|产品)/.test(t) || /^(无|none|null|unknown|n|other|brand|various)$/i.test(t) ? '' : t;
  };
  const most = (ws) => { const n = new Map(); for (const w of ws) if (w) n.set(w, (n.get(w) || 0) + 1); const [p, q] = [...n].sort((p, q) => q[1] - p[1]); return !q || p[1] > q[1] ? p?.[0] || '' : p[0].includes(q[0]) ? q[0] : q[0].includes(p[0]) ? p[0] : ''; };   // 两遍各说一家的，不说

  // 几遍合成一份。两遍都有的取里面那头（宁可少跳），三遍的取中间那个
  const same = (x, y) => Math.min(x.b, y.b) - Math.max(x.a, y.a) >= 0.4 * (Math.max(x.b, y.b) - Math.min(x.a, y.a));   // 一遍标了一大片、一遍只标一小截的，不算同一段
  const merge = (rs, dur) => {
    const N = rs.length, gs = []; if (!N) return null; let doubt = false;
    rs.forEach((r, i) => { for (const x of r.ads) { const g = gs.find((g) => g.every((y) => y.i !== i) && g.some((y) => same(x, y))); g ? g.push({ ...x, i }) : gs.push([{ ...x, i }]); } });
    const ads = []; for (const g of gs) {
      const n = g.length, all = g.map((x) => x.sure).concat(Array(N - n).fill(0)), sure = Math.round(N === 3 ? med(all) : all.reduce((p, q) => p + q, 0) / N), top = Math.max(...all), low = Math.min(...all);
      const pick = (k, f) => (n >= 3 ? med(g.map((x) => x[k])) : f(...g.map((x) => x[k]))), wide = (k) => Math.max(...g.map((x) => x[k])) - Math.min(...g.map((x) => x[k]));
      const a = pick('a', Math.max), lead = Math.min(a, pick('lead', Math.max)), b = pick('b', Math.min);
      // 自动跳还得有两遍两头都对得上：一遍说到 206、一遍说到 325，中间多半夹着正片
      if (N === 2 && top >= SHOW && (n < 2 || wide('a') > 15 || wide('b') > 15 || (low < AUTO && top >= AUTO))) doubt = true;
      if (b - a >= 5) ads.push({ lead, a, b, sure, who: most(g.map((x) => brand(x.who))), auto: g.some((x) => g.some((y) => x !== y && Math.abs(x.a - y.a) <= 20 && Math.abs(x.b - y.b) <= 20)) && sure >= AUTO && b - lead <= MAXAD && b - lead <= dur * SHARE });
    }
    const whole = rs.map((r) => r.whole).filter(Boolean); return { n: N, doubt, say: rs.find((r) => r.say)?.say || '', key: rs.find((r) => r.key.length)?.key || [], whole: whole.length > N / 2 ? whole[0] : '', ads: ads.sort((x, y) => x.a - y.a) };
  };

  // 和老规则（字幕词、弹幕、章节）合起来：AI 有话说的地方听 AI 的；老规则光凭字幕认的、AI 读了两遍都说不是，就不算
  const hit = (x, y) => x.a < y.b && x.b > y.a, byWords = (r) => /^字幕/.test(r.why || '') && !/弹幕/.test(r.why);
  const combine = (rule, ai) => {
    if (!ai?.n) return rule; const xs = ai.ads.filter((x) => x.sure >= SHOW).map((x) => ({ lead: x.lead, a: x.a, b: x.b, auto: x.auto, ad: true, why: 'AI', score: x.sure, who: brand(x.who) || rule.find((r) => r.who && hit(r, x))?.who || '' }));
    // 两边各自都认出来了：可以自动跳，起点听靠后的那个
    for (const x of xs) { const r = !x.auto && rule.find((r) => r.auto && hit(r, x) && x.b <= r.b + 15 && x.a >= r.a - 15); if (r && x.b - x.a <= MAXAD) { x.auto = true; x.lead = Math.min(x.a, Math.max(x.lead, r.lead ?? r.a)); } }
    for (const r of rule) if (!xs.some((x) => hit(x, r)) && !(ai.n >= 2 && byWords(r) && !ai.ads.some((x) => x.sure >= 20 && hit(x, r)))) xs.push(r); return xs.sort((p, q) => p.a - q.a);
  };

  // ---- 后台：谁先读、取字幕、叫小程序、存起来 ----
  // 那边最多只看 16 万字，多的不递：整包太大会把线撑断
  const fit = (ls) => { let n = 0; const i = ls.findIndex((x) => (n += x[1].length + 8) > 2e5); return i < 0 ? ls : ls.slice(0, i); };
  // 和小程序的那根线：两个站共用一根，额度没了、小程序不在，一起歇（off）
  const connect = ({ open, now }) => {
    const asks = new Map(); let port = null, rid = 0, bye = 0; const K = { live: false, off: 0, lost: 0, dud: 0, subs: new Set(), rest: (ms) => { K.off = Math.max(K.off, now() + ms); } };
    const idle = () => { clearTimeout(bye); const p = port; if (!asks.size && p) bye = setTimeout(() => { if (asks.size || port !== p) return; port = null; K.live = false; p.disconnect(); }, 15e3); };
    const drop = (e) => { clearTimeout(bye); port = null; K.live = false; for (const f of asks.values()) f({ error: e }); asks.clear(); };
    K.ask = (m) => new Promise((res) => {
      clearTimeout(bye); if (!port) { try { const p = port = open(); p.onMessage.addListener((r) => { const f = asks.get(r?.rid); if (!f) return; asks.delete(r.rid); f(r); idle(); }); p.onDisconnect.addListener(() => { void globalThis.chrome?.runtime?.lastError; if (port === p) drop(K.live ? 'lost' : 'missing'); });   // 连上过又断的，过几秒再连；一上来就断的多半是没装
        } catch { port = null; return res({ error: 'missing' }); } }
      const id = ++rid, t = setTimeout(() => { asks.delete(id); res({ error: 'slow' }); idle(); }, 15e4); asks.set(id, (r) => { clearTimeout(t); res(r); }); try { port.postMessage({ rid: id, ...m }); } catch { drop('missing'); }
    });
    return K;
  };
  // open()：连上小程序，返回 chrome 的 port。cool：B 站限流时大家一起歇
  // 下面这几样 B 站不传：link 用别人那根线；pre 存储键开头；read 换掉取字幕那一步；has(id) 手里有没有全文；plans 排着的读几遍；lang() 那句话现在要用哪种语言写（换了就重读）
  const make = ({ L, fetch, now, open, sign, findSub, cool, wait = (ms) => new Promise((r) => setTimeout(r, ms)), gap = 600, link, pre = 'ai:', read, has = () => false, plans = 2, lang = () => 'zh' }) => {
    const jobs = new Map(), text = new Map(), bad = new Map(); let running = 0, seq = 0, here = 0, last = 0, keys = null, puts = 0; const K = link || connect({ open, now }), ask = K.ask, off = () => Math.max(here, K.off), offOf = (id) => (has(id) ? K.off : off()), keyOf = (id, p) => pre + id + (p > 1 ? '/' + p : '');   // here：只有这个站歇着，手里有全文的不用碰站，照读
    // B 站接口：一个一个来，隔开；被限流就全停
    let line = Promise.resolve(); const J = (u) => { const r = line.then(async () => { if ((await cool.get()) > now()) throw Error('cool'); const w = last + gap - now(); if (w > 0) await wait(w); last = now(); const x = await fetch(u, { credentials: 'include', signal: AbortSignal.timeout(1e4) }); const j = x.status === 412 ? { code: -412 } : await x.json(); if ([-412, -352, -799].includes(j.code)) { await cool.set(now() + 6e5); throw Error('cool'); } if (j.code === -101) throw Error('login'); return j; }); line = r.catch(() => {}); return r; };
    const name = (u) => (u || '').split('/').pop().split('.')[0];
    const wbi = () => { if (!keys || now() - keys.at > 36e5) { const k = keys = { at: now(), p: J('https://api.bilibili.com/x/web-interface/nav').then(({ data: n }) => { if (n && !n.isLogin) throw Error('login'); if (!n?.wbi_img) throw Error('api'); return [name(n.wbi_img.img_url), name(n.wbi_img.sub_url)]; }) }; k.p.catch(() => { if (keys === k) keys = null; }); } return keys.p; };
    const lines = read || (async (id, p) => {
      const k = keyOf(id, p), had = text.get(k); if (had) return had; const sig = await wbi();   // 先看登录没有：没登录拿不到字幕，别的接口就不碰了
      const g = await J('https://api.bilibili.com/x/web-interface/view?bvid=' + id), v = g.data; const pg = v?.pages?.[(p > 1 ? p : 1) - 1] || (p > 1 ? null : v); if (!v?.aid || !pg?.cid) throw Error('gone');
      const { url } = await findSub(async () => { const e = await J('https://api.bilibili.com/x/player/wbi/v2?' + sign({ aid: v.aid, cid: pg.cid }, ...sig)); if (e.code || !e.data) throw Error('api'); return e.data; }, v.aid, pg.cid, async () => {});
      let ls = []; if (url) { const j = await fetch(url, { signal: AbortSignal.timeout(1e4) }).then((r) => r.json()); ls = (j?.body || []).map((x) => [Math.floor(+x.from), str(String(x.content || ''), 200)]).filter((x) => x[0] >= 0 && x[1] && !/^[♪♫\s]/.test(x[1])); }
      const r = { cid: pg.cid, dur: pg.duration || v.duration || 0, title: v.title + (p > 1 ? ' ' + (pg.part || '') : ''), up: v.owner?.name || '', lines: ls }; if (ls.length >= 6) text.set(k, r); if (text.size > 12) text.delete(text.keys().next().value); return r;
    });
    const rec = async (k) => (await L.get(k))[k], tag = (id) => (has(id) ? 1 : 0), badKey = (k, id, lg) => k + tag(id) + lg, same = (r, lg) => !r?.n || (r.lang || 'zh') === lg;   // same：没读成的不分语言；读成的，得是这种语言写的才算
    // 手里有全文了，凭简介写的那句、「没字幕」和「简介取不到」都不作数
    const enough = (r, n, id, lg) => !!r && (((r.until || 0) > now() && (r.ft || 0) === tag(id) && (r.fl || 'zh') === lg) || (same(r, lg) && !((r.about || r.none) && has(id)) && (r.none ? now() - r.at < 216e5 : r.n >= MAXR || (r.n >= n && !(n >= 2 && r.doubt)))));
    const put = async (k, r) => { await L.set({ [k]: r }); if (!(puts++ % 25)) await core().trim(L, (x) => x.startsWith(pre), KEEP).catch(() => {}); };   // 清不动旧的，不算这一遍没读成
    const run = async (j) => {
      const k = keyOf(j.id, j.p), lg = j.lang = lang(), was = await rec(k), r = same(was, lg) ? was : null; if (enough(was, j.n, j.id, lg)) return;   // was 存着的那份，r 语言对得上的那份
      if (!K.live) { const e = (await ask({ ping: 1 })).error; if (e) throw Error(e); K.live = true; } if (j.dead) return;   // 小程序不在、额度没了：B 站接口一下都不去碰
      const x = await lines(j.id, j.p).catch((e) => { const y = Error(e?.message || ''); y.here = true; throw y; }); if (j.dead) return; if (x.about && r?.n && !r.about) return; const goal = x.about ? 1 : j.n; if (x.lines.length < (x.about ? 1 : 6)) return put(k, was?.n ? { ...was, until: now() + 216e5, ...(lg !== 'zh' && { fl: lg }) } : { at: now(), cid: x.cid, n: 0, none: 1 });   // 读过的那句话留着
      let rs = (r?.cid === x.cid && !r.about && r.rs) || [];
      while (true) {
        const m = merge(rs, x.dur), need = !m ? goal : m.n >= MAXR ? 0 : Math.max(goal - m.n, goal >= 2 && m.doubt ? 1 : 0); if (need < 1 || j.dead) return; let err = '';
        await Promise.all(Array.from({ length: need }, async () => {
          const a = await ask({ title: x.title, up: x.up, dur: x.dur, lines: fit(x.lines), ...(lg !== 'zh' && { lang: lg }) }), c0 = a.a && clean(a.a, x.lines, x.dur, lg), c = c0 && x.about ? (c0.say ? { ...c0, key: [], ads: [], whole: '' } : null) : c0; if (!c) { err = a.error || 'bad'; return; } K.dud = K.lost = 0;
          rs = [...rs, c].slice(0, MAXR); await put(k, { at: now(), cid: x.cid, dur: x.dur, ...merge(rs, x.dur), rs: x.about ? [] : rs, ...(x.about && { about: 1 }), ...(lg !== 'zh' && { lang: lg }) });   // 读完一遍先用着，不等下一遍
        })); if (err) throw Error(err);
      }
    };
    // 出错了怎么办：整个歇（小程序不在、额度没了、没登录、被限流），断线的过几秒接着来，只是这一个不行的记在它头上
    // 站自己的事（被限流、没登录）只歇这个站，小程序的事两个站一起歇
    const fail = async (j, k, e) => {
      const m = e?.message || ''; if (/kQuota|QUOTA_BYTES|quota exceeded/i.test(m)) return K.rest(36e5);   // 存储满了：读了也存不下，别白花
      const rest = e?.here ? (ms) => { here = Math.max(here, now() + ms); } : K.rest;
      if (m === 'lost' && ++K.lost <= 6) { rest(5e3); j.again = !j.dead; return; }
      if (['missing', 'lost', 'quota', 'login', 'cap', 'cool'].includes(m)) { K.lost = 0; return rest(m === 'cap' ? 36e5 : 6e5); }
      if ((m === 'bad' || m === 'slow') && ++K.dud >= 5) { K.dud = 0; rest(6e5); }   // 换了几个视频都不行，不是视频的事
      const lg = j.lang || lang(), { fl: _, ...r } = (await rec(k).catch(() => null)) || {}, n = (r.fail || 0) + 1, until = now() + (m === 'gone' || n >= 3 ? 864e5 : 18e5); bad.set(k + j.tag + lg, until); await put(k, { at: now(), n: 0, ...r, fail: n, until, ...(j.tag || r.ft ? { ft: j.tag } : {}), ...(lg !== 'zh' && { fl: lg }) }).catch(() => {});
    };
    const pump = () => {
      while (jobs.size && now() >= K.off) {
        const j = [...jobs.values()].filter((x) => !x.busy && now() >= offOf(x.id)).sort((a, b) => a.pri - b.pri || a.seq - b.seq)[0]; if (!j || (running >= 2 && !(j.pri === 0 && running < 3))) return; j.busy = true; j.tag = tag(j.id); running++; const k = keyOf(j.id, j.p);
        run(j).catch((e) => fail(j, k, e)).finally(() => {
          running--; if (jobs.get(k) === j) { if (j.again && !j.dead) { j.busy = j.again = false; } else jobs.delete(k); } if (j.more) { const m = j.more; j.more = null; want([m]); }
          settle(); for (const f of K.subs) if (f !== settle) f();   // 另一个站也跟着歇、跟着醒
        });
      }
    };
    const settle = () => { const t = now(); if (off() - t > 6e4) for (const [k, j] of jobs) if (offOf(j.id) - t > 6e4) jobs.delete(k); if (!running) for (const w of new Set([off() - t, K.off - t])) if (w > 0 && w <= 6e4) wait(w + 10).then(pump); pump(); }; K.subs.add(settle);
    // xs：[{id, p, n 读几遍, pri 0 正在看 1 列表 2 关注}]
    const want = (xs) => { for (const x of xs) { const k = keyOf(x.id, x.p), j = jobs.get(k); if ((bad.get(badKey(k, x.id, lang())) || 0) > now()) continue; if (j) { if (j.busy) { if (x.n > Math.max(j.dead ? 0 : j.n, j.more?.n || 0) || (j.lang && j.lang !== lang())) j.more = x; } else { j.n = Math.max(j.n, x.n); if (x.pri < j.pri) { j.pri = x.pri; j.seq = ++seq; } } if (x.pri === 2) j.fol = true; } else if (offOf(x.id) - now() < 6e4) jobs.set(k, { ...x, seq: ++seq, fol: x.pri === 2 }); } pump(); };
    // 列表变了：已经不在里面的不用读了
    let planned = 0, planning = 0; const plan = (xs) => { const keep = new Set(xs.map((x) => keyOf(x.id, x.p))); for (const [k, j] of jobs) if (j.pri === 1 && !j.busy && !keep.has(k)) { if (j.fol) { j.pri = 2; j.n = 1; } else jobs.delete(k); } const me = ++planned, go = (ys) => want(ys.map((x) => ({ ...x, n: plans, pri: 1 }))); if (!xs.length) return; planning++;
      // 读过的占大多数：一次全问出来，只排没读的。问的工夫列表又变了，就听后来的
      return L.get([...keep]).then((g) => { planning--; if (me === planned) go(xs.filter((x) => !enough(g[keyOf(x.id, x.p)], plans, x.id, lang()))); }, () => { planning--; if (me === planned) go(xs); }); };
    const stop = () => { planned++; for (const [k, j] of jobs) if (j.busy) { j.dead = true; j.more = null; } else jobs.delete(k); };   // 开关关了：排着的都不读了，取到一半的也不再去问 AI
    const wake = () => { here = K.off = K.lost = K.dud = 0; bad.clear(); for (const f of K.subs) f(); };   // 换了一家、改了设置：别再歇着，两个站一起醒
    return { want, plan, stop, wake, link: K, state: () => ({ jobs: jobs.size + planning, running, off: off() }) };
  };

  const api = { keyOf, clean, brand, merge, combine, make, HOST };
  if (node) module.exports = api; else globalThis.BQ = Object.assign(globalThis.BQ || {}, { ai: api });
})();
