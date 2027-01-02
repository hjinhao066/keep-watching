// 跳广告越用越准：记住你标过的段、广告里的牌子、每个 UP 的习惯，只存在本机。学来的只当旁证，跳不跳还是 ads.js 说了算
(() => {
  const MAXV = 400, MAXW = 300, MAXU = 300, HABIT = 6, ads = () => (typeof module !== 'undefined' && module.exports ? require('./ads.js') : BQ.ads);
  const num = Number.isFinite, obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), med = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1], hit = (x, y) => x.a < y.b && x.b > y.a;
  const at = (o, k) => (Object.hasOwn(o, k) ? obj(o[k]) : null);   // UP 名、牌子什么都可能叫，「constructor」也得当普通名字

  // 广告里反复出现、正片里一次没有的词：多半是牌子、货名
  const words = (subs, a, b) => {
    const inn = subs.filter(([x, y]) => y > a && x < b), rest = subs.filter(([x, y]) => y < a - 60 || x > b + 30); if (inn.length < 4 || rest.length < 20) return [];
    const n = new Map(), far = rest.map((s) => s[2].toLowerCase()).join('\n');
    for (const s of inn) { const t = s[2].toLowerCase(), g = new Set(t.match(/[a-z][a-z0-9]{2,}/g) || []); for (const r of t.match(/[\u4e00-\u9fa5]+/g) || []) for (let k = 2; k <= 4; k++) for (let i = 0; i + k <= r.length; i++) g.add(r.slice(i, i + k)); for (const x of g) n.set(x, (n.get(x) || 0) + 1); }
    const out = []; for (const [g] of [...n].filter(([g, c]) => c >= (/[a-z]/.test(g) ? 2 : 3) && !far.includes(g) && !ads().plain(g)).sort((p, q) => q[1] - p[1] || q[0].length - p[0].length)) if (!out.some((o) => o.includes(g) || g.includes(o))) out.push(g);
    return out.slice(0, 5);
  };

  const make = ({ store, now = Date.now, lock }) => {
    let q = Promise.resolve(); const mine = (fn) => { const p = q.then(fn); q = p.catch(() => {}); return p; }, run = lock || ((fn) => (globalThis.navigator?.locks?.request ? navigator.locks.request('bq-learn', fn) : mine(fn)));   // 两个标签页同时记，不能互相盖掉
    const key = (w) => `ad:${w.id}/${w.cid}`, segs = (x) => (Array.isArray(x?.s) ? x.s.filter((s) => num(s?.a) && num(s?.b) && s.a >= 0 && s.b > s.a).slice(-20) : []);
    const row = (x) => ({ y: num(x?.y) ? x.y : 0, n: num(x?.n) ? x.n : 0, at: num(x?.at) ? x.at : 0 }), user = (x) => ({ ...row(x), k: (Array.isArray(x?.k) ? x.k : []).filter((e) => num(e?.a) && num(e?.b) && num(e?.r) && num(e?.l)) });
    const trim = (o, max) => { const e = Object.entries(o); return e.length <= max ? o : Object.fromEntries(e.sort((p, q) => (q[1]?.at || 0) - (p[1]?.at || 0)).slice(0, max)); };
    // 改三样东西，返回「退回去」：只还原这次动过的那几条，别的标签页刚记的不碰
    const change = async (w, d, seg, ws, fn) => {
      try {
        if (!w?.id || !w.cid || !(seg?.b > seg?.a)) return async () => {}; const K = key(w), U = String(w.up || '');
        const was = await run(async () => {
          const g = obj(await store.get([K, 'adw', 'adu'])), W = { ...obj(g.adw) }, P = { ...obj(g.adu) }, rec = { s: segs(g[K]) }, list = ws(W), old = { rec: g[K], w: list.map((x) => [x, at(W, x)]), u: at(P, U) }, u = user(old.u);
          fn(rec, u, (x, y, n) => { const r = row(at(W, x)); W[x] = { y: r.y + y, n: r.n + n, at: now() }; }, list);
          if (U) P[U] = { ...u, at: now() }; await store.set({ [K]: { s: rec.s.slice(-20), at: now() }, adw: trim(W, MAXW), adu: trim(P, MAXU) }); return old;
        });
        prune().catch(() => {});
        let done = false; return async () => { if (done) return; done = true; try { await run(async () => {
          const g = obj(await store.get(['adw', 'adu'])), W = { ...obj(g.adw) }, P = { ...obj(g.adu) }; for (const [x, v] of was.w) if (v) W[x] = v; else delete W[x]; if (U) { if (was.u) P[U] = was.u; else delete P[U]; }
          await store.set({ adw: W, adu: P, ...(was.rec ? { [K]: was.rec } : {}) }); if (!was.rec) await store.remove(K); }); } catch {} };
      } catch { return async () => {}; }
    };
    const prune = () => run(async () => { const ks = store.getKeys ? (await store.getKeys()).filter((k) => k.startsWith('ad:')) : null; if (ks && ks.length <= MAXV) return; const all = Object.entries(obj(await store.get(ks))).filter(([k]) => k.startsWith('ad:')); if (all.length > MAXV) await store.remove(all.sort((p, q) => (p[1]?.at || 0) - (q[1]?.at || 0)).slice(0, all.length - MAXV + 40).map(([k]) => k)); });
    const fresh = (d, s) => () => words(d?.subs || [], s.a, s.b);
    return {
      // 你标的
      mark: (w, s, d) => change(w, d, s, fresh(d, s), (rec, u, add, ws) => { const lead = num(s.lead) ? Math.min(s.lead, s.a) : s.a; rec.s = rec.s.filter((x) => !hit(x, s)).concat({ a: s.a, b: s.b, lead, w: 1 }); for (const x of ws) add(x, 1, 0); u.y++; u.k = [{ v: w.id, a: s.a, b: s.b, l: s.a - lead, r: w.dur > 0 ? s.a / w.dur : 0 }, ...u.k.filter((e) => e.v !== w.id)].slice(0, HABIT); }),
      // 你自己拖过去的：半次。两次才算数
      weak: (w, s, d) => change(w, d, s, fresh(d, s), (rec, u, add, ws) => { const o = rec.s.find((x) => hit(x, s) && !x.no); if (o) o.w = Math.min(1, (num(o.w) ? o.w : 0) + 0.5); else rec.s.push({ a: s.a, b: s.b, lead: s.a, w: 0.5 }); for (const x of ws) add(x, 0.5, 0); u.y += 0.5; }),
      // 你撤销的：反例
      no: (w, s, d) => { const txt = (d?.subs || []).filter(([x, y]) => y > s.a && x < s.b).map((x) => x[2].toLowerCase()).join('\n'); return change(w, d, s, (W) => Object.keys(W).filter((x) => txt.includes(x)), (rec, u, add, ws) => { rec.s = rec.s.filter((x) => !hit(x, s)).concat({ a: s.a, b: s.b, no: 1 }); for (const x of ws) add(x, 0, 1); u.n++; if (s.why === '片头') u.k = u.k.filter((e) => e.a > 3); }); },
      // 开始放一个视频时问一声：这个视频标过哪几段，哪些牌子、这个 UP 有什么习惯
      hints: async (w) => {
        try {
          const g = obj(await store.get([key(w), 'adw', 'adu'])), W = Object.entries(obj(g.adw)).map(([k, v]) => [k, row(v)]).filter(([k, v]) => k.length > 1 && v.y >= 1 && v.y > v.n).sort((p, q) => q[1].at - p[1].at).slice(0, 120).map(([k]) => k);
          const u = user(at(obj(g.adu), String(w.up || ''))), body = u.k.filter((e) => e.a > 3), head = u.k.filter((e) => e.a <= 3 && e.b <= 120), len = head.length ? med(head.map((e) => e.b)) : 0, same = head.filter((e) => Math.abs(e.b - len) <= 1.5);
          return { segs: segs(g[key(w)]).map((s) => ({ ...s, lead: num(s.lead) ? Math.min(s.lead, s.a) : s.a })), words: W, up: u.y || u.n ? { n: body.length, no: u.n, pos: body.length ? med(body.map((e) => e.r)) : -1, lead: body.length ? med(body.map((e) => e.l)) : 0, strict: u.n >= 2 && u.n >= u.y } : null, intro: same.length >= 2 && w.dur > len * 3 ? Math.min(...same.map((e) => e.b)) : 0 };
        } catch { return null; }
      },
    };
  };
  const api = Object.assign(make, { words });
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.BQ = Object.assign(globalThis.BQ || {}, { learn: api });
})();
