// 右下角的列表面板。放在 closed shadow 里，B 站样式和 Dark Reader 都碰不到它
(() => {
  const { core: C } = BQ;
  const I = {
    list: '<path d="M4 6h16M4 12h10M4 18h7"/><path d="M16 14.5v6l5-3z" fill="currentColor"/>', next: '<path d="M6 5l9 7-9 7z" fill="currentColor"/><path d="M18.5 5v14"/>', play: '<path d="M7 4.5l12 7.5-12 7.5z" fill="currentColor"/>',
    top: '<path d="M5 4.5h14M12 20V9.5M7 14l5-5 5 5"/>', half: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>', plus: '<path d="M4 6h16M4 12h9M4 18h9M18 11.5v8M14 15.5h8"/>', tabs: '<path d="M3 8h13v11H3zM7 8V5h14v11h-5"/>', back: '<path d="M9 6l-6 6 6 6M3 12h18"/>',
    grip: '<g fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
  const CSS = `
:host{all:initial;cursor:auto;position:fixed;right:0;bottom:0;width:0;height:0;z-index:2147483000;
 --bg:#fff;--fg:#18191c;--sub:#61666d;--line:#e3e5e7;--hov:#f1f2f3;--off:#8a8f96;--ac:#fb7299;--on:#1a060d;--sh:0 8px 32px rgba(0,0,0,.18);--ask:#ff9dba;
 font:14px/1.4 -apple-system,"PingFang SC","Helvetica Neue",sans-serif;color:var(--fg)}
:host([data-dark]){--bg:#000;--fg:#f2f2f2;--sub:#a0a0a0;--line:#2c2c2c;--hov:#1c1c1c;--off:#5c5c5c;--sh:0 8px 32px rgba(0,0,0,.6);--ask:#b3204f}
[hidden]{display:none!important}*{box-sizing:border-box}
button,input{font:inherit;color:inherit;border:0;background:none;margin:0;padding:0}button{cursor:pointer}
svg{width:20px;height:20px;display:block;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
:focus-visible{outline:2px solid var(--ac);outline-offset:-2px}
.dock{position:fixed;right:var(--dr,16px);bottom:var(--dock,var(--db,216px));display:flex;flex-direction:column;gap:10px;transition:opacity .15s}
.round{position:relative;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--bg);border:1px solid var(--line);box-shadow:0 2px 10px rgba(0,0,0,.16)}
.num{position:absolute;top:-5px;right:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:var(--ac);color:var(--on);font-weight:700;font-size:12px;line-height:20px;text-align:center;font-variant-numeric:tabular-nums}
.bump{animation:b .28s}@keyframes b{40%{transform:scale(1.14)}}
.panel{position:fixed;right:16px;bottom:var(--lift,24px);width:min(384px,calc(100vw - 32px));max-height:min(620px,calc(100vh - var(--lift,24px) - 88px));display:flex;flex-direction:column;background:var(--bg);border:1px solid var(--line);border-radius:12px;box-shadow:var(--sh);overflow:hidden}
.head{flex:none;height:48px;display:flex;align-items:center;gap:2px;padding:0 6px 0 8px;border-bottom:1px solid var(--line)}
.tab{height:36px;padding:0 10px;border-radius:8px;font-size:15px;color:var(--sub);white-space:nowrap}.tab[aria-selected=true]{color:var(--fg);font-weight:700}
.tab i{font-style:normal;font-weight:400;font-size:13px;color:var(--sub);margin-left:4px;font-variant-numeric:tabular-nums}
.gap{flex:1}.ic{width:36px;height:36px;border-radius:8px;display:grid;place-items:center;color:var(--sub);flex:none}.ic svg{width:18px;height:18px}
.body{flex:0 1 auto;min-height:200px;overflow-y:auto;overscroll-behavior:contain;padding:4px 0;position:relative;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.tool{display:flex;align-items:center;gap:10px;width:calc(100% - 16px);margin:4px 8px;height:40px;padding:0 10px;border-radius:8px;border:1px solid var(--line);color:var(--fg);text-align:left}.tool svg{width:18px;height:18px;color:var(--sub);flex:none}
.tool input{flex:1;height:100%;outline:0;min-width:0}.tool input::placeholder{color:var(--sub)}
.day{display:flex;justify-content:space-between;align-items:center;min-height:32px;padding:6px 16px 2px;font-size:13px;color:var(--sub)}
.row{position:relative;display:flex;align-items:center;gap:10px;padding:6px 8px 6px 4px;color:inherit;text-decoration:none;cursor:pointer;background:var(--bg);user-select:none;-webkit-user-select:none;touch-action:pan-y}
.row.h{padding-left:12px}
.grip{flex:none;width:20px;height:54px;display:grid;place-items:center;color:var(--sub);cursor:grab;touch-action:none}.grip svg{width:16px;height:16px}
.th{position:relative;flex:none;width:96px;height:54px;border-radius:6px;overflow:hidden;background:var(--hov)}.th img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.th span{position:absolute;right:4px;bottom:4px;padding:0 4px;border-radius:4px;background:rgba(0,0,0,.75);color:#fff;font-size:11px;line-height:16px;font-variant-numeric:tabular-nums}
.th b{position:absolute;left:0;bottom:0;height:3px;background:var(--ac)}
.tx{flex:1;min-width:0}.tx p{margin:0;font-size:14px;line-height:19px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.tx small{display:block;margin-top:2px;font-size:12px;line-height:16px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.act{flex:none;display:flex;flex-direction:column;justify-content:center;height:56px;margin:-1px 0;opacity:.72}.act .ic{width:32px;height:28px;border-radius:6px}.act .ic[aria-disabled]{opacity:.35;cursor:default}.act .ic svg{width:16px;height:16px}.row:focus-within .act{opacity:1}
.day button{font-size:13px;color:var(--sub);padding:4px 6px;margin:-4px -6px;border-radius:6px}.day button:hover{color:var(--fg)}.chip{flex:none;height:26px;padding:0 10px;border-radius:13px;border:1px solid var(--line);font-size:12px;color:var(--sub)}.chip[aria-pressed=true]{background:var(--ac);border-color:var(--ac);color:var(--on);font-weight:700}
.row.bad .tx p{color:var(--sub);text-decoration:line-through}
.row.drag{z-index:2;box-shadow:var(--sh);cursor:grabbing;border-radius:8px}.row.shift{transition:transform .16s}
.foot{flex:none;padding:8px;border-top:1px solid var(--line)}
.main{width:100%;height:44px;border-radius:8px;background:var(--ac);color:var(--on);font-weight:700;font-size:15px;display:flex;align-items:center;justify-content:center;gap:8px}.main svg{width:18px;height:18px}.main i{font-style:normal;font-weight:400;font-size:13px}
.opt{display:flex;align-items:center;gap:8px;width:100%;height:36px;padding:0 6px;border-radius:8px;font-size:13px;text-align:left}.opt small{font-size:12px;color:var(--sub);flex:1;text-align:right;font-variant-numeric:tabular-nums}.opt b{flex:none;width:34px;height:20px;border-radius:10px;background:var(--off);position:relative;transition:background-color .14s}.opt b::after{content:"";position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .14s}.opt[aria-checked=true] b{background:var(--ac)}.opt[aria-checked=true] b::after{transform:translateX(14px)}.main:not([hidden])+.opt{margin-top:4px;margin-bottom:-4px}
.empty{min-height:190px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:var(--sub);padding:24px;text-align:center}.empty svg{width:28px;height:28px}
.toast,.ask{position:fixed;right:16px;bottom:var(--tb,160px);max-width:min(360px,calc(100vw - 32px));display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:8px;background:var(--fg);color:var(--bg);font-size:14px;box-shadow:var(--sh)}
.toast.up,.ask.up{right:28px;bottom:calc(var(--lift,24px) + 72px);max-width:min(336px,calc(100vw - 56px))}.toast button,.ask button{font-weight:700;padding:4px 6px;margin:-4px -6px;white-space:nowrap}
.toast:not([hidden])+.ask{display:none}.ask button{color:var(--ask)}
:host([data-fs]) .dock{bottom:var(--dock,104px);right:24px}:host([data-fs][data-idle]) .dock{opacity:0;pointer-events:none}:host([data-fs]) .panel{bottom:88px;max-height:min(620px,calc(100vh - 176px))}:host([data-fs]) .toast.up,:host([data-fs]) .ask.up{bottom:160px}
@media (hover:hover){.opt:hover,.round:hover,.tab:hover,.ic:hover,.tool:hover,.row:hover{background:var(--hov)}.ic:hover{color:var(--fg)}.row:hover .act{opacity:1}.main:hover{filter:brightness(1.06)}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}`;

  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const iconBtn = (icon, label, fn, cls = 'ic') => { const b = el('button', cls, svg(icon)); b.type = 'button'; b.title = label; b.dataset.k = icon; b.setAttribute('aria-label', label); b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); fn(e); }; return b; };

  // a: { play(id), next(), start(), focusPlayer(), send(msg), history(), onVideo(), base() }
  BQ.panel = ({ signal, a }) => {
    const host = document.createElement('bq-root'), root = host.attachShadow({ mode: 'closed' });
    root.append(el('style', '', CSS));
    const dock = el('div', 'dock'), nextB = iconBtn('next', '下一个（Shift+N）', () => a.next(), 'round'), fab = iconBtn('list', '接着看', (e) => show(true, !e.detail), 'round'), num = el('span', 'num'); fab.append(num); dock.append(nextB, fab);
    const panel = el('section', 'panel'); panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', '接着看');
    const head = el('div', 'head'), body = el('div', 'body'), foot = el('div', 'foot'), toast = el('div', 'toast'), ask = el('div', 'ask'); toast.hidden = ask.hidden = true; toast.setAttribute('role', 'status'); ask.setAttribute('role', 'status');
    const mk = (k, label) => { const b = el('button', 'tab'); b.type = 'button'; b.setAttribute('role', 'tab'); b.append(label, el('i')); b.onclick = () => setTab(k); return b; };
    const tQ = mk('q', '接着看'), tH = mk('h', '看过'), wipe = iconBtn('trash', '清空', () => clearAll()), close = iconBtn('x', '关闭', (e) => show(false, !e.detail));
    head.append(tQ, tH, el('div', 'gap'), wipe, close);
    const main = el('button', 'main'); main.type = 'button'; const opt = el('button', 'opt', '<span>自动跳广告</span><small></small><b></b>'); opt.type = 'button'; opt.setAttribute('role', 'switch'); opt.onclick = () => a.setAd(opt.getAttribute('aria-checked') !== 'true');
    opt.hidden = !a.setAd; foot.append(main, opt); panel.append(head, body, foot); root.append(dock, panel, toast, ask);
    for (const t of ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'keypress', 'wheel', 'contextmenu']) host.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
    document.documentElement.append(host);

    let q = [], h = [], tab = 'q', open = false, st = { others: 0, playing: false }, find = '', dragging = false, pressed = false, dirty = false, tt = 0, askT = 0, searchBox = null;

    const say = (text, undo) => {
      clearTimeout(tt); toast.replaceChildren(document.createTextNode(text)); toast.classList.toggle('up', open);
      if (undo) { const b = el('button'); b.type = 'button'; b.textContent = '撤销'; b.onclick = () => { toast.hidden = true; undo(); }; toast.append(b); }
      toast.hidden = false; tt = setTimeout(() => { toast.hidden = true; }, undo ? 7000 : 3500);
    };
    const thumb = (x, prog) => {
      const t = el('div', 'th'); if (x.c) { const i = el('img'); i.loading = 'lazy'; i.decoding = 'async'; i.alt = ''; i.draggable = false; i.referrerPolicy = 'no-referrer'; i.onerror = () => i.remove(); i.src = C.thumb ? C.thumb(x.c) : x.c + '@192w_108h_1c.webp'; t.append(i); }
      if (x.d) { const s = el('span'); s.textContent = C.fmtDur(x.d); t.append(s); } if (prog > 0) { const b = el('b'); b.style.width = Math.min(100, prog * 100) + '%'; t.append(b); } return t;
    };
    const rowOf = (x, sub, prog, acts, resume) => {
      const r = el('a', 'row'); r.href = C.videoUrl(x.id, { base: a.base(), ...resume }); r.target = '_blank'; r.draggable = false; r.dataset.id = x.id;
      const tx = el('div', 'tx'), p = el('p'), s = el('small'); p.textContent = x.t || x.id; p.title = x.t || x.id; s.textContent = sub; tx.append(p); if (sub) tx.append(s);
      const ac = el('div', 'act'); ac.append(...acts); r.append(thumb(x, prog), tx, ac);
      r.ondragstart = (e) => e.preventDefault();
      r.onclick = (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); if (!r.dataset.moved) a.play(x.id); };
      return r;
    };

    // ---- 接着看 ----
    const at = (id) => h.find((x) => x.id === id), prog = (x) => { const r = C.resumeAt(x); return r.s || r.p > 1 ? C.frac(x) : 0; };
    const partOf = (x) => { const r = C.resumeAt(x); return r.s || r.p > 1 ? `看到 P${r.p}` : ''; };
    const leftOf = (x) => { const p = at(x.id); return !p || p.done ? '' : p.n > 1 ? partOf(p) : prog(p) ? '剩 ' + C.fmtLeft(p.pd - p.s) : ''; }, join = (...a) => a.filter(Boolean).join(' · ');
    // 看了一截就关掉的：摆在列表最上面，最多两条；已经在列表里的、正开着的不重复摆
    const shelf = () => { const now = Date.now(), skip = new Set([...q.map((x) => x.id), ...(st.open || []), a.cur(), ...[...gone].filter(([, t]) => now - t < 4000).map(([id]) => id)]); return h.filter((x) => !skip.has(x.id) && C.half(x)); };
    const gone = new Map();   // 刚离开列表的（多半正要放）：先别急着摆进「没看完」
    let shelfSig = '', reT = 0; const sigOf = () => shelf().map((x) => x.id).join() + '|' + q.map((x) => Math.round((at(x.id)?.s || 0) / 60)).join();
    const shelfRow = (x) => {
      const r = rowOf(x, join(x.n > 1 ? partOf(x) || '看到 P1' : '剩 ' + C.fmtLeft(Math.max(1, x.pd - x.s)), x.u), C.frac(x), [iconBtn('plus', '排进列表', async () => { const r = await a.send({ type: 'add', item: { ...x, a: 0, p: undefined } }); if (r?.error === 'full') say('列表满了（500 个）'); }), iconBtn('x', '不看了', async () => { await a.putHistory([{ ...x, hid: 1 }]); say('不再提醒，「看过」里还在', () => a.putHistory([x])); })], C.resumeAt(x)); r.classList.add('h'); return r;
    };
    // 看过一截的移出去，就是不想看了：别又从「没看完」里冒出来
    const drop = async (id) => { const p = at(id), hid = p && C.half(p), r = await a.send({ type: 'remove', id }); if (!r?.items?.length) return; if (hid) a.putHistory([{ ...p, hid: 1 }]); say('已移出', () => { a.send({ type: 'restore', items: r.items }); if (hid) a.putHistory([p]); }); };
    const label = (text, btn, fn) => { const d = el('div', 'day'), s = el('span'); s.textContent = text; d.append(s); if (btn) { const b = el('button'); b.type = 'button'; b.textContent = btn; b.onclick = fn; d.append(b); } return d; };
    const drawQ = () => {
      const f = document.createDocumentFragment(), hs = shelf(); shelfSig = sigOf();
      if (st.others) { const b = el('button', 'tool', svg('tabs')); b.type = 'button'; b.append(`把开着的 ${st.others} 个标签页收进来`); b.onclick = collect; f.append(b); }
      if (hs.length) { f.append(label('没看完', hs.length > 2 ? '全部' : '', (e) => { onlyHalf = true; find = ''; if (searchBox) searchBox.querySelector('input').value = ''; setTab('h').then(() => { if (!e.detail) tH.focus(); }); })); for (const x of hs.slice(0, 2)) f.append(shelfRow(x)); if (q.length) f.append(label('排着的')); }
      for (const [i, x] of q.entries()) {
        const p = at(x.id), acts = [iconBtn('x', '移出', () => drop(x.id))]; if (!x.x) { const b = iconBtn('top', i ? '下一个就放它' : '已经是下一个', (e) => { if (!i || e.detail > 1) return; if (!e.detail) refocus = x.id; a.send({ type: 'move', id: x.id, before: q[0].id }); }); if (!i) b.setAttribute('aria-disabled', 'true'); acts.unshift(b); }
        const r = rowOf(x, x.x ? '视频已失效' : join(leftOf(x), x.u), prog(p), acts, C.resumeAt(p)); r.classList.add('q'); if (x.x) r.classList.add('bad');
        const g = el('div', 'grip', svg('grip')); g.title = '拖动排序（Alt+↑↓）'; r.prepend(g); r.onpointerdown = (e) => startDrag(e, r);
        r.onkeydown = (e) => { if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); nudge(x.id, e.key === 'ArrowUp' ? -1 : 1); } }; f.append(r);
      }
      if (!q.length && !hs.length) { const e = el('div', 'empty', svg('plus')); e.append('鼠标移到视频封面，点这个按钮就排进来'); f.append(e); }
      body.replaceChildren(f);
    };
    let refocus = null;
    const nudge = (id, d) => { const i = q.findIndex((x) => x.id === id), j = i + d; if (i < 0 || j < 0 || j >= q.length) return; refocus = id; a.send({ type: 'move', id, before: d < 0 ? q[j].id : q[j + 1]?.id || null }); };
    const collect = async () => {
      const r = await a.send({ type: 'collect' }); if (!r?.ok) return say('没收成，再点一次试试'); await status(); draw();
      if (r.n) say(`收了 ${r.n} 个标签页` + (r.left ? `，列表满了，还剩 ${r.left} 个` : ''), async () => { await a.send({ type: 'uncollect', urls: r.urls, ids: r.ids }); status().then(draw); });
    };

    // 整行都能拖：鼠标动过 5px 才算拖，触屏只认左边的把手
    const startDrag = (e, r) => {
      if (e.button || e.ctrlKey || dragging || e.target.closest('.act') || (e.pointerType !== 'mouse' && !e.target.closest('.grip'))) return;
      delete r.dataset.moved; pressed = true; const y0 = e.clientY, s0 = body.scrollTop, rows = [...body.querySelectorAll('.row.q')], from = rows.indexOf(r), hgt = r.offsetHeight + 0; let to = from, y = y0, raf = 0, on = false;
      const tops = rows.map((x) => x.offsetTop), max = body.scrollHeight - body.clientHeight;
      const place = () => {
        const dy = y - y0 + body.scrollTop - s0, mid = tops[from] + dy + hgt / 2; r.style.transform = `translateY(${dy}px)`;
        to = 0; rows.forEach((x, i) => { if (i !== from && mid > tops[i] + x.offsetHeight / 2) to++; });
        rows.forEach((x, i) => { if (i !== from) x.style.transform = i > from && i <= to ? `translateY(${-hgt}px)` : i < from && i >= to ? `translateY(${hgt}px)` : ''; });
      };
      const tick = () => { const b = body.getBoundingClientRect(), v = y < b.top + 40 ? (y - b.top - 40) / 4 : y > b.bottom - 40 ? (y - b.bottom + 40) / 4 : 0; if (v) { body.scrollTop = Math.max(0, Math.min(body.scrollTop + v, max)); place(); } raf = requestAnimationFrame(tick); };
      const mv = (ev) => { if (ev.pointerId !== e.pointerId) return; if (ev.pointerType === 'mouse' && !ev.buttons) return end(ev); y = ev.clientY; if (!on) { if (Math.abs(y - y0) < 5) return; on = dragging = true; r.dataset.moved = 1; try { r.setPointerCapture(e.pointerId); } catch {} r.classList.add('drag'); rows.forEach((x) => x !== r && x.classList.add('shift')); raf = requestAnimationFrame(tick); } ev.preventDefault(); place(); };
      const end = async (ev) => {
        if (ev.pointerId !== undefined && ev.pointerId !== e.pointerId) return; stop.abort(); cancelAnimationFrame(raf); pressed = false; if (!on) return void setTimeout(() => { if (dirty && !dragging && !pressed) { dirty = false; draw(); } });
        const cancel = ev.type !== 'pointerup'; rows.forEach((x) => { x.classList.remove('shift', 'drag'); x.style.transform = ''; });
        if (!cancel && to !== from) { const ids = rows.map((x) => x.dataset.id), id = ids.splice(from, 1)[0], before = ids[to] || null; q = C.move(q, id, before); dragging = false; draw(); await a.send({ type: 'move', id, before }); }
        dragging = false; if (dirty) { dirty = false; draw(); } const done = () => setTimeout(() => delete r.dataset.moved, 50); cancel ? window.addEventListener('pointerup', done, { once: true, capture: true, signal }) : done();   // Esc 取消后还按着鼠标，松手那一下不算点击
      };
      const stop = new AbortController(), o = { signal: AbortSignal.any([stop.signal, signal]) };
      window.addEventListener('pointermove', mv, { ...o, capture: true, passive: false }); window.addEventListener('pointerup', end, { ...o, capture: true }); window.addEventListener('pointercancel', end, { ...o, capture: true }); window.addEventListener('blur', end, o);
      window.addEventListener('keydown', (k) => { if (k.key === 'Escape' && on) { k.stopImmediatePropagation(); end(k); } }, { ...o, capture: true });
    };

    // ---- 看过 ----
    const histRow = (x) => {
      const at = C.resumeAt(x), inQ = q.some((y) => y.id === x.id), sub = [x.u, x.x ? '没放成' : x.done ? '看完' : x.s > 0 ? `看到 ${x.n > 1 ? 'P' + (x.p || 1) + ' ' : ''}${C.fmtDur(x.s)}` : '刚打开'].filter(Boolean).join(' · ');
      const add = iconBtn('plus', inQ ? '已经在列表里' : '再排进接着看', () => a.send({ type: 'add', item: { ...x, a: 0, p: undefined } })); if (inQ) add.style.color = 'var(--ac)';
      const r = rowOf(x, sub, x.done ? 1 : C.frac(x), [add, iconBtn('x', '删掉这条', async () => { await a.delHistory([x.id]); say('已删掉', () => a.putHistory([x])); })], at); r.classList.add('h'); return r;
    };
    let hList = null, onlyHalf = false, chip = null; const unfinished = (x) => !x.done && !x.x && x.pd > 0 && C.half({ ...x, hid: 0, at: Date.now() });
    const fillH = () => {
      chip.setAttribute('aria-pressed', onlyHalf);
      const f = document.createDocumentFragment(), hit = h.filter((x) => (!onlyHalf || unfinished(x)) && (!find || (x.t + ' ' + x.u).toLowerCase().includes(find))); let day = '';
      for (const x of hit) { const d = C.dayLabel(x.at); if (d !== day) { day = d; const t = el('div', 'day'); t.textContent = d; f.append(t); } f.append(histRow(x)); }
      if (!hit.length) { const e = el('div', 'empty', svg('play')); e.append(h.length ? (onlyHalf && !find ? '都看完了' : '没搜到') : '看过的视频会出现在这里'); f.append(e); } hList.replaceChildren(f);
    };
    // 搜索框放好就不再动它：一摘一插，拼音组字就断了
    const drawH = () => {
      if (!searchBox) { hList = el('div'); searchBox = el('label', 'tool', svg('search')); const i = el('input'); i.type = 'text'; i.placeholder = C.site === 'yt' ? '搜标题或频道' : '搜标题或 UP'; i.setAttribute('aria-label', '搜看过的视频'); i.oninput = () => { find = i.value.trim().toLowerCase(); fillH(); }; searchBox.append(i); chip = el('button', 'chip'); chip.type = 'button'; chip.textContent = '没看完'; chip.onclick = (e) => { e.preventDefault(); onlyHalf = !onlyHalf; fillH(); }; searchBox.append(chip); }
      if (searchBox.parentElement !== body || hList.parentElement !== body) body.replaceChildren(searchBox, hList); searchBox.hidden = !h.length && !find; fillH();
    };
    // 正在放的那条每 5 秒更新进度：只改那一行的字和进度条，不重画
    const patchH = (x) => {
      const i = h.findIndex((y) => y.id === x.id), r = i >= 0 && hList?.querySelector(`.row[data-id="${CSS_escape(x.id)}"]`); if (i < 0 || (i > 0 && h[i - 1].at < x.at) || C.dayLabel(h[i].at) !== C.dayLabel(x.at)) return false;
      h[i] = x; if (r) { const n = histRow(x); r.href = n.href; r.querySelector('small').textContent = n.querySelector('small').textContent; r.querySelector('.th').replaceWith(n.querySelector('.th')); } return true;
    };

    const clearAll = async () => {
      if (tab === 'q') { const r = await a.send({ type: 'clear' }); if (r?.items?.length) say(`清空了 ${r.items.length} 个`, () => a.send({ type: 'restore', items: r.items })); }
      else { const old = h; await a.delHistory(old.map((x) => x.id)); say(`清空了 ${old.length} 条`, () => a.putHistory(old)); }
    };

    const draw = () => {
      host.toggleAttribute('data-dark', isDark()); const vid = a.onVideo();
      nextB.hidden = !(vid && q.length); nextB.title = q.length ? `下一个：${q[0].t || q[0].id}（Shift+N）` : '';
      if (num.textContent !== String(q.length)) { num.textContent = q.length; fab.classList.remove('bump'); void fab.offsetWidth; fab.classList.add('bump'); } num.hidden = !q.length;
      if (!open) return; if (dragging || pressed) { dirty = true; return; }
      const keep = body.scrollTop, act = root.activeElement, fr = act?.closest?.('.row'), fid = refocus || fr?.dataset.id, fb = act?.closest?.('.act') ? act.dataset.k : '', fn = fr ? [...body.querySelectorAll('.row')].indexOf(fr) : -1;
      tQ.setAttribute('aria-selected', tab === 'q'); tH.setAttribute('aria-selected', tab === 'h'); tQ.lastChild.textContent = q.length || ''; tH.lastChild.textContent = h.length || '';
      wipe.hidden = !(tab === 'q' ? q.length : h.length); wipe.title = tab === 'q' ? '清空列表' : '清空看过'; wipe.setAttribute('aria-label', wipe.title);
      tab === 'q' ? drawQ() : drawH(); body.scrollTop = keep; if (fid) { const rs = [...body.querySelectorAll('.row')], r = rs.find((x) => x.dataset.id === fid) || rs[Math.min(fn, rs.length - 1)]; ((fb && (r?.querySelector(`[data-k=${fb}]`) || r?.querySelector('[data-k=top]'))) || r)?.focus({ preventScroll: !refocus }); } refocus = null;
      drawFoot();
    };
    const drawFoot = () => {
      if (!open) return; const vid = a.onVideo(); main.hidden = !q.length; foot.hidden = tab !== 'q' || (main.hidden && opt.hidden); const back = !vid && st.playing, total = sum(back);
      main.innerHTML = svg(back ? 'back' : vid ? 'next' : 'play'); main.append(back ? '回到正在放的' : vid ? '下一个' : '开始看'); if (total) { const i = el('i'); i.textContent = total; main.append(i); }
      main.onclick = () => (back ? a.focusPlayer() : vid ? a.next() : a.start()); main.title = total.includes('看完') ? '按现在的倍速，全部放完的时间' : '';
    };
    // 还要看多久、几点看完：看过的部分不算，按正在放的倍速折算；有不知道时长的就不报几点
    const sum = (back) => {
      if (!q.length) return ''; let s = 0, miss = false; for (const x of q) { if (x.x) continue; const n = C.left(x, at(x.id)); n ? (s += n) : (miss = true); } if (!s) return '';
      const text = C.fmtTotal([{ d: s }, ...(miss ? [{}] : [])]), p = a.playing(); const ms = ((s + (p?.left || 0)) / (p?.rate || 1)) * 1000; return miss || back || ms > 20 * 36e5 ? text : `${text}，${C.clock(Date.now() + ms)} 看完`;
    };
    const CSS_escape = (s) => globalThis.CSS.escape(s);
    // 不是你在面板里点出来的变化：鼠标正停在面板上就先不动，免得列表在手底下挪位置
    let own = 0, late = false; const calm = () => { if (Date.now() - own > 1500 && panel.matches(':hover')) late = true; else draw(); };
    const loadH = async () => { h = (await a.history()).sort((x, y) => y.at - x.at); };
    const status = async () => { st = (await a.send({ type: 'status' })) || st; };
    const setTab = async (k) => { tab = k; if (k === 'q') onlyHalf = false; await loadH(); body.scrollTop = 0; draw(); };
    const show = async (on, byKey) => {
      open = on; if (on) await Promise.all([status(), loadH()]);
      if (open !== on) return; panel.hidden = !on; dock.style.display = on ? 'none' : ''; toast.classList.toggle('up', on); ask.classList.toggle('up', on); draw(); if (byKey) (on ? close : fab).focus(); a.remember(on);
    };
    root.addEventListener('keydown', (e) => { if (e.repeat && e.key === 'Enter' && e.target.closest('button')) e.preventDefault(); });   // 按住回车不连着删
    for (const t of ['click', 'keydown']) root.addEventListener(t, () => { own = Date.now(); }, true);
    panel.addEventListener('pointerleave', () => { if (late) { late = false; draw(); } });
    // 开着的时候半分钟对一次：几点看完、别处新开新关的视频
    const beat = setInterval(async () => { if (!open || document.hidden || tab !== 'q') return; await status(); shelfSig !== sigOf() ? calm() : drawFoot(); }, 3e4);
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open && !dragging) { e.stopPropagation(); show(false, true); } });
    root.addEventListener('mousedown', (e) => { if (!e.target.closest('input, label') || e.target.closest('.chip')) e.preventDefault(); });   // 鼠标点面板不抢焦点，空格、方向键还归播放器管

    // 跟着页面深浅走：B 站自带深色、Dark Reader、或者看背景有多暗
    const isDark = () => {
      if (host.hasAttribute('data-fs')) return true; const d = document.documentElement, dr = d.getAttribute('data-darkreader-scheme'); if (dr) return dr === 'dark'; if (d.hasAttribute('dark') || /\b(bili_dark|dark)\b/.test(d.className)) return true;
      for (const e of [document.body, d]) { const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g)?.map(Number); if (m && (m[3] ?? 1) > 0.5) return 0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2] < 110; } return false;
    };
    const mo = new MutationObserver(() => host.toggleAttribute('data-dark', isDark())); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'dark', 'data-darkreader-scheme'] });
    // 全屏时鼠标一动就出来，停 2.5 秒收起；鼠标还在按钮或面板上就不收
    let idleT = 0, over = false; const wake = () => { host.removeAttribute('data-idle'); clearTimeout(idleT); if (host.hasAttribute('data-fs')) idleT = setTimeout(() => { if (!over && !open && !root.activeElement?.matches(':focus-visible')) host.setAttribute('data-idle', ''); }, 2500); };
    for (const t of ['pointermove', 'pointerdown']) window.addEventListener(t, (e) => { if (!host.hasAttribute('data-fs')) return; const o = e.target === host; if (o !== over || !idleT || host.hasAttribute('data-idle') || Date.now() - woke > 400) { over = o; woke = Date.now(); wake(); } }, { capture: true, passive: true, signal }); let woke = 0;
    signal.addEventListener('abort', () => { mo.disconnect(); clearTimeout(tt); clearTimeout(askT); clearTimeout(reT); clearInterval(beat); clearTimeout(idleT); host.remove(); });

    // 一直挂着的小提示，带一个按钮；传 null 收起
    // 小提示和上面的撤销各放各的，不互相顶掉；ms：过一会儿自己收
    const offer = (text, label, fn, ms) => { clearTimeout(askT); ask.hidden = !text; if (!text) return; if (ms) askT = setTimeout(() => { ask.hidden = true; }, ms + (toast.hidden ? 0 : 7000)); const b = el('button'); b.type = 'button'; b.textContent = label; b.onclick = fn; ask.replaceChildren(document.createTextNode(text), b); ask.classList.toggle('up', open); };
    const setOpts = (o) => { opt.setAttribute('aria-checked', !!o.ad); opt.querySelector('small').textContent = o.saved >= 60 ? `已省 ${Math.round(o.saved / 60)} 分钟` : ''; };
    return {
      host, say, offer, setOpts, typing: () => root.activeElement?.tagName === 'INPUT', toggle: () => show(!open), show, redraw: draw,
      setQueue(x) { const now = Date.now(), ids = new Set(x.map((y) => y.id)); for (const y of q) if (!ids.has(y.id)) gone.set(y.id, now); if (gone.size > 600) gone.clear(); q = x; draw(); }, foot: drawFoot, async historyChanged(ch) { if (!open) return; if (tab === 'h') { if (ch.every(([, v]) => v.newValue && patchH(v.newValue))) return; await loadH(); return draw(); } await loadH(); if (sigOf() !== shelfSig) calm(); clearTimeout(reT); reT = setTimeout(async () => { if (!open || tab !== 'q') return; await status(); if (sigOf() !== shelfSig) calm(); }, 1200); },   // 别的标签页刚关掉：等它真关了再看一眼
      // 悬浮球让开 B 站自己那排按钮（登录后会多几个，高度不定）：先往上让，上面也有东西就挪到它左边
      dodge(side, above) {
        const n = dock.querySelectorAll('.round:not([hidden])').length, hh = n * 54 - 10, W = document.documentElement.clientWidth, H = innerHeight, hit = (r, b) => !!r && r.height > 0 && r.right > W - 64 && H - b > r.top - 8 && H - b - hh < r.bottom + 8;
        let b = 216, x = 16; if (hit(side, b)) { b = Math.round(H - side.top + 12); if (hit(above, b) || H - b - hh < 72) { b = 24; x = Math.round(W - side.left + 10); } }
        host.style.setProperty('--db', b + 'px'); host.style.setProperty('--dr', x + 'px');
      },
      lift(px, dock) { for (const [k, v] of [['--lift', px], ['--dock', dock], ['--tb', dock && dock + 110]]) v ? host.style.setProperty(k, v + 'px') : host.style.removeProperty(k); },   // dock：那两个圆按钮也要让（YouTube 的小窗贴着右边），提示条再摆到按钮上面
      setScreen(fs) { if (fs !== host.hasAttribute('data-fs')) { host.toggleAttribute('data-fs', fs); wake(); } host.toggleAttribute('data-dark', isDark()); },
    };
  };
})();
