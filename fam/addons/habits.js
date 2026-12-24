// Water, sleep and small daily habits. No goals, no streaks: an empty day is just an empty day.
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const norm = s => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
const shift = (J, d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return J.ymd(x); };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/, MOST = 30;
const water = J => J.get('hbWater', {}), sleep = J => J.get('hbSleep', {}), done = J => J.get('hbDone', {});
const list = J => J.get('hbList', []).filter(x => x && x.id && typeof x.t === 'string');
const cups = (J, d) => Math.max(0, Math.min(40, +water(J)[d] || 0));
const did = (J, d) => { const l = done(J)[d]; return Array.isArray(l) ? l : []; };
// Minutes asleep. A wake time earlier than the bedtime means the next morning.
export const mins = s => { if (!s || !TIME.test(s.bed || '') || !TIME.test(s.up || '')) return 0; const m = t => +t.slice(0, 2) * 60 + +t.slice(3); return (m(s.up) - m(s.bed) + 1440) % 1440; };
const dur = m => [Math.floor(m / 60) && `${Math.floor(m / 60)} hr`, m % 60 && `${m % 60} min`].filter(Boolean).join(' ');
const nowT = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const setCups = (J, d, n) => { J.set('hbWater', { ...water(J), [d]: Math.max(0, Math.min(40, n)) }); J.redraw(); };
const setSleep = (J, d, o) => J.set('hbSleep', { ...sleep(J), [d]: { ...(sleep(J)[d] || {}), ...o } });
const toggle = (J, d, id) => { const l = did(J, d); J.set('hbDone', { ...done(J), [d]: l.includes(id) ? l.filter(x => x !== id) : [...l, id] }); J.redraw(); };
function add(J, names) {
  const now = list(J), have = new Set(now.map(x => norm(x.t))), fresh = [];
  for (const n of names) { const t = String(n).replace(/\s+/g, ' ').trim().slice(0, 80); if (t && !have.has(norm(t)) && now.length + fresh.length < MOST) { have.add(norm(t)); fresh.push({ id: uid(), t }); } }
  if (fresh.length) J.set('hbList', [...now, ...fresh]); return fresh.length;
}
const IDEAS = ['Stretch for 5 minutes', 'Go outside', 'Read a few pages', 'Take my vitamins', 'Text someone I love', 'Tidy one small thing'];
const CSS = `.hb-nav{display:flex;align-items:center;gap:8px}.hb-nav b{flex:1;text-align:center;font:700 18px/1.2 Display,Arabic,system-ui}.hb-nav .btn,.hb-w .btn{width:50px;min-height:50px;padding:0;font-size:24px}
.hb-w{display:flex;align-items:center;gap:14px}.hb-w p{flex:1;text-align:center;min-width:0}.hb-w b{font:700 34px/1 Display,Arabic;margin-inline-end:8px}
.hb-cups{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}.hb-cups i{width:16px;height:20px;border-radius:3px 3px 7px 7px;background:var(--accl,var(--acc))}
.hb-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.hb-two .btn{padding:11px 8px}.hb-two label{min-width:0}.hb-two input{min-width:0;padding-inline:10px;-webkit-appearance:none;appearance:none}
.hb-big{font:700 28px/1.1 Display,Arabic}
.hb-n{flex:1;min-width:0;min-height:44px;border:0;background:none;color:inherit;font:inherit;text-align:start;padding:0;cursor:pointer}
.hb-g{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center;align-items:end}.hb-g>*{min-width:0}.hb-g button{border:0;background:none;color:inherit;font:600 14px/1 Body,Arabic,system-ui;min-height:44px;padding:0;border-radius:12px;cursor:pointer}.hb-g button.on{background:var(--card2)}
.hb-g span{font-size:14px;min-height:20px;line-height:20px}.hb-row{display:flex;flex-direction:column;gap:6px}.hb-dot{justify-self:center;width:16px;height:16px;min-height:0!important;border-radius:50%;border:2px solid var(--mut);opacity:.75}.hb-dot.on{background:var(--accl,var(--acc));border-color:var(--accl,var(--acc));opacity:1}`;
const style = () => { if (!document.getElementById('hb-css')) { const s = document.createElement('style'); s.id = 'hb-css'; s.textContent = CSS; document.head.append(s); } };
let view = '', viewOn = '', half = '', times = null; // open day and half-typed text only
const dayOf = J => { if (viewOn !== J.today()) { viewOn = J.today(); view = viewOn; times = null; } return view; };

