// 首页左上角那一排：推荐、500万+、1000万+、2000万+，选了高播放再选多久以内（一周到一年）。名单问后台要；卡片交给 home-page.js，它够得着 B 站自己的数据，画出来的和推荐一模一样
(() => {
  if (location.hostname !== 'www.bilibili.com' || window !== top) return;
  document.dispatchEvent(new CustomEvent('bq:kill-hot'));
  const ac = new AbortController(), { signal } = ac, root = document.documentElement, tr = (...x) => BQ.t(...x), MIX = 'bq-hot-mix', KEY = 'bq-hot', WANT = 16, MONTH = 30 * 864e5;
  const store = (s, k, v) => { try { if (v === undefined) return JSON.parse(s()[k]); s()[k] = JSON.stringify(v); } catch {} }, ses = () => sessionStorage, loc = () => localStorage;
  document.addEventListener('bq:kill-hot', () => ac.abort(), { signal });
  // 刚看过的，从「等着混进推荐」的那几个里拿掉。视频页也要做：看的时候首页多半没开着，下次打开首页是当场就混，来不及问后台
  const cut = (no) => { const q = store(loc, MIX); if (Array.isArray(q) && q.some((x) => no(x))) store(loc, MIX, q.filter((x) => !no(x))); };
  const gone = (ch, area) => { if (area !== 'local') return; const ids = new Set(Object.entries(ch).filter(([k, v]) => k.startsWith('h:') && !v.oldValue).map(([k]) => k.slice(2))); if (ids.size) cut((x) => ids.has(x?.id)); };
  chrome.storage.onChanged.addListener(gone); signal.addEventListener('abort', () => { try { chrome.storage.onChanged.removeListener(gone); } catch {} });
  if (!/^\/(?:index\.html)?$/.test(location.pathname)) return;
  const send = (m) => new Promise((res) => { try { if (!chrome.runtime?.id) { ac.abort(); return res(null); } chrome.runtime.sendMessage(m, (r) => { void chrome.runtime.lastError; res(r?.ok ? r : null); }); } catch { res(null); } });
  const emit = (o) => document.dispatchEvent(new CustomEvent('bq:hot', { detail: JSON.stringify(o) }));
  const has = (k) => (root.getAttribute('data-bq-home') || '').split(' ').includes(k);

  // ---- 那一排 ----
  const MINS = [[0, () => tr('推荐')], [5e6, () => tr('500万+')], [1e7, () => tr('1000万+')], [2e7, () => tr('2000万+')]], DAYS = [[7, () => tr('一周')], [30, () => tr('一个月')], [60, () => tr('两个月')], [90, () => tr('三个月')], [120, () => tr('四个月')], [150, () => tr('五个月')], [180, () => tr('六个月')], [365, () => tr('一年')]];
  const known = (xs, v, other) => (xs.some((x) => x[0] === v) ? v : other), st = { min: known(MINS, store(ses, KEY)?.min, 0), days: known(DAYS, store(loc, KEY + '-days'), 30) }, shown = { min: 0, days: st.days }; let fail = false; let last = null, seq = 0, page = '', here = 0;   // page：home-page.js 是哪一份（它会被换掉重来）；here：页面上现在摆的是哪一档
  const bar = document.createElement('div'); bar.className = 'bq-hot'; bar.setAttribute('role', 'group');
  const mk = (k, v, name, to) => { const b = document.createElement('button'), i = document.createElement('i'); b.type = 'button'; b.append(document.createTextNode(''), i); b.addEventListener('click', () => { if (st[k] === v) return; st[k] = v; fail = false; if (k === 'min') store(ses, KEY, { min: v }); else store(loc, KEY + '-days', v); paint(); if (!st.min) off(); load(); }); to.append(b); return { b, i, k, v, name }; };
  const days = document.createElement('span'), note = document.createElement('span'); note.className = 'bq-hot-note'; note.setAttribute('role', 'status');
  days.className = 'bq-hot-days'; const bs = [...MINS.map(([v, t]) => mk('min', v, t, bar)), ...DAYS.map(([v, t]) => mk('days', v, t, days))]; bar.append(days, note);
  const paint = () => {
    bar.setAttribute('aria-label', tr('按播放量筛')); days.hidden = !st.min;
    for (const { b, i, k, v, name } of bs) { b.setAttribute('aria-pressed', st[k] === v); b.firstChild.data = name(); const n = k === 'min' && v ? last?.n[v + '/' + st.days] : 0; i.textContent = n || ''; }
    const empty = st.min && last && !last.n[st.min + '/' + st.days], more = last?.left > 0;
    note.textContent = fail ? tr('没取到，再点一次') : !st.min || !last ? '' : more ? (last.cool ? tr('B 站限流，晚点接着找') : tr('还在找')) : empty ? tr('没有') : '';
  };
  const off = () => { if (here) emit({ op: 'off' }); here = 0; shown.min = 0; };   // 回到推荐不用等后台
  // 换档：整份换上。同一档又攒到新的：补在后面，不动他正看着的
  const load = async (grow) => {
    const my = ++seq, min = st.min, d = st.days, r = await send({ type: 'hot', min, days: d }); if (signal.aborted || my !== seq) return; if (r) last = r; if (!grow) fail = !r && min > 0; if (fail) Object.assign(st, shown);   // 没取到：按钮退回页面上正摆着的那一档
    paint(); if (!page || !r) return; if (!min) return off(); const at = min + d; emit({ op: grow && here === at ? 'grow' : 'show', items: r.items }); here = at; Object.assign(shown, { min, days: d });
  };

  // ---- 混进推荐的那几个：先攒在网页的存储里，「换一换」来了当场就能用 ----
  let filling = false; const fill = async () => {
    if (filling || !has('mix')) return; filling = true;
    try { cut((x) => !(Date.now() - x?.at < MONTH)); const q = store(loc, MIX), old = Array.isArray(q) ? q.filter((x) => x?.id) : [], r = await send({ type: 'hotMix', n: WANT - old.length, have: old.map((x) => x.id) }); if (!r || signal.aborted) return; const no = new Set(r.drop), cur = store(loc, MIX); store(loc, MIX, [...(Array.isArray(cur) ? cur : []).filter((x) => x?.id && !no.has(x.id)), ...r.items].slice(0, WANT)); } finally { filling = false; }
  };
  document.addEventListener('bq:hot-low', () => fill(), { signal });

  // ---- 挂上、摘下 ----
  const look = () => {
    const ok = root.getAttribute('data-bq-hotok') || '', box = document.querySelector('.recommended-container_floor-aside'), want = !signal.aborted && ok && has('hot') && box;
    if (!want) { bar.remove(); off(); page = ''; return; }
    if (bar.parentElement !== box) { paint(); box.prepend(bar); box2.disconnect(); box2.observe(box, { childList: true }); }
    if (page !== ok) { page = ok; here = 0; load(); }
  };
  const box2 = new MutationObserver(look), sw = new MutationObserver(look); sw.observe(root, { attributes: true, attributeFilter: ['data-bq-hotok', 'data-bq-home'] });
  let t = 0; const changed = (ch, area) => { if (area === 'local' && ch['hot:tick'] && page) t ||= setTimeout(() => { t = 0; load(true); }, last?.left > 0 && !(last.items.length > 1000) ? 6000 : 30e3); if (area === 'local' && ch.conf) setTimeout(fill, 50); }; chrome.storage.onChanged.addListener(changed);
  signal.addEventListener('abort', () => { clearTimeout(t); box2.disconnect(); sw.disconnect(); bar.remove(); try { chrome.storage.onChanged.removeListener(changed); } catch {} }); BQ.i18n.on(paint, signal);
  look(); fill();
})();
