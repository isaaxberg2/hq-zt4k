// Shared assistant. Everything a person types stays in this browser (localStorage); nothing is uploaded.
import { JOBS, POWER, EXTRA, persona, setupPrompt, CODE_RULES } from './prompts.js';
import { scene } from './scenes.js';
const me = window.ME, root = document.documentElement;
const K = 'fam:' + me.id + ':';
const mem = {};
const ok = (v, d) => d == null || (v != null && Array.isArray(v) === Array.isArray(d) && typeof v === typeof d) ? v : d;
const get = (k, d) => { try { const v = localStorage.getItem(K + k); return v == null ? (k in mem ? mem[k] : d) : ok(JSON.parse(v), d); } catch { return k in mem ? mem[k] : d; } };
const set = (k, v) => { mem[k] = v; try { localStorage.setItem(K + k, JSON.stringify(v)); } catch { toast('This phone is out of storage for this page'); } };
// Skipped pieces (false or null) are dropped instead of being printed as words.
for (const m of ['append', 'replaceChildren']) { const f = Element.prototype[m]; Element.prototype[m] = function (...k) { return f.apply(this, k.filter(x => x != null && x !== false)); }; }
export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const I = {
  today: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>', plan: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>', help: '<path d="M5 18l-1 3 4-1.6A9 9 0 1 0 5 18z"/><path d="M8.5 10.500h7M8.5 14h4"/>', more: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', star: '<path d="M12 3.500l2.600 5.300 5.900.9-4.300 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800-4.300-4.100 5.900-.9z"/>',
  shot: '<rect x="6" y="2.500" width="12" height="19" rx="3"/><path d="M9.500 12l2 2 3.500-4"/>', reply: '<path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400"/>', eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.5 12 18.5 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 8l8 6 8-6"/>', food: '<path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 7h3v11"/>', cart: '<path d="M3 4h2l2.500 11h10L20 7H6"/><circle cx="9" cy="19.500" r="1.300"/><circle cx="16" cy="19.500" r="1.300"/>', gym: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>', money: '<path d="M12 3v18M16.500 7.500C16 6 14 5.500 12 5.500c-2.500 0-4.500 1-4.500 3.200 0 4.300 9 2.300 9 6.600 0 2.200-2 3.200-4.500 3.200-2.200 0-4.200-.7-4.700-2.500"/>', trip: '<path d="M21 4 3 11l6 2.500L12 20z"/><path d="M9 13.500 21 4"/>', idea: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.500.9 1.200.9 2.100h5.200c0-.9.300-1.600.9-2.100A6 6 0 0 0 12 3z"/>', gift: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M3 7h18v3H3zM12 7v13M12 7C9 7 7 6 7.500 4.300 8.300 2.500 11 3.500 12 7c1-3.500 3.700-4.500 4.500-2.700C17 6 15 7 12 7z"/>', pen: '<path d="M4 20l1-4L16.500 4.500l3 3L8 19z"/>', heart: '<path d="M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.200C20 15 12 20 12 20z"/>', ball: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/>'
};
export const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n] || I.star}</svg>`;
const toastEl = h('div', { id: 'toast', role: 'status' });
let tT; export function toast(m) { const t = toastEl, d = [...document.querySelectorAll('dialog[open]')].pop(); (d || document.body).append(t); t.textContent = m; t.offsetWidth; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 3200); }
export function sheet(title, ...body) {
  const d = h('dialog', { 'aria-label': title }); const close = () => { if (d.contains(toastEl)) document.body.append(toastEl); d.close(); d.remove(); };
  d.append(h('div', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', { class: 'grow' }, title), h('button', { class: 'x', 'aria-label': 'Close', onclick: close }, '×')), ...body));
  d.addEventListener('click', e => { if (e.target === d) close(); }); d.addEventListener('cancel', e => { e.preventDefault(); close(); });
  document.body.append(d); d.showModal(); return close;
}
const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const addDays = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const nice = s => { if (!s) return ''; if (s === today()) return 'Today'; if (s === ymd(addDays(1))) return 'Tomorrow'; return new Date(s + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };
const clock = t => { if (!t) return ''; const [a, b] = t.split(':'); return `${(+a % 12) || 12}:${b} ${+a < 12 ? 'AM' : 'PM'}`; };
const dayNo = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const cfg = () => ({ name: 'Jarvis', call: me.call || me.name, style: 'friendly', voice: me.voice || 'w', mode: 'auto', verse: me.verse !== false, gym: !!me.gym, games: true, ...get('cfg', {}) });
const setCfg = o => { set('cfg', { ...cfg(), ...o }); look(); };
function look() { const m = cfg().mode, hr = new Date().getHours(); root.dataset.mode = m === 'auto' ? (hr < 7 || hr >= 19 ? 'dark' : 'light') : m; document.title = cfg().name; }
let data = { weather: {}, games: {} }, verses = [];

/* ---- Claude hand-off: copy the prompt, then open Claude with it filled in ---- */
async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const a = h('textarea', { style: 'position:fixed;opacity:0' }); a.value = t; (document.querySelector('dialog[open]') || document.body).append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { } a.remove(); return ok; } }
function ask(prompt, { title = 'Ask Claude', tip = '', raw = false, code = false } = {}) {
  const full = raw ? prompt : persona(me, cfg()) + '\n\n' + prompt;
  const url = 'https://claude.ai/new?q=' + encodeURIComponent(full);
  // A real link plus a copy started in the same tap: iPhones block window.open after a wait.
  const go = () => { copy(full).then(ok => toast(ok ? 'Copied. If the box in Claude is empty, paste it.' : 'Opening Claude')); };
  let close; close = sheet(title,
    tip && h('p', {}, tip),
    h('a', { class: 'btn pri full', href: url, target: '_blank', rel: 'noopener', onclick: go }, 'Copy and open Claude'),
    h('p', { class: 'muted small' }, 'Check it, add anything you want, then press send. If the box is empty, paste.'),
    code && h('button', { class: 'btn full', onclick: () => { close(); paste(); } }, 'Paste Claude’s answer here'),
    h('details', {}, h('summary', { style: 'font-weight:600;padding:8px 0;cursor:pointer' }, 'See the prompt'), h('pre', { class: 'prompt', dir: 'auto' }, full)),
    h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: async () => toast(await copy(full) ? 'Copied' : 'Could not copy. Open "See the prompt" and select it.') }, 'Just copy'),
      h('a', { class: 'btn sm', href: `mailto:?subject=${encodeURIComponent(cfg().name + ': ' + title)}&body=${encodeURIComponent(full)}` }, 'Email it to myself')));
}

/* ---- Paste-back codes from Claude ---- */
const time24 = v => { const m = /^\s*(\d{1,2})(?::(\d\d))?\s*([ap])?\.?m?\.?\s*$/i.exec(v || ''); if (!m) return ''; let hr = +m[1]; const a = (m[3] || '').toLowerCase(); if (!m[2] && !a) return ''; if (a === 'p' && hr < 12) hr += 12; if (a === 'a' && hr === 12) hr = 0; return hr < 24 && +(m[2] || 0) < 60 ? pad(hr) + ':' + (m[2] || '00') : ''; };
export function readCode(txt) {
  const s = String(txt).replace(/[\u201c\u201d\u201e]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/\u00a0/g, ' ');
  const a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b <= a) throw new Error('No code found. In Claude, copy the whole box that starts with { and paste it here.');
  let j; try { j = JSON.parse(s.slice(a, b + 1).replace(/,\s*([}\]])/g, '$1')); } catch { throw new Error('That code got cut off. Copy the whole box again, from { to }.'); }
  const str = (v, n = 200) => String(v ?? '').slice(0, n).trim();
  if (Array.isArray(j.todos)) { const l = j.todos.slice(0, 80).filter(Boolean).map(x => typeof x === 'string' ? { t: str(x) } : { t: str(x.t || x.task || x.title), d: /^\d{4}-\d\d-\d\d$/.test(x.d) ? x.d : '', at: time24(x.at) }).filter(x => x.t); if (!l.length) throw new Error('There were no tasks in that code.'); return { kind: 'todos', list: l }; }
  if (j.section) {
    const x = j.section, sec = { id: 'x' + Date.now().toString(36), title: str(x.title, 40) || 'New section', kind: ['week', 'check', 'list', 'goal'].includes(x.kind) ? x.kind : 'list' };
    if (sec.kind === 'week') { sec.days = {}; for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) sec.days[d] = [].concat(x.days?.[d] || []).slice(0, 15).map(v => str(v)).filter(Boolean); if (!Object.values(sec.days).some(v => v.length)) throw new Error('That weekly plan was empty.'); }
    else if (sec.kind === 'goal') { sec.goal = Math.max(1, +x.goal || 100); sec.now = Math.max(0, +x.now || 0); sec.unit = str(x.unit, 12); }
    else { sec.items = [].concat(x.items || []).slice(0, 60).map(v => str(v)).filter(Boolean); if (!sec.items.length) throw new Error('That section had nothing in it.'); }
    return { kind: 'section', sec };
  }
  throw new Error('That is not a code I know. Ask Claude: "give me the code box for my page again."');
}
function paste() {
  const ta = h('textarea', { class: 'inp', placeholder: 'Paste the code box from Claude here', 'aria-label': 'Code from Claude' }), err = h('p', { style: 'color:var(--warn);font-weight:600', role: 'alert' });
  const use = () => { try { const r = readCode(ta.value); if (r.kind === 'todos') { set('todos', [...todos(), ...r.list.map(x => ({ id: Math.random().toString(36).slice(2, 9), ...x }))]); toast(`Added ${r.list.length} to your list`); tab = 'plan'; } else { set('secs', [...get('secs', []), r.sec]); toast(`Added ${r.sec.title}`); tab = 'today'; } close(); draw(); } catch (e) { err.textContent = e.message; } };
  const close = sheet('Paste from Claude', h('p', { class: 'muted' }, 'Copy the code box at the end of Claude’s answer, then paste it here.'),
    navigator.clipboard?.readText && h('button', { class: 'btn full', onclick: async () => { try { ta.value = await navigator.clipboard.readText(); use(); } catch { err.textContent = 'Press and hold in the box below, then tap Paste.'; } } }, 'Paste for me'), ta, err, h('button', { class: 'btn pri full', onclick: use }, 'Add to my page'));
}

/* ---- To-dos ---- */
const todos = () => get('todos', []).filter(x => x && typeof x.t === 'string');
const addTodo = (t, d = '', at = '') => { t = String(t).trim(); if (t) set('todos', [...todos(), { id: Math.random().toString(36).slice(2, 9), t, d, at }]); };
const sortT = (a, b) => (!!a.done - !!b.done) || (a.d || '9999').localeCompare(b.d || '9999') || (a.at || '99').localeCompare(b.at || '99');
function todoRow(x) {
  const up = o => { set('todos', todos().map(y => y.id === x.id ? { ...y, ...o } : y)); draw(); };
  const late = x.d && x.d < today() && !x.done;
  return h('li', { class: 'item' }, h('button', { class: 'tick' + (x.done ? ' on' : ''), 'aria-label': (x.done ? 'Undo ' : 'Finish ') + x.t, onclick: () => up({ done: x.done ? 0 : Date.now() }) }),
    h('span', { class: 'grow' + (x.done ? ' done' : ''), dir: 'auto' }, x.t, (x.d || x.at) && h('small', late ? { style: 'color:var(--warn)' } : {}, [late ? 'From ' + nice(x.d) : nice(x.d), clock(x.at)].filter(Boolean).join(', '))),
    h('button', { class: 'x', 'aria-label': 'Delete ' + x.t, onclick: () => { set('todos', todos().filter(y => y.id !== x.id)); draw(); } }, '×'));
}
function adder() {
  const t = h('input', { class: 'inp grow', placeholder: 'Add something to do', 'aria-label': 'New to-do', enterkeyhint: 'done', style: 'width:auto' });
  const go = e => { e.preventDefault(); if (!t.value.trim()) return t.focus(); addTodo(t.value, today()); draw(); };
  return h('form', { class: 'row', style: 'flex-wrap:nowrap', onsubmit: go }, t, h('button', { class: 'btn pri' }, 'Add'));
}
function addFull() {
  const t = h('input', { class: 'inp' }), d = h('input', { class: 'inp', type: 'date', value: today() }), a = h('input', { class: 'inp', type: 'time' });
  const close = sheet('Add to my plan', h('label', { class: 'f' }, 'What', t), h('label', { class: 'f' }, 'Day', d), h('label', { class: 'f' }, 'Time, if there is one', a), h('button', { class: 'btn pri full', onclick: () => { if (!t.value.trim()) return t.focus(); addTodo(t.value, d.value, a.value); close(); draw(); } }, 'Add'));
}

/* ---- Games ---- */
const games = () => (cfg().games ? me.teams || [] : []).map(k => ({ k, ...(data.games[k] || {}) })).filter(g => g.name).map(g => g.next && +new Date(g.next.at) < Date.now() - 6 * 36e5 ? { ...g, next: null } : g);
const gDay = g => ymd(new Date(g.at));
const gTime = g => g.tbd ? 'time TBA' : new Date(g.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const live = {};
async function liveScores() { // only during a game window, straight from the public scoreboard
  for (const g of games()) { const n = g.next; if (!n || Date.now() < new Date(n.at) || Date.now() > +new Date(n.at) + 5 * 36e5) continue;
    try { const j = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/${g.path}/summary?event=${n.id}`)).json(); const c = j.header.competitions[0]; live[n.id] = c.competitors.slice().reverse().map(x => `${x.team.abbreviation} ${x.score ?? 0}`).join(', ') + ' (' + c.status.type.shortDetail + ')'; } catch { } }
  if (Object.keys(live).length && tab === 'today' && !document.querySelector('dialog[open]')) draw(true);
}
function gamesCard() {
  const gs = games(); if (!gs.length) return;
  return h('section', { class: 'card' }, h('h2', {}, 'Your teams'), h('ul', { class: 'list' }, gs.map(g => h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, g.name),
    g.next ? h('small', {}, live[g.next.id] || `${nice(gDay(g.next))}, ${gTime(g.next)} ${g.next.home ? 'vs' : 'at'} ${g.next.opp}${g.next.tv ? ' on ' + g.next.tv : ''}`) : h('small', {}, 'No game scheduled right now')),
    g.last && h('span', { class: 'small', style: 'text-align:end;flex:none' }, h('b', { style: g.last.tie ? '' : `color:var(--${g.last.won ? 'ok' : 'warn'})` }, `${g.last.tie ? 'Tied' : g.last.won ? 'Won' : 'Lost'} ${g.last.score}`), h('small', {}, 'vs ' + g.last.opp))))));
}

