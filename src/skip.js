// 放到软广就跳过去。认得准的自动跳（能撤销），拿不准的只给个按钮；你自己拖进去看的不跳
(() => {
  BQ.skip = ({ signal, ui, auto, saved, load = BQ.ads.load }) => {
    // segs 每段：hold＝这会儿别自动跳（你拖进来看的），kept＝撤销过的，一直不自动跳
    let segs = [], key = '', ac = null, cur = null, told = false, opened = 0, mine = 0, hand = null; const memo = new Map();
    const f = BQ.core.fmtDur, hit = (x, y) => x.a < y.b && x.b > y.a, mute = () => { if (cur || told) ui.offer(null); cur = null; told = false; }, stop = () => { ac?.abort(); ac = null; segs = []; key = ''; hand = null; mute(); };
    signal.addEventListener('abort', stop);
    const got = (k) => (xs) => { if (k !== key) return; const old = segs; segs = xs.map((x) => { const kept = old.some((o) => o.kept && hit(o, x)); return { ...x, kept, hold: kept || old.some((o) => o.hold && hit(o, x)) || (hand != null && hand > x.a - 1 && hand < x.b) }; }); };
    // 自动跳最多跳到离结尾 5 秒：直接跳到头会立刻换下一个，来不及撤销
    const land = (v, s) => Math.min(s.b, v.duration - 5);
    const jump = (v, s, to) => {
      const from = v.currentTime, k = key, save = Math.round((to - from) / (v.playbackRate || 1)); mine = Date.now(); v.currentTime = to; cur = null; saved(save); told = true;
      ui.offer(`${s.ad ? '跳过广告' : '跳过去了'}，省了 ${save >= 60 ? f(save) : save + ' 秒'}`, '撤销', () => { if (key !== k || !v.isConnected) return; mute(); for (const x of segs) if (hit(x, s)) x.hold = x.kept = true; mine = Date.now(); v.currentTime = Math.max(0, from - 0.5); saved(-save); }, 7000);
    };
    return {
      stop,
      // 新的一条放起来了
      open(w) {
        stop(); if (!(w.cid && w.dur > 90)) return; key = w.id + '/' + w.cid; opened = Date.now(); if (memo.has(key)) { segs = memo.get(key); for (const s of segs) s.hold = !!s.kept; return; }
        ac = new AbortController(); const k = key; load(w, ac.signal, got(k)).then((ok) => { if (!ok || k !== key) return; memo.set(k, segs); if (memo.size > 30) memo.delete(memo.keys().next().value); }).catch(() => {});   // 取全了才记住，半截的下回重取
      },
      // 拖进度条：落在广告里就是想看，不自动跳。刚打开那几秒是播放器自己在续播，不算你拖的
      seeking(v) { if (Date.now() - mine < 800 || Date.now() - opened < 3000) return; hand = v.currentTime; for (const s of segs) s.hold = s.kept || (hand > s.a - 1 && hand < s.b); },
      tick(v) {
        const t = v.currentTime, s = segs.find((x) => t >= x.a && t < x.b - 4); if (!s) { if (cur) mute(); return; }
        if (v.paused || v.seeking) return; if (s.auto && !s.hold && auto()) { if (land(v, s) - t > 4) jump(v, s, land(v, s)); return; } if (cur === s) return;
        cur = s; told = false; ui.offer(s.ad ? '这段像广告' : '弹幕说这段能跳', `跳到 ${f(s.b)}`, () => jump(v, s, Math.min(s.b, v.duration - 0.3)));
      },
    };
  };
})();
