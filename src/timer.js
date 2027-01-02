// 到点停：「我只有 30 分钟」「放完这个就停」。两个站共用一份，存在本机：
// {at 几点停, m 多少分钟, done 已经有页面停过了} 或 {one 放完这个, pg 是哪个标签页的}，都带 set 什么时候设的
(() => {
  const tr = (...x) => (typeof module !== 'undefined' && module.exports ? require('./core.js') : BQ.core).t(...x);
  const NEAR = 120, LATE = 90e3, GAP = 6e5, STALE = 12 * 36e5;   // 剩不到两分钟就让它放完；到点时没在放、过了一分半才点开的，是自己要看；一直在放、被广告或卡顿拖过去的，十分钟内都算
  const make = ({ write, offer, next, finish = () => {}, me = () => 0, now = Date.now, later = setTimeout, cancel = clearTimeout }) => {
    const born = now(); let lim = null, endT = 0, shown = false, spent = 0, on = false, seen = false, key = null, tail = null, offAt = 0;   // spent 这一页已经照它停过了；tail 到点了、正等这个放完；on 到点前一直在放
    const ok = (x) => (x && typeof x === 'object' && Number.isFinite(x.set) && now() - x.set < STALE && (x.one || (Number.isFinite(x.at) && x.at - x.set <= STALE)) ? x : null);
    const drop = () => { cancel(endT); endT = 0; }, put = (x) => write((lim = x)), live = () => { lim = ok(lim); return lim && lim.set !== spent ? lim : null; };
    const rest = (v) => (v.duration > 0 && v.duration < 1e6 ? (v.duration - v.currentTime) / (v.playbackRate || 1) : Infinity);
    const past = (x) => { const d = now() - x.at; return d >= 0 && d <= (on ? GAP : LATE) && !(x.done && born > x.done); };   // 别的页停过之后才打开的，不拦
    const due = () => { const x = live(); return !!x && (x.one ? !x.pg || x.pg === me() : tail !== null || past(x)); };
    // 各页停各页的：设定留着，别的页也要照它停；「放完这个」只管一页，停了就清掉
    const stop = (v, text, label, fn) => { drop(); v.pause(); if (lim.one) put(null); else { spent = lim.set; put({ ...lim, done: lim.done || now() }); } tail = null; shown = true; offer(text, label, () => { shown = false; offer(null); fn(); }); };
    const over = (v) => { finish(); stop(v, tr('放完了，先停在这'), tr('接着放下一个'), next); };
    // 赶在放完前一瞬间按暂停：等它放完，B 站和 YouTube 的自动连播就抢着换了
    const nearEnd = (v) => { const r = rest(v); if (r > 1.5 || endT) return; const k = key; endT = later(() => { endT = 0; if (key !== k || !due() || v.paused || rest(v) > 1) return; over(v); }, Math.max(0, r * 1e3 - 150)); };
    const T = {
      load(x) { const was = lim?.set; lim = ok(x); if (lim?.set !== was) { tail = null; drop(); } },
      set(x) { const t = now(); drop(); tail = null; spent = 0; put(x === 'one' ? { one: 1, set: t, ...(seen && me() ? { pg: me() } : {}) } : x > 0 ? { at: t + x * 6e4, m: x, set: t } : null); },
      // 面板上怎么写。「放完这个」是别的视频页的，这一页不亮；首页这种没视频的照样亮，能取消
      state() { const x = live(); if (!x) return null; if (x.one) return !x.pg || !seen || x.pg === me() ? { one: true } : null; if (tail !== null) return { one: true }; const left = (x.at - now()) / 1e3; return left > 0 ? { left, m: x.m, at: x.at } : !x.done && past(x) ? { left: 0, m: x.m, at: x.at } : null; },
      // k：这会儿放的是哪个
      tick(v, k = '') {
        seen = true; if (k !== key) { key = k; drop(); } const x = live(); if (!x || v.paused) return;
        if (x.one) { if (!x.pg) { if (me()) put({ ...x, pg: me() }); } else if (x.pg !== me()) return; return nearEnd(v); }
        if (now() < x.at) { on = true; return; }
        if (tail !== null && tail === k) return nearEnd(v);
        if (tail === null) { if (!past(x)) { spent = x.set; return; } if (rest(v) <= NEAR) { tail = k; return nearEnd(v); } }   // 等着放完的那个被你换掉了：新的不放
        stop(v, tr('到点了，进度给你记着'), tr('再看 10 分钟'), () => { T.set(10); v.play()?.catch?.(() => {}); });
      },
      // 真放完了才赶到：true 就是别接下一个（刚停下、暂停却晚了一丝的也算）。退回一点点，网站的连播倒计时也跟着停
      ended(v) { const late = shown; if (!late && !due()) return false; if (v.duration < 1e6) v.currentTime = Math.max(0, v.duration - 0.3); if (!late) over(v); return true; },
      paused() { if (on && now() < (lim?.at || 0)) { on = false; offAt = now(); } },   // 到点前自己按了暂停
      played() { if (shown) { shown = false; offer(null); } },
      held: () => shown,   // 正按着暂停：别处「没自己放就替你按播放」的不要插手
      gone() { if (offAt && now() - offAt < 1500) on = true; offAt = 0; drop(); T.played(); },   // 换页、换视频：提示收起来；换片前那一下暂停是播放器自己按的，不算你停的
    };
    return T;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = make; else BQ.timer = make;
})();