function waterBox(J, d) {
  const { h } = J, n = cups(J, d);
  return [h('div', { class: 'hb-w' }, h('button', { class: 'btn', 'data-rapid': '', 'aria-label': 'One cup less', disabled: !n, onclick: () => setCups(J, d, cups(J, d) - 1) }, '−'), h('p', { 'aria-live': 'polite' }, h('b', {}, String(n)), n === 1 ? 'cup of water' : 'cups of water'), h('button', { class: 'btn pri', 'data-rapid': '', 'aria-label': 'One cup more', onclick: () => setCups(J, d, cups(J, d) + 1) }, '+'))];
}
const habitRow = (J, d, x, edit) => { const on = did(J, d).includes(x.id); return J.h('li', { class: 'item' }, J.h('button', { class: 'tick' + (on ? ' on' : ''), role: 'checkbox', 'aria-checked': String(on), 'aria-label': x.t, onclick: () => toggle(J, d, x.id) }), J.h('button', { class: 'hb-n', dir: 'auto', onclick: () => edit ? editSheet(J, x.id) : toggle(J, d, x.id), 'aria-label': edit ? 'Edit ' + x.t : x.t }, x.t), edit && J.h('button', { class: 'x', 'aria-label': 'Delete ' + x.t, onclick: () => drop(J, x.id) }, '×')); };
function drop(J, id) {
  const l = list(J), i = l.findIndex(x => x.id === id); if (i < 0) return; const x = l[i];
  J.set('hbList', l.filter(y => y.id !== id)); J.redraw();
  J.toast('Deleted', () => { const now = list(J); if (!now.some(y => y.id === id)) { now.splice(Math.min(i, now.length), 0, x); J.set('hbList', now); } J.redraw(); });
}
function editSheet(J, id) {
  const { h } = J, l = list(J), i = l.findIndex(x => x.id === id); if (i < 0) return;
  const t = h('input', { class: 'inp', value: l[i].t, maxlength: 80 }), err = h('p', { role: 'alert', style: 'font-weight:600' });
  const move = n => { const a = list(J), k = a.findIndex(x => x.id === id), [x] = a.splice(k, 1); a.splice(k + n, 0, x); J.set('hbList', a); close(); J.redraw(); };
  const close = J.sheet('Edit habit', h('form', { class: 'stack', onsubmit: e => { e.preventDefault(); const v = t.value.trim(); if (!v) { err.textContent = 'Type a name first.'; return t.focus(); } if (list(J).some(x => x.id !== id && norm(x.t) === norm(v))) { err.textContent = 'That one is already on your list.'; return t.focus(); } J.set('hbList', list(J).map(x => x.id === id ? { ...x, t: v } : x)); close(); J.redraw(); J.toast('Saved'); } }, h('label', { class: 'f' }, 'Name', t), err, h('button', { class: 'btn pri full' }, 'Save')),
    h('div', { class: 'hb-two' }, i > 0 && h('button', { class: 'btn', onclick: () => move(-1) }, 'Move up'), i < l.length - 1 && h('button', { class: 'btn', onclick: () => move(1) }, 'Move down')), h('button', { class: 'btn full', onclick: () => { close(); drop(J, id); } }, 'Delete'));
}
const PROMPT = `Help me pick 3 to 5 small daily habits that fit my life. Ask me up to 3 short questions first, one at a time, and wait for my answers. Keep each habit tiny, a few minutes at most, and something I would enjoy or feel better after. Be gentle: no guilt, no streaks, and nothing about dieting, calories or losing weight. When I am happy with them, finish with one code box in exactly this shape:
{"habits":["Stretch for 5 minutes","Go outside after lunch"]}`;
// Late evening counts toward the next morning, after midnight toward the same one.
const nightOf = J => new Date().getHours() >= 12 ? shift(J, J.today(), 1) : J.today();

