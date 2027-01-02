// 跳完广告在 B 站画面里轻弹一句「已跳过 47 秒爱回收广告」，几秒后自己走。挂在 B 站自己那一摞提示里：全屏、网页全屏都跟着，也不压住它的「已为您定位」
(() => {
  const node = typeof module !== 'undefined' && module.exports, tr = (...x) => (node ? require('./core.js') : BQ.core).t(...x);
  const span = (sec) => { const n = Math.max(1, Math.round(sec)), m = Math.floor(n / 60), s = n % 60; return !m ? tr('{n} 秒', { n }) : s ? tr('{m} 分 {n} 秒', { m, n: s }) : tr('{n} 分钟', { n: m }); };
  const pad = (w) => (w && (/^[!-~]/.test(w) ? ' ' : '') + w + (/[!-~]$/.test(w) ? ' ' : ''));   // 英文牌子两边空一格
  const line = ({ sec, who = '', ad, intro, kept }) => {
    const t = span(sec), x = (ad ? tr('已跳过 {t}{w}广告', { t, w: pad(who || '') }) : intro ? tr('已跳过 {t}片头', { t }) : tr('已跳过 {t}', { t })).replace(/ {2,}/g, ' ');
    return kept ? tr('记住了，{x}', { x }) : x;
  };
  const CSS = `:host{all:initial;display:block;pointer-events:none;position:absolute;left:0;width:max-content}
.p{display:inline-flex;align-items:center;height:40px;box-sizing:border-box;padding:0 6px 0 12px;border-radius:8px;background:rgba(0,0,0,.88);box-shadow:0 0 0 1px rgba(255,255,255,.16),0 4px 16px rgba(0,0,0,.4);color:#fff;font:600 15px/1 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;white-space:nowrap;pointer-events:auto;cursor:default;user-select:none;opacity:0;transform:translateY(12px) scale(.96);transform-origin:left bottom;transition:opacity .18s ease-in,transform .18s ease-in}
.p.on{opacity:1;transform:none;transition:opacity .16s ease-out,transform .3s cubic-bezier(.2,1.4,.4,1)}
svg{width:18px;height:18px;margin-right:8px;fill:#ff9dba;flex:none}
button{all:unset;box-sizing:border-box;height:30px;padding:0 10px;margin-left:8px;display:flex;align-items:center;border-radius:6px;color:#ff9dba;cursor:pointer}button:hover{background:rgba(255,255,255,.14)}button:focus-visible{box-shadow:inset 0 0 0 2px #ff9dba}
.p.only{padding-right:14px}button[hidden]{display:none}
.p.big{font-size:18px;height:46px}.big svg{width:22px;height:22px}.big button{height:36px}
@media (prefers-reduced-motion:reduce){.p,.p.on{transform:none;transition:opacity .15s}}`;
  const make = ({ signal, ms = 5000, seat }) => {
    let host = null, p, txt, btn, undo = null, t = 0, hand = false;
    const gone = () => { clearTimeout(t); t = 0; undo = null; host?.remove(); }, fade = (n = 200) => { clearTimeout(t); if (!host?.isConnected) return; p.classList.remove('on'); t = setTimeout(gone, n); }, hide = () => { if (undo) { undo = null; fade(); } };
    const held = () => hand && p.matches(':hover') || !!p.querySelector(':focus-visible'), wait = (n) => { clearTimeout(t); if (document.hidden) { t = 0; return; } t = setTimeout(() => (held() ? wait(1000) : fade()), n); };   // 手伸过来了就等他（鼠标本来就停在那儿没动过的不算）；页面在后台的，等切回来再开始数
    const build = () => {
      host = document.createElement('bq-pop'); const root = host.attachShadow({ mode: 'closed' }), st = document.createElement('style'); st.textContent = CSS; p = document.createElement('div'); p.className = 'p'; p.setAttribute('role', 'status');
      p.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.3v13.4c0 .8.9 1.3 1.6.8L16 13v5.5a1.5 1.5 0 0 0 3 0v-13a1.5 1.5 0 0 0-3 0V11L6.6 4.5C5.9 4 5 4.5 5 5.3z"/></svg><span></span><button type="button"></button>'; txt = p.children[1]; btn = p.children[2]; btn.onclick = () => { const f = undo; undo = null; fade(500); f?.(); };   // 透明着多留半秒：双击的第二下别落到片子上
      root.append(st, p); p.addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) hand = true; }); for (const k of ['click', 'dblclick', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'contextmenu', 'keydown', 'keyup']) p.addEventListener(k, (e) => e.stopPropagation());   // 别传给播放器：它会当成点画面，暂停
    };
    document.addEventListener('visibilitychange', () => { if (!host?.isConnected || !p.classList.contains('on')) return; if (document.hidden) clearTimeout(t); else wait(ms); }, { signal }); signal.addEventListener('abort', gone);
    return {
      hide, line, ms, close: () => { undo = null; fade(); },
      // seat：摆在哪。不说就是 B 站的播放器
      // 摆不出来（没有播放器、缩成小窗、滚出去了）就说 false，由角落那条来说
      show(s, fn) {
        const box = seat ? seat() : document.querySelector('.bpx-player-container'), b = box?.getBoundingClientRect(); if (signal.aborted || !b || box.dataset.screen === 'mini' || b.width < 480 || b.height < 200) { gone(); return false; }
        if (!host) build(); const on = host.isConnected && p.classList.contains('on'), wrap = box.querySelector('.bpx-player-toast-wrap'), to = wrap || box;
        // 抬到画面 17% 高的地方：很多视频把字幕烧在底下那一条。开着实时字幕就再高些，别压住它。B 站自己的提示在下面待着，互不推挤
        const a = (box.querySelector('.bpx-player-video-area') || box).getBoundingClientRect(), w = wrap?.getBoundingClientRect(), up = Math.round(a.height * (document.getElementById('cc-host') ? .32 : .17)); host.style.cssText = wrap ? `bottom:${Math.max(44, w.height && w.height + 8, up - Math.round(a.bottom - w.bottom))}px` : `left:10px;bottom:${Math.round(b.bottom - a.bottom) + up}px;z-index:76`;
        txt.textContent = s.text || line(s); btn.textContent = s.act || tr('撤销'); btn.hidden = !fn; p.classList.toggle('only', !fn); undo = fn; p.classList.toggle('big', b.width >= 1400); if (host.parentElement !== to) to.append(host);
        const r = p.getBoundingClientRect(); if (!r.width || r.top < 0 || r.bottom > innerHeight || r.right > innerWidth) { gone(); return false; }
        if (!on) { hand = false; p.classList.remove('on'); void p.offsetWidth; } p.classList.add('on'); if (s.hold) clearTimeout(t); else wait(ms); return true;
      },
    };
  };
  if (node) module.exports = { line, make }; else globalThis.BQ.pop = make;
})();