/* ---- Added sections ---- */
const DW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function secCard(s, save, del) {
  const tk = 'ck:' + s.id, st = get(tk, {}), on = st.day === today() ? st.on || [] : [];
  const flip = i => { set(tk, { day: today(), on: on.includes(i) ? on.filter(x => x !== i) : [...on, i] }); draw(true); };
  const chk = (t, i) => h('li', { class: 'item' }, h('button', { class: 'tick' + (on.includes(i) ? ' on' : ''), 'aria-label': 'Check ' + t, onclick: () => flip(i) }), h('span', { class: 'grow' + (on.includes(i) ? ' done' : ''), dir: 'auto' }, t));
  const c = h('section', { class: 'card' }, h('h2', {}, h('span', { dir: 'auto' }, s.title), h('button', { class: 'btn sm', onclick: () => editSec(s, save, del) }, 'Edit')));
  if (s.kind === 'week') { const d = DW[new Date().getDay()], l = s.days[d] || []; c.append(l.length ? h('ul', { class: 'list' }, l.map(chk)) : h('p', { class: 'muted' }, 'Rest day. Nothing planned.')); }
  else if (s.kind === 'goal') { const f = n => (s.unit === '$' ? '$' : '') + n.toLocaleString('en-US', n % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}) + (s.unit && s.unit !== '$' ? ' ' + s.unit : ''); const n = h('input', { class: 'inp grow', type: 'number', inputmode: 'decimal', step: 'any', placeholder: 'Add an amount', 'aria-label': 'Amount', style: 'width:auto' });
    c.append(h('p', {}, h('b', {}, f(s.now)), ` of ${f(s.goal)}`), h('div', { class: 'bar' }, h('i', { style: `width:${Math.min(100, s.now / s.goal * 100)}%` })), h('form', { class: 'row', style: 'flex-wrap:nowrap', onsubmit: e => { e.preventDefault(); if (+n.value) { save({ ...s, now: Math.max(0, Math.round((s.now + +n.value) * 100) / 100) }); draw(true); } } }, n, h('button', { class: 'btn' }, 'Add'))); }
  else c.append(h('ul', { class: 'list' }, s.items.map((t, i) => s.kind === 'check' ? chk(t, i) : h('li', { class: 'item' }, h('span', { class: 'grow', dir: 'auto' }, t)))));
  return c;
}
function editSec(s, save, del) {
  const title = h('input', { class: 'inp', value: s.title }), f = {}, body = [];
  const area = (k, l, v) => { f[k] = h('textarea', { class: 'inp', style: 'min-height:84px' }); f[k].value = v.join('\n'); body.push(h('label', { class: 'f' }, l, f[k])); };
  if (s.kind === 'week') for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) area(d, d, s.days[d] || []);
  else if (s.kind === 'goal') { f.goal = h('input', { class: 'inp', type: 'number', value: s.goal }); f.now = h('input', { class: 'inp', type: 'number', value: s.now }); body.push(h('label', { class: 'f' }, 'Goal', f.goal), h('label', { class: 'f' }, 'Right now', f.now)); }
  else area('items', 'One per line', s.items);
  const lines = e => e.value.split('\n').map(x => x.trim()).filter(Boolean);
  const close = sheet('Edit ' + s.title, h('label', { class: 'f' }, 'Name', title), s.kind === 'week' && h('p', { class: 'muted small' }, 'One thing per line. Leave a day empty to rest.'), body,
    h('button', { class: 'btn pri full', onclick: () => { const n = { ...s, title: title.value.trim() || s.title }; if (s.kind === 'week') { n.days = {}; for (const d in f) n.days[d] = lines(f[d]); } else if (s.kind === 'goal') { n.goal = Math.max(1, +f.goal.value || 1); n.now = +f.now.value || 0; } else n.items = lines(f.items); save(n); close(); draw(); } }, 'Save'),
    h('button', { class: 'btn full', onclick: () => { del(); close(); draw(); } }, 'Remove this section'));
}
const GYM = { id: 'gym', title: 'Today’s workout', kind: 'week', days: me.gym || {} };
const secs = () => { const out = []; if (cfg().gym) out.push(secCard(get('gym', me.gym ? GYM : { ...GYM, days: { Mon: ['Full body, 30 minutes'], Wed: ['Walk, 30 minutes'], Fri: ['Full body, 30 minutes'] } }), s => set('gym', s), () => setCfg({ gym: false }))); for (const s of get('secs', []).filter(x => x && x.kind)) out.push(secCard(s, n => set('secs', get('secs', []).map(x => x.id === s.id ? n : x)), () => set('secs', get('secs', []).filter(x => x.id !== s.id)))); return out; };