export default {
  id: 'habits', title: 'Water, sleep and habits', icon: 'heart', s: 'Count cups, note your sleep, tick small habits', code: 'habits',
  card(root, J) {
    style(); const { h } = J, d = J.today(), l = list(J), m = mins(sleep(J)[d]), left = l.filter(x => !did(J, d).includes(x.id));
    root.append(h('section', { class: 'card' }, h('h2', {}, 'Water, sleep and habits', h('button', { class: 'btn sm', onclick: () => { view = viewOn = d; J.open('habits'); } }, 'Open')), waterBox(J, d), h('p', { class: 'muted' }, m ? `You slept ${dur(m)}.` : 'No sleep noted for last night yet.'),
      l.length ? left.length ? h('ul', { class: 'list' }, left.slice(0, 3).map(x => habitRow(J, d, x))) : h('p', {}, 'All your habits are ticked for today.') : h('p', { class: 'muted' }, 'Tap Open to pick a small habit or two.')));
  },
  page(root, J) {
    style(); const { h } = J, d = dayOf(J), today = J.today(), l = list(J), s = sleep(J)[d] || {}, m = mins(s), to = x => { view = x; times = null; J.redraw(); }, n = cups(J, d);
    const nav = h('section', { class: 'card' }, h('h2', {}, 'Water'), h('div', { class: 'hb-nav' }, h('button', { class: 'btn', 'aria-label': 'Day before', onclick: () => to(shift(J, d, -1)) }, '‹'), h('b', {}, d === shift(J, today, -1) ? 'Yesterday' : J.nice(d)), h('button', { class: 'btn', 'aria-label': 'Day after', disabled: d >= today, onclick: () => to(shift(J, d, 1)) }, '›')),
      d !== today && h('button', { class: 'btn sm', onclick: () => to(today) }, 'Back to today'), waterBox(J, d), n > 0 && h('div', { class: 'hb-cups', 'aria-hidden': 'true' }, Array.from({ length: n }, () => h('i'))));
    const v = times || { bed: s.bed || '', up: s.up || '' }, note = h('p', { role: 'status', style: 'font-weight:600' });
    const inp = k => h('input', { class: 'inp', type: 'time', value: v[k], oninput: e => { times = { ...v, ...times, [k]: e.target.value }; } }), bed = inp('bed'), up = inp('up');
    const night = nightOf(J), bedNow = sleep(J)[night]?.bed;
    const rest = h('section', { class: 'card' }, h('h2', {}, 'Sleep'), m ? h('p', { class: 'hb-big' }, dur(m)) : h('p', { class: 'muted' }, 'Put in both times to see how long you slept.'), m > 960 && h('p', { class: 'muted small' }, 'That is a long one. If it looks off, check AM and PM.'),
      h('form', { class: 'stack', onsubmit: e => { e.preventDefault(); if (bed.value && bed.value === up.value) { note.textContent = 'Those two times are the same. Change one of them.'; return; } if (!bed.value && !up.value && !s.bed && !s.up) { note.textContent = 'Pick a time first.'; return; } times = null; setSleep(J, d, { bed: bed.value, up: up.value }); J.redraw(); J.toast('Saved'); } },
        h('div', { class: 'hb-two' }, h('label', { class: 'f' }, 'Went to bed', bed), h('label', { class: 'f' }, 'Woke up', up)), note, h('button', { class: 'btn full' }, 'Save sleep')),
      d === today && h('div', { class: 'hb-two' }, h('button', { class: 'btn', onclick: () => { times = null; setSleep(J, night, { bed: nowT() }); J.redraw(); J.toast('Good night'); } }, 'Going to bed now'), h('button', { class: 'btn', onclick: () => { times = null; setSleep(J, today, { up: nowT() }); J.redraw(); J.toast('Good morning'); } }, 'I just woke up')),
      d === today && night !== today && bedNow && h('p', { class: 'muted small' }, `Bedtime noted for tonight: ${J.clock(bedNow)}.`));
    const t = h('input', { class: 'inp grow', id: 'hb-new', style: 'width:auto', value: half, maxlength: 80, placeholder: 'Add a small habit', 'aria-label': 'New habit', enterkeyhint: 'done', oninput: () => { half = t.value; } });
    const put = names => { if (list(J).length >= MOST) return J.toast(`That’s ${MOST} habits, which is the most this list holds.`); const k = add(J, names); if (!k) J.toast('That one is already on your list'); return k; };
    const small = h('section', { class: 'card' }, h('h2', {}, 'Small habits'), l.length ? h('ul', { class: 'list' }, l.map(x => habitRow(J, d, x, true))) : [h('p', { class: 'muted' }, 'Pick one or two to start, or type your own.'), h('div', { class: 'row' }, IDEAS.map(x => h('button', { class: 'chip', onclick: () => { put([x]); J.redraw(); } }, x)))],
      h('form', { class: 'row', onsubmit: e => { e.preventDefault(); if (!t.value.trim()) return t.focus(); if (put([t.value])) { half = ''; J.redraw(); document.getElementById('hb-new')?.focus({ preventScroll: true }); } } }, t, h('button', { class: 'btn pri' }, 'Add')),
      h('button', { class: 'btn full', onclick: () => J.ask(PROMPT, { title: 'Pick habits with Claude', code: true, tip: 'Answer its questions, then copy the code box and paste it here.' }) }, 'Get ideas from Claude'));
    const days = [6, 5, 4, 3, 2, 1, 0].map(k => shift(J, today, -k)), hrs = x => { const k = mins(sleep(J)[x]); return k ? String(Math.round(k / 6) / 10) : ''; };
    const row = (name, cells) => h('div', { class: 'hb-row' }, h('span', { dir: 'auto', style: 'font-weight:600' }, name), h('div', { class: 'hb-g' }, cells));
    const week = h('section', { class: 'card' }, h('h2', {}, 'Your last 7 days'), h('div', { class: 'hb-g' }, days.map(x => h('button', { class: x === d ? 'on' : '', 'aria-label': 'Open ' + J.nice(x), onclick: () => to(x) }, new Date(x + 'T12:00').toLocaleDateString('en-US', { weekday: 'short' })))),
      row('Cups of water', days.map(x => h('span', {}, cups(J, x) || '·'))), row('Hours of sleep', days.map(x => h('span', {}, hrs(x) || '·'))), l.map(x => row(x.t, days.map(k => { const on = did(J, k).includes(x.id); return h('span', { class: 'hb-dot' + (on ? ' on' : ''), role: 'img', 'aria-label': `${J.nice(k)}: ${on ? 'done' : 'not ticked'}` }); }))),
      h('p', { class: 'muted small' }, 'Just a look back. Any day is a fine day to start again.'));
    root.append(h('div', { class: 'cols' }, h('div', { class: 'stack' }, nav, small), h('div', { class: 'stack' }, rest, week)));
  },
  paste(json, J) {
    const raw = json?.habits, src = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[\n;]+/) : [], names = src.map(x => typeof x === 'string' ? x : x && typeof x === 'object' ? x.t || x.name || x.habit || x.title : '').filter(x => typeof x === 'string' && x.trim());
    if (!names.length) throw new Error('There were no habits in that code. Ask Claude to send the code box again.');
    if (list(J).length >= MOST) throw new Error(`Your list already has ${MOST} habits. Delete one first.`);
    const n = add(J, names); return n ? `Added ${n} habit${n === 1 ? '' : 's'}` : 'Those habits are already on your list';
  },
  facts(J) {
    const d = J.today(), m = mins(sleep(J)[d]), left = list(J).filter(x => !did(J, d).includes(x.id)).map(x => x.t);
    return [m && `I slept about ${dur(m)} last night.`, left.length && 'Small habits I would like to fit in today: ' + left.slice(0, 10).join(', ')].filter(Boolean);
  },
  week(d, J) {
    const m = mins(sleep(J)[d]), n = cups(J, d), ids = new Set(list(J).map(x => x.id)), k = did(J, d).filter(x => ids.has(x)).length;
    return [[m && `Slept ${dur(m)}`, n && `${n} cup${n === 1 ? '' : 's'} of water`, k && `${k} habit${k === 1 ? '' : 's'}`].filter(Boolean).join(', ')].filter(Boolean);
  },
  info: {
    'Water, sleep and habits': 'A quick place to count water and tick small habits. Tap Open for sleep times and the week.',
    'Water': 'Tap + for each cup you drink, or − to take one off. The arrows change the day for everything on this page.',
    'Sleep': 'Put in when you went to bed and when you woke up. The night belongs to the day you woke up.',
    'Small habits': 'Little things you want to do most days. Tick one when it’s done, or tap its name to change it.',
    'Your last 7 days': 'A look back at the week. Filled dots are days you ticked a habit. Tap a day to open it.'
  }
};
