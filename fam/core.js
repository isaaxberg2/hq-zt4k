// Shared assistant. Everything a person types stays in this browser (localStorage); nothing is uploaded.
import { JOBS, POWER, EXTRA, persona, setupPrompt, CODE_RULES } from './prompts.js';
import { scene } from './scenes.js';
const me = window.ME, root = document.documentElement;
const K = 'fam:' + me.id + ':';
const mem = {};
const ok = (v, d) => d == null || (v != null && Array.isArray(v) === Array.isArray(d) && typeof v === typeof d) ? v : d;
const failed = new Set(); // saves that did not fit on the phone: keep showing them until the page closes
const get = (k, d) => { try { if (failed.has(k)) return ok(mem[k], d); const v = localStorage.getItem(K + k); return v == null ? (k in mem ? mem[k] : d) : ok(JSON.parse(v), d); } catch { return k in mem ? mem[k] : d; } };
/* Undo: every save made right after a tap is remembered, up to 20 steps. Saves made while drawing, or marked quiet, are not. */
const steps = [], redos = []; let hush = 0, lastTap = -1e5; for (const t of ['pointerdown', 'keydown', 'input', 'change', 'paste']) addEventListener(t, () => { lastTap = performance.now(); }, true);
const raw = k => { try { if (failed.has(k)) return JSON.stringify(mem[k]); const v = localStorage.getItem(K + k); return v == null && k in mem ? JSON.stringify(mem[k]) : v; } catch { return k in mem ? JSON.stringify(mem[k]) : null; } };
const quiet = f => { hush++; try { return f(); } finally { hush--; } };
function remember(k, v) {
  const now = performance.now(); if (hush || now - lastTap > 2500 || k === 'opened' || k === 'setup' || k === 'guided') return;
  const was = raw(k); if (was === JSON.stringify(v)) return;
  if (redos.length) { redos.length = 0; if (toastEl.dataset.redo) toastEl.classList.remove('on'); }
  let s = steps[steps.length - 1]; if (!s || now - s.t > 90) { s = { t: now, was: {}, tab, add: curAdd }; steps.push(s); if (steps.length > 20) steps.shift(); }
  if (!(k in s.was)) s.was[k] = was; paintUndo();
}
const putBack = was => quiet(() => { const now = {}; for (const [k, v] of Object.entries(was)) { now[k] = raw(k); if (v == null) { delete mem[k]; try { localStorage.removeItem(K + k); } catch { } } else set(k, JSON.parse(v)); } return now; });
function hop(from, to, msg) {
  const s = from.pop(); if (!s) return; to.push({ was: putBack(s.was), t: 0, tab: s.tab, add: s.add }); if (me.layout !== 'full') { tab = s.tab; curAdd = s.add; if (tab !== 'today') arm(); } look(); draw(true); paintUndo();
  toast(msg, redos.length ? () => hop(redos, steps, 'Put back') : null, 'Redo'); if (redos.length) toastEl.dataset.redo = 1;
}
const undo = () => steps.length ? hop(steps, redos, 'Undone') : toast('Nothing to undo yet');
// the same page open twice: forget steps the other one has changed since
addEventListener('storage', e => { if (!e.key?.startsWith(K)) return; const k = e.key.slice(K.length); delete mem[k]; for (const l of [steps, redos]) for (let i = l.length - 1; i >= 0; i--) if (k in l[i].was) { l.splice(0, i + 1); break; } paintUndo(); });
function paintUndo() { const b = document.getElementById('undo'); if (b) b.disabled = !steps.length; document.dispatchEvent(new Event('undochange')); }
const set = (k, v) => { remember(k, v); mem[k] = v; try { localStorage.setItem(K + k, JSON.stringify(v)); failed.delete(k); } catch { failed.add(k); setTimeout(() => toast('This phone is full, so that was not saved for good. Delete a few things or free up space, then try again.')); } };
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
let tT; export function toast(m, undo, label = 'Undo') {
  const t = toastEl, d = [...document.querySelectorAll('dialog[open]')].pop(); (d || document.body).append(t); t.textContent = m; delete t.dataset.redo; t.classList.toggle('act', !!undo);
  if (undo) t.append(h('button', { onclick: () => { t.classList.remove('on'); undo(); } }, label));
  t.offsetWidth; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), undo ? 6000 : 3200);
}
// The page can rebuild itself between the two taps of a double tap. Drop the second one if it lands in the same spot, so it can't hit whatever moved there.
let drawnAt = -1e4, tapAt = [0, 0]; const opens = new Set(), drafts = {}; const settled = () => { drawnAt = performance.now(); };
document.addEventListener('click', e => { if (!e.detail) return; const near = Math.hypot(e.clientX - tapAt[0], e.clientY - tapAt[1]) < 44; tapAt = [e.clientX, e.clientY]; if (near && performance.now() - drawnAt < 400 && !e.target.closest?.('[data-rapid]')) { e.stopPropagation(); e.preventDefault(); } }, true);
const typing = () => { const a = document.activeElement; return /INPUT|TEXTAREA|SELECT/.test(a?.tagName || '') && !!a.value; }, busy = () => typing() || !!document.querySelector('dialog[open],.gift');
export function sheet(title, ...body) {
  const d = h('dialog', { 'aria-label': title }); const close = () => { if (d.contains(toastEl)) document.body.append(toastEl); d.close(); d.remove(); settled(); }; let down = null;
  d.append(h('div', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', { class: 'grow' }, title), h('button', { class: 'x', 'aria-label': 'Close', onclick: close }, '×')), ...body));
  d.addEventListener('pointerdown', e => { down = e.target; }); d.addEventListener('click', e => { if (e.target === d && down === d) close(); }); d.addEventListener('cancel', e => { e.preventDefault(); close(); });
  document.body.append(d); d.showModal(); arm(); return close;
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
let data = { weather: {}, games: {} }, verses = [], tab = 'today', feat = null, curAdd = null;
/* Photos live in this browser's own database, never online */
const photos = (() => { let db; const open = () => db ||= new Promise((ok, no) => { const q = indexedDB.open('fam-photos-' + me.id, 1); q.onupgradeneeded = () => q.result.createObjectStore('p'); q.onsuccess = () => ok(q.result); q.onerror = () => { db = null; no(q.error); }; });
  const run = (mode, f) => open().then(d => new Promise((ok, no) => { const t = d.transaction('p', mode), q = f(t.objectStore('p')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }));
  // stored as bytes: older iPhones can lose Blobs kept in the database
  return { put: async (k, b) => { const buf = await b.arrayBuffer(); return run('readwrite', s => s.put({ buf, type: b.type }, k)); }, get: async k => { const v = await run('readonly', s => s.get(k)); return v && new Blob([v.buf], { type: v.type }); }, del: k => run('readwrite', s => s.delete(k)) }; })();
async function shrink(file, max = 900) {
  const u = URL.createObjectURL(file); try { const im = new Image(); im.src = u; await im.decode().catch(() => { throw new Error('That picture could not be opened. Try another one, or take a screenshot of it.'); });
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = h('canvas', { width: Math.max(1, Math.round(im.naturalWidth * k)), height: Math.max(1, Math.round(im.naturalHeight * k)) }); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('That picture could not be saved.')), 'image/jpeg', .82)); } finally { URL.revokeObjectURL(u); }
}
/* Add-ons: small extras anyone can switch on */
const ADD = [['food', 'Food', 'Meals and calories, from a photo or a quick search', 'food'], ['lifts', 'Workout log', 'Sets, reps, records and a rest timer', 'gym'], ['habits', 'Water, sleep and habits', 'Small daily things, no pressure', 'heart'], ['bills', 'Bills and budget', 'What’s due and what’s left', 'money'], ['notes', 'Notes and lists', 'Quick notes, lists and photos of paper', 'pen'], ['dates', 'Birthdays and countdowns', 'Never miss one, with gift ideas', 'gift']].filter(a => !(a[0] === 'lifts' && me.feat === 'train'));
const mods = {}, addOn = () => (get('cfg', {}).addons || []).filter(id => ADD.some(a => a[0] === id)), isOn = id => addOn().includes(id);
const loadAdd = async id => mods[id] ||= (await import(`./addons/${id}.js`)).default;
const live1 = () => addOn().map(id => mods[id]).filter(Boolean);
async function turn(id, on) { try { if (on) await loadAdd(id); } catch { return toast('That add-on did not load. Check your internet and try again.'); } lastTap = performance.now(); setCfg({ addons: on ? [...new Set([...addOn(), id])] : addOn().filter(x => x !== id) }); draw(true); const t = ADD.find(a => a[0] === id)[1]; toast(on ? `${t} is on your Today page` : `${t} is off. What you saved is kept.`); }
const openAdd = async id => { try { await loadAdd(id); } catch { return toast('That add-on did not load. Check your internet and try again.'); } stopSay(); arm(); curAdd = id; tab = 'add'; draw(); };
const addRows = () => ADD.map(([id, t, d, i]) => h('div', { class: 'job', style: 'cursor:default' }, h('i', { html: icon(i) }), h('span', { class: 'grow' }, h('b', {}, t), h('span', {}, d), isOn(id) && h('button', { class: 'btn sm', style: 'margin-top:8px', onclick: () => openAdd(id) }, 'Open')), h('button', { class: 'chip' + (isOn(id) ? ' on' : ''), role: 'switch', 'aria-checked': String(isOn(id)), 'aria-label': t, onclick: () => turn(id, !isOn(id)) }, isOn(id) ? 'On' : 'Add')));

/* ---- "What is this?" : a small button beside every heading, and a guide for each page ---- */
const TABS = { today: ['Today', 'Your day in one look: what’s next, your to-dos, your teams and the weather.'], plan: ['Plan', 'Your next 7 days and everything on your list. Tap Add to put something on a day.'], help: ['Ask', 'Everything your assistant can do. Tap a job and it opens Claude with the words ready.'], more: ['Settings', 'Change names, colors, the voice and what shows on your Today page. Backups are here too.'] };
const INFO = { 'To do': 'Your list for today. Type and tap Add. Tap the circle when it’s done, or × to delete it.', 'Your teams': 'Last result and next game for your teams. It updates by itself.', 'Everything on your list': 'Every to-do, with a day or without. Tap the circle when it’s done.', 'Your next 7 days': 'What’s on each day, with the weather. Slide it sideways to see more.', 'Power-ups': 'Claude asks you a few questions, builds something for you and gives you a code. Paste it here and it shows up on your Today page.', 'Add-ons': 'Extra tools for your page. Tap Add to turn one on. Turning it off keeps what you saved.', 'Want to talk out loud?': 'How to talk with Claude instead of typing.', 'Every day': 'A calendar reminder that pops up daily and brings you back here.', 'Your assistant': 'Its name, what it calls you, how it talks, its voice and the colors.', 'Show on my Today page': 'Turn parts of your Today page on or off.', 'Your stuff stays on this device': 'Copy a backup and keep it in your notes. Restore puts it back, here or on another phone.', 'Today’s workout': 'Your plan for today. Tap a circle when you finish one. Edit changes any day of the week.', 'Verse of the day': 'A new Bible verse every day. You can turn it off in Settings.' };
const look2 = (x, t) => { try { return typeof x === 'function' ? x(t) : x?.[t]; } catch { } };
function about(t) { if (INFO[t]) return INFO[t]; if (t === get('gym', {}).title) return INFO['Today’s workout']; if (t === `Ask ${cfg().name}`) return 'The three jobs people use most. Tap one, add anything you want, and send it to Claude.'; const s = get('secs', []).find(x => x?.title === t); if (s) return s.kind === 'list' ? 'A list you added. Edit changes or removes it.' : s.kind === 'goal' ? 'A goal you’re working toward. Type an amount and tap Add. Edit changes the goal.' : 'A section you added. Tap circles to check things off. Edit changes or removes it.'; for (const m of [tab === 'add' && mods[curAdd], feat, ...live1(), ...Object.values(mods)]) { const v = m && look2(m.info, t); if (v) return v; } }
const title = e => { const c = e.cloneNode(true); c.querySelectorAll('button,a').forEach(x => x.remove()); return c.textContent.trim(); };
function decorate() { for (const e of document.querySelectorAll('main .card>h2')) { if (e.querySelector('.i') || e.closest('.hero')) continue; const t = title(e), d = about(t); if (!d) continue; const b = h('button', { class: 'i', type: 'button', 'aria-label': 'What is ' + t + '?', onclick: ev => { ev.stopPropagation(); ev.preventDefault(); sheet(t, h('p', {}, d)); } }, 'i'); const f = e.firstChild; if (f) f.after(b); else e.append(b); } }
function guide() {
  set('guided', 1); const here = [...document.querySelectorAll('main .card>h2')].filter(e => !e.closest('.hero')).map(title).filter((t, i, a) => a.indexOf(t) === i && about(t)), row = (t, d) => h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, t), h('small', {}, d)));
  const p = tab === 'star' ? [feat.title, feat.about || ''] : tab === 'add' ? [mods[curAdd]?.title || '', ADD.find(a => a[0] === curAdd)?.[2] || ''] : TABS[tab];
  sheet('What’s on this page', h('p', {}, h('b', {}, p[0] + '. '), p[1]), here.length > 0 && h('ul', { class: 'list' }, here.map(t => row(t.replace(/(\D)\d+ of \d+$/, '$1'), about(t)))), h('h3', { style: 'margin-top:8px' }, 'Where everything is'), h('ul', { class: 'list' }, Object.values(TABS).slice(0, 2).map(x => row(...x)), feat?.mount && row(feat.short, feat.about || feat.title), Object.values(TABS).slice(2).map(x => row(...x)), row('Undo', 'At the top right. Takes back your last change. Tap it again to go further, up to 20 steps.'), row('The small i', 'Beside each heading. Tap it to see what that part does.')));
}
let barEl; function bar() { if (me.layout === 'full') return; if (!barEl) { barEl = h('div', { class: 'topbar' }, h('b', { class: 'grow' }), h('button', { class: 'btn sm', onclick: guide }, 'What’s here?'), h('button', { class: 'btn sm', id: 'undo', html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 5 9l4 4M5 9h9a5 5 0 0 1 0 10h-3"/></svg>Undo', onclick: undo })); document.body.append(barEl); document.body.classList.add('hasbar'); new MutationObserver(decorate).observe(document.querySelector('main'), { childList: true, subtree: true }); } barEl.firstChild.textContent = cfg().name; paintUndo(); }

/* ---- Claude hand-off: copy the prompt, then open Claude with it filled in ---- */
async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const a = h('textarea', { style: 'position:fixed;opacity:0' }); a.value = t; (document.querySelector('dialog[open]') || document.body).append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { } a.remove(); return ok; } }
function ask(prompt, { title = 'Ask Claude', tip = '', raw = false, code = false } = {}) {
  const full = raw ? prompt : persona(me, cfg()) + '\n\n' + prompt;
  const q = encodeURIComponent(full), url = 'https://claude.ai/new' + (q.length < 6500 ? '?q=' + q : ''); // very long prompts travel by copy and paste only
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
const realDay = v => { const u = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(v || '').trim()); if (u) v = `${u[3]}-${u[1].padStart(2, '0')}-${u[2].padStart(2, '0')}`; if (!/^\d{4}-\d\d-\d\d$/.test(v || '')) return ''; const d = new Date(v + 'T12:00'); return !isNaN(d) && ymd(d) === v ? v : ''; };
const amount = v => typeof v === 'number' ? v : (m => m ? +m[1].replace(/,/g, '') * (m[2] ? 1000 : 1) : 0)(/(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/i.exec(String(v ?? '')));
export function readCode(txt) { // returns a list: every usable box in what was pasted
  const raw = String(txt).replace(/\u00a0/g, ' '), fix = s => s.replace(/[\u201c\u201d\u201e]/g, '"').replace(/[\u2018\u2019]/g, "'"), found = [];
  const tryP = s => { for (const v0 of [s, fix(s)]) { const v = v0.replace(/"(?:[^"\\]|\\.)*"/g, m => m.replace(/\r?\n/g, '\\n')); for (const w of [v, v.replace(/,\s*([}\]])/g, '$1').replace(/[\r\n]+/g, ' ')]) try { return JSON.parse(w); } catch { } } };
  // every top-level {...} that parses, so chat text or a second box around it does no harm
  for (let i = raw.indexOf('{'), tries = 0; i >= 0 && tries < 60; tries++) { let end = -1, got; for (let k = raw.indexOf('}', i), n = 0; k >= 0 && n < 400; k = raw.indexOf('}', k + 1), n++) { got = tryP(raw.slice(i, k + 1)); if (got) { end = k; break; } } if (end >= 0) found.push(got); i = raw.indexOf('{', end >= 0 ? end : i + 1); }
  for (const x of found) if (x.spend && !x.bills) x.bills = [];
  if (!found.some(x => x.todos || x.section || x.week || ADD.some(a => x[a[0]]))) { const a = raw.indexOf('['), l = a >= 0 && tryP(raw.slice(a, raw.lastIndexOf(']') + 1)); if (Array.isArray(l) && l.some(x => x && (x.t || x.task))) found.push({ todos: l }); }
  const str = (v, n = 200) => String(v && typeof v === 'object' ? v.t || v.name || v.title || v.item || v.text || Object.values(v).filter(x => typeof x !== 'object').join(' ') : v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  const out = [], errs = [];
  for (const j of found) {
    if (j.week && typeof j.week === 'object') out.push({ kind: 'feature', json: j });
    for (const [id] of [...ADD, ['lifts']]) if (j[id] && typeof j[id] === 'object' && !out.some(o => o.json === j && o.id === id)) out.push({ kind: 'addon', id, json: j });
    if (Array.isArray(j.todos)) { const l = j.todos.slice(0, 80).filter(Boolean).map(x => typeof x === 'string' ? { t: str(x) } : { t: str(x), d: realDay(x.d || x.date), at: time24(x.at || x.time) }).filter(x => x.t); if (l.length) out.push({ kind: 'todos', list: l }); else errs.push('There were no tasks in that code.'); }
    for (const x of [].concat(j.section || []).filter(x => x && typeof x === 'object')) {
      const sec = { id: 'x' + Date.now().toString(36) + out.length, title: str(x.title, 40) || 'New section', kind: ['week', 'check', 'list', 'goal'].includes(x.kind) ? x.kind : x.days ? 'week' : x.goal ? 'goal' : 'list' };
      if (sec.kind === 'week') { sec.days = {}; for (const d of WK) { const k = Object.keys(x.days || {}).find(k => k.trim().slice(0, 3).toLowerCase() === d.toLowerCase()); sec.days[d] = [].concat(x.days?.[k] || []).slice(0, 15).map(v => str(v)).filter(Boolean); } if (!Object.values(sec.days).some(v => v.length)) { errs.push('That weekly plan was empty.'); continue; } }
      else if (sec.kind === 'goal') { sec.goal = amount(x.goal); sec.now = amount(x.now); sec.unit = str(x.unit, 12) || (/\$/.test(x.goal) ? '$' : ''); if (!(sec.goal > 0)) { errs.push('I couldn’t find the goal amount in that code. Ask Claude to add it and send the box again.'); continue; } }
      else { sec.items = [].concat(x.items || []).slice(0, 60).map(v => str(v)).filter(Boolean); if (x.keep) sec.keep = true; if (!sec.items.length) { errs.push('That section had nothing in it.'); continue; } }
      out.push({ kind: 'section', sec });
    }
  }
  if (out.length) return out;
  if (errs.length) throw new Error(errs[0]);
  throw new Error(raw.indexOf('{') < 0 ? 'No code found. In Claude, copy the whole box that starts with { and paste it here.' : found.length ? 'That is not a code I know. Ask Claude: "give me the code box for my page again."' : 'I couldn’t read that code. Copy just the box again, from { to }, or ask Claude to make it again.');
}
function paste() {
  const ta = h('textarea', { class: 'inp', placeholder: 'Paste the code box from Claude here', 'aria-label': 'Code from Claude' }), err = h('p', { style: 'color:var(--warn);font-weight:600', role: 'alert' });
  const use = async () => { try {
    const said = []; let next = 'today', to = null; const list = readCode(ta.value); for (const r of list) if (r.kind === 'addon' && !(r.id === 'lifts' && feat?.paste && me.feat === 'train')) await loadAdd(r.id).catch(() => { throw new Error('That add-on did not load. Check your internet and try again.'); });
    lastTap = performance.now();
    for (const r of list) {
      if (r.kind === 'addon') { const own = r.id === 'lifts' && me.feat === 'train' && feat?.paste; said.push((own ? feat.paste(r.json, J) : mods[r.id].paste(r.json, J)) || 'Added'); if (own) next = 'star'; else { if (!isOn(r.id)) setCfg({ addons: [...addOn(), r.id] }); next = 'add'; to = r.id; } continue; }
      if (r.kind === 'todos') { const have = new Set(todos().filter(x => !x.done).map(x => [x.t.toLowerCase(), x.d || '', x.at || ''].join('|'))), add = r.list.filter(x => { const k = [x.t.toLowerCase(), x.d || '', x.at || ''].join('|'); return !have.has(k) && have.add(k); }); set('todos', [...todos(), ...add.map(x => ({ id: Math.random().toString(36).slice(2, 9), ...x }))]); try { feat?.sync?.(J); } catch { } said.push(add.length ? `Added ${add.length} to your list` : 'Those are already on your list'); next = 'plan'; }
      else if (r.kind === 'section' && r.sec.kind === 'week' && cfg().gym && /gym|workout|lift/i.test(r.sec.title)) { set('gym', { ...get('gym', GYM), days: r.sec.days }); said.push('Your workout plan is updated'); }
      else if (r.kind === 'section') { set('secs', [...get('secs', []), r.sec]); said.push(`Added ${r.sec.title}`); }
      else if (feat?.paste) { said.push(feat.paste(r.json, J) || 'Added'); next = 'star'; }
      else throw new Error('That code is for a different page. Ask Claude for a weekly plan section instead.');
    }
    if (next !== 'today') arm(); tab = next; curAdd = to; close(); draw(); toast(said.join('. '));
  } catch (e) { err.textContent = e.message; } };
  const close = sheet('Paste from Claude', h('p', { class: 'muted' }, 'Copy the code box at the end of Claude’s answer, then paste it here.'),
    navigator.clipboard?.readText && h('button', { class: 'btn full', onclick: async () => { try { ta.value = await navigator.clipboard.readText(); use(); } catch { err.textContent = 'Press and hold in the box below, then tap Paste.'; } } }, 'Paste for me'), ta, err, h('button', { class: 'btn pri full', onclick: use }, 'Add to my page'));
}

/* ---- To-dos ---- */
const todos = () => get('todos', []).filter(x => x && typeof x.t === 'string');
const addTodo = (t, d = '', at = '') => { t = String(t).trim(); if (t) set('todos', [...todos(), { id: Math.random().toString(36).slice(2, 9), t, d, at }]); };
const sortT = (a, b) => (!!a.done - !!b.done) || (a.d || '9999').localeCompare(b.d || '9999') || (a.at || '99').localeCompare(b.at || '99');
function todoRow(x) {
  const up = o => { set('todos', todos().map(y => y.id === x.id ? { ...y, ...o } : y)); draw(true); };
  const late = x.d && x.d < today() && !x.done;
  return h('li', { class: 'item' }, h('button', { class: 'tick' + (x.done ? ' on' : ''), 'aria-label': (x.done ? 'Undo ' : 'Finish ') + x.t, onclick: () => up({ done: x.done ? 0 : Date.now() }) }),
    h('span', { class: 'grow' + (x.done ? ' done' : ''), dir: 'auto' }, x.t, (x.d || x.at) && h('small', late ? { style: 'color:var(--warn)' } : {}, [late ? 'From ' + nice(x.d) : nice(x.d), clock(x.at)].filter(Boolean).join(', '))),
    h('button', { class: 'x', 'aria-label': 'Delete ' + x.t, onclick: () => { const was = todos(); set('todos', was.filter(y => y.id !== x.id)); draw(true); toast('Deleted', () => { const now = todos(); if (!now.some(y => y.id === x.id)) now.splice(was.findIndex(y => y.id === x.id), 0, x); set('todos', now); draw(true); }); } }, '×'));
}
let draft = ''; // half-typed text survives a redraw
function adder() {
  const t = h('input', { class: 'inp grow', id: 'adder', value: draft, oninput: () => { draft = t.value; }, placeholder: 'Add something to do', 'aria-label': 'New to-do', enterkeyhint: 'done', style: 'width:auto' });
  const go = e => { e.preventDefault(); if (!t.value.trim()) return t.focus(); addTodo(t.value, today()); draft = ''; draw(true); document.getElementById('adder')?.focus({ preventScroll: true }); };
  return h('form', { class: 'row', style: 'flex-wrap:nowrap', onsubmit: go }, t, h('button', { class: 'btn pri' }, 'Add'));
}
function addFull() {
  const t = h('input', { class: 'inp' }), d = h('input', { class: 'inp', type: 'date', value: today() }), a = h('input', { class: 'inp', type: 'time' });
  const err = h('p', { style: 'color:var(--warn);font-weight:600', role: 'alert' });
  const close = sheet('Add to my plan', h('form', { class: 'stack', onsubmit: e => { e.preventDefault(); if (!t.value.trim()) { err.textContent = 'Type what you need to do first.'; return t.focus(); } addTodo(t.value, d.value, a.value); close(); draw(); toast('Added'); } }, h('label', { class: 'f' }, 'What', t), h('label', { class: 'f' }, 'Day', d), h('label', { class: 'f' }, 'Time, if there is one', a), err, h('button', { class: 'btn pri full' }, 'Add')));
}

/* ---- Games ---- */
const games = () => (cfg().games ? me.teams || [] : []).map(k => ({ k, ...(data.games[k] || {}) })).filter(g => g.name).map(g => g.next && (g.next.tbd ? gDay(g.next) < today() : +new Date(g.next.at) < Date.now() - 6 * 36e5) ? { ...g, next: null } : g);
const gDay = g => ymd(new Date(g.at));
const gTime = g => g.tbd ? 'time TBA' : new Date(g.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const live = {};
async function liveScores() { // only during a game window, straight from the public scoreboard
  for (const g of games()) { const n = g.next; if (!n || Date.now() < new Date(n.at) || Date.now() > +new Date(n.at) + 5 * 36e5) continue;
    try { const j = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/${g.path}/summary?event=${n.id}`)).json(); const c = j.header.competitions[0]; if (c.status.type.state === 'pre') { delete live[n.id]; continue; } live[n.id] = c.competitors.slice().reverse().map(x => `${x.team.abbreviation} ${x.score ?? 0}`).join(', ') + ' (' + c.status.type.shortDetail + ')'; } catch { } }
  if (Object.keys(live).length && me.layout !== 'full' && (tab === 'today' || (tab === 'star' && me.feat === 'brief')) && !busy()) draw(true);
}
function gamesCard() {
  const gs = games(); if (!gs.length) return;
  return h('section', { class: 'card' }, h('h2', {}, 'Your teams'), h('ul', { class: 'list' }, gs.map(g => h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, g.name),
    g.next ? h('small', {}, live[g.next.id] || `${nice(gDay(g.next))}, ${gTime(g.next)} ${g.next.home ? 'vs' : 'at'} ${g.next.opp}${g.next.tv ? ' on ' + g.next.tv : ''}`) : h('small', {}, 'No game scheduled right now')),
    g.last && h('span', { class: 'small', style: 'text-align:end;flex:none' }, h('b', { style: g.last.tie ? '' : `color:var(--${g.last.won ? 'ok' : 'warn'})` }, `${g.last.tie ? 'Tied' : g.last.won ? 'Won' : 'Lost'} ${g.last.score}`), h('small', {}, 'vs ' + g.last.opp))))));
}

/* ---- Added sections ---- */
const WK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function secCard(s, save, del) {
  const tk = 'ck:' + s.id, st = get(tk, {}), on = s.keep || st.day === today() ? st.on || [] : [];
  const flip = i => { set(tk, { day: today(), on: on.includes(i) ? on.filter(x => x !== i) : [...on, i] }); draw(true); };
  const chk = t => h('li', { class: 'item' }, h('button', { class: 'tick' + (on.includes(t) ? ' on' : ''), 'aria-label': 'Check ' + t, onclick: () => flip(t) }), h('span', { class: 'grow' + (on.includes(t) ? ' done' : ''), dir: 'auto' }, t));
  const c = h('section', { class: 'card' }, h('h2', {}, h('span', { dir: 'auto' }, s.title), h('button', { class: 'btn sm', onclick: () => editSec(s, save, del) }, 'Edit')));
  if (s.kind === 'week') { const d = DW[new Date().getDay()], l = s.days[d] || []; c.append(l.length ? h('ul', { class: 'list' }, l.map(chk)) : h('p', { class: 'muted' }, s.id === 'gym' ? 'Rest day. Nothing planned.' : 'Nothing planned for today.')); c.append(h('details', { open: opens.has(s.id), ontoggle: e => opens[e.target.open ? 'add' : 'delete'](s.id) }, h('summary', { style: 'font-weight:600;padding:10px 0;cursor:pointer' }, 'See the whole week'), h('ul', { class: 'list' }, WK.map(k => h('li', { class: 'item' }, h('b', { style: 'flex:none;width:3em' }, k), h('span', { class: 'grow', dir: 'auto' }, (s.days[k] || []).join(', ') || (s.id === 'gym' ? 'Rest' : 'Open'))))))); }
  else if (s.kind === 'goal') { const f = n => (s.unit === '$' ? '$' : '') + n.toLocaleString('en-US', n % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}) + (s.unit && s.unit !== '$' ? ' ' + s.unit : ''); const n = h('input', { class: 'inp grow', value: drafts[s.id] || '', oninput: () => { drafts[s.id] = n.value; }, type: 'number', inputmode: 'decimal', step: 'any', placeholder: 'Add an amount', 'aria-label': 'Amount', style: 'width:auto' });
    c.append(h('p', {}, h('b', {}, f(s.now)), ` of ${f(s.goal)}`), h('div', { class: 'bar' }, h('i', { style: `width:${Math.max(0, Math.min(100, s.now / s.goal * 100))}%` })), h('form', { class: 'row', style: 'flex-wrap:nowrap', onsubmit: e => { e.preventDefault(); if (+n.value) { delete drafts[s.id]; save({ ...s, now: Math.max(0, Math.round((s.now + +n.value) * 100) / 100) }); draw(true); } } }, n, h('button', { class: 'btn' }, 'Add'))); }
  else if (!s.items.length) c.append(h('p', { class: 'muted' }, 'Nothing in here yet. Tap Edit to add lines.'));
  else c.append(h('ul', { class: 'list' }, s.items.map((t, i) => s.kind === 'check' ? chk(t) : h('li', { class: 'item' }, h('span', { class: 'grow', dir: 'auto' }, t)))));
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
    h('button', { class: 'btn pri full', onclick: () => { const n = { ...s, title: title.value.trim() || s.title }; if (s.kind === 'week') { n.days = {}; for (const d in f) n.days[d] = lines(f[d]); } else if (s.kind === 'goal') { n.goal = +f.goal.value > 0 ? +f.goal.value : s.goal; n.now = Math.max(0, +f.now.value || 0); } else n.items = lines(f.items); save(n); close(); draw(); } }, 'Save'),
    h('button', { class: 'btn full', onclick: () => { const at = get('secs', []).findIndex(x => x?.id === s.id); del(); close(); draw(true); toast(`Removed ${s.title}`, () => { if (s.id === 'gym') setCfg({ gym: true }); else { const l = get('secs', []); l.splice(at, 0, s); set('secs', l); } draw(true); }); } }, 'Remove this section'));
}
const GYM = { id: 'gym', title: 'Today’s workout', kind: 'week', days: me.gym || { Mon: ['Full body, 30 minutes'], Wed: ['Walk, 30 minutes'], Fri: ['Full body, 30 minutes'] } };
const secs = () => { const out = []; if (cfg().gym) out.push(secCard(get('gym', GYM), s => set('gym', s), () => setCfg({ gym: false }))); for (const s of get('secs', []).filter(x => x && x.kind)) { const del = () => set('secs', get('secs', []).filter(x => x && x.id !== s.id)); try { out.push(secCard(s, n => set('secs', get('secs', []).map(x => x && x.id === s.id ? n : x)), del)); } catch { out.push(h('section', { class: 'card' }, h('p', {}, 'One of your sections is damaged.'), h('button', { class: 'btn', onclick: () => { del(); draw(true); } }, 'Remove it'))); } } return out; };

/* Weather backup: if the daily file has nothing fresh, this phone asks the free weather service itself */
const CITY = { columbus: [39.96, -83], minster: [40.39, -84.38], amherst: [41.4, -82.23], carlsbad: [33.16, -117.35] }, sky = (c, p, hi) => { const t = c === 0 ? 'Sunny' : c <= 2 ? 'Partly cloudy' : c === 3 ? 'Cloudy' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : c <= 86 ? 'Snow showers' : 'Storms'; return c >= 51 && p < 20 ? 'Cloudy' : /Snow/.test(t) && hi > 45 ? 'Rain or snow' : t; };
let wxTry = 0; const age = t => Date.now() - (Date.parse(t) || 0), keptWx = () => { const o = get('wx', {}); if (o.at && age(o.at) < age(data.wxAt)) data.weather[me.city] = { days: o.days }; return o; };
async function freshWx() {
  const k = me.city, c = CITY[k], old = keptWx(); if (!c || Date.now() - wxTry < 9e5) return;
  if (wxDay() && Math.min(age(data.wxAt), age(old.at)) < 9 * 36e5) return; wxTry = Date.now();
  try { const d = (await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c[0]}&longitude=${c[1]}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&temperature_unit=fahrenheit&timezone=auto&forecast_days=8`)).json()).daily, days = d.time.map((t, i) => ({ k: t, txt: sky(d.weather_code[i], d.precipitation_probability_max[i] ?? 100, d.temperature_2m_max[i]), hi: Math.round(d.temperature_2m_max[i]), lo: Math.round(d.temperature_2m_min[i]), rain: d.precipitation_probability_max[i], up: d.sunrise[i].slice(11), down: d.sunset[i].slice(11) }));
    data.weather[k] = { days }; quiet(() => set('wx', { at: new Date().toISOString(), days })); if (!busy() && (tab === 'today' || tab === 'plan') && !(me.layout === 'full' && scrollY > 0)) draw(true); } catch { }
}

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
const stopSay = () => { const p = playing; if (!p) return; playing = null; p.src.forEach(s => { try { s.stop(); } catch { } }); if (p.btn) p.btn.textContent = p.label; };
const adopt = b => { if (playing?.main) { playing.btn = b; b.textContent = 'Stop'; } return b; }; // a redraw makes a new button: hand it the running audio
export async function say(keys, btn, main) {
  const p = playing; if (p && p.btn === btn && btn) { if (performance.now() - p.t0 > 500) stopSay(); return; } // the second half of a double tap does not cancel
  stopSay(); const me2 = playing = { src: [], btn, main, label: btn && btn.textContent, t0: performance.now() }; if (btn) btn.textContent = btn.dataset.stop || 'Stop';
  try {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } // so an iPhone on silent still reads out loud after a tap
    AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); // inside the tap, or iPhones stay silent
    const bufs = (await Promise.all(keys.map(k => fetch(new URL(`lib/voice/${cfg().voice === 'w' ? 'w' : 'g'}/${k}.m4a`, import.meta.url)).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).catch(() => null)))).filter(Boolean);
    if (playing !== me2) return; if (!bufs.length) throw 0;
    let at = AC.currentTime + .08; for (const b of bufs) { const s = AC.createBufferSource(); s.buffer = b; s.connect(AC.destination); s.start(at); at += b.duration + .18; me2.src.push(s); }
    me2.src[me2.src.length - 1].onended = () => { if (playing === me2) stopSay(); };
  } catch { if (playing === me2) { stopSay(); toast('Could not play. Check your internet and that your phone is not on silent.'); } }
}

/* ---- Pages ---- */
const wx = () => data.weather[cfg().city || me.city];
const greet = () => { const n = new Date().getHours(); return n < 5 ? 'Still up' : n < 12 ? 'Good morning' : n < 17 ? 'Good afternoon' : 'Good evening'; };
function wxDay() { const w = wx(); return w && (w.days.find(d => d.k === today()) || null); }
const cut = t => t.length > 90 ? t.slice(0, 88) + '…' : t;
const extra = () => { return [feat, ...live1()].flatMap(m => { try { return [].concat(m?.facts?.(J) || []); } catch { return []; } }); };
export function dayFacts() { // what the "plan my day" prompt knows
  const w = wxDay(), t = todos().filter(x => !x.done && (!x.d || x.d <= today())).sort(sortT).slice(0, 15), g = games().filter(g => g.next && gDay(g.next) === today());
  return [`Today is ${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}, and it's ${clock(pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()))} now.`, w && `Weather: ${w.txt}, high ${w.hi}, low ${w.lo}, ${w.rain ?? 0}% chance of rain or snow.`, t.length ? 'On my list:\n' + t.map(x => `- ${cut(x.t)}${x.at ? ' at ' + clock(x.at) : ''}${x.d && x.d < today() ? ' (left over)' : ''}`).join('\n') : 'My list is empty so far.', g.length && 'Games today: ' + g.map(x => `${x.name} ${x.next.home ? 'vs' : 'at'} ${x.next.opp}, ${gTime(x.next)}`).join('; '), cfg().gym && wo().length && woLine(), ...extra()].filter(Boolean).join('\n');
}
function featDay(k) { return [feat, ...live1()].flatMap(m => { try { return [].concat(m?.week?.(k, J) || []).filter(Boolean); } catch { return []; } }); }
const weekly = d => { const n = DW[d.getDay()], out = []; if (cfg().gym && get('gym', GYM).days?.[n]?.length) out.push('Workout: ' + get('gym', GYM).days[n].join(', ')); for (const s of get('secs', [])) if (s?.kind === 'week' && s.days?.[n]?.length) out.push(`${s.title}: ${s.days[n].join(', ')}`); return out; };
function weekFacts() {
  const all = todos().filter(x => !x.done).sort(sortT), w = wx(), any = all.filter(x => !x.d || x.d < today()).slice(0, 12);
  return [`Today is ${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}. My next 7 days so far:`, ...[0, 1, 2, 3, 4, 5, 6].map(i => { const d = addDays(i), k = ymd(d), ww = w?.days?.find(x => x.k === k), ev = [...all.filter(x => x.d === k).slice(0, 8).map(x => cut(x.t) + (x.at ? ' at ' + clock(x.at) : '')), ...new Set([...weekly(d), ...featDay(k)]), ...games().filter(g => g.next && gDay(g.next) === k).map(g => `${g.name} game, ${gTime(g.next)}`)]; return `- ${d.toLocaleDateString('en-US', { weekday: 'long' })} ${k}${ww ? ` (${ww.txt}, high ${ww.hi})` : ''}: ${ev.join('; ') || 'open'}`; }), any.length && 'No day set yet, or left over: ' + any.map(x => cut(x.t)).join('; ')].filter(Boolean).join('\n');
}
const woLine = () => { const st = get('ck:gym', {}), on = st.day === today() ? st.on || [] : [], left = wo().filter(x => !on.includes(x)), did = wo().filter(x => on.includes(x)); return [left.length && 'Workout planned: ' + left.join(', '), did.length && 'Workout already done: ' + did.join(', ')].filter(Boolean).join('\n'); };
const wo = () => get('gym', GYM).days?.[DW[new Date().getDay()]] || [];
function hero() {
  const now = new Date(), hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
  const t = todos().filter(x => !x.done).sort(sortT), timed = t.find(x => x.d > today() ? false : x.d === today() && x.at >= hm), due = t.find(x => !x.d || x.d <= today());
  const g = games().filter(g => g.next && +new Date(g.next.at) > Date.now() - 4 * 36e5).sort((a, b) => a.next.at.localeCompare(b.next.at))[0];
  const planBtn = h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => job('plan') }, 'Plan my day'), adopt(h('button', { class: 'btn', onclick: e => say(script(), e.currentTarget, true) }, 'Read it to me')));
  if (timed) return h('section', { class: 'card hero' }, h('p', {}, 'Next up at ' + clock(timed.at)), h('h2', { dir: 'auto' }, timed.t), planBtn);
  if (due) return h('section', { class: 'card hero' }, h('p', {}, due.d && due.d < today() ? 'Left over from ' + nice(due.d) : 'Start with this'), h('h2', { dir: 'auto' }, due.t), planBtn);
  if (g && gDay(g.next) <= ymd(addDays(2))) return h('section', { class: 'card hero' }, h('p', {}, live[g.next.id] || `${nice(gDay(g.next))}, ${gTime(g.next)}${g.next.tv ? ' on ' + g.next.tv : ''}`), h('h2', {}, `${g.name} ${g.next.home ? 'vs' : 'at'} ${g.next.opp}`), planBtn);
  return h('section', { class: 'card hero' }, h('p', {}, t.length ? 'Nothing due today' : 'Nothing on your list yet'), h('h2', { dir: 'auto' }, t.length ? `Coming up ${nice(t[0].d)}: ${t[0].t}` : 'What do you need to get done today?'), planBtn);
}
const jobs = () => [...JOBS.slice(0, 3), ...(me.jobs || []).map(x => EXTRA[x]), ...JOBS.slice(3)];
const job = id => { const j = jobs().find(x => x.id === id); ask(j.prompt.replace('{{DAY}}', () => id === 'week' ? weekFacts() : dayFacts()) + (j.code ? '\n\n' + CODE_RULES(today()) : ''), { title: j.t, tip: j.tip, code: j.code }); };
const jobBtn = j => h('button', { class: 'job', onclick: () => job(j.id) }, h('i', { html: icon(j.i) }), h('span', { class: 'grow' }, h('b', {}, j.t), h('span', {}, j.s)));
const verseCard = () => { const v = cfg().verse && verses.length && verses[dayNo() % verses.length]; return v && h('section', { class: 'card' }, h('h2', {}, 'Verse of the day'), h('p', { style: 'font:550 1.16em/1.45 Display' }, v.t), h('p', { class: 'muted small' }, v.r)); };
const later = []; // tabs that fill in their own content, run before the page scrolls back into place
const PAGES = {
  today() {
    const w = wx(), d = wxDay(), t = todos().filter(x => !x.done && (!x.d || x.d <= today()) || x.done > Date.now() - 432e5).sort(sortT);
    const teaser = h('div'); if (feat?.home) { try { feat.home(teaser, J); } catch (e) { console.error(e); } }
    return [h('header', { class: 'top' }, h('div', {}, h('h1', {}, `${greet()}, ${cfg().call}`), h('p', {}, new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))), d && h('div', { class: 'wx' }, h('b', {}, `${d.hi}°`), h('span', {}, `${d.txt}, low ${d.lo}°`))),
    h('div', { class: 'stack' }, !get('guided') && h('button', { class: 'btn', onclick: () => { guide(); draw(true); } }, 'New here? See where everything is'), isIOS && !standalone() && h('section', { class: 'card' }, h('p', {}, h('b', {}, 'Put me on your home screen first. '), 'Tap Share, then Add to Home Screen, and use that icon. If you don’t see Share, tap the … button first. Your lists are kept there.')), hero(), h('div', { class: 'cols' },
      h('div', { class: 'stack' }, h('section', { class: 'card' }, h('h2', {}, 'To do'), t.length ? h('ul', { class: 'list' }, t.map(todoRow)) : null, adder()), secs(), teaser.childNodes.length ? teaser : null, live1().map(m => { const b = h('div', { class: 'stack' }); try { m.card(b, J); } catch (e) { console.error(e); } return b.childNodes.length ? b : null; }), h('button', { class: 'btn', onclick: addSheet }, 'Add something to this page')),
      h('div', { class: 'stack' }, h('section', { class: 'card' }, h('h2', {}, `Ask ${cfg().name}`), jobs().slice(0, 3).map(jobBtn), h('button', { class: 'btn', onclick: () => go('help') }, 'Everything I can help with')), gamesCard(), verseCard())))];
  },
  plan() {
    const t = todos().sort(sortT), w = wx();
    return [h('header', { class: 'top' }, h('h1', {}, 'Your week'), h('button', { class: 'btn pri', onclick: addFull }, 'Add')), h('div', { class: 'stack' },
      h('section', { class: 'card' }, h('h2', {}, 'Your next 7 days'), h('div', { class: 'week' }, [0, 1, 2, 3, 4, 5, 6].map(i => { const d = addDays(i), k = ymd(d), ww = w?.days.find(x => x.k === k); const ev = [...t.filter(x => !x.done && x.d === k).map(x => (x.at ? clock(x.at) + ' ' : '') + x.t), ...games().filter(g => g.next && gDay(g.next) === k).map(g => `${g.name}, ${gTime(g.next)}`), ...new Set([...weekly(d), ...featDay(k)])];
        return h('div', { class: 'day' + (i ? '' : ' t') }, h('h3', {}, i ? d.toLocaleDateString('en-US', { weekday: 'short' }) + ' ' + d.getDate() : 'Today'), ww && h('span', { class: 'muted small' }, `${ww.hi}° ${ww.txt}`), ev.length ? ev.map(e => h('div', { dir: 'auto' }, e)) : h('span', { class: 'muted' }, 'Open')); }))),
      h('section', { class: 'card' }, h('h2', {}, 'Everything on your list'), t.length ? h('ul', { class: 'list' }, t.map(todoRow)) : h('p', { class: 'muted' }, 'Add something above, or let Claude pull it out of a screenshot.'), t.some(x => x.done) && h('button', { class: 'btn sm', onclick: () => { set('todos', todos().filter(x => !x.done)); draw(); } }, 'Clear finished')),
      jobBtn(jobs().find(x => x.id === 'shot')), jobBtn(jobs().find(x => x.id === 'week')))];
  },
  star() { const box = h('div', { class: 'stack' }); later.push(() => quiet(() => { try { feat.mount(box, J); } catch (e) { console.error(e); box.append(h('section', { class: 'card' }, 'This part did not load. Close the page and open it again.')); } })); return [h('header', { class: 'top' }, h('h1', {}, feat.title)), box]; },
  add() { const m = mods[curAdd], box = h('div', { class: 'stack' }); if (!m) { tab = 'today'; return PAGES.today(); } later.push(() => quiet(() => { try { m.page(box, J); } catch (e) { console.error(e); box.append(h('section', { class: 'card' }, 'This part did not load. Close the page and open it again.')); } })); return [h('header', { class: 'top', style: 'align-items:center' }, h('h1', {}, m.title), h('button', { class: 'btn', onclick: () => go('today') }, 'Back')), box]; },
  help() {
    return [h('header', { class: 'top' }, h('div', {}, h('h1', {}, 'How can I help?'), h('p', {}, 'Tap one. It opens your free Claude with the words ready.'))), h('div', { class: 'stack' },
      !get('setup') && h('section', { class: 'card hero' }, h('h2', {}, 'First time? Set up in 3 minutes'), h('div', {}, h('button', { class: 'btn', onclick: setup }, 'Set me up'))),
      h('div', { class: 'jobs' }, jobs().map(jobBtn)),
      h('section', { class: 'card', id: 'addons' }, h('h2', {}, 'Add-ons'), h('div', { class: 'jobs' }, addRows())),
      h('section', { class: 'card' }, h('h2', {}, 'Power-ups'), h('p', { class: 'muted' }, 'Claude asks a few questions, then gives you a code. Paste it here and a new section shows up on your Today page.'), h('div', { class: 'jobs' }, POWER.map(p => h('button', { class: 'job', onclick: () => ask(p.prompt + '\n\n' + CODE_RULES(today()), { title: p.t, code: true, tip: 'Answer Claude’s questions. When it gives you the code box, copy it and come back here.' }) }, h('i', { html: icon(p.i) }), h('span', { class: 'grow' }, h('b', {}, p.t), h('span', {}, p.s))))), h('button', { class: 'btn pri full', onclick: paste }, 'Paste from Claude')),
      h('section', { class: 'card' }, h('h2', {}, 'Want to talk out loud?'), h('p', { class: 'muted' }, 'Claude has a free voice mode, and it works best in the phone app. Open Claude, start a new chat, tap the sound wave button and just talk. It talks back.')),
      h('section', { class: 'card' }, h('h2', {}, 'Every day'), h('p', { class: 'muted' }, 'Weather and scores on this page update by themselves. For Claude, set a daily reminder: it pops up, you tap it, then tap Plan my day.'), h('button', { class: 'btn full', onclick: remind }, 'Set my daily reminder')),
      get('setup') && h('button', { class: 'btn', onclick: setup }, 'See the setup steps again'))];
  },
  more() {
    const c = cfg(), chips = (k, o) => h('div', { class: 'row' }, o.map(([v, l]) => h('button', { class: 'chip' + (c[k] === v ? ' on' : ''), 'aria-pressed': String(c[k] === v), onclick: () => { setCfg({ [k]: v }); draw(true); } }, l)));
    const txt = (k, l) => { const i = h('input', { class: 'inp', value: c[k], maxlength: 24, onchange: () => { setCfg({ [k]: i.value.trim() || (k === 'name' ? 'Jarvis' : me.call || me.name) }); i.value = cfg()[k]; toast('Saved'); } }); return h('label', { class: 'f' }, l, i); };
    return [h('header', { class: 'top' }, h('h1', {}, 'Settings')), h('div', { class: 'stack' },
      h('section', { class: 'card' }, h('h2', {}, 'Your assistant'), txt('name', 'My assistant’s name'), txt('call', 'What it calls me'), h('h3', {}, 'How it talks'), chips('style', STYLES), h('h3', {}, 'Voice for “Read it to me”'), h('div', { class: 'row' }, [['w', 'Woman'], ['g', 'Man, British']].map(([v, l]) => h('button', { class: 'chip' + (c.voice === v ? ' on' : ''), 'aria-pressed': String(c.voice === v), onclick: () => { setCfg({ voice: v }); draw(true); say(['hi-any-morning', 'bye-friendly']); } }, l))), h('h3', {}, 'Colors'), chips('mode', [['auto', 'Bright by day, dark at night'], ['light', 'Bright'], ['dark', 'Dark']])),
      h('section', { class: 'card' }, h('h2', {}, 'Show on my Today page'), [['verse', 'Daily Bible verse'], ['games', 'My teams'], ['gym', 'Workout']].filter(x => x[0] !== 'games' || me.teams?.length).map(([k, l]) => h('div', { class: 'row between' }, l, h('button', { class: 'chip' + (c[k] ? ' on' : ''), role: 'switch', 'aria-checked': String(!!c[k]), 'aria-label': l, onclick: () => { setCfg({ [k]: !c[k] }); draw(true); } }, c[k] ? 'On' : 'Off')))),
      h('section', { class: 'card' }, h('h2', {}, 'Your stuff stays on this device'), h('p', { class: 'muted' }, 'Lists and settings are saved only in this browser. It doesn’t sync, so your phone and computer each keep their own. To move it, or to be safe, copy a backup and restore it on the other one. Photos are not part of the backup.'), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: backup }, 'Copy a backup'), h('button', { class: 'btn', onclick: restore }, 'Restore'))),
      h('button', { class: 'btn', onclick: () => { gift(true); } }, 'Read my note again'), me.nuts && h('button', { style: 'border:0;background:none;font-size:30px;align-self:center;min-height:48px;cursor:pointer', 'aria-label': 'A bowl of nuts', onclick: () => toast('For the record: he only touched the nuts.') }, '🥜'))];
  }
};
function addSheet() { const box = h('div', { class: 'stack' }), fill = () => box.replaceChildren(h('div', { class: 'jobs' }, ADD.map(([id, t, d, i]) => h('button', { class: 'job', onclick: async () => { const on = isOn(id); if (on) { close(); return openAdd(id); } await turn(id, true); fill(); } }, h('i', { html: icon(i) }), h('span', { class: 'grow' }, h('b', {}, t), h('span', {}, isOn(id) ? 'On. Tap to open it.' : d)), h('span', { class: 'chip' + (isOn(id) ? ' on' : ''), style: 'flex:none' }, isOn(id) ? 'On' : 'Add')))), h('button', { class: 'btn full', onclick: () => { close(); go('help'); } }, 'Or have Claude build me something')); fill(); const close = sheet('Add something to this page', box); }
const STYLES = [['friendly', 'Friendly, light jokes'], ['butler', 'Movie butler'], ['plain', 'Just the facts'], ['coach', 'Hype coach']];
const BIGKEYS = /^(photos|clips|wx$)/; // features keep large files out of localStorage
async function backup() { const o = { __who: me.id }; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(K) && !BIGKEYS.test(k.slice(K.length))) o[k.slice(K.length)] = JSON.parse(localStorage.getItem(k)); } } catch { } toast(await copy('JARVISBACKUP' + JSON.stringify(o)) ? 'Copied. Paste it into your Notes app.' : 'Could not copy on this phone'); }
function restore() { const ta = h('textarea', { class: 'inp', placeholder: 'Paste your backup here' }); const close = sheet('Restore a backup', h('p', { class: 'muted' }, 'This replaces the lists and settings on this page now.'), ta, h('button', { class: 'btn pri full', onclick: async () => { try { const s = ta.value.trim(); if (!s.startsWith('JARVISBACKUP')) throw 0; const o = JSON.parse(s.slice(12)); if (!o || typeof o !== 'object') throw 0; if (o.__who && o.__who !== me.id) { toast('That backup is from someone else’s page.'); return; } delete o.__who; const was = {}; for (const k of new Set([...Object.keys(localStorage).filter(k => k.startsWith(K)).map(k => k.slice(K.length)), ...Object.keys(o)])) if (!BIGKEYS.test(k) && k !== 'opened') was[k] = raw(k); quiet(() => { for (const k in was) { delete mem[k]; try { localStorage.removeItem(K + k); } catch { } } for (const [k, v] of Object.entries(o)) if (k !== 'opened') set(k, v); }); steps.push({ t: 0, was, tab, add: curAdd }); close(); look(); await Promise.all(addOn().map(id => loadAdd(id).catch(() => { }))); draw(); toast('Restored'); } catch { toast('That is not a full backup. Copy all of it and try again.'); } } }, 'Restore')); }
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
  const box = h('div', { class: 'gift', 'data-again': !!again }), inn = h('div', { class: 'in' }); box.append(inn); document.body.append(box); document.body.style.overflow = 'hidden';
  const end = () => { set('opened', 1); box.remove(); document.body.style.overflow = ''; look(); draw(); };
  if (again) { box.end = end; arm(); box.addEventListener('keydown', e => e.key === 'Escape' && end()); }
  const note = () => (settled(), inn).replaceChildren(h('div', { class: 'note', dir: 'auto' }, me.note), h('button', { class: 'btn pri full', onclick: again ? end : home }, again ? 'Close' : 'See my gift'));
  const home = () => { if (standalone() || isPC) return pick(); settled(); inn.replaceChildren(...[h('h1', {}, 'First, keep it handy'), h('section', { class: 'card' }, isIOS ? h('ol', { class: 'steps' }, h('li', {}, h('span', {}, 'Tap the ', h('b', {}, 'Share'), ' button in Safari. It’s the square with an arrow pointing up. If you don’t see Share, tap the … button first.')), h('li', {}, h('span', {}, 'Scroll and tap ', h('b', {}, 'Add to Home Screen'), ', then Add.')), h('li', {}, h('span', {}, 'Open it from the new icon and finish there.'))) : h('ol', { class: 'steps' }, h('li', {}, h('span', {}, 'Tap the ', h('b', {}, '⋮'), ' menu in Chrome.')), h('li', {}, h('span', {}, 'Tap ', h('b', {}, 'Add to Home screen'), ', then Install or Add.'))), h('p', { class: 'muted small' }, 'Now your assistant is one tap away, like an app.')), isIOS ? h('button', { class: 'btn full', onclick: pick }, 'Just look around here') : h('button', { class: 'btn pri full', onclick: pick }, 'Next'), isIOS && h('p', { class: 'small', style: 'text-align:center' }, 'What you type here won’t carry over to the home screen version.')].filter(Boolean)); };
  const pick = () => { if (me.layout === 'full') return end(); settled(); const n = h('input', { class: 'inp', value: cfg().name, maxlength: 24 }); let s = cfg().style; const row = h('div', { class: 'row' }, STYLES.map(([v, l]) => h('button', { class: 'chip' + (s === v ? ' on' : ''), onclick: e => { s = v; row.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === e.target)); } }, l)));
    inn.replaceChildren(h('h1', {}, `Make it yours, ${cfg().call}`), h('section', { class: 'card' }, h('label', { class: 'f' }, 'Name your assistant', n), h('h3', {}, 'How should it talk to you?'), row), h('button', { class: 'btn pri full', onclick: () => { setCfg({ name: n.value.trim() || 'Jarvis', style: s }); end(); } }, 'Start')); };
  if (again) return note();
  const b = h('button', { class: 'box', 'aria-label': 'Open your gift', onclick: () => { if (b.classList.contains('open')) return; b.classList.add('open'); setTimeout(note, 750); }, html: `<svg viewBox="0 0 200 210"><g><rect x="22" y="88" width="156" height="112" rx="10" fill="var(--acc)"/><rect x="88" y="88" width="24" height="112" fill="var(--acc2)"/></g><g class="lid"><rect x="12" y="62" width="176" height="34" rx="9" fill="var(--acc)"/><rect x="12" y="88" width="176" height="8" fill="rgba(0,0,0,.14)"/><rect x="88" y="62" width="24" height="34" fill="var(--acc2)"/><path d="M100 62C70 62 44 50 52 30c8-18 38-8 48 32zM100 62c30 0 56-12 48-32-8-18-38-8-48 32z" fill="var(--acc2)"/></g></svg>` });
  inn.replaceChildren(h('h1', { style: 'text-align:center' }, `Merry Christmas, ${me.name}`), b, h('p', { style: 'text-align:center;font-weight:600' }, 'Tap to open'));
}
const arm = () => { if (me.layout !== 'full' && !history.state?.fam) try { history.pushState({ fam: 1 }, ''); } catch { } };
// The phone's Back button returns to Today first, instead of leaving the page.
const go = t => { stopSay(); if (t !== 'today') arm(); tab = t; draw(); };
if (history.state?.fam) history.replaceState(null, '');
addEventListener('popstate', e => { if (me.layout === 'full' || e.state?.fam) return; const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) { d.dispatchEvent(new Event('cancel')); if (tab !== 'today' || document.querySelector('dialog[open]')) arm(); return; } const n = document.querySelector('.gift[data-again]'); if (n) { n.end(); if (tab !== 'today') arm(); return; } if (tab !== 'today') { stopSay(); tab = 'today'; draw(); } else history.back(); });
function draw(stay) { hush++; try { paint(stay); } finally { hush--; } }
function paint(stay) {
  settled(); bar();
  if (me.layout === 'full' && feat) { document.querySelector('nav')?.remove(); return feat.full(document.querySelector('main'), J); }
  const m = document.querySelector('main'), y = scrollY; later.length = 0; m.replaceChildren(...PAGES[tab]().flat().filter(Boolean)); while (later.length) later.shift()(); scrollTo(0, stay ? y : (draw.t === tab ? y : 0)); draw.t = tab; decorate();
  document.querySelector('nav').replaceChildren(...[['today', 'Today', 'today'], ['plan', 'Plan', 'plan'], feat?.mount && ['star', feat.short, feat.icon || 'star'], ['help', 'Ask', 'help'], ['more', 'Settings', 'more']].filter(Boolean).map(([k, l, i]) => h('button', { class: tab === k ? 'on' : '', 'aria-current': tab === k ? 'page' : null, onclick: () => go(k) }, h('span', { html: icon(i), style: 'display:grid' }), l)));
}
export const J = { me, get, set, quiet, tap: () => { lastTap = performance.now(); }, undo, canUndo: () => steps.length > 0, photos, shrink, open: openAdd, close: () => go('today'), on: isOn, tr: t => (feat?.tr?.(t)) || t, h, icon, toast, sheet, ask, copy, say, hush: stopSay, vkey, today, ymd, nice, clock, addTodo, dayNo, cfg, paste, get data() { return data; }, get verses() { return verses; }, redraw: () => draw(true), go, games, live, note: () => gift(true), backup, restore, base: new URL('.', import.meta.url).href };
(async () => {
  document.body.prepend(h('div', { class: 'sky', html: scene(me.scene) })); document.body.append(h('main'), h('nav', { 'aria-label': 'Main' }), toastEl);
  look();
  const load = (u, d) => fetch(new URL(u, import.meta.url)).then(r => r.ok ? r.json() : d).catch(() => d);
  const [f, dd, vv] = await Promise.all([me.feat ? import(`./feat/${me.feat}.js`).then(m => m.default).catch(e => (console.error(e), null)) : null, load('data/daily.json?h=' + Math.floor(Date.now() / 18e5), data), load('data/verses.json', [])]);
  const tidy = x => ({ ...x, weather: x?.weather || {}, games: x?.games || {} });
  feat = f; data = tidy(dd); keptWx(); verses = Array.isArray(vv) ? vv : [];
  await Promise.all(addOn().map(id => loadAdd(id).catch(() => { })));
  draw();
  if (!get('opened')) gift();
  liveScores(); freshWx(); let day = today();
  // Back on the page, or left open past midnight: fresh date, weather and scores, but never while someone is typing.
  const wake = async fetchToo => { if (document.hidden) return; look(); if (fetchToo) { data = tidy(await load('data/daily.json?h=' + Math.floor(Date.now() / 18e5), data)); keptWx(); } const fresh = day !== today(); if (me.layout !== 'full' && !busy() && (fresh || (fetchToo && tab !== 'star' && tab !== 'add'))) { day = today(); draw(true); } liveScores(); freshWx(); };
  document.addEventListener('visibilitychange', () => wake(true)); let min = 0; setInterval(() => { if (++min % 30 === 0) return wake(true); if (day !== today() || min % 2 === 0) wake(false); }, 6e4);
})();