/* ---- Read my day out loud: real recorded clips, only when tapped ---- */
let AC, playing = null;
const vkey = r => 'v-' + r.toLowerCase().replace(/ /g, '-').replace(/:/g, '-');
function script() {
  const n = new Date(), hr = n.getHours(), part = hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening', named = cfg().call === (me.call || me.name) && me.id !== 'tata', out = [`hi-${named ? me.id : 'any'}-${part}`, `day-${n.getDay()}`];
  const d = wxDay(); if (d && d.hi >= -10 && d.hi <= 110) out.push(`hi-t${d.hi}`, 'wx-' + d.txt.toLowerCase().replace(/ /g, '-'));
  const c = todos().filter(x => !x.done && (!x.d || x.d <= today())).length; out.push(c > 12 ? 'todo-more' : `todo-${c}`);
  for (const g of games()) if (g.next) { const k = gDay(g.next), diff = Math.round((new Date(k + 'T12:00') - new Date(today() + 'T12:00')) / 864e5); if (diff >= 0 && diff < 7) out.push(`g-${g.k}-${diff === 0 ? 'today' : diff === 1 ? 'tomorrow' : ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(k + 'T12:00').getDay()]}`); }
  const v = verses[dayNo() % (verses.length || 1)]; if (v && (cfg().verse || me.feat === 'bread')) out.push('verse', vkey(v.r));
  out.push('bye-' + cfg().style); return out;
}
const stopSay = () => { if (!playing) return; const l = playing; playing = null; l.forEach(s => { try { s.stop(); } catch { } }); };
export async function say(keys, btn) {
  const was = playing && btn && btn.dataset.on; stopSay(); if (was) return;
  const list = playing = [], label = btn && btn.textContent; if (btn) { btn.dataset.on = 1; btn.textContent = 'Stop'; }
  const reset = () => { if (playing === list) playing = null; if (btn) { btn.textContent = label; delete btn.dataset.on; } };
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); // inside the tap, or iPhones stay silent
    const bufs = (await Promise.all(keys.map(k => fetch(new URL(`lib/voice/${cfg().voice === 'w' ? 'w' : 'g'}/${k}.m4a`, import.meta.url)).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).catch(() => null)))).filter(Boolean);
    if (playing !== list) return reset(); if (!bufs.length) throw 0;
    let at = AC.currentTime + .08; for (const b of bufs) { const s = AC.createBufferSource(); s.buffer = b; s.connect(AC.destination); s.start(at); at += b.duration + .18; list.push(s); }
    list[list.length - 1].onended = reset;
  } catch { reset(); toast('Could not play. Check your internet and that your phone is not on silent.'); }
}

