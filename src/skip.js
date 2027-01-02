// 两个站共用的存储读法：用到哪条读哪条，不把整个存储搬进页面（看过 1000 条加几百份 AI 结果有一兆多）。放在这个文件里是因为它两个站都装；单独成文件要动 manifest
(() => {
  // 只读某个开头的那些键。Chrome 130 起能只问有哪些键，老一点的只好整个读
  const some = async (L, pre) => { const o = await L.get(L.getKeys ? (await L.getKeys()).filter((k) => k.startsWith(pre)) : null); return Object.entries(o).filter(([k]) => k.startsWith(pre)); };
  // ai(键)：手里有就给，没有先记下来，同一轮要的凑成一次去读，读到了叫 onAi。put 是别处刚改的，以它为准，读到一半的旧值不许盖回来
  const shelf = ({ L, hk, onAi, redraw = () => {}, signal }) => {
    const ais = new Map(), sure = new Set(), jobs = new Map(); let want = null, hist = null, load = null, late = [], used = 0;
    const pull = (k) => { if (sure.has(k)) return Promise.resolve(); if (jobs.has(k)) return jobs.get(k); if (!want) { const ks = want = []; ks.p = Promise.resolve().then(() => { want = null; return L.get([...ks, 'aioff']); }).then((o) => { const r = {}; for (const x of ks) { jobs.delete(x); if (sure.has(x)) continue; sure.add(x); if (o[x]) { r[x] = o[x]; ais.set(x, o[x]); } } if (signal?.aborted || !Object.keys(r).length) return; onAi(r); if (o.aioff) redraw(); }).catch(() => { for (const x of ks) jobs.delete(x); }); } want.push(k); jobs.set(k, want.p); return want.p; };   // AI 关着时，面板那一行摆的时候没留位置，得重摆
    return {
      ai: (k) => { if (!sure.has(k)) pull(k); return ais.get(k); }, known: (k) => sure.has(k), pull,
      put(o) { for (const [k, v] of Object.entries(o)) { sure.add(k); v ? ais.set(k, v) : ais.delete(k); } },
      // 「看过」：第一次开面板读一遍，之后跟着改动走。开着面板放视频时，原来每 5 秒整个存储重读一遍
      async history() {
        if (hist && Date.now() - used > 6e5) hist = null; used = Date.now();
        if (!hist) await (load ||= some(L, hk).then((xs) => { hist = new Map(xs); for (const [k, v] of late) v ? hist.set(k, v) : hist.delete(k); }).finally(() => { load = null; late = []; }));
        return [...hist.values()].map((x) => ({ ...x }));
      },
      changed(hs) { for (const [k, v] of hs) { if (load) late.push([k, v.newValue]); if (hist) v.newValue ? hist.set(k, v.newValue) : hist.delete(k); } },
      forget() { hist = null; ais.clear(); sure.clear(); },   // 页面被冻住过（后退回来的、后台睡着的）：那段时间的改动可能没收到，重新读
    };
  };
  globalThis.BQ = Object.assign(globalThis.BQ || {}, { shelf: Object.assign(shelf, { some }) });
})();
// 放到软广就跳过去。认得准的自动跳（能撤销），拿不准的只给个按钮；你自己拖进去看的不跳；你也可以说「这里是广告」，下次就认得
(() => {
  const tr = (...x) => BQ.core.t(...x);
  BQ.skip = ({ signal, ui, auto, saved, load = BQ.ads.load, learn = null, first = false, past = false, combine = BQ.ai?.combine || ((r) => r) }) => {   // first：先等 load 有了回话，再听 AI 的（YouTube 先问 SponsorBlock）。past：撤销时退到广告里头一点，不退到它前面（他还装着 SponsorBlock 那个插件，从前面再经过一次，它又给跳走）
    // segs 每次都从 raw、air、know、nos 重新算出来，别往上面挂只此一份的东西。hold＝这会儿别自动跳（你拖进来看的），kept＝撤销过的，一直不自动跳
    // raw＝老规则认的，air＝AI 读出来的，nos＝这次撤销过的几段；ready＝以前学到的读回来了（没读回来先不听 AI 的，免得把你撤销过的又跳了）；prev＝刚跳的那一下
    // know＝以前学到的；data＝这个视频的字幕弹幕（标广告时猜两头用）；wait＝点了一下、等你点第二下；bad＝刚猜错的那段，别再猜一样的
    let segs = [], raw = [], air = null, nos = [], ready = false, prev = null, key = '', ac = null, cur = null, told = false, popped = false, opened = 0, mine = 0, hand = null, vid = null, know = null, data = null, wait = null, bad = null, last = null, drag = null, shown = null, parked = null; const memo = new Map(), HAND = 'bq-hand';   // shown＝正摆着的「撤销」；parked＝被片中广告打断的那个，广告完接着摆
    const f = BQ.core.fmtDur, hit = (x, y) => x.a < y.b && x.b > y.a, from0 = (x) => x.lead ?? x.a, mute = () => { if (cur || told) ui.offer(null); if (popped) ui.pop.hide(); cur = null; told = popped = false; }, stop = () => { if (shown?.till > Date.now()) parked = { ...shown, left: shown.till - Date.now(), at: Date.now() }; shown = null; ac?.abort(); ac = null; segs = []; raw = []; nos = []; ready = false; prev = air = null; key = ''; hand = null; vid = know = data = wait = bad = last = drag = null; mute(); };
    signal.addEventListener('abort', () => { if (hand != null) try { sessionStorage.setItem(HAND, JSON.stringify({ key, hand, at: Date.now() })); } catch {} stop(); }); const quiet = (p) => Promise.resolve(p).catch(() => null);
    const blend = (xs) => {
      if (!know) return xs; let r = xs.map((x) => (know.segs.some((s) => s.no && hit(s, x)) ? { ...x, kept: true } : x)); for (const s of know.segs) if (!s.no && s.w >= 1) { const who = r.find((x) => x.who && hit(x, s))?.who || s.who; r = r.filter((x) => !hit(x, s)).concat({ a: s.a, b: s.b, lead: s.lead ?? s.a, auto: true, ad: true, why: '你标过', score: 99, ...(who && { who }) }); }
      if (know.intro && !r.some((x) => x.a < know.intro) && !know.segs.some((s) => s.no && s.a < know.intro)) r.push({ a: 0, b: know.intro, lead: 0, auto: true, ad: false, why: '片头', score: 99 }); return r.sort((x, y) => x.a - y.a);
    };
    const put = () => { const old = segs; segs = blend(combine(raw, ready ? air : null)).map((x) => { const kept = !!x.kept || nos.some((o) => hit(o, x)); return { ...x, kept, hold: kept || old.some((o) => o.hold && hit(o, x)) || (hand != null && hand > from0(x) - 1 && hand < x.b) }; }); if (cur) cur = segs.find((x) => x.b === cur.b && hit(x, cur)) || cur; }, got = (k) => (xs, d) => { if (k !== key) return; if (d) data = d; raw = xs; put(); }, snap = () => ({ raw, know, data, nos }), store = (k) => { if (memo.has(k)) memo.set(k, snap()); };
    // 自动跳最多跳到离结尾 5 秒：直接跳到头会立刻换下一个，来不及撤销
    const land = (v, s) => Math.min(s.b, v.duration - 5);
    const jump = (v, s, to, undo, text) => {
      // 刚跳完又接着跳（AI 后来说结尾更晚）：算同一次，撤销一路退回最早那头
      const t = v.currentTime, k = key, w = vid, d = data, p = prev && prev.k === k && Date.now() - prev.at < 8000 && Math.abs(t - prev.to) < 8 && (!ui.pop || from0(s) <= prev.b + 2) ? prev : null, from = p ? p.from : t, one = Math.round((to - t) / (v.playbackRate || 1)), save = one + (p ? p.save : 0), sec = to - t + (p ? p.sec : 0), who = !p || s.a < p.b ? s.who || p?.who || '' : s.who === p.who ? p.who : '';   // B 站隔着正片的是两段广告，各算各的；紧挨着的两家合着说，不提名字
      const back = () => { p?.back(); if (undo) undo(); else if (learn) quiet(learn.no(w, s, d)); if (key === k) nos = [...nos, { a: s.a, b: s.b }]; }; prev = { k, at: Date.now(), to, from, save, back, who, sec, b: s.b }; mine = Date.now(); v.currentTime = to; const asked = cur || told || wait != null; cur = null; told = false; saved(one);
      const show = (ms) => { shown = { k, show, till: Date.now() + ms }; const undo = () => { shown = null; back(); if (key !== k) { memo.delete(k); return; } prev = null; put(); store(k); if (!v.isConnected) return; mute(); mine = Date.now(); v.currentTime = past ? from + 0.5 : Math.max(0, from - 0.5); saved(-save); };
        const said = { sec, who, ad: !!s.ad, intro: s.why === '片头', kept: !!text }; if (ui.pop?.show(said, undo)) { if (asked) ui.offer(null); popped = true; shown.till = Date.now() + ui.pop.ms; return; }   // B 站：弹在画面里。摆不下的才用角落那条；角落里别人的话（到点停）不动它
        told = true; ui.offer(ui.pop ? ui.pop.line(said) : tr('{what}，省了 {t}', { what: text || (s.why === '片头' ? tr('跳过片头') : s.ad ? tr('跳过广告') : tr('跳过去了')), t: save >= 60 ? f(save) : tr('{n} 秒', { n: save }) }), tr('撤销'), undo, ms); }; show(7000);
    };
    // 你往前一拖，正好越过一段拿不准的：八成真是广告，记半次
    const dragged = (a, b) => { const s = learn && b - a >= 8 && segs.find((x) => !x.auto && !x.kept && a > from0(x) - 15 && a < x.b - 5 && b > x.b - 8 && b < x.b + 25); if (s) quiet(learn.weak(vid, s, data)); };
    const look = (st) => ({ st, label: st === 'wait' ? tr('广告到这里结束') : tr('这里是广告') });
    // 记下一段，返回「全退回去」
    const keep = (s) => { const k = key, h0 = hand, n0 = nos.filter((o) => hit(o, s)), held = segs.some((x) => x.hold && hit(x, s)), un = learn ? quiet(learn.mark(vid, s, data)) : null; know ||= { segs: [], intro: 0 }; const mem = { ...s, w: 1 }, off = know.segs.filter((x) => hit(x, s)); know.segs = know.segs.filter((x) => !hit(x, s)).concat(mem); nos = nos.filter((o) => !hit(o, s)); hand = null; for (const x of segs) if (hit(x, s)) x.hold = false; put(); store(k);
      return () => { un?.then((fn) => fn?.()); if (k !== key) { memo.delete(k); return; } bad = s; know.segs = know.segs.filter((x) => x !== mem).concat(off); nos = nos.concat(n0); hand ??= h0; put(); if (held) for (const x of segs) if (hit(x, s)) x.hold = true; store(k); }; };
    return {
      stop,
      state: () => look(wait ? 'wait' : 'idle'), hand: () => hand,
      // AI 读完一遍就来一次；得是正放着的这一条、同一份稿件
      ai(id, r) { if (!vid || vid.id !== id || !r?.n || String(r.cid) !== String(vid.cid)) return; air = r; put(); store(key); },
      // 面板里点「这里是广告」。返回 {st:'idle'|'wait'|'saved', label 按钮上写什么}
      mark(v) {
        if (!key || !v || !Number.isFinite(v.currentTime)) return look('idle'); const t = v.currentTime;
        if (wait != null) { if (t < wait - 3 || t - wait > 600) { wait = t; ui.offer(tr('从这里重新算，看到广告结束时再点一下'), tr('算了'), () => { wait = null; }, 8000); return look('wait'); } if (t - wait < 3) return look('wait'); const back = keep({ a: wait, b: t, lead: wait }); wait = null; cur = null; told = true; ui.offer(tr('记住了，下次到这儿自动跳'), tr('撤销'), () => { back(); mute(); }, 7000); return look('saved'); }
        let g = segs.find((x) => !x.kept && t >= from0(x) - 5 && t < x.b - 2) || null; if (!g) { const w = air?.ads.find((x) => t >= x.lead - 5 && t < x.b - 2); if (w) g = { a: w.a, b: w.b, lead: w.lead, who: BQ.ai?.brand?.(w.who) }; } try { if (!g && data) g = BQ.ads.guess(data, t); } catch {} if (g && bad && hit(g, bad)) g = null;
        if (!g) { wait = t; ui.offer(tr('看到广告结束时再点一下'), tr('算了'), () => { wait = null; }, 8000); return look('wait'); }
        const who = g.who || segs.find((x) => x.who && hit(x, g))?.who || BQ.ai?.brand?.(air?.ads.find((x) => x.who && hit(x, g))?.who), s = { a: g.a, b: g.b, lead: Math.min(g.lead ?? g.a, g.a), ...(who && { who }) }, back = keep(s); jump(v, { ...s, ad: true }, land(v, s) > t ? land(v, s) : s.b, back, tr('记住了，跳过广告')); return look('saved');
      },
      // 新的一条放起来了
      open(w) {
        stop(); if (parked && parked.k !== w.id + '/' + w.cid + (w.tag || '')) parked = null; if (!(w.cid && w.dur > 90)) return; key = w.id + '/' + w.cid + (w.tag || ''); vid = w; hand = w.hand ?? null; if (hand == null) try { const h = JSON.parse(sessionStorage.getItem(HAND)); sessionStorage.removeItem(HAND); if (h?.key === key && Date.now() - h.at < 15e3) hand = h.hand; } catch {} if (parked) { const x = parked; parked = null; if (x.k === key && Date.now() - x.at < 18e4) x.show(Math.max(3000, x.left)); } opened = hand == null ? Date.now() : 0; if (memo.has(key)) { ({ raw, know, data, nos } = memo.get(key)); ready = true; put(); return; }
        ac = new AbortController(); const k = key, sig = ac.signal, go = (x) => load(x, sig, got(k)).then((ok) => { if (!ok || k !== key) return; memo.set(k, snap()); if (memo.size > 12) memo.delete(memo.keys().next().value); }).catch(() => {});   // 取全了才记住，半截的下回重取
        const then = (p) => { if (first) p.then(() => { if (k === key) { ready = true; put(); } }); };
        if (!learn) { ready = !first; then(go(w)); } else quiet(learn.hints(w)).then((h) => { if (k !== key) return; ready = !first; if (h) { const m = know?.segs || []; know = { ...h, segs: [...h.segs.filter((s) => !m.some((x) => hit(x, s))), ...m] }; } put(); then(go(h ? { ...w, hints: h } : w)); });
      },
      // 拖进度条：落在广告里就是想看，不自动跳。刚打开那几秒是播放器自己在续播，不算你拖的
      seeking(v) { if (Date.now() - mine < 800 || Date.now() - opened < 3000) return; drag ??= last; hand = v.currentTime; for (const s of segs) s.hold = s.kept || (hand > from0(s) - 1 && hand < s.b); },
      tick(v) {
        const t = v.currentTime; if (!v.seeking) { if (drag != null) { const a = drag; drag = null; dragged(a, t); } last = t; }
        const go = auto(), s = segs.find((x) => t >= (x.auto && !x.hold && go ? from0(x) : x.a) && t < x.b - 4); if (!s) { if (cur) mute(); return; }   // 铺垫只有要自动跳时才算进去，按钮从牌子亮出来才给
        if (v.paused || v.seeking) return; if (s.auto && !s.hold && go) { if (land(v, s) - t > 4) jump(v, s, land(v, s)); return; } if (cur === s) return;
        cur = s; told = false; ui.offer(s.ad ? tr('这段像广告') : tr('弹幕说这段能跳'), tr('跳到 {t}', { t: f(s.b) }), () => { const un = learn && !s.auto ? quiet(learn.weak(vid, s, data)) : null; jump(v, s, Math.min(s.b, v.duration - 0.3), un ? () => un.then((fn) => fn?.()) : null); });
      },
    };
  };
})();
