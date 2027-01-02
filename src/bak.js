// 备份：列表、看过、设置、教过的广告，另存一份在插件自己的 IndexedDB 里。和 storage.local 是两个库，一个坏了另一个多半还在。只在本机，不外发
// 列表一变就记一份最新的；全部的六小时记一次，留最近三天。后台每次醒来看一眼：没了、坏了就从备份补，还在的一条都不动
(() => {
  const node = typeof module !== 'undefined' && module.exports, KEEP = 3, GAP = 216e5, LISTS = ['q', 'yq'], DAY = 'day:';
  // 能再取、再读的不占地方（AI 读过的、关注页取回来的）；只在这一刻有用的也不记
  const SKIP = /^(?:y?ai:|follow:\w+(?::taste)?$|(?:unmark:seen|reopen|aioff|aiuse|aikeyAt|lim|bye|bk|ll:fr)$|hot:)/;
  const ok = (x) => !!x && typeof x.id === 'string', good = (q) => Array.isArray(q) && q.every(ok), dayOf = (t) => { const d = new Date(t); return `${DAY}${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const idb = () => {
    const db = () => new Promise((yes, no) => { const r = indexedDB.open('jzk-bak', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
    const run = async (mode, f) => { const d = await db(); try { return await new Promise((yes, no) => { const t = d.transaction('kv', mode), q = f(t.objectStore('kv')); t.oncomplete = () => yes(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
    return { get: (k) => run('readonly', (s) => s.get(k)), keys: () => run('readonly', (s) => s.getAllKeys()), put: (k, v) => run('readwrite', (s) => s.put(v, k)), del: (k) => run('readwrite', (s) => s.delete(k)) };
  };
  const make = ({ L, C, box = idb(), now = Date.now, delay = (f, ms) => setTimeout(f, ms) }) => {
    let at = 0, lens = null, ready = false, listT = 0, cutT = 0, line = Promise.resolve(); const gone = new Set(), auto = new Set(), one = (f) => (line = line.then(f, f).catch(() => {}));
    const days = async () => (await box.keys()).filter((k) => String(k).startsWith(DAY)).sort().reverse();
    const list = () => one(async () => { const o = await L.get(LISTS); if (LISTS.every((k) => o[k] === undefined || good(o[k]))) await box.put('list', { at: now(), ...o }); });
    // 坏的不记，免得把好的盖掉
    const full = () => one(async () => {
      const data = await C.some(L, (k) => !SKIP.test(k)); if (!LISTS.every((k) => data[k] === undefined || good(data[k]))) return; at = now();
      await box.put(dayOf(at), { at, data }); for (const k of (await days()).slice(KEEP)) await box.del(k);
      await L.set({ bk: { at, ...Object.fromEntries(LISTS.map((k) => [k, data[k] !== undefined])) } });   // bk：什么时候记的、当时有没有这两份列表。它自己没了，就是整个存储丢过
    });
    const due = () => { if (ready && !(now() - at < GAP && now() >= at)) { at = now(); return full(); } };
    // 返回补了几样。什么都没丢时只读一次存储，不碰备份
    const heal = async () => {
      const o = await L.get(['bk', ...LISTS]), b = o.bk; lens = LISTS.map((k) => (good(o[k]) ? C.rest(o[k]).length : 0)); const lost = !b || LISTS.some((k) => (o[k] === undefined ? b[k] : !good(o[k]))); let n = 0;
      if (lost) {
        const [d] = await days(), snap = d && await box.get(d), last = await box.get('list'), have = new Set(await C.names(L)), put = {};
        for (const [k, v] of Object.entries(snap?.data || {})) if (!have.has(k)) put[k] = v;
        for (const k of LISTS) { if (good(o[k])) continue; const v = [last?.[k], snap?.data?.[k]].find(good); if (Array.isArray(o[k])) put[k] = o[k].filter(ok); else if (v) put[k] = v; else if (o[k] !== undefined) put[k] = []; }   // 只是混进了坏的：挑掉就行
        n = Object.keys(put).length; if (n) await L.set(put);
      }
      at = lost ? 0 : b.at; ready = true; delay(due, 6000); return n;
    };
    // 你删掉的「看过」，备份里也跟着删。等 12 秒：撤销还来得及
    const cut = () => one(async () => { const ks = [...gone]; gone.clear(); const back = await L.get(ks), out = ks.filter((k) => !(k in back)); if (!out.length) return; for (const d of await days()) { const s = await box.get(d); let n = 0; for (const k of out) if (s?.data && Object.hasOwn(s.data, k)) { delete s.data[k]; n++; } if (n) await box.put(d, s); } });
    const seen = (ch) => {
      if (ch.q || ch.yq) { clearTimeout(listT); listT = delay(list, 8000); }
      const lostAll = ['bk', ...LISTS].some((k) => ch[k] && ch[k].newValue === undefined);   // 我们从不删这几个：真没了就是出事了，备份不跟
      if (!lostAll) { for (const k in ch) if (ch[k].newValue === undefined && !SKIP.test(k) && !auto.delete(k)) gone.add(k); if (gone.size) { clearTimeout(cutT); cutT = delay(cut, 12000); } } due();
    };
    return { heal, lens: () => lens, seen, full, list, cut, days, get: (k) => box.get(k), auto: (ks) => { for (const k of ks) auto.add(k); } };   // auto：满了自己清的旧记录，不值得为它重写备份
  };
  const api = { make, SKIP }; if (node) module.exports = api; else (globalThis.BQ ||= {}).bak = api;
})();