/* ---- Pages ---- */
let tab = 'today', feat = null;
const wx = () => data.weather[cfg().city || me.city];
const greet = () => { const n = new Date().getHours(); return n < 5 ? 'Still up' : n < 12 ? 'Good morning' : n < 17 ? 'Good afternoon' : 'Good evening'; };
function wxDay() { const w = wx(); return w && (w.days.find(d => d.k === today()) || null); }
export function dayFacts() { // what the "plan my day" prompt knows
  const w = wxDay(), t = todos().filter(x => !x.done && (!x.d || x.d <= today())).sort(sortT).slice(0, 15), g = games().filter(g => g.next && gDay(g.next) === today());
  return [`Today is ${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.`, w && `Weather: ${w.txt}, high ${w.hi}, low ${w.lo}, ${w.rain ?? 0}% chance of rain or snow.`, t.length ? 'On my list:\n' + t.map(x => `- ${x.t}${x.at ? ' at ' + clock(x.at) : ''}${x.d && x.d < today() ? ' (left over)' : ''}`).join('\n') : 'My list is empty so far.', g.length && 'Games today: ' + g.map(x => `${x.name} ${x.next.home ? 'vs' : 'at'} ${x.next.opp}, ${gTime(x.next)}`).join('; '), cfg().gym && wo().length && 'Workout planned: ' + wo().join(', '), ...(() => { try { return [].concat(feat?.facts?.(J) || []); } catch { return []; } })()].filter(Boolean).join('\n');
}
const wo = () => get('gym', me.gym ? GYM : { days: {} }).days?.[DW[new Date().getDay()]] || [];
function hero() {
  const now = new Date(), hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
  const t = todos().filter(x => !x.done).sort(sortT), timed = t.find(x => x.d > today() ? false : x.d === today() && x.at >= hm), due = t.find(x => x.d && x.d <= today());
  const g = games().filter(g => g.next && +new Date(g.next.at) > Date.now() - 4 * 36e5).sort((a, b) => a.next.at.localeCompare(b.next.at))[0];
  const planBtn = h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => job('plan') }, 'Plan my day'), h('button', { class: 'btn', onclick: e => say(script(), e.currentTarget) }, 'Read it to me'));
  if (timed) return h('section', { class: 'card hero' }, h('p', {}, 'Next up at ' + clock(timed.at)), h('h2', { dir: 'auto' }, timed.t), planBtn);
  if (due) return h('section', { class: 'card hero' }, h('p', {}, due.d < today() ? 'Left over from ' + nice(due.d) : 'Start with this'), h('h2', { dir: 'auto' }, due.t), planBtn);
  if (g && gDay(g.next) <= ymd(addDays(2))) return h('section', { class: 'card hero' }, h('p', {}, live[g.next.id] || `${nice(gDay(g.next))}, ${gTime(g.next)}${g.next.tv ? ' on ' + g.next.tv : ''}`), h('h2', {}, `${g.name} ${g.next.home ? 'vs' : 'at'} ${g.next.opp}`), planBtn);
  return h('section', { class: 'card hero' }, h('p', {}, 'Nothing on your list yet'), h('h2', {}, 'What do you need to get done today?'), planBtn);
}
const jobs = () => [...JOBS.slice(0, 3), ...(me.jobs || []).map(x => EXTRA[x]), ...JOBS.slice(3)];
const job = id => { const j = jobs().find(x => x.id === id); ask(j.prompt.replace('{{DAY}}', dayFacts()) + (j.code ? '\n\n' + CODE_RULES(today()) : ''), { title: j.t, tip: j.tip, code: j.code }); };
const jobBtn = j => h('button', { class: 'job', onclick: () => job(j.id) }, h('i', { html: icon(j.i) }), h('span', { class: 'grow' }, h('b', {}, j.t), h('span', {}, j.s)));
const verseCard = () => { const v = cfg().verse && verses.length && verses[dayNo() % verses.length]; return v && h('section', { class: 'card' }, h('p', { style: 'font:550 1.16em/1.45 Display' }, v.t), h('p', { class: 'muted small' }, v.r)); };
const PAGES = {
  today() {
    const w = wx(), d = wxDay(), t = todos().filter(x => !x.done && (!x.d || x.d <= today()) || x.done > Date.now() - 432e5).sort(sortT);
    const teaser = h('div'); if (feat?.home) { try { feat.home(teaser, J); } catch (e) { console.error(e); } }
    return [h('header', { class: 'top' }, h('div', {}, h('h1', {}, `${greet()}, ${cfg().call}`), h('p', {}, new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))), d && h('div', { class: 'wx' }, h('b', {}, `${d.hi}°`), h('span', {}, `${d.txt}, low ${d.lo}°`))),
    h('div', { class: 'stack' }, isIOS && !standalone() && h('section', { class: 'card' }, h('p', {}, h('b', {}, 'Put me on your home screen first. '), 'Tap Share, then Add to Home Screen, and use that icon. If you don’t see Share, tap the … button first. Your lists are kept there.')), hero(), h('div', { class: 'cols' },
      h('div', { class: 'stack' }, h('section', { class: 'card' }, h('h2', {}, 'To do'), t.length ? h('ul', { class: 'list' }, t.map(todoRow)) : null, adder()), secs(), teaser.childNodes.length ? teaser : null),
      h('div', { class: 'stack' }, h('section', { class: 'card' }, h('h2', {}, `Ask ${cfg().name}`), jobs().slice(0, 3).map(jobBtn), h('button', { class: 'btn', onclick: () => go('help') }, 'Everything I can help with')), gamesCard(), verseCard())))];
  },
  plan() {
    const t = todos().sort(sortT), w = wx();
    return [h('header', { class: 'top' }, h('h1', {}, 'Your week'), h('button', { class: 'btn pri', onclick: addFull }, 'Add')), h('div', { class: 'stack' },
      h('section', { class: 'card' }, h('div', { class: 'week' }, [0, 1, 2, 3, 4, 5, 6].map(i => { const d = addDays(i), k = ymd(d), ww = w?.days.find(x => x.k === k); const ev = [...t.filter(x => !x.done && x.d === k).map(x => (x.at ? clock(x.at) + ' ' : '') + x.t), ...games().filter(g => g.next && gDay(g.next) === k).map(g => `${g.name}, ${gTime(g.next)}`)];
        return h('div', { class: 'day' + (i ? '' : ' t') }, h('h3', {}, i ? d.toLocaleDateString('en-US', { weekday: 'short' }) + ' ' + d.getDate() : 'Today'), ww && h('span', { class: 'muted small' }, `${ww.hi}° ${ww.txt}`), ev.length ? ev.map(e => h('div', { dir: 'auto' }, e)) : h('span', { class: 'muted' }, 'Open')); }))),
      h('section', { class: 'card' }, h('h2', {}, 'Everything on your list'), t.length ? h('ul', { class: 'list' }, t.map(todoRow)) : h('p', { class: 'muted' }, 'Add something above, or let Claude pull it out of a screenshot.'), t.some(x => x.done) && h('button', { class: 'btn sm', onclick: () => { set('todos', todos().filter(x => !x.done)); draw(); } }, 'Clear finished')),
      jobBtn(jobs().find(x => x.id === 'shot')), jobBtn(jobs().find(x => x.id === 'week')))];
  },
  star() { const box = h('div', { class: 'stack' }); setTimeout(() => { try { feat.mount(box, J); } catch (e) { console.error(e); box.append(h('section', { class: 'card' }, 'This part did not load. Close the page and open it again.')); } }); return [h('header', { class: 'top' }, h('h1', {}, feat.title)), box]; },
  help() {
    return [h('header', { class: 'top' }, h('div', {}, h('h1', {}, 'How can I help?'), h('p', {}, 'Tap one. It opens your free Claude with the words ready.'))), h('div', { class: 'stack' },
      !get('setup') && h('section', { class: 'card hero' }, h('h2', {}, 'First time? Set up in 3 minutes'), h('div', {}, h('button', { class: 'btn', onclick: setup }, 'Set me up'))),
      h('div', { class: 'jobs' }, jobs().map(jobBtn)),
      h('section', { class: 'card' }, h('h2', {}, 'Power-ups'), h('p', { class: 'muted' }, 'Claude asks a few questions, then gives you a code. Paste it here and a new section shows up on your Today page.'), h('div', { class: 'jobs' }, POWER.map(p => h('button', { class: 'job', onclick: () => ask(p.prompt + '\n\n' + CODE_RULES(today()), { title: p.t, code: true, tip: 'Answer Claude’s questions. When it gives you the code box, copy it and come back here.' }) }, h('i', { html: icon(p.i) }), h('span', { class: 'grow' }, h('b', {}, p.t), h('span', {}, p.s))))), h('button', { class: 'btn pri full', onclick: paste }, 'Paste from Claude')),
      h('section', { class: 'card' }, h('h2', {}, 'Want to talk out loud?'), h('p', { class: 'muted' }, 'Claude has a free voice mode, and it works best in the phone app. Open Claude, start a new chat, tap the sound wave button and just talk. It talks back.')),
      h('section', { class: 'card' }, h('h2', {}, 'Every day'), h('p', { class: 'muted' }, 'Weather and scores on this page update by themselves. For Claude, set a daily reminder: it pops up, you tap it, then tap Plan my day.'), h('button', { class: 'btn full', onclick: remind }, 'Set my daily reminder')),
      get('setup') && h('button', { class: 'btn', onclick: setup }, 'See the setup steps again'))];
  },
  more() {
    const c = cfg(), chips = (k, o) => h('div', { class: 'row' }, o.map(([v, l]) => h('button', { class: 'chip' + (c[k] === v ? ' on' : ''), 'aria-pressed': String(c[k] === v), onclick: () => { setCfg({ [k]: v }); draw(true); } }, l)));
    const txt = (k, l) => { const i = h('input', { class: 'inp', value: c[k], maxlength: 24, onchange: () => { setCfg({ [k]: i.value.trim() || (k === 'name' ? 'Jarvis' : me.call || me.name) }); toast('Saved'); } }); return h('label', { class: 'f' }, l, i); };
    return [h('header', { class: 'top' }, h('h1', {}, 'Settings')), h('div', { class: 'stack' },
      h('section', { class: 'card' }, txt('name', 'My assistant’s name'), txt('call', 'What it calls me'), h('h3', {}, 'How it talks'), chips('style', STYLES), h('h3', {}, 'Voice for “Read it to me”'), h('div', { class: 'row' }, [['w', 'Woman'], ['g', 'Man, British']].map(([v, l]) => h('button', { class: 'chip' + (c.voice === v ? ' on' : ''), 'aria-pressed': String(c.voice === v), onclick: () => { setCfg({ voice: v }); draw(true); say(['hi-any-morning', 'bye-friendly']); } }, l))), h('h3', {}, 'Colors'), chips('mode', [['auto', 'Bright by day, dark at night'], ['light', 'Bright'], ['dark', 'Dark']])),
      h('section', { class: 'card' }, h('h2', {}, 'Show on my Today page'), [['verse', 'Daily Bible verse'], ['games', 'My teams'], ['gym', 'Workout']].filter(x => x[0] !== 'games' || me.teams?.length).map(([k, l]) => h('div', { class: 'row between' }, l, h('button', { class: 'chip' + (c[k] ? ' on' : ''), role: 'switch', 'aria-checked': String(!!c[k]), 'aria-label': l, onclick: () => { setCfg({ [k]: !c[k] }); draw(true); } }, c[k] ? 'On' : 'Off')))),
      h('section', { class: 'card' }, h('h2', {}, 'Your stuff stays on this device'), h('p', { class: 'muted' }, 'Lists and settings are saved only in this browser. It doesn’t sync, so your phone and computer each keep their own. To move it, or to be safe, copy a backup and restore it on the other one.'), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: backup }, 'Copy a backup'), h('button', { class: 'btn', onclick: restore }, 'Restore'))),
      h('button', { class: 'btn', onclick: () => { gift(true); } }, 'Read my note again'), me.nuts && h('button', { style: 'border:0;background:none;font-size:30px;align-self:center;min-height:48px;cursor:pointer', 'aria-label': 'A bowl of nuts', onclick: () => toast('For the record: he only touched the nuts.') }, '🥜'))];
  }
};
const STYLES = [['friendly', 'Friendly, light jokes'], ['butler', 'Movie butler'], ['plain', 'Just the facts'], ['coach', 'Hype coach']];
const BIGKEYS = /^(photos|clips)/; // features keep large files out of localStorage
async function backup() { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(K) && !BIGKEYS.test(k.slice(K.length))) o[k.slice(K.length)] = JSON.parse(localStorage.getItem(k)); } } catch { } toast(await copy('JARVISBACKUP' + JSON.stringify(o)) ? 'Copied. Paste it into your Notes app.' : 'Could not copy on this phone'); }
function restore() { const ta = h('textarea', { class: 'inp', placeholder: 'Paste your backup here' }); const close = sheet('Restore a backup', ta, h('button', { class: 'btn pri full', onclick: () => { try { const s = ta.value.trim(); if (!s.startsWith('JARVISBACKUP')) throw 0; for (const [k, v] of Object.entries(JSON.parse(s.slice(12)))) set(k, v); close(); look(); draw(); toast('Restored'); } catch { toast('That is not a full backup. Copy all of it and try again.'); } } }, 'Restore')); }
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isPC = !isIOS && !/Android|Mobi/i.test(navigator.userAgent);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const here = () => location.origin + location.pathname;
function remind() {
  const go = hr => { const d = ymd(new Date()).replace(/-/g, ''), p = pad(hr) + '0000', q = pad(hr) + '1000'; const g = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Open ' + cfg().name + ', plan my day')}&details=${encodeURIComponent('Tap here: ' + here())}&dates=${d}T${p}/${d}T${q}&recur=RRULE:FREQ%3DDAILY&ctz=${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
    box.replaceChildren(h('a', { class: 'btn pri full', href: `reminder-${hr}.ics` }, isIOS ? 'Add to iPhone Calendar' : isPC ? 'Add to my computer’s calendar' : 'Add to my phone’s calendar'), h('a', { class: 'btn full', href: g, target: '_blank', rel: 'noopener' }, 'Add to Google Calendar'), h('p', { class: 'muted small' }, 'Save it with the repeat set to every day. Your calendar has to be allowed to send notifications.')); };
  const box = h('div', { class: 'stack' }); sheet('Daily reminder', h('p', {}, 'What time should it pop up?'), h('div', { class: 'row' }, [6, 7, 8, 9, 20].map(x => h('button', { class: 'chip', onclick: e => { e.target.parentNode.querySelectorAll('.chip').forEach(y => y.classList.toggle('on', y === e.target)); go(x); } }, clock(pad(x) + ':00')))), box);
}
function setup() {
  let close; close = sheet('Set up in 3 minutes', h('ol', { class: 'steps' },
    h('li', {}, h('div', { class: 'stack' }, h('span', {}, h('b', {}, isPC ? 'Keep this page handy. ' : 'Put this page on your home screen. '), isPC ? 'On a computer, bookmark it (Ctrl+D, or Command+D on a Mac). In Chrome or Edge you can also click the install icon in the address bar.' : isIOS ? 'In Safari, tap the Share button, then “Add to Home Screen”. If you don’t see Share, tap the … button first. Open it from there from now on.' : 'In Chrome, tap the ⋮ menu, then “Add to Home screen”.'))),
    h('li', {}, h('div', { class: 'stack' }, h('span', {}, h('b', {}, 'Get free Claude. '), 'Make a free account with your email. You don’t need to pay for anything.'), h('a', { class: 'btn', href: 'https://claude.ai/login', target: '_blank', rel: 'noopener' }, 'Open Claude'))),
    h('li', {}, h('div', { class: 'stack' }, h('span', {}, h('b', {}, 'Teach it about you. '), 'It asks a few quick questions so it can help you better.'), h('button', { class: 'btn', onclick: () => ask(setupPrompt(me, cfg()), { title: 'Teach it about me', raw: true, tip: 'Send this, then answer its questions.' }) }, 'Send the first message'))),
    h('li', {}, h('div', { class: 'stack' }, h('span', {}, h('b', {}, 'If you want: connect email and calendar. '), 'In Claude, open Connectors in the menu or Settings, pick Gmail or Google Calendar, and sign in. Claude can only see what you connect, and you can turn it off anytime.'), h('a', { class: 'btn', href: 'https://claude.ai/customize/connectors', target: '_blank', rel: 'noopener' }, 'Open Connectors')))),
    h('p', { class: 'muted small' }, 'Free Claude has a message limit. If you hit it, it tells you when you can go again.'),
    h('button', { class: 'btn pri full', onclick: () => { set('setup', 1); close(); draw(); } }, 'Done'));
}
function gift(again) {
  const box = h('div', { class: 'gift' }), inn = h('div', { class: 'in' }); box.append(inn); document.body.append(box); document.body.style.overflow = 'hidden';
  const end = () => { set('opened', 1); box.remove(); document.body.style.overflow = ''; look(); draw(); };
  const note = () => inn.replaceChildren(h('div', { class: 'note', dir: 'auto' }, me.note), h('button', { class: 'btn pri full', onclick: again ? end : home }, again ? 'Close' : 'See my gift'));
  const home = () => { if (standalone() || isPC) return pick(); inn.replaceChildren(...[h('h1', {}, 'First, keep it handy'), h('section', { class: 'card' }, isIOS ? h('ol', { class: 'steps' }, h('li', {}, h('span', {}, 'Tap the ', h('b', {}, 'Share'), ' button in Safari. It’s the square with an arrow pointing up. If you don’t see Share, tap the … button first.')), h('li', {}, h('span', {}, 'Scroll and tap ', h('b', {}, 'Add to Home Screen'), ', then Add.')), h('li', {}, h('span', {}, 'Open it from the new icon and finish there.'))) : h('ol', { class: 'steps' }, h('li', {}, h('span', {}, 'Tap the ', h('b', {}, '⋮'), ' menu in Chrome.')), h('li', {}, h('span', {}, 'Tap ', h('b', {}, 'Add to Home screen'), ', then Install or Add.'))), h('p', { class: 'muted small' }, 'Now your assistant is one tap away, like an app.')), isIOS ? h('button', { class: 'btn full', onclick: pick }, 'Just look around here') : h('button', { class: 'btn pri full', onclick: pick }, 'Next'), isIOS && h('p', { class: 'small', style: 'text-align:center' }, 'What you type here won’t carry over to the home screen version.')].filter(Boolean)); };
  const pick = () => { const n = h('input', { class: 'inp', value: cfg().name, maxlength: 24 }); let s = cfg().style; const row = h('div', { class: 'row' }, STYLES.map(([v, l]) => h('button', { class: 'chip' + (s === v ? ' on' : ''), onclick: e => { s = v; row.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === e.target)); } }, l)));
    inn.replaceChildren(h('h1', {}, `Make it yours, ${cfg().call}`), h('section', { class: 'card' }, h('label', { class: 'f' }, 'Name your assistant', n), h('h3', {}, 'How should it talk to you?'), row), h('button', { class: 'btn pri full', onclick: () => { setCfg({ name: n.value.trim() || 'Jarvis', style: s }); end(); } }, 'Start')); };
  if (again) return note();
  const b = h('button', { class: 'box', 'aria-label': 'Open your gift', onclick: () => { b.classList.add('open'); setTimeout(note, 750); }, html: `<svg viewBox="0 0 200 210"><g><rect x="22" y="88" width="156" height="112" rx="10" fill="var(--acc)"/><rect x="88" y="88" width="24" height="112" fill="var(--acc2)"/></g><g class="lid"><rect x="12" y="62" width="176" height="34" rx="9" fill="var(--acc)"/><rect x="12" y="88" width="176" height="8" fill="rgba(0,0,0,.14)"/><rect x="88" y="62" width="24" height="34" fill="var(--acc2)"/><path d="M100 62C70 62 44 50 52 30c8-18 38-8 48 32zM100 62c30 0 56-12 48-32-8-18-38-8-48 32z" fill="var(--acc2)"/></g></svg>` });
  inn.replaceChildren(h('h1', { style: 'text-align:center' }, `Merry Christmas, ${me.name}`), b, h('p', { style: 'text-align:center;font-weight:600' }, 'Tap to open'));
}
const go = t => { tab = t; draw(); };
function draw(stay) {
  if (me.layout === 'full' && feat) { document.querySelector('nav')?.remove(); return feat.full(document.querySelector('main'), J); }
  const m = document.querySelector('main'), y = scrollY; m.replaceChildren(...PAGES[tab]().flat().filter(Boolean)); scrollTo(0, stay ? y : (draw.t === tab ? y : 0)); draw.t = tab;
  document.querySelector('nav').replaceChildren(...[['today', 'Today', 'today'], ['plan', 'Plan', 'plan'], feat?.mount && ['star', feat.short, feat.icon || 'star'], ['help', 'Ask', 'help'], ['more', 'Settings', 'more']].filter(Boolean).map(([k, l, i]) => h('button', { class: tab === k ? 'on' : '', 'aria-current': tab === k ? 'page' : null, onclick: () => go(k) }, h('span', { html: icon(i), style: 'display:grid' }), l)));
}
export const J = { me, get, set, h, icon, toast, sheet, ask, copy, say, hush: stopSay, vkey, today, ymd, nice, clock, addTodo, dayNo, cfg, paste, get data() { return data; }, get verses() { return verses; }, redraw: () => draw(true), go, base: new URL('.', import.meta.url).href };
(async () => {
  document.body.prepend(h('div', { class: 'sky', html: scene(me.scene) })); document.body.append(h('main'), h('nav', { 'aria-label': 'Main' }), toastEl);
  look();
  const load = (u, d) => fetch(new URL(u, import.meta.url)).then(r => r.ok ? r.json() : d).catch(() => d);
  const [f, dd, vv] = await Promise.all([me.feat ? import(`./feat/${me.feat}.js`).then(m => m.default).catch(e => (console.error(e), null)) : null, load('data/daily.json?h=' + Math.floor(Date.now() / 18e5), data), load('data/verses.json', [])]);
  feat = f; data = dd; verses = vv;
  draw();
  if (!get('opened')) gift();
  liveScores(); let day = today();
  document.addEventListener('visibilitychange', async () => { if (document.hidden) return; look(); data = await load('data/daily.json?h=' + Math.floor(Date.now() / 18e5), data); if (me.layout !== 'full' && tab !== 'star' && !document.querySelector('dialog[open]') && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) { day = today(); draw(true); } liveScores(); });
})();
