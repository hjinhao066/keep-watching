// 右下角的列表面板。放在 closed shadow 里，B 站样式和 Dark Reader 都碰不到它
(() => {
  const { core: C } = BQ, tr = (...x) => BQ.t(...x);   // 界面字都走它，见 i18n.js
  const I = {
    gear: '<circle cx="12" cy="12" r="6.2"/><circle cx="12" cy="12" r="2"/><path d="M12 2.6v3M12 18.4v3M2.6 12h3M18.4 12h3M5.4 5.4l2.1 2.1M16.5 16.5l2.1 2.1M18.6 5.4l-2.1 2.1M7.5 16.5l-2.1 2.1"/>',
    heart: '', list: '<path d="M4 6h16M4 12h10M4 18h7"/><path d="M16 14.5v6l5-3z" fill="currentColor"/>', next: '<path d="M6 5l9 7-9 7z" fill="currentColor"/><path d="M18.5 5v14"/>', play: '<path d="M7 4.5l12 7.5-12 7.5z" fill="currentColor"/>',
    top: '<path d="M5 4.5h14M12 20V9.5M7 14l5-5 5 5"/>', half: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.4 2"/>', note: '<path d="M9 18V6l11-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="15" r="2.5"/>', cc: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 10.500h10M7 14.500h6"/>', flag: '<path d="M6 21V4M6 5h11.5l-2.8 4 2.8 4H6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>', plus: '<path d="M4 6h16M4 12h9M4 18h9M18 11.5v8M14 15.5h8"/>', tabs: '<path d="M3 8h13v11H3zM7 8V5h14v11h-5"/>', back: '<path d="M9 6l-6 6 6 6M3 12h18"/>',
    grip: '<g fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`, made = {}, pic = (k) => (made[k] ||= el('i', '', svg(k)).firstChild).cloneNode(true);   // pic：图标只解析一次，以后照着复制
  const CSS = `
:host{all:initial;cursor:auto;position:fixed;right:0;bottom:0;width:0;height:0;z-index:2147483000;
 --bg:#fff;--fg:#18191c;--sub:#61666d;--line:#e3e5e7;--hov:#f1f2f3;--off:#8a8f96;--ac:#fb7299;--on:#1a060d;--sh:0 8px 32px rgba(0,0,0,.18);--ask:#ff9dba;--tm:#c2255c;
 font:14px/1.4 -apple-system,"PingFang SC","Helvetica Neue",sans-serif;color:var(--fg)}
:host([data-dark]){--bg:#000;--fg:#f2f2f2;--sub:#a0a0a0;--line:#2c2c2c;--hov:#1c1c1c;--off:#5c5c5c;--sh:0 8px 32px rgba(0,0,0,.6);--ask:#b3204f;--tm:#ff9dba}
[hidden]{display:none!important}*{box-sizing:border-box}
button,input{font:inherit;color:inherit;border:0;background:none;margin:0;padding:0}button{cursor:pointer}
svg{width:20px;height:20px;display:block;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
:focus-visible{outline:2px solid var(--tm);outline-offset:-2px}.main:focus-visible,[aria-pressed=true]:focus-visible{outline-color:var(--on)}.tabs{display:contents}.sr{position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.dock{position:fixed;right:var(--dr,16px);bottom:var(--dock,var(--db,216px));display:flex;flex-direction:column;gap:10px;transition:opacity .15s}
.round,.heart{position:relative;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--bg);border:1px solid var(--line);box-shadow:0 2px 10px rgba(0,0,0,.16)}
.num{position:absolute;top:-5px;right:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:var(--ac);color:var(--on);font-weight:700;font-size:12px;line-height:20px;text-align:center;font-variant-numeric:tabular-nums}
.bump{animation:b .28s}@keyframes b{40%{transform:scale(1.14)}}
.panel{position:fixed;right:16px;bottom:var(--lift,24px);width:min(384px,calc(100vw - 32px));max-height:min(620px,calc(100vh - var(--lift,24px) - 88px));display:flex;flex-direction:column;background:var(--bg);border:1px solid var(--line);border-radius:12px;box-shadow:var(--sh);overflow:hidden}
.head{flex:none;height:48px;display:flex;align-items:center;gap:2px;padding:0 6px 0 8px;border-bottom:1px solid var(--line)}
.tab{height:36px;padding:0 10px;border-radius:8px;font-size:15px;color:var(--sub);white-space:nowrap}.tab[aria-selected=true]{color:var(--fg);font-weight:700}
.tab i{font-style:normal;font-weight:400;font-size:13px;color:var(--sub);margin-left:4px;font-variant-numeric:tabular-nums}
.gap{flex:1}.ic{width:36px;height:36px;border-radius:8px;display:grid;place-items:center;color:var(--sub);flex:none}.ic svg{width:18px;height:18px}
.head .tab{padding:0 8px}.head .ic{width:32px}.head.five .tab{padding:0 7px}.head.five .ic{width:28px}
:host([data-en]){font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}:host([data-en]) :is(.say,.now p){text-wrap:pretty}:host([data-en]) .head{gap:0;padding:0 4px 0 6px}:host([data-en]) .head .tab{font-size:14px;padding:0 7px;min-width:0;overflow:hidden;text-overflow:ellipsis}:host([data-en]) .tab i{margin-left:3px}:host([data-en]) .tab:not([aria-selected=true]) i{display:none}
.body{flex:0 1 auto;min-height:200px;overflow-y:auto;overscroll-behavior:contain;padding:4px 0;position:relative;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.tool{display:flex;align-items:center;gap:10px;width:calc(100% - 16px);margin:4px 8px;height:40px;padding:0 10px;border-radius:8px;border:1px solid var(--line);color:var(--fg);text-align:left}.tool svg{width:18px;height:18px;color:var(--sub);flex:none}
.tool input{flex:1;height:100%;outline:0;min-width:0}.tool input::placeholder{color:var(--sub)}
.day{display:flex;justify-content:space-between;align-items:center;min-height:32px;padding:6px 16px 2px;font-size:13px;color:var(--sub)}
.row{position:relative;display:flex;align-items:center;gap:10px;padding:6px 8px 6px 4px;color:inherit;text-decoration:none;cursor:pointer;background:var(--bg);user-select:none;-webkit-user-select:none;touch-action:pan-y}
.row.h{padding-left:12px}.hl .row{content-visibility:auto;contain-intrinsic-block-size:auto 68px}
.grip{flex:none;width:20px;height:54px;display:grid;place-items:center;color:var(--sub);cursor:grab;touch-action:none}.grip svg{width:16px;height:16px}
.th{position:relative;flex:none;width:96px;height:54px;border-radius:6px;overflow:hidden;background:var(--hov)}.th img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.th span{position:absolute;right:4px;bottom:4px;padding:0 4px;border-radius:4px;background:rgba(0,0,0,.75);color:#fff;font-size:11px;line-height:16px;font-variant-numeric:tabular-nums}
.th b{position:absolute;left:0;bottom:0;height:3px;background:var(--ac)}
.tx{flex:1;min-width:0}.tx p{margin:0;font-size:14px;line-height:19px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.tx p.one{-webkit-line-clamp:1}.tx p.say{font-size:13px;line-height:17px;margin-top:1px;color:var(--fg);opacity:.86}.row.tall{min-height:84px}
.now{padding:0 16px 6px}.now p{margin:0;font-size:13px;line-height:19px}.pt{display:flex;gap:8px;width:100%;padding:5px 6px;margin:0 -6px;border-radius:6px;font-size:13px;line-height:18px;text-align:left;color:inherit}.pt b{flex:none;min-width:38px;color:var(--tm);font-weight:700;font-variant-numeric:tabular-nums}
.tx small{display:block;margin-top:2px;font-size:12px;line-height:16px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.act{flex:none;display:flex;flex-direction:column;justify-content:center;height:56px;margin:-1px 0;opacity:.72}.act .ic{width:32px;height:28px;border-radius:6px}.act .ic[aria-disabled]{opacity:.35;cursor:default}.act .ic svg{width:16px;height:16px}.row:focus-within .act{opacity:1}
.day button{font-size:13px;color:var(--sub);padding:4px 6px;margin:-4px -6px;border-radius:6px}.day button:hover{color:var(--fg)}.chip{flex:none;height:26px;padding:0 10px;border-radius:13px;border:1px solid var(--line);font-size:12px;color:var(--sub)}.chip[aria-pressed=true]{background:var(--ac);border-color:var(--ac);color:var(--on);font-weight:700}
.row.bad .tx p{color:var(--sub);text-decoration:line-through}
.row.drag{z-index:2;box-shadow:var(--sh);cursor:grabbing;border-radius:8px}.row.shift{transition:transform .16s}
.foot{flex:none;padding:8px;border-top:1px solid var(--line)}
.main{width:100%;height:44px;border-radius:8px;background:var(--ac);color:var(--on);font-weight:700;font-size:15px;display:flex;align-items:center;justify-content:center;gap:8px}.main svg{width:18px;height:18px}.main i{font-style:normal;font-weight:400;font-size:13px}
.opt{display:flex;align-items:center;gap:8px;width:100%;height:36px;padding:0 6px;border-radius:8px;font-size:13px;text-align:left}.opt small{font-size:12px;color:var(--sub);flex:1;text-align:right;font-variant-numeric:tabular-nums}.opt b{flex:none;width:34px;height:20px;border-radius:10px;background:var(--off);position:relative;transition:background-color .14s}.opt b::after{content:"";position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .14s}.opt[aria-checked=true] b{background:var(--ac)}.opt[aria-checked=true] b::after{transform:translateX(14px)}
.ads{display:flex;align-items:center}.ads .opt{flex:1;width:auto;min-width:0}.ads .ic{width:36px;height:36px}.ads .ic[aria-pressed=true]{background:var(--ac);color:var(--on)}.main:not([hidden])~.ads:last-child{margin-bottom:-4px}
.lim{display:flex;align-items:center;gap:6px;height:36px;padding:0 6px;font-size:13px}.lim svg{width:16px;height:16px;color:var(--sub);flex:none}.lim span{flex:1;white-space:nowrap;font-variant-numeric:tabular-nums}.lim .chip{height:28px;border-radius:14px}.main:not([hidden])+.lim{margin-top:4px}
.tool+.ic{flex:none}.old{display:flex;align-items:center;margin-right:8px}.old .tool{flex:1;width:auto;min-width:0;margin-right:4px}
.empty{min-height:190px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:var(--sub);padding:24px;text-align:center}.empty svg{width:28px;height:28px}
.toast,.ask{position:fixed;right:16px;bottom:var(--tb,160px);max-width:min(360px,calc(100vw - 32px));display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:8px;background:var(--fg);color:var(--bg);font-size:14px;box-shadow:var(--sh)}
.toast.up,.ask.up{right:28px;bottom:calc(var(--lift,24px) + var(--fh,0px) + 10px);max-width:min(336px,calc(100vw - 56px))}.toast button,.ask button{font-weight:700;padding:4px 6px;margin:-4px -6px;white-space:nowrap}
.toast:not([hidden])+.ask{display:none}.ask button{color:var(--ask)}
:host([data-fs]) .dock{bottom:var(--dock,104px);right:24px}:host([data-fs][data-idle]) .dock{opacity:0;pointer-events:none}:host([data-fs]) .panel{bottom:88px;max-height:min(620px,calc(100vh - 176px))}:host([data-fs]) .toast.up,:host([data-fs]) .ask.up{bottom:calc(98px + var(--fh,0px))}
.heart[aria-busy=true]{cursor:default}.heart .bqt{width:25px;height:25px}.heart.heart.bqh.on.on{color:#ff9dba;background:#2b0f19;border-color:#5a2138}.heart.bqh.on.on:hover{background:#3d1624}:host([data-fs]) .toast:not(.up),:host([data-fs]) .ask:not(.up){right:var(--tr,80px);bottom:var(--tb,104px)}
.day button,.toast button,.ask button{min-height:28px}.tool .chip{height:28px;border-radius:14px}
@media (max-height:560px){.panel{max-height:calc(100vh - var(--lift,24px) - 12px)}:host([data-fs]) .panel{max-height:calc(100vh - 100px)}.body{min-height:64px}.foot{max-height:calc(100vh - var(--lift,24px) - 126px);overflow-y:auto}}
@media (max-width:400px){.head .tab:not([aria-selected=true]) i{display:none}}@media (max-width:340px){.head{gap:0;padding:0 4px}.head .tab,.head.five .tab{padding:0 4px;font-size:14px}.head .tab i{display:none}}
@media (hover:hover){.chip:hover:not([aria-pressed=true]),.pt:hover,.opt:hover,.round:hover,.tab:hover,.ic:hover,.tool:hover,.row:hover{background:var(--hov)}.ic:hover{color:var(--fg)}.row:hover .act{opacity:1}.main:hover{filter:brightness(1.06)}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}`;

  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const iconBtn = (icon, label, fn, cls = 'ic') => { const b = el('button', cls); b.append(pic(icon)); b.type = 'button'; b.title = label; b.dataset.k = icon; b.setAttribute('aria-label', label); b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); fn(e); }; return b; };

  // a: { play(id), next(), start(), focusPlayer(), send(msg), history(), onVideo(), base() }
  BQ.panel = ({ signal, a }) => {
    // 正在打字就不算快捷键。别的插件把输入框放在封闭的影子里时 composedPath 看不到它，所以再问一次焦点到底落在哪
    const field = (t) => !!t?.matches?.('input, textarea, select, [role=textbox]') || !!t?.isContentEditable, focus = () => { let a = document.activeElement; try { for (let r; a && (r = chrome.dom.openOrClosedShadowRoot(a))?.activeElement;) a = r.activeElement; } catch {} return a; };
    const host = document.createElement('bq-root'), root = host.attachShadow({ mode: 'closed' });
    root.append(el('style', '', CSS + (a.heart ? BQ.heart.FX : '')));
    const dock = el('div', 'dock'), nextB = iconBtn('next', '', () => a.next(), 'round'), fab = iconBtn('list', '', (e) => show(true, !e.detail), 'round'), num = el('span', 'num'); fab.append(num); dock.append(nextB, fab);
    let hs = null; const heartB = a.heart && iconBtn('heart', '', (e) => (e.detail && Date.now() - up < 400 ? say(BQ.t('按钮刚冒出来，这下不算，要投再点一下')) : a.heart(e)), 'heart bqh'), heartIn = () => { if (heartB) heartB.hidden = !(hs?.show && host.hasAttribute('data-fs')); }; if (heartB) { heartB.hidden = true; dock.prepend(heartB); }   // 点赞投币：平时在 B 站工具栏里，全屏才放到这儿。刚冒出来 0.4 秒内不算：双击退全屏的第二下、手指点在收着的位置，都会落到它头上
    const panel = el('section', 'panel'); panel.hidden = true; panel.setAttribute('role', 'dialog');
    const head = el('div', 'head'), body = el('div', 'body'), foot = el('div', 'foot'), toast = el('div', 'toast'), ask = el('div', 'ask'); toast.hidden = ask.hidden = true; toast.setAttribute('role', 'status'); ask.setAttribute('role', 'status');
    const mk = (k) => { const b = el('button', 'tab'); b.type = 'button'; b.id = 'bq-' + k; b.setAttribute('role', 'tab'); b.append('', el('i')); b.onclick = () => setTab(k); return b; };
    const tQ = mk('q'), tH = mk('h'), tF = mk('f'), wipe = iconBtn('trash', '', () => clearAll()), close = iconBtn('x', '', (e) => show(false, !e.detail)), gear = iconBtn('gear', '', () => a.send({ type: 'opts' }));
    const note = chrome.runtime.getManifest().content_scripts.some((x) => x.js?.includes('lyrics.js')) ? iconBtn('note', '', () => globalThis.LL?.card?.()) : null;
    const subs = chrome.runtime.getManifest().commands?.['cc-toggle'] ? iconBtn('cc', '', (e) => e.isTrusted && chrome.runtime.sendMessage({ type: 'cc:flip' }, () => void chrome.runtime.lastError)) : null;
    const tabs = el('div', 'tabs'), live = el('div', 'sr'); tabs.setAttribute('role', 'tablist'); tabs.append(tQ, tH, tF); live.setAttribute('role', 'status'); body.setAttribute('role', 'tabpanel');
    tabs.addEventListener('keydown', (e) => { const T = [tQ, tH, tF], i = T.indexOf(e.target), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (i < 0 || !d || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); const t = T[(i + d + 3) % 3]; t.focus(); t.click(); });
    head.append(tabs, el('div', 'gap'), ...(note ? [note] : []), ...(subs ? [subs] : []), wipe, gear, close); if (subs) head.classList.add('five');   // 多一个钮：都收窄一点，上千条时还是一行
    const main = el('button', 'main'); main.type = 'button'; const opt = el('button', 'opt', '<span></span><small></small><b></b>'); opt.type = 'button'; opt.setAttribute('role', 'switch'); opt.onclick = () => a.setAd(opt.getAttribute('aria-checked') !== 'true');
    const ads = el('div', 'ads'), flag = iconBtn('flag', '', () => a.markAd()); ads.append(opt, flag); ads.hidden = !a.setAd;
    // 到点停：再点一下亮着的那个就是取消
    const lim = el('div', 'lim', svg('clock')), limT = el('span'), chips = [30, 60, 'one'].map((k) => { const b = el('button', 'chip'); b.type = 'button'; b.dataset.k = 'l' + k; b.onclick = () => a.setLimit(b.getAttribute('aria-pressed') === 'true' ? null : k); return b; }); lim.append(limT, ...chips);
    foot.append(main, lim, ads); panel.append(head, body, foot); lim.setAttribute('role', 'group'); root.append(dock, panel, toast, ask, live);
    for (const t of ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'keypress', 'wheel', 'contextmenu']) host.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
    document.documentElement.append(host);
    // 摆好就不再重画的字都在这儿，换语言时再写一遍
    const relabel = () => {
      host.toggleAttribute('data-en', BQ.i18n.lang() === 'en'); panel.setAttribute('aria-label', tr('接着看#插件名')); lim.setAttribute('aria-label', tr('到点停')); live.textContent = '';
      for (const [b, s] of [[nextB, tr('下一个（Shift+N）')], [fab, tr('接着看')], [note, tr('现场歌词开关')], [subs, tr('实时字幕（中英）')], [wipe, tr('清空')], [gear, tr('设置')], [close, tr('关闭')], [flag, tr('这里是广告')]]) if (b) { b.title = s; b.setAttribute('aria-label', s); }
      for (const [e, s] of [[tQ, tr('接着看')], [tH, tr('看过')], [tF, C.site === 'yt' ? tr('关注#YouTube') : tr('关注')]]) e.firstChild.data = s;
      opt.firstChild.textContent = tr('自动跳广告'); for (const [i, s] of [tr('30 分'), tr('1 小时'), tr('放完这个')].entries()) chips[i].textContent = s;
    }; relabel();

    let q = [], h = [], tab = 'q', open = false, st = { others: 0, playing: false }, find = '', dragging = false, pressed = false, dirty = false, tt = 0, askT = 0, searchBox = null;

    let toastSay = null, askSay = null;   // 正摆着的那句怎么用另一种语言再说一遍
    let hush = 0, waitT = 0;   // 带「撤销」的提示挂到几点
    // patient：自己冒出来的消息，别顶掉还能撤销的那条，等它走了再说
    const say = (text, undo, patient) => {
      clearTimeout(waitT); if (patient && !toast.hidden && Date.now() < hush) { waitT = setTimeout(say, hush - Date.now() + 200, text, undo, true); return; } hush = undo ? Date.now() + 7000 : 0;
      const had = toast.contains(root.activeElement); clearTimeout(tt); toastSay = BQ.i18n.redo(text); toast.replaceChildren(document.createTextNode(text)); toast.classList.toggle('up', open);
      if (undo) { const b = el('button'); b.type = 'button'; b.textContent = tr('撤销'); b.onclick = () => { const on = root.activeElement === b; toast.hidden = true; undo(); if (on) home(); }; toast.append(b); }
      toast.hidden = false; if (had) undo ? toast.lastChild.focus() : home(); const fade = (ms) => { tt = setTimeout(() => { if (undo && (toast.matches(':hover') || toast.contains(root.activeElement))) return fade(1000); toast.hidden = true; }, ms); }; fade(undo ? 7000 : 3500);   // 手已经伸到「撤销」上了，别在这时候收
    };
    const thumb = (x, prog) => {
      const t = el('div', 'th'); if (x.c) { const i = el('img'); i.loading = 'lazy'; i.decoding = 'async'; i.alt = ''; i.draggable = false; i.referrerPolicy = 'no-referrer'; i.onerror = () => i.remove(); i.src = C.thumb ? C.thumb(x.c) : x.c + '@192w_108h_1c.webp'; t.append(i); }
      if (x.d) { const s = el('span'); s.textContent = C.fmtDur(x.d); t.append(s); } if (prog > 0) { const b = el('b'); b.style.width = Math.min(100, prog * 100) + '%'; t.append(b); } return t;
    };
    // 只换变了的行：每行记着当初照什么画的，一样就接着用（封面不重新加载、焦点和悬停不断），不一样才新画。settle：已经在位的不碰，挪一行就只动一行
    const pool = () => { const m = new Map(); let used = new Set(); return { get(id, key, make) { used.add(id); key = JSON.stringify(key); const o = m.get(id); if (o?.key === key) return o.r; const r = make(); m.set(id, { key, r }); return r; }, sweep(keep = used) { for (const id of [...m.keys()]) if (!keep.has(id)) m.delete(id); used = new Set(); } }; };
    const settle = (box, xs) => { const want = new Set(xs); for (const e of [...box.childNodes]) if (!want.has(e)) e.remove(); let c = box.firstChild; for (const x of xs) { if (c === x) c = c.nextSibling; else if (c && c.nextSibling === x) { c.remove(); c = x.nextSibling; } else box.insertBefore(x, c); } };
    // 一行里的字。有 AI 那句话的：标题收成一行，那句话摆两行。行高先留好，话晚到也不会把下面的行挤走
    // 没开 AI 就不给那句话留地方
    let aiOn = true; const seeAi = (off) => { if (aiOn === !off) return; aiOn = !off; if (open) (document.hidden ? draw : calm)(); }, onOff = (ch, area) => { if (area === 'local' && ch.aioff) seeAi(ch.aioff.newValue); }; chrome.storage.onChanged.addListener(onOff); chrome.storage.local.get('aioff').then((o) => seeAi(o.aioff)); signal.addEventListener('abort', () => chrome.storage.onChanged.removeListener(onOff));
    const aiOf = new WeakMap(), words = (tx, x, sub, p) => {   // 原地改字，不换掉正被按着的那行
      const ai = p ? a.ai?.(x.id, p) : null; let t = tx.querySelector('p:not(.say)'), y = tx.querySelector('.say'); if (!t) { t = el('p'); const s = el('small'); t.textContent = x.t || x.id; t.title = x.t || x.id; s.textContent = sub; tx.append(t); if (sub) tx.append(s); }
      t.classList.toggle('one', !!ai?.say); if (!ai?.say) { y?.remove(); return; } if (!y) { y = el('p', 'say'); t.after(y); } if (y.textContent !== ai.say) y.textContent = y.title = ai.say;
    };
    // 读屏念整行：标题、那句话、看到哪儿。不设的话会把右边两个按钮的名字也连着念进去
    const aiP = (x, p) => (a.ai && p && (aiOn || a.ai(x.id, p)?.say) ? p : 0), named = (r, x, sub, p) => { const t = join(x.t || x.id, p && a.ai?.(x.id, p)?.say, sub); if (r.getAttribute('aria-label') !== t) r.setAttribute('aria-label', t); }, fresh = (r) => { const o = aiOf.get(r); if (o) { words(r.querySelector('.tx'), o.x, o.sub, o.p); named(r, o.x, o.sub, o.p); } return r; };
    const aiChanged = (keys) => { if (!open || tab === 'h') return; for (const r of body.querySelectorAll('.row')) { const o = aiOf.get(r); if (o && keys.includes(BQ.ai.keyOf(o.x.id, o.p))) fresh(r); } const n = a.nowAi?.(); const d = body.querySelector('.now'); if (tab === 'q' && n?.say && (!d || d.querySelector('p').textContent !== n.say || d.querySelectorAll('.pt').length !== (n.key || []).length)) calm(); };
    const rowOf = (x, sub, prog, acts, resume, p) => {
      const r = el('a', 'row'); r.href = C.videoUrl(x.id, { base: a.base(), ...resume }); r.target = '_blank'; r.draggable = false; r.dataset.id = x.id;
      const tx = el('div', 'tx'); p = aiP(x, p); words(tx, x, sub, p); if (p) { aiOf.set(r, { x, sub, p }); r.classList.add('tall'); }
      const ac = el('div', 'act'); ac.append(...acts); r.append(thumb(x, prog), tx, ac); named(r, x, sub, p);
      r.ondragstart = (e) => e.preventDefault();
      r.onclick = (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); if (!r.dataset.moved) a.play(x.id); };
      return r;
    };

    // ---- 接着看 ----
    let hm = null, hmOf = null, qm = null, qmOf = null; const at = (id) => { if (hmOf !== h) { hmOf = h; hm = new Map(h.map((x) => [x.id, x])); } return hm.get(id); }, inQ = (id) => { if (qmOf !== q) { qmOf = q; qm = new Set(q.map((x) => x.id)); } return qm.has(id); }, prog = (x) => { const r = C.resumeAt(x); return r.s || r.p > 1 ? C.frac(x) : 0; };
    const partOf = (x) => { const r = C.resumeAt(x); return r.s || r.p > 1 ? tr('看到 {t}', { t: 'P' + r.p }) : ''; };
    const leftOf = (x) => { const p = at(x.id); return !p || p.done ? '' : p.n > 1 ? partOf(p) : prog(p) ? tr('剩 {t}', { t: C.fmtLeft(p.pd - p.s) }) : ''; }, join = (...a) => a.filter(Boolean).join(' · ');
    // 看了一截就关掉的：摆在列表最上面，最多两条；已经在列表里的、正开着的不重复摆
    const shelf = () => { const now = Date.now(), skip = new Set([...q.map((x) => x.id), ...held, ...(st.open || []), a.cur(), ...[...gone].filter(([, t]) => now - t < 4000).map(([id]) => id)]); return C.halves(h, skip); };
    let held = new Set();   // 排着、正放着的：不摆，也不算进「没看完」
    // 列表空着时，「下一个」接着放「没看完」最上面那条。面板没开过就没读过「看过」，问后台，换了片、列表一空问一次
    let halfT = 0, halfOf = ''; const then = () => q[0] || (st.half && st.half.id !== a.cur() && !held.has(st.half.id) ? st.half : null), nextTip = () => (q.length ? tr('下一个：{t}（Shift+N）', { t: q[0].t || q[0].id }) : then() ? tr('接着放没看完的：{t}', { t: then().t || then().id }) : '');
    const askHalf = () => { const k = q.length || !a.onVideo() ? '' : a.cur() + '|' + [...held]; if (k === halfOf) return; halfOf = k; clearTimeout(halfT); if (k) halfT = setTimeout(async () => { await status(); if (!signal.aborted) draw(); }, 600); };
    const gone = new Map();   // 刚离开列表的（多半正要放）：先别急着摆进「没看完」
    let shelfSig = '', reT = 0; const sigOf = () => shelf().map((x) => x.id).join() + '|' + q.map((x) => Math.round((at(x.id)?.s || 0) / 60)).join();
    const shelfRow = (x) => {
      const r = rowOf(x, join(x.n > 1 ? partOf(x) || tr('看到 {t}', { t: 'P1' }) : tr('剩 {t}', { t: C.fmtLeft(Math.max(1, x.pd - x.s)) }), x.u), C.frac(x), [iconBtn('plus', tr('加到接着看'), async () => { const r = await a.send({ type: 'add', item: { ...x, a: 0, p: undefined } }); if (r?.error === 'full') say(tr('列表满了（500 个）')); }), iconBtn('x', tr('不看了'), async () => { await a.putHistory([{ ...x, hid: 1 }]); say(tr('不再提醒，「看过」里还在'), () => a.putHistory([x])); })], C.resumeAt(x), x.p || 1); r.classList.add('h'); return r;
    };
    // 看过一截的移出去，就是不想看了：别又从「没看完」里冒出来
    const drop = async (id) => { const p = at(id), hid = p && C.half(p), r = await a.send({ type: 'remove', id }); if (!r?.items?.length) return; if (hid) a.putHistory([{ ...p, hid: 1 }]); say(tr('已移出'), () => { a.send({ type: 'restore', items: r.items }); if (hid) a.putHistory([p]); }); };
    const label = (text, btn, fn) => { const d = el('div', 'day'), s = el('span'); s.textContent = text; d.append(s); if (btn) { const b = el('button'); b.type = 'button'; b.textContent = btn; b.onclick = fn; d.append(b); } return d; };
    const qs = pool(), lang = () => BQ.i18n.lang() + a.base(), drawQ = () => {
      const f = [], hs = shelf(), L = lang(), lab = (k, ...x) => qs.get('l' + k, [x[0], x[1], L], () => label(...x)); shelfSig = sigOf(); const n = a.nowAi?.();
      if (n?.say) f.push(...qs.get('now', [n.say, n.key, n.cid, L], () => { const d = el('div', 'now'), t = el('p'); t.textContent = n.say; d.append(t); for (const [s, w] of n.key || []) { const b = el('button', 'pt'), i = el('b'); b.type = 'button'; i.textContent = C.fmtDur(s); b.append(i, w); b.title = tr('跳到这里'); b.onclick = () => a.seek(s, n.cid); d.append(b); } return [label(tr('正在放的讲了什么')), d]; }));
      if (st.others) f.push(qs.get('tabs', [st.others, L], () => { const b = el('button', 'tool', svg('tabs')); b.type = 'button'; b.append(tr('把开着的 {n} 个标签页收进来', { n: st.others })); b.onclick = collect; return b; }));
      if (old > 0) f.push(qs.get('old', [old, L], () => { const w = el('div', 'old'), b = el('button', 'tool', svg('clock')); b.type = 'button'; b.append(tr('把「{w}」里的 {n} 个搬进来', { w: later(), n: old })); b.onclick = bring; w.append(b, iconBtn('x', tr('不搬了'), async () => { old = 0; draw(); await a.send({ type: 'laterOff' }); })); return w; }));
      if (n?.say && !hs.length && q.length) f.push(lab('q', tr('排着的'))); if (hs.length) { f.push(lab('h', tr('没看完'), hs.length > 2 ? tr('全部') : '', (e) => { onlyHalf = true; find = ''; if (searchBox) searchBox.querySelector('input').value = ''; setTab('h').then(() => { if (!e.detail) tH.focus(); }); })); for (const x of hs.slice(0, 2)) f.push(fresh(qs.get('s' + x.id, [x, !!aiP(x, x.p || 1), L], () => shelfRow(x)))); if (q.length) f.push(lab('q', tr('排着的'))); }
      for (const [i, x] of q.entries()) {
        const p = at(x.id), sub = x.x ? tr('视频已失效') : join(leftOf(x), x.u), pr = prog(p), res = C.resumeAt(p), ap = !x.x && (x.p || 1);
        f.push(fresh(qs.get(x.id, [x, sub, pr, res, !i, !!aiP(x, ap), L], () => {
          const acts = [iconBtn('x', tr('移出'), () => drop(x.id))]; if (!x.x) { const b = iconBtn('top', i ? tr('下一个就放它') : tr('已经是下一个'), (e) => { if (!i || e.detail > 1) return; if (!e.detail) refocus = x.id; a.send({ type: 'move', id: x.id, before: q[0].id }); }); if (!i) b.setAttribute('aria-disabled', 'true'); acts.unshift(b); }
          const r = rowOf(x, sub, pr, acts, res, ap); r.classList.add('q'); if (x.x) r.classList.add('bad'); r.setAttribute('aria-keyshortcuts', 'Alt+ArrowUp Alt+ArrowDown');
          const g = el('div', 'grip', svg('grip')); g.title = tr('拖动排序（Alt+↑↓）'); r.prepend(g); r.onpointerdown = (e) => startDrag(e, r);
          r.onkeydown = (e) => { if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); nudge(x.id, e.key === 'ArrowUp' ? -1 : 1); } }; return r;
        })));
      }
      if (!q.length && !hs.length) f.push(qs.get('none', L, () => { const e = el('div', 'empty', svg('plus')); e.append(tr('鼠标移到视频封面，点这个按钮就排进来')); return e; }));
      settle(body, f); qs.sweep();
    };
    let refocus = null;
    const nudge = (id, d) => { const i = q.findIndex((x) => x.id === id), j = i + d; if (i < 0 || j < 0 || j >= q.length) return; refocus = id; live.textContent = tr('现在排第 {n} 个', { n: j + 1 }); a.send({ type: 'move', id, before: d < 0 ? q[j].id : q[j + 1]?.id || null }); };
    const collect = async () => {
      const r = await a.send({ type: 'collect' }); if (!r?.ok) return say(tr('没收成，再点一次试试')); await status(); draw();
      if (r.n) say(r.left ? tr('收了 {n} 个标签页，列表满了，还剩 {k} 个', { n: r.n, k: r.left }) : tr('收了 {n} 个标签页', { n: r.n }), async () => { await a.send({ type: 'uncollect', urls: r.urls, ids: r.ids }); status().then(draw); });
    };

    // ---- 稍后再看：手机上攒的，自动接到列表后面 ----
    const later = () => (C.site === 'yt' ? tr('稍后观看') : tr('稍后再看')); let old = 0;
    const undo = (items, was) => async () => { const r = await a.send({ type: 'unadd', ids: items.map((x) => x.item.id), old: was }); if (was && r?.old) { old = r.old; draw(); } };
    const pull = async (force) => { if (document.hidden) return; const r = await a.send({ type: 'later', force }); if (!r?.ok) return; if (r.n) say(tr('「{w}」新加的 {n} 个排进来了', { w: later(), n: r.n }), undo(r.items), true); if (r.old !== old) { old = r.old || 0; if (open && tab === 'q') calm(); } };
    const bring = async () => { const r = await a.send({ type: 'bring' }); if (!r?.ok) return say(tr('没搬成，再点一次试试')); old = r.left || 0; draw(); if (r.n) say(r.left ? tr('搬了 {n} 个，列表满了，还剩 {k} 个', { n: r.n, k: r.left }) : tr('搬了 {n} 个', { n: r.n }), undo(r.items, true)); else if (r.left) say(tr('列表满了，{n} 个放不进去', { n: r.left })); };

    // ---- 关注：你关注的人新发的，爱看的排前面。不自动进列表 ----
    let fs = null, fLoad = false;
    const ago = (t) => { const m = Math.max(0, (Date.now() - t) / 6e4); return !t ? '' : m < 60 ? tr('{n} 分钟前', { n: Math.max(1, Math.round(m)) }) : m < 1440 ? tr('{n} 小时前', { n: Math.round(m / 60) }) : tr('{n} 天前', { n: Math.round(m / 1440) }); };
    const whyOf = (w) => { const m = /^常看「([\s\S]+)」$/.exec(w || ''); return m ? tr('常看「{x}」', { x: m[1] }) : w ? tr(w) : ''; };   // 后台（follow.js）给的是中文，摆的时候再翻
    const loadF = async (force) => { if (fLoad) return; fLoad = true; if (!fs) draw(); const r = await a.send({ type: 'follow', force }); fLoad = false; const had = fs?.items?.length; if (r?.ok || !fs?.ok) fs = r || { ok: false }; if (!open || tab !== 'f') return; if (had && panel.matches(':hover')) late = true; else draw(); };   // 已经有名单摆着，就等鼠标移开再换，免得点错
    const drawF = () => {
      shelfSig = sigOf(); const f = document.createDocumentFragment(), xs = (fs?.items || []).filter((x) => !q.some((y) => y.id === x.id));
      for (const x of xs) {
        const r = rowOf(x, join(whyOf(x.why), x.u, ago(x.pub)), prog(at(x.id)), [iconBtn('plus', tr('加到接着看'), async () => { const r = await a.send({ type: 'add', item: x }); if (r?.error === 'full') say(tr('列表满了（500 个）')); }), iconBtn('x', tr('不想看'), async () => { fs.items = fs.items.filter((y) => y.id !== x.id); draw(); await a.send({ type: 'followHide', id: x.id }); say(tr('不再出现，这个人的往后排'), async () => { await a.send({ type: 'followShow', id: x.id }); loadF(); }); })], undefined, 1);
        r.classList.add('h'); const play = r.onclick; r.onclick = async (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return play(e); e.preventDefault(); const k = await a.send({ type: 'add', item: x, front: true }); if (k?.ok) a.play(x.id); else say(k?.error === 'full' ? tr('列表满了（500 个）') : tr('没加上，再点一次试试')); }; f.append(r);
      }
      if (!xs.length) { const e = el('div', 'empty', svg(fLoad || !fs ? 'clock' : 'play')); e.append(fLoad || !fs ? tr('正在看他们发了什么…') : fs.login === false ? C.site === 'yt' ? tr('登录 YouTube 后，这里是你关注的人新发的') : tr('登录 B 站后，这里是你关注的人新发的') : fs.ok ? tr('这几天没有新的') : tr('没取到，过会儿再打开试试')); f.append(e); }
      body.replaceChildren(f);
    };

    // 整行都能拖：鼠标动过 5px 才算拖，触屏只认左边的把手
    const startDrag = (e, r) => {
      if (e.button || e.ctrlKey || dragging || e.target.closest('.act') || (e.pointerType !== 'mouse' && !e.target.closest('.grip'))) return;
      delete r.dataset.moved; pressed = true; const y0 = e.clientY, s0 = body.scrollTop, rows = [...body.querySelectorAll('.row.q')], from = rows.indexOf(r), hgt = r.offsetHeight + 0; let to = from, y = y0, raf = 0, on = false;
      const tops = rows.map((x) => x.offsetTop), mids = rows.map((x, i) => tops[i] + x.offsetHeight / 2), now = rows.map(() => ''); let stale = false; const max = body.scrollHeight - body.clientHeight;
      const place = () => {
        const dy = y - y0 + body.scrollTop - s0, mid = tops[from] + dy + hgt / 2; r.style.transform = `translateY(${dy}px)`;
        to = 0; mids.forEach((m, i) => { if (i !== from && mid > m) to++; });
        rows.forEach((x, i) => { if (i === from) return; const t = i > from && i <= to ? `translateY(${-hgt}px)` : i < from && i >= to ? `translateY(${hgt}px)` : ''; if (now[i] !== t) x.style.transform = now[i] = t; });   // 高度开始时量一次；只动要让位的那几行
      };
      const tick = () => { const b = body.getBoundingClientRect(), v = y < b.top + 40 ? (y - b.top - 40) / 4 : y > b.bottom - 40 ? (y - b.bottom + 40) / 4 : 0; if (v) body.scrollTop = Math.max(0, Math.min(body.scrollTop + v, max)); if (v || stale) { stale = false; place(); } raf = requestAnimationFrame(tick); };
      const mv = (ev) => { if (ev.pointerId !== e.pointerId) return; if (ev.pointerType === 'mouse' && !ev.buttons) return end(ev); y = ev.clientY; if (!on) { if (Math.abs(y - y0) < 5) return; on = dragging = true; r.dataset.moved = 1; try { r.setPointerCapture(e.pointerId); } catch {} r.classList.add('drag'); rows.forEach((x) => x !== r && x.classList.add('shift')); raf = requestAnimationFrame(tick); } ev.preventDefault(); stale = true; };
      const end = async (ev) => {
        if (ev.pointerId !== undefined && ev.pointerId !== e.pointerId) return; stop.abort(); cancelAnimationFrame(raf); pressed = false; if (!on) return void setTimeout(() => { if (dirty && !dragging && !pressed) { dirty = false; draw(); } });
        if (stale) place(); const cancel = ev.type !== 'pointerup'; rows.forEach((x) => { x.classList.remove('shift', 'drag'); x.style.transform = ''; });
        if (!cancel && to !== from) { const ids = rows.map((x) => x.dataset.id), id = ids.splice(from, 1)[0], before = ids[to] || null; q = C.move(q, id, before); dragging = false; draw(); await a.send({ type: 'move', id, before }); }
        dragging = false; if (dirty) { dirty = false; draw(); } const done = () => setTimeout(() => delete r.dataset.moved, 50); cancel ? window.addEventListener('pointerup', done, { once: true, capture: true, signal }) : done();   // Esc 取消后还按着鼠标，松手那一下不算点击
      };
      const stop = new AbortController(), o = { signal: AbortSignal.any([stop.signal, signal]) };
      window.addEventListener('pointermove', mv, { ...o, capture: true, passive: false }); window.addEventListener('pointerup', end, { ...o, capture: true }); window.addEventListener('pointercancel', end, { ...o, capture: true }); window.addEventListener('blur', end, o);
      window.addEventListener('keydown', (k) => { if (k.key === 'Escape' && on) { k.stopImmediatePropagation(); end(k); } }, { ...o, capture: true });
    };

    // ---- 看过 ----
    const histRow = (x) => {
      const at = C.resumeAt(x), has = inQ(x.id), sub = [x.u, x.x ? tr('没放成') : x.done ? tr('看完') : x.s > 0 ? tr('看到 {t}', { t: (x.n > 1 ? 'P' + (x.p || 1) + ' ' : '') + C.fmtDur(x.s) }) : tr('刚打开')].filter(Boolean).join(' · ');
      const add = iconBtn('plus', has ? tr('已经在列表里') : tr('再加到接着看'), () => a.send({ type: 'add', item: { ...x, a: 0, p: undefined } })); if (has) add.style.color = 'var(--ac)';
      const r = rowOf(x, sub, x.done ? 1 : C.frac(x), [add, iconBtn('x', tr('删掉这条'), async () => { const r = held.has(x.id) && await a.send({ type: 'remove', id: x.id }); await a.delHistory([x.id]); say(tr('已删掉'), async () => { if (r?.items?.length) await a.send({ type: 'restore', items: r.items }); a.putHistory([x]); }); })], at); r.classList.add('h'); return r;
    };
    let hList = null, onlyHalf = false, chip = null; const unfinished = (x) => !x.done && !x.x && x.pd > 0 && C.half({ ...x, hid: 0, at: Date.now() });
    const hp = pool(), fillH = () => {
      chip.setAttribute('aria-pressed', onlyHalf);
      const f = [], L = lang(), hit = h.filter((x) => (!onlyHalf || unfinished(x)) && (!find || (x.t + ' ' + x.u).toLowerCase().includes(find))); let day = '';
      for (const x of hit) { const d = C.dayLabel(x.at); if (d !== day) { day = d; const t = el('div', 'day'); t.textContent = d; f.push(t); } f.push(hp.get(x.id, [x, inQ(x.id), L], () => histRow(x))); }
      if (!hit.length) { const e = el('div', 'empty', svg('play')); e.append(h.length ? (onlyHalf && !find ? tr('都看完了') : tr('没搜到')) : tr('看过的视频会出现在这里')); f.push(e); } settle(hList, f); hp.sweep(new Set(h.map((x) => x.id)));
    };
    // 搜索框放好就不再动它：一摘一插，拼音组字就断了
    const drawH = () => {
      if (!searchBox) { hList = el('div', 'hl'); searchBox = el('label', 'tool', svg('search')); const i = el('input'); i.type = 'text'; i.oninput = () => { find = i.value.trim().toLowerCase(); fillH(); }; searchBox.append(i); chip = el('button', 'chip'); chip.type = 'button'; chip.onclick = (e) => { e.preventDefault(); onlyHalf = !onlyHalf; fillH(); }; searchBox.append(chip); }
      const i = searchBox.querySelector('input'); i.placeholder = C.site === 'yt' ? tr('搜标题或频道') : tr('搜标题或 UP'); i.setAttribute('aria-label', tr('搜看过的视频')); chip.textContent = tr('没看完');
      if (searchBox.parentElement !== body || hList.parentElement !== body) body.replaceChildren(searchBox, hList); searchBox.hidden = !h.length && !find; fillH();
    };
    // 正在放的那条每 5 秒更新进度：只改那一行的字和进度条，不重画
    const patchH = (x) => {
      const i = h.findIndex((y) => y.id === x.id), r = i >= 0 && hList?.querySelector(`.row[data-id="${CSS_escape(x.id)}"]`); if (i < 0 || (i > 0 && h[i - 1].at < x.at) || C.dayLabel(h[i].at) !== C.dayLabel(x.at)) return false;
      h[i] = x; hmOf = null; if (r) { const n = histRow(x); r.href = n.href; if (r.getAttribute('aria-label') !== n.getAttribute('aria-label')) r.setAttribute('aria-label', n.getAttribute('aria-label')); r.querySelector('small').textContent = n.querySelector('small').textContent; r.querySelector('.th').replaceWith(n.querySelector('.th')); } return true;
    };

    let drawn = 'q'; const clearAll = async () => {   // drawn：眼前看到的是哪一页。刚点了别的页、还没画出来时，不替你清
      if (tab !== drawn || tab === 'f') return; if (tab === 'q') { const r = await a.send({ type: 'clear' }); if (r?.items?.length) say(tr('清空了 {n} 个', { n: r.items.filter((x) => !x.item.on).length }), () => a.send({ type: 'restore', items: r.items })); }
      else { const old = h; await a.delHistory(old.map((x) => x.id)); say(tr('清空了 {n} 条', { n: old.length }), () => a.putHistory(old)); }
    };

    // 键盘正停着的东西没了（清空、撤销、收标签页）：焦点落到当前页签，别掉回网页去
    const home = () => (open ? { q: tQ, h: tH, f: tF }[tab] : fab).focus({ preventScroll: true });
    const draw = () => {
      host.toggleAttribute('data-dark', isDark()); const vid = a.onVideo();
      nextB.hidden = !(vid && then()); nextB.title = nextTip();
      if (num.textContent !== String(q.length)) { num.textContent = q.length; fab.classList.remove('bump'); void fab.offsetWidth; fab.classList.add('bump'); } num.hidden = !q.length;
      if (!open) return; if (dragging || pressed) { dirty = true; return; }
      const keep = body.scrollTop, act = root.activeElement, fr = act?.closest?.('.row'), fid = refocus || fr?.dataset.id, fb = act?.closest?.('.act') ? act.dataset.k : '', fn = fr ? [...body.querySelectorAll('.row')].indexOf(fr) : -1;
      tQ.setAttribute('aria-selected', tab === 'q'); tH.setAttribute('aria-selected', tab === 'h'); tF.setAttribute('aria-selected', tab === 'f'); tQ.lastChild.textContent = q.length || ''; tH.lastChild.textContent = h.length || '';
      wipe.hidden = tab === 'f' || !(tab === 'q' ? q.length : h.length); wipe.title = tab === 'q' ? tr('清空列表') : tr('清空看过'); wipe.setAttribute('aria-label', wipe.title);
      drawn = tab; body.setAttribute('aria-labelledby', 'bq-' + tab); ({ q: drawQ, h: drawH, f: drawF })[tab](); body.scrollTop = keep; if (fid) { const rs = [...body.querySelectorAll('.row')], r = rs.find((x) => x.dataset.id === fid) || rs[Math.min(fn, rs.length - 1)]; ((fb && (r?.querySelector(`[data-k=${fb}]`) || r?.querySelector('[data-k=top]'))) || r)?.focus({ preventScroll: !refocus }); } refocus = null;
      drawFoot(); if (act && act.tagName !== 'INPUT' && !root.activeElement?.getClientRects().length) home();
    };
    const drawFoot = () => {
      if (!open) return; const vid = a.onVideo(); const back = !vid && (st.playing || st.held); main.hidden = !(q.length || back || (vid && then())); foot.hidden = tab !== 'q'; flag.hidden = !(a.markAd && vid); if (!flag.hidden) { const f = a.adState(); flag.title = f.label; flag.setAttribute('aria-label', f.label); flag.setAttribute('aria-pressed', f.st === 'wait'); } const l = a.limit(); limT.textContent = !l ? tr('到点停') : l.one ? tr('放完就停') : tr('还剩 {n} 分钟', { n: Math.max(1, Math.ceil(l.left / 60)) }); const ten = l?.m === 10; chips[0].textContent = ten ? tr('10 分') : tr('30 分'); for (const [i, k] of [ten ? 10 : 30, 60, 'one'].entries()) chips[i].setAttribute('aria-pressed', !!l && (k === 'one' ? !!l.one : l.m === k)); const [total, eta] = sum(back);
      main.innerHTML = svg(back ? 'back' : vid ? 'next' : 'play'); main.append(back ? (st.playing ? tr('回到正在放的') : tr('回到没看完的')) : vid ? tr('下一个') : tr('开始看')); if (total) { const i = el('i'); i.textContent = total; main.append(i); }
      main.onclick = () => (back ? a.focusPlayer(st.playing ? 0 : st.held.tab) : vid ? a.next() : a.start()); main.title = back && !st.playing ? st.held.t || '' : eta ? tr('按现在的倍速，全部放完的时间') : q.length ? '' : nextTip(); host.style.setProperty('--fh', foot.offsetHeight + 'px');   // 提示摆在底栏上面，不压住「下一个」
    };
    // 还要看多久、几点看完：看过的部分不算，按正在放的倍速折算；有不知道时长的就不报几点
    const sum = (back) => {
      if (!q.length) return ['', false]; let s = 0, miss = false; for (const x of q) { if (x.x) continue; const n = C.left(x, at(x.id)); n ? (s += n) : (miss = true); } if (!s) return ['', false];
      const text = C.fmtTotal([{ d: s }, ...(miss ? [{}] : [])]), p = a.playing(); const ms = ((s + (p?.left || 0)) / (p?.rate || 1)) * 1000; return miss || back || ms > 20 * 36e5 ? [text, false] : [tr('{a}，{t} 看完', { a: text, t: C.clock(Date.now() + ms) }), true];
    };
    const CSS_escape = (s) => globalThis.CSS.escape(s);
    // 不是你在面板里点出来的变化：鼠标正停在面板上就先不动，免得列表在手底下挪位置
    let own = 0, late = false; const calm = () => { if (Date.now() - own > 1500 && panel.matches(':hover')) late = true; else draw(); };
    // 变了哪条就改哪条：整份重读要把上千条和 AI 结果全搬一遍，放着视频时每 5 秒一次。正在读的时候来的变化先记着，读完补上
    const logs = new Set(), merge = (ch) => { const m = new Map(h.map((x) => [x.id, x])); for (const [k, v] of ch) { if (v.newValue) m.set(v.newValue.id, v.newValue); else m.delete(v.oldValue?.id || k.slice(k.indexOf(':') + 1)); } h = [...m.values()].sort((x, y) => y.at - x.at); };
    const loadH = async () => { const log = []; logs.add(log); try { h = (await a.history()).sort((x, y) => y.at - x.at); for (const ch of log) merge(ch); } finally { logs.delete(log); } };
    const status = async () => { st = (await a.send({ type: 'status', cur: a.onVideo() ? a.cur() : '' })) || st; };
    const setTab = async (k) => { tab = k; if (k === 'q') onlyHalf = false; await loadH(); if (tab !== k) return; body.scrollTop = 0; draw(); if (k === 'f') loadF(); };
    const show = async (on, byKey) => {
      open = on; if (on) { pull(true); await Promise.all([status(), loadH()]); }
      if (open !== on) return; panel.hidden = !on; dock.style.display = on ? 'none' : ''; toast.classList.toggle('up', on); ask.classList.toggle('up', on); draw(); if (byKey) (on ? close : fab).focus(); a.remember(on); if (on) loadF();   // 打开面板就先去取关注的，切过去时已经在了
    };
    root.addEventListener('keydown', (e) => { if (e.repeat && e.key === 'Enter' && e.target.closest('button')) e.preventDefault(); });   // 按住回车不连着删
    for (const t of ['click', 'keydown']) root.addEventListener(t, () => { own = Date.now(); }, true);
    panel.addEventListener('pointerleave', () => { if (late) { late = false; draw(); } });
    // 开着的时候半分钟对一次：几点看完、别处新开新关的视频
    const beat = setInterval(async () => { if (!open || document.hidden || tab !== 'q') return; drawFoot(); await status(); shelfSig !== sigOf() ? calm() : drawFoot(); }, 3e4);
    // 页面打开、切回来时看一眼「稍后再看」有没有新加的（多久真去问一次，后台管着）
    const pt = setTimeout(pull, 2500), seen = () => { if (!document.hidden) pull(); }; document.addEventListener('visibilitychange', seen, { signal });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open && !dragging) { e.stopPropagation(); show(false, true); } });
    root.addEventListener('mousedown', (e) => { if (!e.target.closest('input, label') || e.target.closest('.chip')) e.preventDefault(); });   // 鼠标点面板不抢焦点，空格、方向键还归播放器管

    // 跟着页面深浅走：B 站自带深色、Dark Reader、或者看背景有多暗
    const isDark = () => {
      if (host.hasAttribute('data-fs')) return true; const d = document.documentElement, dr = d.getAttribute('data-darkreader-scheme'); if (dr) return dr === 'dark'; if (d.hasAttribute('dark') || /\b(bili_dark|dark)\b/.test(d.className)) return true;
      for (const e of [document.body, d]) { const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g)?.map(Number); if (m && (m[3] ?? 1) > 0.5) return 0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2] < 110; } return false;
    };
    const mo = new MutationObserver(() => host.toggleAttribute('data-dark', isDark())); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'dark', 'data-darkreader-scheme'] });
    // 全屏时鼠标一动就出来，停 2.5 秒收起；鼠标还在按钮或面板上就不收
    let idleT = 0, over = false, up = 0; const wake = () => { if (host.hasAttribute('data-idle')) up = Date.now(); host.removeAttribute('data-idle'); clearTimeout(idleT); if (host.hasAttribute('data-fs')) idleT = setTimeout(() => { if (!over && !open && !root.activeElement?.matches(':focus-visible')) host.setAttribute('data-idle', ''); }, 2500); };
    for (const t of ['pointermove', 'pointerdown']) window.addEventListener(t, (e) => { if (!host.hasAttribute('data-fs')) return; const o = e.target === host; if (o !== over || !idleT || host.hasAttribute('data-idle') || Date.now() - woke > 400) { over = o; woke = Date.now(); wake(); } }, { capture: true, passive: true, signal }); let woke = 0;
    signal.addEventListener('abort', () => { mo.disconnect(); clearTimeout(tt); clearTimeout(askT); clearTimeout(waitT); clearTimeout(reT); clearTimeout(halfT); clearTimeout(pt); clearInterval(beat); clearTimeout(idleT); host.remove(); });

    // 一直挂着的小提示，带一个按钮；传 null 收起
    // 小提示和上面的撤销各放各的，不互相顶掉；ms：过一会儿自己收
    const offer = (text, label, fn, ms) => { clearTimeout(askT); const had = ask.contains(root.activeElement); ask.hidden = !text; if (!text) return void (had && home()); askSay = [BQ.i18n.redo(text), BQ.i18n.redo(label)]; if (ms) askT = setTimeout(() => { ask.hidden = true; }, ms + (toast.hidden ? 0 : 7000)); const b = el('button'); b.type = 'button'; b.textContent = label; b.onclick = fn; ask.replaceChildren(document.createTextNode(text), b); if (had) b.focus(); ask.classList.toggle('up', open); };
    let opts = { ad: true, saved: 0 }; const setOpts = (o) => { opts = o; opt.setAttribute('aria-checked', !!o.ad); opt.querySelector('small').textContent = o.saved >= 60 ? tr('已省 {n} 分钟', { n: Math.round(o.saved / 60) }) : ''; };
    BQ.i18n.on(() => {
      relabel(); setOpts(opts); if (toastSay) { toast.firstChild.data = toastSay(); const b = toast.querySelector('button'); if (b) b.textContent = tr('撤销'); }
      if (askSay) { ask.firstChild.data = askSay[0](); ask.lastChild.textContent = askSay[1](); } draw();
    }, signal);
    return {
      host, say, offer, setOpts, typing: (e) => root.activeElement?.tagName === 'INPUT' || field(e.composedPath()[0]) || field(focus()), toggle: () => show(!open), show, redraw: () => { draw(); askHalf(); }, aiChanged,
      // x：眼下排着的；all：连正放着的。正放着的走开了会回到最前面：不是你在面板里点的，就别在鼠标底下挪
      setQueue(x, all = x) { const now = Date.now(), back = x.some((y) => held.has(y.id)); held = new Set(all.filter((y) => y.on).map((y) => y.id)); const ids = new Set(x.map((y) => y.id)); for (const y of q) if (!ids.has(y.id)) gone.set(y.id, now); if (gone.size > 600) gone.clear(); q = x; back && open ? calm() : draw(); askHalf(); }, foot: drawFoot, heart(o) { if (!heartB) return; if (hs?.icon !== o.icon) heartB.innerHTML = o.icon; hs = o; heartB.dataset.s = o.step; heartB.classList.toggle('on', o.on && !o.step); heartB.title = o.label; heartB.setAttribute('aria-label', o.label); heartB.setAttribute('aria-busy', o.busy); heartIn(); }, historyChanged(ch) { for (const l of logs) l.push(ch); if (!open) return; if (tab === 'h') { if (ch.every(([, v]) => v.newValue && patchH(v.newValue))) return; merge(ch); return draw(); } merge(ch); if (sigOf() !== shelfSig) calm(); if (ch.every(([, v]) => v.newValue?.id === a.cur())) return; /* 只是自己正放的在记进度，别的标签页没动 */ clearTimeout(reT); reT = setTimeout(async () => { if (!open || tab !== 'q') return; await status(); if (sigOf() !== shelfSig) calm(); }, 1200); },   // 别的标签页刚关掉：等它真关了再看一眼
      // 悬浮球让开 B 站自己那排按钮（登录后会多几个，高度不定）：先往上让，上面也有东西就挪到它左边
      dodge(side, above) {
        const n = dock.querySelectorAll('.round:not([hidden])').length, hh = n * 54 - 10, W = document.documentElement.clientWidth, H = innerHeight, hit = (r, b) => !!r && r.height > 0 && r.right > W - 64 && H - b > r.top - 8 && H - b - hh < r.bottom + 8;
        let b = 216, x = 16; if (hit(side, b)) { b = Math.round(H - side.top + 12); if (hit(above, b) || H - b - hh < 72) { b = 24; x = Math.round(W - side.left + 10); } }
        host.style.setProperty('--db', b + 'px'); host.style.setProperty('--dr', x + 'px');
      },
      lift(px, dock) { for (const [k, v] of [['--lift', px], ['--dock', dock], ['--tb', dock && dock + 110], ['--tr', dock && 16]]) v ? host.style.setProperty(k, v + 'px') : host.style.removeProperty(k); },   // dock：那两个圆按钮也要让（YouTube 的小窗贴着右边），提示条再摆到按钮上面
      setScreen(fs) { if (fs !== host.hasAttribute('data-fs')) { host.toggleAttribute('data-fs', fs); up = Date.now(); heartIn(); wake(); } host.toggleAttribute('data-dark', isDark()); },
    };
  };
})();
