// 设置页：所有开关都在这儿。AI 那块没点「开始用」之前，什么都不发
(() => {
  const { conf: C, llm: M, t: tr } = BQ, L = chrome.storage.local, $ = (id) => document.getElementById(id), own = BQ.i18n.own;
  const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  let c = C.full(), saved = null, use = null; const set = async (g, k, v) => { c = await C.write(L, g, k, v); paint(); };

  const sws = []; const sw = (box, g, k, label) => { const b = el('button', { type: 'button', className: 'row' }, el('span'), el('b')); b.firstChild.dataset.t = label; b.setAttribute('role', 'switch'); b.onclick = () => set(g, k, b.getAttribute('aria-checked') !== 'true'); box.append(b); sws.push([b, g, k]); return b; };
  for (const [k, t] of [['on', '首页只留推荐'], ['live', '藏直播、番剧、课堂'], ['ad', '藏广告'], ['banner', '藏顶上的横幅'], ['zone', '藏分区'], ['hot', '按播放量筛'], ['mix', '推荐里混几个高播放的']]) sw($('home'), 'home', k, t);
  sw($('look'), 'look', 'black', '整站纯黑');
  sw($('heart'), 'heart', 'on', '一键点赞加投币'); const coins = [1, 2].map((n) => { const b = el('button', { type: 'button', className: 'chip', textContent: n }); b.onclick = () => set('heart', 'coin', n); return b; }); $('heart').append(el('div', { className: 'row' }, el('span'), ...coins)); $('heart').lastChild.firstChild.dataset.t = '投几个';
  sw($('sb'), 'sb', 'on', '跳过别人标好的广告'); { const a = (href, textContent) => el('a', { href, textContent, target: '_blank', rel: 'noopener' }), from = el('span'); from.dataset.t = '数据来自'; $('sb').append(el('p', { className: 'src' }, from, ' ', a('https://sponsor.ajay.app/', 'SponsorBlock'), ' · ', a('https://creativecommons.org/licenses/by-nc-sa/4.0/', 'CC BY-NC-SA 4.0'))); }
  if (own) {   // 手势和音量（hand.js），只有自用版有。存在 hand 里，不进 conf
    const box = $('hand'), H = (x) => ({ off: x?.off === true, flip: x?.flip === true, amp: Number.isFinite(x?.amp) ? Math.min(3, Math.max(1, x.amp)) : 1.5, set: +x?.set || 0 }); let h = H(); const put = (o) => L.get('hand').then((r) => L.set({ hand: { ...H(r.hand), ...o } }));
    const t = (e, s) => { e.dataset.t = s; return e; }, row = (label, f) => { const b = el('button', { type: 'button', className: 'row' }, t(el('span'), label), el('b')); b.setAttribute('role', 'switch'); b.onclick = f; box.append(b); return b; };
    const power = row('两指调倍速、亮度、音量', () => put({ off: !h.off })), flip = row('推的方向反过来', () => put({ flip: !h.flip })), amps = [1, 1.5, 2, 3].map((n) => { const b = el('button', { type: 'button', className: 'chip', textContent: n * 100 + '%' }); b.onclick = () => put({ amp: n, set: Date.now() }); return b; }); box.append(el('div', { className: 'row' }, t(el('span'), '视频音量'), ...amps));
    const draw = (x) => { h = H(x); power.setAttribute('aria-checked', !h.off); flip.setAttribute('aria-checked', h.flip); amps.forEach((b, i) => b.setAttribute('aria-pressed', Math.abs([1, 1.5, 2, 3][i] - h.amp) < 0.01)); }; draw(); L.get('hand').then((r) => draw(r.hand)); chrome.storage.onChanged.addListener((c, a) => { if (a === 'local' && c.hand) draw(c.hand.newValue); }); box.hidden = false;
  }
  if (own) {   // 去水印（unmark.js），只有自用版有。存在 unmark 里，不进 conf
    const box = $('unmark'), lab = el('span'), b = el('button', { type: 'button', className: 'row' }, lab, el('b')); lab.dataset.t = '去掉画面上的水印'; b.setAttribute('role', 'switch'); let off = false; b.onclick = () => L.get('unmark').then((r) => L.set({ unmark: { ...r.unmark, off: !off } }));
    const draw = (x) => { off = x?.off === true; b.setAttribute('aria-checked', !off); }; draw(); box.append(b); L.get('unmark').then((r) => draw(r.unmark)); chrome.storage.onChanged.addListener((c, a) => { if (a === 'local' && c.unmark) draw(c.unmark.newValue); }); box.hidden = false;
  }
  const yt = sw($('ai'), 'ai', 'yt', 'YouTube 也读'); $('tell').before(yt);
  const fillSel = (e, xs) => e.append(...xs.map(([value, s, name]) => { const o = el('option', { value, textContent: name || '' }); if (s) o.dataset.t = s; return o; })); fillSel($('by'), [...(own ? [['', '本机 Claude'], ['off', '不用']] : [['', '不用']]), ['openai', '', 'OpenAI'], ['anthropic', '', 'Anthropic'], ['gemini', '', 'Google Gemini'], ['custom', '自填地址']]);
  fillSel($('lang'), [['auto', '自动'], ['zh', '中文'], ['en', '英文']]); $('lang').onchange = () => set('ui', 'lang', $('lang').value);
  // 写死的字都挂在 data-t 上，换语言时一起重写
  const words = () => { document.documentElement.lang = BQ.i18n.lang() === 'en' ? 'en' : 'zh-CN'; document.title = tr('接着看 设置'); for (const e of document.querySelectorAll('[data-t]')) e.textContent = tr(e.dataset.t); }; words(); BQ.i18n.on(() => { words(); paint(); });

  // ---- AI ----
  const MSG = { login: '密钥不对，或者没开通', quota: '额度用完了，或者太频繁被拦下', missing: '没有这个模型，或者地址不对', slow: '等太久没回', lost: '连不上', bad: '回的内容不对，换个模型试试', cap: '今天的次数用完了' }, NOPE = '没给权限，连不上这个地址';
  const local = (ai) => /^http:/.test(M.siteOf(ai)), talk = (r) => (local(c.ai) && r.st === 403 ? tr('Ollama 没放行：OLLAMA_ORIGINS 要加上 chrome-extension://*') : tr(MSG[r.error] || MSG.bad));
  const dirty = new Set(), put = (e, v) => { if (!dirty.has(e) && document.activeElement !== e && e.value !== v) e.value = v; }, draft = () => ({ ...c.ai, by: $('by').value, base: $('base').value.trim(), model: $('model').value.trim() }), on = () => M.ready(c.ai, saved);
  let word = () => '', fine = false; const say = (t, ok = false) => { word = BQ.i18n.redo(t); fine = ok; paint(); };
  const need = (id, t) => { $(id).focus(); say(t); }, kept = () => say(tr('存好了'), true);   // need：少填了哪格，光标就停到哪格
  const paint = () => {
    $('lang').value = ['zh', 'en'].includes(c.ui.lang) ? c.ui.lang : 'auto';
    for (const [b, g, k] of sws) { b.setAttribute('aria-checked', c[g][k]); b.disabled = g === 'home' && k !== 'on' && !c.home.on; } for (const [i, b] of coins.entries()) { b.setAttribute('aria-pressed', c.heart.coin === i + 1); b.disabled = !c.heart.on; }
    const by = c.ai.by === 'claude' || (!own && c.ai.by === 'off') ? '' : c.ai.by, api = !!by && Object.hasOwn(M.WHO, by), live = on(); $('by').value = by; for (const e of document.querySelectorAll('.api')) e.hidden = !api; $('baseRow').hidden = by !== 'custom'; yt.hidden = !api && !(own && !by); if (!api) return;
    put($('base'), c.ai.base); put($('model'), c.ai.model); put($('cap'), String(c.ai.cap)); const d = draft(), name = M.nameOf(d); $('model').placeholder = M.WHO[by].model || tr('比如 deepseek-flash'); $('key').placeholder = M.keyOf(d, saved) ? tr('已存好') : by === 'custom' ? tr('本机的不用填') : '';
    const t = new Date(), today = `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`; $('used').textContent = tr('今天 {n} 次', { n: use?.day === today ? use.n : 0 });
    $('tell').hidden = !name; $('tell').textContent = live ? tr('视频的标题、作者、时长、字幕或简介会发给 {x}', { x: name }) : tr('点「开始用」后，会把视频的标题、作者、时长、字幕或简介发给 {x}', { x: name });
    $('go').textContent = live ? tr('停用') : tr('开始用'); $('go').className = live ? '' : 'main'; $('try').hidden = !live; $('say').textContent = word() || (live && use?.err && (use.err !== 'cap' || (use.day === today && use.n >= c.ai.cap)) && MSG[use.err] && tr(MSG[use.err])) || '';
  };
  let inputAt = 0; const typed = (e) => { inputAt = Date.now(); dirty.add(e.target); }, clean = () => { dirty.clear(); $('key').value = ''; };
  for (const k of ['base', 'model', 'key', 'cap']) $(k).addEventListener('input', (e) => { typed(e); if (k === 'base') paint(); });
  // 自填地址要的那个网站权限。以前要过的，不用了就还回去
  const spot = (ai) => { const b = ai.by === 'custom' && M.siteOf(ai); if (!b) return ''; const u = new URL(b); return `${u.protocol}//${u.hostname}/*`; }, giveBack = async (old) => { const s = spot(old); if (s && s !== spot(c.ai)) await chrome.permissions.remove({ origins: [s] }).catch(() => {}); };
  // 另一个设置页换了一家：这边打了一半的是给原来那家的，清掉。mine：自己这页刚换的，不算
  const who = (ai) => ai.by + ' ' + M.idOf(ai); let mine = '', T = null;
  $('by').onchange = async () => { const v = $('by').value, old = c.ai; T?.abort(); mine = who({ by: v, base: '' }); clean(); $('base').value = $('model').value = ''; word = () => ''; await set('ai', 'ok', ''); await set('ai', 'by', v); await set('ai', 'base', ''); await set('ai', 'model', ''); if (!Object.hasOwn(M.WHO, v) || !v) { saved = null; if (!await M.vault.del()) word = () => tr('密钥没删掉，再选一次「不用」'); await moved(); } await giveBack(old); paint(); };
  const moved = () => L.set({ aikeyAt: Date.now() + Math.random() }), keep = async (x) => { if (!await M.vault.set(x)) { say(tr('密钥没存上，再试一次')); return false; } saved = x; await moved(); return true; };   // 先存好再叫后台来读
  const trial = async () => { T?.abort(); const t = T = new AbortController(); $('try').disabled = true; say(tr('在试…')); let r; try { r = await M.test(c.ai, M.keyOf(c.ai, saved), {}, t.signal); } catch { r = { error: 'lost' }; } if (t !== T) return; $('try').disabled = false; if (t.signal.aborted) return say('');
    if (r.error === 'lost' && spot(c.ai) && !await chrome.permissions.contains({ origins: [spot(c.ai)] }).catch(() => true)) return say(tr(NOPE)); say(r.ok ? tr('通了') : talk(r), !!r.ok); };
  let press = false; $('go').onpointerdown = () => { press = on(); };   // 按下去时写的是什么就做什么：刚改过地址的话，松手前「停用」会变成「开始用」
  $('go').onclick = async (e) => {
    if (e.detail ? press : on()) { T?.abort(); await set('ai', 'ok', ''); return say(tr('停了')); }
    const d = draft(), old = c.ai, id = M.idOf(d), k = $('key').value.trim() || M.keyOf(d, saved); if (!id) return need('base', d.base ? tr('地址要用 https，http 只能是本机') : tr('先填地址')); if (!k && d.by !== 'custom') return need('key', tr('先填密钥')); if (!M.modelOf(d)) return need('model', tr('先填模型'));
    if (d.by === 'custom') { let ok = false; try { ok = await chrome.permissions.request({ origins: [spot(d)] }); } catch {} if (!ok) return say(tr(NOPE)); }
    if (!await keep({ id, k })) return; clean(); mine = who(d); await set('ai', 'base', d.by === 'custom' ? M.siteOf(d) : ''); await set('ai', 'model', d.model); await set('ai', 'ok', id); await giveBack(old); await trial();
  };
  $('try').onclick = trial;
  $('key').onchange = async () => { const k = $('key').value.trim(); if (!k || !on()) return; if (!await keep({ id: M.idOf(c.ai), k })) return; clean(); await trial(); };
  $('model').onchange = async () => { if (!on()) return; dirty.delete($('model')); if (!M.modelOf(draft())) return say(tr('先填模型')); await set('ai', 'model', $('model').value.trim()); kept(); };
  // 停手一会儿就存，不用非得点到别处。地址和密钥不这样：会把打了一半的存进去
  const later = (e, ms, fn) => { let t = 0; const now = (x) => { if (t) { clearTimeout(t); t = 0; fn(x?.type === 'pagehide'); } }; e.addEventListener('input', () => { clearTimeout(t); t = setTimeout(now, ms); }); e.addEventListener('change', () => { clearTimeout(t); t = 0; }); window.addEventListener('pagehide', now); };
  const keepAi = (k, v, bye) => (bye ? L.set({ conf: C.diff({ ...c, ai: { ...c.ai, [k]: v } }) }) : set('ai', k, v));   // 正要关掉这页：来不及先读再写，手上这份直接存
  later($('cap'), 500, (bye) => { const v = $('cap').value.trim(), n = Math.round(+v); if (v && n >= 1 && n <= 5000) keepAi('cap', n, bye).then(() => bye || kept()); }); later($('model'), 2500, (bye) => { if (on() && M.modelOf(draft())) keepAi('model', $('model').value.trim(), bye).then(() => bye || kept()); });
  chrome.runtime.onMessage.addListener((m, _s, reply) => { if (m?.type === 'typing' && ((dirty.size > 0 && Date.now() - inputAt < 6e5) || $('try').disabled)) reply({ typing: true }); });   // 插件要自己更新了，先问问有没有哪页在填：在填的才回话，开着几页也不会被没在填的抢先答了。填一半扔下十分钟的不算
  $('base').onchange = async () => { if (!on()) return; const old = c.ai, b = M.baseOf($('base').value); if (b) dirty.delete($('base')); mine = who({ ...old, base: b }); await set('ai', 'base', b); await giveBack(old); if (!b) say($('base').value.trim() ? tr('地址要用 https，http 只能是本机') : tr('先填地址')); };   // 换了网址就要重新点「开始用」。只存理过的：原样存的话，网址里带的密钥会进 storage
  $('cap').onchange = async () => { const v = $('cap').value.trim(), n = v === '' ? 200 : Math.max(1, Math.min(5000, Math.round(+v))); dirty.delete($('cap')); $('cap').value = n; await set('ai', 'cap', n); v !== '' && n !== +v ? say(tr('只能填 1 到 5000，改成了 {n}', { n }), true) : kept(); };
  chrome.storage.onChanged.addListener((ch, area) => { if (area !== 'local') return; if (ch.conf) { const was = C.full(ch.conf.oldValue).ai; c = C.full(ch.conf.newValue); if (who(was) !== who(c.ai) && who(c.ai) !== mine) { mine = who(c.ai); clean(); T?.abort(); } if (was.ok && !c.ai.ok) T?.abort(); } if (ch.aiuse) { use = ch.aiuse.newValue; if (use?.err && (fine || use.err !== ch.aiuse.oldValue?.err) && !$('try').disabled) word = () => ''; } if (ch.conf || ch.aiuse) paint(); if (ch.aikeyAt) M.vault.get().then((v) => { saved = v; paint(); }); });
  Promise.all([L.get(['conf', 'aiuse']), M.vault.get()]).then(([o, v]) => { c = C.full(o.conf); saved = v; use = o.aiuse; paint(); });
})();
