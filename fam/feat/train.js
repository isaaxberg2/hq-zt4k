// Training HQ. The log, records and rest timer come from the Workout log add-on and use its storage keys. The weekly plan is the same one the Today page shows (key: gym).
import lifts, { load, cfg, best, choose, known, every, mmss, signal, wakeSound, alerts, style, hold, quiet, rid, facts as liftFacts, paste as liftPaste, pickEx } from '../addons/lifts.js';
const WK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], FULL = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const wd = d => WK[(new Date(d + 'T12:00').getDay() + 6) % 7], gap = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
const START = {
  '3 days, full body': { Mon: ['Back squat 3x8', 'Bench press 3x8', 'Barbell row 3x10', 'Plank 3x45'], Wed: ['Deadlift 3x5', 'Overhead press 3x8', 'Lat pulldown 3x10', 'Walking lunge 3x10'], Fri: ['Leg press 3x12', 'Incline dumbbell press 3x10', 'Seated cable row 3x12', 'Hanging leg raise 3x10'] },
  '4 days, upper and lower': { Mon: ['Bench press 4x6', 'Barbell row 4x8', 'Overhead press 3x8', 'Dumbbell curl 3x12'], Tue: ['Back squat 4x6', 'Romanian deadlift 3x8', 'Leg curl 3x12', 'Standing calf raise 4x12'], Thu: ['Incline dumbbell press 4x10', 'Pull-up 4x8', 'Lateral raise 3x15', 'Triceps pushdown 3x12'], Fri: ['Deadlift 4x5', 'Leg press 3x12', 'Bulgarian split squat 3x10', 'Plank 3x60'] },
  '5 days, push, pull, legs': { Mon: ['Bench press 4x8', 'Overhead press 3x8', 'Lateral raise 3x15', 'Triceps pushdown 3x12'], Tue: ['Deadlift 3x5', 'Pull-up 4x8', 'Seated cable row 3x10', 'Barbell curl 3x10'], Wed: ['Back squat 4x8', 'Leg press 3x12', 'Leg curl 3x12', 'Standing calf raise 4x15'], Fri: ['Incline bench press 4x8', 'Barbell row 4x8', 'Face pull 3x15', 'Hammer curl 3x12'], Sat: ['Easy run or fast walk, 30 minutes', 'Hip thrust 3x10', 'Plank 3x60'] }
};
const LV = [['easy', 'Easy'], ['std', 'Standard'], ['hard', 'Hard']];
// t: 'time' faster is better, 'hold' longer is better, 'count' beats a countdown (secs), 'day' five events
const CH = [
  { id: 'pushladder', n: 'Push-up ladder', t: 'time', s: 'Climb up and back down, against the clock', how: ['Do 1 push-up, rest a breath, then 2, then 3, up to the top. Then come back down to 1.', 'Same form on the last one as the first: straight body, chest low.'], easy: 'Up to 5 and back, hands on a bench or knees down. 25 push-ups in all.', std: 'Up to 8 and back. 64 push-ups in all.', hard: 'Up to 10 and back. 100 push-ups in all.' },
  { id: 'bodyladder', n: 'Bodyweight ladder', t: 'time', s: 'Squats, push-ups and sit-ups, counting down', how: ['Each round is the same number of squats, push-ups and sit-ups. The number drops every round.', 'Keep moving, but only as fast as you can keep clean reps.'], easy: 'Rounds of 10, 8, 6, 4, 2. That’s 30 of each.', std: 'Rounds of 10 down to 1. That’s 55 of each.', hard: 'Rounds of 12 down to 1. That’s 78 of each.' },
  { id: 'walk', n: 'Loaded walk', t: 'time', mi: { easy: 1, std: 3, hard: 5 }, s: 'A brisk walk with a weighted backpack', how: ['Pack the weight high and snug against your back. Walk fast, don’t run.', 'If this is new, go lighter than you think. Add distance first and weight later.'], easy: '1 mile with a light pack, 10 pounds or less.', std: '3 miles with about 20 pounds.', hard: '5 miles with about 30 pounds.' },
  { id: 'run2', n: '2-mile run', t: 'time', mi: { easy: 2, std: 2, hard: 2 }, s: 'One number that tells you a lot', how: ['Warm up for 5 to 10 minutes. Use a track (8 laps) or measure a flat route.', 'Start a little slower than feels right.'], easy: 'Run and walk as you need.', std: 'Run the whole 2 miles.', hard: 'Run it all, and make the second mile faster than the first.' },
  { id: 'pushtest', n: 'Push-up test', t: 'count', unit: 'push-ups', secs: { easy: 60, std: 120, hard: 120 }, s: 'As many good ones as you can', how: ['Start the clock and count only clean reps. You can rest in the top position.'], easy: '1 minute, knees down if you need to.', std: '2 minutes, full push-ups.', hard: '2 minutes, lifting your hands off the floor at the bottom of each one.' },
  { id: 'plank', n: 'Plank test', t: 'hold', s: 'Hold until your form breaks', how: ['Forearms down, elbows under shoulders, straight line from head to heels.', 'Stop the clock when your hips drop or rise. That’s the honest number.'], easy: 'Knees on the floor.', std: 'On your forearms and toes.', hard: 'One foot off the floor. Switch feet every 20 seconds.' },
  { id: 'rounds', n: 'Nonstop rounds', t: 'count', unit: 'rounds', secs: { easy: 600, std: 900, hard: 1200 }, s: 'How many rounds before time runs out?', how: ['One round is 6 push-ups, 10 squats, 8 lunges and 10 mountain climbers, counting each leg as one.', 'Count full rounds only. Pick a pace you can hold to the end.'], easy: '10 minutes.', std: '15 minutes.', hard: '20 minutes.' },
  { id: 'hill', n: 'Hill repeats', t: 'time', s: 'Short hill, run up, walk down', how: ['Find a hill that takes 20 to 40 seconds to run up. Stairs work too.', 'Use the same hill every time or the times won’t compare.'], easy: '5 trips.', std: '8 trips.', hard: '12 trips.' },
  { id: 'five', n: '5-event fitness day', t: 'day', s: 'Power, push, carry, core and a run in one go', how: ['Do the events in order, with up to 5 minutes of rest between them.', 'You don’t need every event to save. Next time, try to beat your own numbers.'], easy: 'Push-ups with knees down, light weights, and a run and walk mix.', std: 'Do each event as written.', hard: 'Rest only 2 minutes between events and carry heavier weights.' }
];
const EV = [['jump', 'Standing long jump', 'Best of 3 tries, in inches.', 'inches', 1], ['push', 'Push-ups', 'As many as you can in 2 minutes.', 'push-ups', 1], ['carry', 'Loaded carry', 'Carry two weights for 200 yards, as fast as you can walk.', 'time', -1], ['core', 'Plank', 'Hold until your form breaks.', 'time', 1], ['run', '2-mile run', 'Time for the whole thing.', 'time', -1]];
const ch = id => CH.find(c => c.id === id);
const days = J => { const g = J.get('gym'), d = (g && g.days) || J.me.gym || {}; return Object.fromEntries(WK.map(k => [k, [].concat(d[k] || []).filter(x => typeof x === 'string' && x.trim())])); };
const setDays = (J, d) => J.set('gym', { id: 'gym', title: 'Today’s workout', kind: 'week', ...(J.get('gym') || {}), days: d });
const res = J => J.get('train:res', []).filter(x => x && ch(x.ch)), goals = J => J.get('train:goals', []).filter(x => x && x.t);
const ui = J => J.get('train:ui', {}), setUi = (J, o) => quiet(J, () => J.set('train:ui', { ...ui(J), ...o }));
const passed = c => (c?.acc || 0) + (c?.t0 ? Date.now() - c.t0 : 0); // milliseconds, from the clock on the wall
const clk = (J, k) => J.get('train:clk:' + k, {}), setClk = (J, k, v) => quiet(J, () => J.set('train:clk:' + k, v));
const toggle = (J, k) => { const c = clk(J, k); wakeSound(J); setClk(J, k, c.t0 ? { ...c, acc: passed(c), t0: 0 } : { ...c, acc: c.acc || 0, t0: Date.now() }); };
const some = (n, a, b) => `${n} ${n === 1 ? a : b || a + 's'}`;
/** "Bench press 4x8" or "Pull-ups 4 sets" as {n, sets, reps}; anything else is just something to check off. */
export function parse(J, t) { const m = /^(.+?)[,:]?\s+(\d{1,2})\s*(?:[x×]|sets?\b(?:\s+of)?)\s*(\d+)?/i.exec(t), k = known(J, m ? m[1] : t); return m || k ? { n: k?.n || m[1].trim(), sets: m ? +m[2] : 0, reps: m?.[3] ? +m[3] : 0, same: !!k } : null; }
const ticks = J => { const s = J.get('ck:gym', {}); return s.day === J.today() ? s.on || [] : []; }; // the same checkmarks as the Today page
const swap = J => { const s = ui(J).swap; return s?.day === J.today() && WK.includes(s.use) ? s.use : wd(J.today()); };
const better = (c, a, b) => c.t === 'time' ? a < b : a > b;
const top = (J, c, lv, list = res(J)) => list.filter(x => x.ch === c.id && x.lv === lv && x.v > 0).reduce((m, x) => !m || better(c, x.v, m.v) ? x : m, null);
const evTop = (J, lv, k, sign, list = res(J)) => list.filter(x => x.ch === 'five' && x.lv === lv && x.ev?.[k] > 0).reduce((m, x) => !m || (sign > 0 ? x.ev[k] > m : x.ev[k] < m) ? x.ev[k] : m, 0);
const val = (c, v) => c.t === 'count' ? `${v} ${v === 1 ? c.unit.replace(/s$/, '') : c.unit}` : mmss(v);
const evVal = (e, v) => e[3] === 'time' ? mmss(v) : `${v} ${e[3]}`;

const CSS = `.tr-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.tr-tabs .chip{padding:12px 6px}@media(min-width:700px){.tr-tabs{grid-template-columns:repeat(6,1fr)}}
.tr-clock{font:700 clamp(58px,19vw,84px)/1 Display,system-ui;font-variant-numeric:tabular-nums;text-align:center;padding:8px 0 2px}.tr-c{text-align:center}.tr-go .btn{flex:1}.tr-three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.tr-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.tr .inp,.trs .inp{min-width:0;max-width:100%}.trs input[type=date]{-webkit-appearance:none;appearance:none;min-height:48px}.tr ul.tr-how{margin:0;padding-inline-start:20px;display:flex;flex-direction:column;gap:6px}.tr-lv{display:flex;flex-direction:column;gap:2px}.tr-warn{color:var(--warn);font-weight:600}
.tr-ev{display:flex;flex-direction:column;gap:8px;padding:12px 0;border-bottom:1px solid var(--line)}.tr-ev:last-of-type{border:0}.tr-sheet{width:100%;border-radius:14px;display:block}.tr summary{font-weight:600;padding:12px 0;cursor:pointer}.tr .job[aria-pressed]{align-items:center}`;
const F = (h, l, ...i) => h('label', { class: 'f' }, l, i);
function timeIn(J, v, change) { // minutes and seconds, easy to type on a phone
  const { h } = J, a = h('input', { class: 'inp', type: 'number', inputmode: 'numeric', min: 0, placeholder: '0', value: v ? Math.floor(v / 60) : '' }), b = h('input', { class: 'inp', type: 'number', inputmode: 'numeric', min: 0, max: 59, placeholder: '00', value: v ? Math.floor(v % 60) : '' }), f = () => change(Math.round((+a.value || 0) * 60 + (+b.value || 0))); a.oninput = b.oninput = f;
  return h('div', { class: 'tr-two' }, F(h, 'Minutes', a), F(h, 'Seconds', b));
}
let lock = null, noLock = false; const awake = async on => { if (noLock) return; try { if (on && !lock && !document.hidden) { lock = 'wait'; const l = await navigator.wakeLock.request('screen'); lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); } else if (!on && lock?.release) { const l = lock; lock = null; await l.release(); } } catch { lock = null; noLock = true; } }; // keeps the screen on while a clock runs, where the phone allows it

/* ---- Today ---- */
function editPlan(J, redraw) {
  const { h } = J, d = days(J), f = {}, body = WK.map(k => { f[k] = h('textarea', { class: 'inp', style: 'min-height:96px' }); f[k].value = d[k].join('\n'); return F(h, FULL[k], f[k]); });
  const close = J.sheet('Edit my week', h('div', { class: 'stack trs' }, h('p', { class: 'muted small' }, 'One thing per line, like “Bench press 4x8”. Leave a day empty to rest. This is the same plan your Today page shows.'), body, h('button', { class: 'btn pri full', onclick: () => { setDays(J, Object.fromEntries(WK.map(k => [k, f[k].value.split('\n').map(x => x.trim().slice(0, 200)).filter(Boolean).slice(0, 20)]))); close(); redraw(); J.toast('Saved'); } }, 'Save'),
    h('details', {}, h('summary', { style: 'font-weight:600;padding:10px 0;cursor:pointer' }, 'Start from a ready-made week'), h('div', { class: 'stack' }, Object.entries(START).map(([n, p]) => h('button', { class: 'btn full', onclick: () => { for (const k of WK) f[k].value = (p[k] || []).join('\n'); J.toast('Filled in. Tap Save to keep it.'); } }, n))))));
}
function session(J, redraw) {
  const { h } = J, d = days(J), k = swap(J), own = wd(J.today()), l = d[k], on = ticks(J), log = load(J).log.filter(x => x.day === J.today()), any = WK.some(x => d[x].length);
  const sel = h('select', { class: 'inp', onchange: () => { setUi(J, { swap: { day: J.today(), use: sel.value } }); redraw(); } }, WK.filter(x => d[x].length || x === own).map(x => h('option', { value: x }, `${FULL[x]}${x === own ? ' (today)' : ''}: ${d[x].length ? d[x].length === 1 ? d[x][0] : some(d[x].length, 'thing') : 'rest'}`))); sel.value = k;
  const flip = t => { J.set('ck:gym', { day: J.today(), on: on.includes(t) ? on.filter(x => x !== t) : [...on, t] }); redraw(); };
  return h('section', { class: 'card' }, h('h2', {}, 'Today’s session', h('button', { class: 'btn sm', onclick: () => editPlan(J, redraw) }, 'Edit week')), any && F(h, 'Which day are you doing?', sel),
    !any ? h('p', { class: 'muted' }, 'No plan yet. Tap Edit week to write one or start from a ready-made week, or let Claude build it for you.') : !l.length ? h('p', { class: 'muted' }, 'Rest day. Take it, or pick another day above.') : h('ul', { class: 'list' }, l.map(t => {
      const p = parse(J, t), e = p && log.find(x => x.ex.toLowerCase() === p.n.toLowerCase()), n = e?.sets.length || 0, ok = on.includes(t) || (p?.sets > 0 && n >= p.sets);
      return h('li', { class: 'item' }, h('button', { class: 'tick' + (ok ? ' on' : ''), 'aria-label': `${ok ? 'Uncheck' : 'Check'} ${t}`, 'aria-pressed': String(ok), onclick: () => ok && !on.includes(t) ? J.toast('This is checked because you logged every set') : flip(t) }), h('span', { class: 'grow' }, t, p && h('small', {}, n ? `${p.sets ? `${n} of ${p.sets}` : n} sets logged` : p.same && !t.toLowerCase().includes(p.n.toLowerCase()) ? `Logs as ${p.n}` : '')),
        p && h('button', { class: 'btn sm', 'aria-label': `Log ${p.n}`, onclick: () => { choose(J, p.n); setUi(J, { v: 'log' }); redraw(true); } }, 'Log')); })),
    h('button', { class: 'btn full', onclick: () => { setUi(J, { v: 'claude' }); redraw(true); } }, 'Have Claude build my program'));
}

/* ---- Challenges ---- */
function chList(J, redraw) {
  const { h } = J, open = id => { setUi(J, { ch: id, sc: null, ev: null }); setClk(J, 'ch', {}); redraw(true); };
  return h('section', { class: 'card' }, h('h2', {}, 'Challenges'), h('p', {}, 'Stop if you feel sharp pain or get dizzy. The score can wait.'), h('button', { class: 'btn pri full', onclick: () => { const last = ui(J).rnd, l = CH.filter(c => c.id !== last), c = l[Math.floor(Math.random() * l.length)]; setUi(J, { rnd: c.id }); open(c.id); } }, 'Pick one for me'),
    h('div', { class: 'jobs' }, CH.map(c => { const b = LV.map(([k, n]) => { const x = top(J, c, k); return x && `${n} ${val(c, x.v)}`; }).filter(Boolean), t = c.t === 'day' ? res(J).filter(x => x.ch === 'five').length : 0; return h('button', { class: 'job', onclick: () => open(c.id) }, h('span', { class: 'grow' }, h('b', {}, c.n), h('span', {}, c.s), (b.length > 0 || t > 0) && h('span', { style: 'color:var(--ink);font-weight:600' }, t ? `Done ${some(t, 'time')}` : 'Best: ' + b.join(', ')))); })));
}
function chPage(J, c, redraw) {
  const { h } = J, u = ui(J), lv = u.lv || 'std', count = c.t === 'count', lim = count && c.secs[lv], day = c.t === 'day', k = clk(J, 'ch'), run = !!k.t0, b = top(J, c, lv), clock = h('div', { class: 'tr-clock', role: 'timer', 'aria-label': 'Challenge clock' }), msg = h('p', { class: 'muted tr-c', role: 'status' }); let sc = u.sc || 0; const ev = { ...(u.ev || {}) };
  const running = J.get('train:clk:ch', {}).t0; if (count && running && passed(k) >= lim * 1000 + 6e5) setClk(J, 'ch', { acc: lim * 1000, t0: 0, rang: 1 });
  every(clock, () => { const x = clk(J, 'ch'), e = passed(x) / 1000; awake(!!x.t0); if (!count) { clock.textContent = mmss(e); return; } const left = lim - e; clock.textContent = mmss(Math.ceil(Math.max(0, left))); if (left <= 0) { msg.textContent = `Time. How many ${c.unit} did you get?`; if (x.t0 && !x.rang) { setClk(J, 'ch', { acc: lim * 1000, t0: 0, rang: 1 }); if (left > -2) signal(J, true); awake(false); setTimeout(redraw); } } });
  const stop = f => { const s = Math.round(passed(clk(J, 'ch')) / 1000); setClk(J, 'ch', { acc: s * 1000, t0: 0 }); awake(false); f(s); redraw(); };
  const over = count && passed(k) >= lim * 1000;
  const save = () => {
    if (day) { const e = Object.fromEntries(EV.map(x => [x[0], +ev[x[0]] || 0]).filter(x => x[1] > 0)); if (!Object.keys(e).length) return J.toast('Fill in at least one event first'); if (Object.values(e).some(v => v > 36000)) return J.toast('One of those numbers looks too big. Check it and try again.'); const old = res(J), had = old.some(x => x.ch === 'five' && x.lv === lv), beat = EV.filter(x => { const t = evTop(J, lv, x[0], x[4], old); return t && e[x[0]] && (x[4] > 0 ? e[x[0]] > t : e[x[0]] < t); }).length; J.set('train:res', [...old, { id: rid(), ch: 'five', lv, day: J.today(), ev: e }]); J.toast(!had ? 'Saved. Now you have numbers to beat.' : beat ? `You beat your best in ${some(beat, 'event')}` : 'Saved'); }
    else { const v = count ? Math.round(+sc || 0) : +sc || 0; if (!(v > 0)) return J.toast(count ? `Type how many ${c.unit} you did` : 'Use the timer or type your time first'); if (v > 86400) return J.toast('That number looks too big. Check it and try again.'); J.set('train:res', [...res(J), { id: rid(), ch: c.id, lv, day: J.today(), v }]); J.toast(!b ? 'Saved. That’s your number to beat.' : better(c, v, b.v) ? 'New best' : 'Saved'); }
    setUi(J, { sc: null, ev: null }); setClk(J, 'ch', {}); awake(false); redraw();
  };
  const past = res(J).filter(x => x.ch === c.id && x.lv === lv).reverse(), pace = v => c.mi ? `, ${mmss(v / c.mi[lv])} a mile` : '', btn = (l, f, p) => h('button', { class: 'btn' + (p ? ' pri' : ''), onclick: f }, l);
  const num = (v, l, f) => F(h, l, h('input', { class: 'inp', type: 'number', inputmode: 'numeric', min: 0, value: v || '', oninput: e => f(e.target.value) }));
  const del = x => { const at = J.get('train:res', []).findIndex(y => y.id === x.id); J.set('train:res', res(J).filter(y => y.id !== x.id)); redraw(); J.toast('Deleted', () => { const l = res(J); if (!l.some(y => y.id === x.id)) l.splice(at, 0, x); J.set('train:res', l); redraw(); }); };
  return h('section', { class: 'card' }, h('h2', {}, c.n, h('button', { class: 'btn sm', onclick: () => { setUi(J, { ch: null, sc: null, ev: null }); setClk(J, 'ch', {}); awake(false); redraw(true); } }, 'All challenges')), h('ul', { class: 'tr-how' }, c.how.map(x => h('li', {}, x))),
    h('div', { class: 'row', role: 'group', 'aria-label': 'How hard' }, LV.map(([v, n]) => h('button', { class: 'chip' + (lv === v ? ' on' : ''), 'aria-pressed': String(lv === v), disabled: run && lv !== v, onclick: () => { setUi(J, { lv: v }); if (count) setClk(J, 'ch', {}); redraw(); } }, n))), h('p', {}, h('b', {}, c[lv])),
    !day && h('p', { class: 'muted' }, b ? `Best: ${val(c, b.v)}${pace(b.v)}, ${J.nice(b.day)}` : 'No score yet at this level.'), clock, msg,
    h('div', { class: 'row tr-go' }, !over && btn(run ? 'Pause' : k.acc ? 'Keep going' : 'Start', () => { toggle(J, 'ch'); redraw(); }, !run), !day && !count && (run || k.acc > 0) && btn('Finish', () => stop(s => setUi(J, { sc: s })), true), (run || k.acc > 0) && btn('Reset', () => { setClk(J, 'ch', {}); awake(false); redraw(); })),
    day ? h('div', {}, EV.map(x => { const [id, n, how, unit, sign] = x, t = evTop(J, lv, id, sign), set = v => { ev[id] = +v || 0; setUi(J, { ev: { ...ev } }); }; return h('div', { class: 'tr-ev' }, h('h3', {}, n), h('p', { class: 'muted small' }, how + (t ? ` Best: ${evVal(x, t)}.` : '')), unit === 'time' ? [timeIn(J, ev[id], set), (run || k.acc > 0) && btn('Use the clock’s time', () => { stop(s => set(s)); setClk(J, 'ch', {}); redraw(); })] : num(ev[id], unit === 'inches' ? 'Inches' : 'How many', set)); }))
      : count ? num(sc, `How many ${c.unit}?`, v => { sc = v; setUi(J, { sc: +v || 0 }); }) : [h('h3', {}, 'Your time'), timeIn(J, sc, v => { sc = v; setUi(J, { sc: v }); })],
    h('button', { class: 'btn pri full', onclick: save }, 'Save my score'), count && alerts(J, redraw),
    past.length > 0 && [h('h3', {}, 'Your scores'), h('ul', { class: 'list' }, past.slice(0, 20).map(x => h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, day ? J.nice(x.day) : val(c, x.v)), h('small', {}, day ? EV.filter(e => x.ev?.[e[0]]).map(e => `${e[1]} ${evVal(e, x.ev[e[0]])}`).join(', ') : J.nice(x.day) + pace(x.v))), h('button', { class: 'x', 'aria-label': `Delete score from ${J.nice(x.day)}`, onclick: () => del(x) }, '×'))))]);
}

/* ---- Timers ---- */
function watch(J, redraw) {
  const { h } = J, k = clk(J, 'sw'), t = h('div', { class: 'tr-clock', role: 'timer', 'aria-label': 'Stopwatch' }), laps = k.laps || []; every(t, () => { const x = clk(J, 'sw'), e = passed(x) / 1000; t.textContent = e < 3600 ? `${mmss(e)}.${Math.floor(e * 10) % 10}` : mmss(e); });
  return h('section', { class: 'card' }, h('h2', {}, 'Stopwatch'), t, h('div', { class: 'row tr-go' }, h('button', { class: 'btn pri', onclick: () => { toggle(J, 'sw'); redraw(); } }, k.t0 ? 'Pause' : k.acc ? 'Keep going' : 'Start'), k.t0 > 0 && h('button', { class: 'btn', onclick: () => { const x = clk(J, 'sw'); setClk(J, 'sw', { ...x, laps: [...(x.laps || []), passed(x)].slice(-99) }); redraw(); } }, 'Lap'), (k.t0 || k.acc) > 0 && h('button', { class: 'btn', onclick: () => { setClk(J, 'sw', {}); redraw(); } }, 'Reset')),
    laps.length > 0 && h('ul', { class: 'list' }, laps.map((v, i) => h('li', { class: 'item' }, h('span', { class: 'grow' }, `Lap ${i + 1}`), h('b', {}, mmss((v - (laps[i - 1] || 0)) / 1000)), h('span', { class: 'muted' }, mmss(v / 1000)))).reverse()));
}
const LEAD = 10; // seconds to get ready
export function phase(iv, e) { // where an interval workout is after e seconds
  if (e < LEAD) return { k: 'ready', n: 1, left: LEAD - e }; e -= LEAD; const c = iv.work + iv.rest, all = iv.rounds * c - iv.rest; if (e >= all) return { k: 'done', n: iv.rounds, left: 0 }; const n = Math.floor(e / c), i = e - n * c; return i < iv.work ? { k: 'work', n: n + 1, left: iv.work - i } : { k: 'rest', n: n + 1, left: c - i };
}
function intervals(J, redraw) {
  const { h } = J, s = { work: 40, rest: 20, rounds: 8, ...J.get('train:iv', {}) }, k = clk(J, 'iv'), live = !!(k.t0 || k.acc), iv = live ? k.iv : s, t = h('div', { class: 'tr-clock', role: 'timer', 'aria-label': 'Interval timer' }), msg = h('p', { class: 'tr-c', role: 'status', style: 'font:700 22px Display' }), bar = h('i'); let was = null;
  every(t, () => { if (!live) { t.textContent = mmss(iv.work); return; } const x = clk(J, 'iv'), p = phase(iv, passed(x) / 1000), key = p.k + p.n, len = p.k === 'work' ? iv.work : p.k === 'rest' ? iv.rest : LEAD; awake(!!x.t0 && p.k !== 'done'); t.textContent = mmss(Math.ceil(p.left)); const m = p.k === 'ready' ? 'Get ready' : p.k === 'done' ? 'Done. Nice work.' : `${p.k === 'work' ? 'Work' : 'Rest'}, round ${p.n} of ${iv.rounds}`; if (msg.textContent !== m) msg.textContent = m; bar.style.width = p.k === 'done' ? '100%' : `${100 - p.left / len * 100}%`;
    if (was !== null && was !== key && x.t0 && len - p.left < 2) signal(J, p.k !== 'rest'); was = key; if (p.k === 'done' && x.t0) { if (passed(x) / 1000 - (LEAD + iv.rounds * (iv.work + iv.rest) - iv.rest) < 2) signal(J, true); setClk(J, 'iv', { ...x, acc: passed(x), t0: 0, fin: 1 }); awake(false); setTimeout(redraw); } });
  const f = (key, l, max) => F(h, l, h('input', { class: 'inp', type: 'number', inputmode: 'numeric', min: key === 'rest' ? 0 : 1, max, value: s[key], onchange: e => { const v = Math.round(+e.target.value); if (!(v >= (key === 'rest' ? 0 : 1) && v <= max)) { J.toast(`Use a number from ${key === 'rest' ? 0 : 1} to ${max}`); return redraw(); } quiet(J, () => J.set('train:iv', { ...s, ...J.get('train:iv', {}), [key]: v })); redraw(); } }));
  return h('section', { class: 'card' }, h('h2', {}, 'Interval timer'), live && msg, t, live && h('div', { class: 'bar', 'aria-hidden': 'true' }, bar), !live && h('div', { class: 'tr-three' }, f('work', 'Work, sec', 3600), f('rest', 'Rest, sec', 3600), f('rounds', 'Rounds', 99)), !live && h('p', { class: 'muted small' }, `${mmss(iv.rounds * (iv.work + iv.rest) - iv.rest)} in all, plus ${LEAD} seconds to get ready.`),
    h('div', { class: 'row tr-go' }, !k.fin && h('button', { class: 'btn pri', onclick: () => { if (!live) { const x = { work: 40, rest: 20, rounds: 8, ...J.get('train:iv', {}) }; wakeSound(J); setClk(J, 'iv', { acc: 0, t0: Date.now(), iv: x }); } else toggle(J, 'iv'); awake(!!clk(J, 'iv').t0); redraw(); } }, k.t0 ? 'Pause' : live ? 'Keep going' : 'Start'), live && h('button', { class: 'btn' + (k.fin ? ' pri' : ''), onclick: () => { setClk(J, 'iv', {}); awake(false); redraw(); } }, k.fin ? 'Start over' : 'Stop')), alerts(J, redraw));
}

/* ---- Goals ---- */
const goalNow = (J, g) => { if (g.k !== 'lift') return g.now || 0; const u = cfg(J).unit, b = best(J, g.ex).top?.w || 0; return u === (g.u || 'lb') ? b : Math.round((u === 'kg' ? b * 2.2046226 : b / 2.2046226) * 10) / 10; };
const until = (J, d) => { const n = gap(J.today(), d); return n < 0 ? `${some(-n, 'day')} ago` : n === 0 ? 'Today' : `${some(n, 'day')} to go`; };
function goalSheet(J, kind, g, redraw) {
  const { h } = J, err = h('p', { class: 'tr-warn', role: 'alert' }), i = (v, a = {}) => h('input', { class: 'inp', value: v ?? '', ...a }), n = { type: 'number', inputmode: 'decimal', step: 'any', min: 0 }, u = g?.u || cfg(J).unit; let ex = g?.ex || '', time = g?.time || 0;
  const t = i(g?.t, { maxlength: 60 }), target = i(g?.goal, n), now = i(g?.now, n), d = i(g?.d, { type: 'date' }), pick = h('button', { class: 'btn full', onclick: () => pickEx(J, x => { ex = x; pick.textContent = x; }) }, ex || 'Pick an exercise');
  const body = kind === 'lift' ? [pick, F(h, `Weight to hit, ${u}`, target), h('p', { class: 'muted small' }, 'It fills in from your log. The heaviest set you’ve saved is where you are now.')] : kind === 'race' ? [F(h, 'Race or event', t), F(h, 'Day', d), h('h3', {}, 'Goal time (optional)'), timeIn(J, time, v => { time = v; })] : [F(h, 'What are you going for?', t), F(h, 'Goal number', target), F(h, 'Where you are now', now)];
  const close = J.sheet(g ? 'Edit goal' : kind === 'lift' ? 'New lift goal' : kind === 'race' ? 'New race or event' : 'New goal', h('div', { class: 'stack trs' }, body, err, h('button', { class: 'btn pri full', onclick: () => {
    if (kind === 'lift' && !ex) return void (err.textContent = 'Pick an exercise first.'); if (kind !== 'lift' && !t.value.trim()) return void (err.textContent = 'Give it a name first.'); if (kind !== 'race' && !(+target.value > 0)) return void (err.textContent = 'Type the number you want to reach.'); if (kind === 'race' && !d.value) return void (err.textContent = 'Pick the day it happens.');
    const x = { id: g?.id || rid(), k: kind, t: kind === 'lift' ? ex : t.value.trim(), ...(kind === 'lift' ? { ex, goal: +target.value, u } : kind === 'race' ? { d: d.value, time } : { goal: +target.value, now: Math.max(0, +now.value || 0), from: g?.from ?? Math.max(0, +now.value || 0) }) }; J.set('train:goals', g ? goals(J).map(y => y.id === g.id ? x : y) : [...goals(J), x]); close(); redraw(); J.toast('Saved'); } }, 'Save goal')));
}
function goalCard(J, redraw) {
  const { h } = J, l = goals(J).slice().sort((a, b) => (a.d || '9999').localeCompare(b.d || '9999')), del = g => { const at = goals(J).findIndex(x => x.id === g.id); J.set('train:goals', goals(J).filter(x => x.id !== g.id)); redraw(); J.toast(`Deleted ${g.t}`, () => { const a = goals(J); if (!a.some(x => x.id === g.id)) a.splice(at, 0, g); J.set('train:goals', a); redraw(); }); };
  return h('section', { class: 'card' }, h('h2', {}, 'Goals'), l.length ? h('ul', { class: 'list' }, l.map(g => { const n = goalNow(J, g), pct = g.goal ? Math.max(0, Math.min(100, n / g.goal * 100)) : 0, hit = g.goal > 0 && n >= g.goal, un = g.k === 'lift' ? ` ${g.u || 'lb'}` : '';
    return h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, g.t), g.k === 'race' ? h('small', {}, `${until(J, g.d)}, ${J.nice(g.d)}${g.time ? `. Goal time ${mmss(g.time)}` : ''}`) : [h('small', {}, `${n || 0} of ${g.goal}${un}${hit ? '. You got it.' : ''}`), h('div', { class: 'bar', style: 'margin-top:6px', role: 'progressbar', 'aria-label': g.t, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(pct) }, h('i', { style: `width:${pct}%` }))]), h('button', { class: 'btn sm', 'aria-label': 'Edit ' + g.t, onclick: () => goalSheet(J, g.k, g, redraw) }, 'Edit'), h('button', { class: 'x', 'aria-label': 'Delete ' + g.t, onclick: () => del(g) }, '×')); })) : h('p', { class: 'muted' }, 'Pick one thing to chase. A lift, a race, or any number you want to move.'),
    h('div', { class: 'stack', style: 'gap:8px' }, h('button', { class: 'btn full', onclick: () => goalSheet(J, 'lift', null, redraw) }, 'Add a lift goal'), h('button', { class: 'btn full', onclick: () => goalSheet(J, 'race', null, redraw) }, 'Add a race or event'), h('button', { class: 'btn full', onclick: () => goalSheet(J, 'num', null, redraw) }, 'Add any other number')));
}

/* ---- Claude ---- */
const PROGRAM = J => `Build me a weekly training program. Today is ${J.today()}.

Ask me these one at a time, with choices I can pick from: my main goal, how many days a week and how long each time, what equipment I have, how long I've been training, and any injuries or things that hurt. If I mention pain or a health condition, tell me to check with a doctor or physical therapist before that part, and leave out moves that load it.

Then show me the week in plain words, with how to add weight over the next 4 weeks and when to back off. Let me change it. Only when I say it's good, end with one code block I can copy, only valid JSON with straight quotes, in exactly this shape. Leave rest days as empty lists:
{"week":{"Mon":["Bench press 4x8","Barbell row 4x10"],"Tue":[],"Wed":["Easy run, 30 minutes"],"Thu":[],"Fri":[],"Sat":[],"Sun":[]}}
Write each lift as name, sets x reps, with common exercise names. For holds like planks, use seconds for reps. Then tell me: "Copy that box, go back to your page, and tap Paste Claude's answer here."`;
const FORM = `Check my form on a lift. I'm adding photos: still frames from my video, in order, or pictures I took. If I only have a video, tell me my page can turn it into one picture of 6 frames.

First ask me which exercise it is, the weight and reps, and whether anything hurts. Then:
- Say what you can and can't see from this angle. Don't guess about parts that are hidden or blurry, and don't claim to see movement between frames.
- Tell me two things that look good.
- Give me the one or two fixes that matter most, each with a cue I can remember and a drill or lighter version to practice.
- Tell me the best angle to film next time.
If something hurts, tell me to stop that lift and see a doctor or physical therapist. You're giving tips from pictures, not an in-person check.`;
const JOB = `Help me with work: a resume, an application or getting ready for an interview. Ask me which one, and the job I'm going for. If I have a posting, ask me to paste it.

I have military experience, and I want it explained in plain civilian words that a hiring manager gets right away. Ask me for the facts one at a time: what I did day to day, how many people I worked with or was responsible for, equipment or money I looked after, training I finished, problems I solved, and any results with numbers. Also ask about other jobs and school.

Rules: use only facts I give you. Never invent or round up a title, date, number, award or duty. If something is missing, ask me or leave a blank in [brackets]. No jargon or abbreviations. Leave out anything sensitive, and remind me to do the same. Keep the resume to one page, start lines with what I did and what came of it, and match the posting only where it's true. At the end, list every claim so I can check that each one is right.`;
const MEALS = J => `Give me meal ideas for training. Ask me these first, one at a time: my goal, allergies and foods I don't eat, how many people I'm cooking for, my budget, how much time I have, and what I have to cook with.

Then give me 3 breakfasts, 3 lunches, 3 dinners and 3 snacks that are quick, filling and high in protein, with a rough protein number for each, marked as an estimate. Include what to eat before and after a workout. Real food first, no pushing supplements, and no crash diets or cutting out whole food groups. If I have a health condition, tell me to check with a doctor.${load(J).log.length ? '\n\n' + liftFacts(J).join('\n') : ''}

Finish with one short shopping list.`;
async function frames(file) { // six stills from a video, side by side, made on this phone
  const url = URL.createObjectURL(file), v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto';
  const on = (n, ms = 8000) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), ms); v.addEventListener(n, () => { clearTimeout(t); ok(); }, { once: true }); v.addEventListener('error', () => { clearTimeout(t); no(new Error('bad')); }, { once: true }); });
  try {
    const m = on('loadeddata', 15000); v.src = url; v.load(); await m; if (!isFinite(v.duration)) { const d = on('durationchange'); v.currentTime = 1e6; await d; }
    const D = v.duration; if (!(D > 0) || !v.videoWidth) throw new Error('bad'); const w = Math.min(480, v.videoWidth), hh = Math.round(w * v.videoHeight / v.videoWidth), c = document.createElement('canvas'); c.width = w * 3; c.height = hh * 2; const g = c.getContext('2d');
    for (let i = 0; i < 6; i++) { const s = on('seeked'); v.currentTime = D * (i + .5) / 6; await s; const x = i % 3 * w, y = Math.floor(i / 3) * hh; g.drawImage(v, x, y, w, hh); g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(x, y, w * .13, w * .13); g.fillStyle = '#fff'; g.font = `700 ${w * .09}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, x + w * .065, y + w * .07); }
    return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('bad')), 'image/jpeg', .85));
  } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
}
function claude(J) {
  const { h } = J, job = (i, t, s, f) => h('button', { class: 'job', onclick: f }, h('i', { html: J.icon(i) }), h('span', { class: 'grow' }, h('b', {}, t), h('span', {}, s)));
  const out = h('div', { class: 'stack' }), file = h('input', { type: 'file', accept: 'video/*', class: 'inp', onchange: async () => { const f = file.files[0]; if (!f) return; out.replaceChildren(h('p', { role: 'status' }, 'Pulling out 6 frames...')); try { const b = await frames(f), pic = new File([b], 'form-check.jpg', { type: 'image/jpeg' }), url = URL.createObjectURL(b), share = navigator.canShare?.({ files: [pic] }); if (!out.isConnected) return URL.revokeObjectURL(url);
    const gone = new MutationObserver(() => { if (!im.isConnected) { URL.revokeObjectURL(url); gone.disconnect(); } }), im = h('img', { src: url, class: 'tr-sheet', alt: 'Six numbered frames from your video, in order' }); out.replaceChildren(im, share ? h('button', { class: 'btn full', onclick: () => navigator.share({ files: [pic] }).catch(e => { if (e.name !== 'AbortError') J.toast('Could not share. Press and hold the picture to save it.'); }) }, 'Save or share the picture') : h('a', { class: 'btn full', href: url, download: 'form-check.jpg' }, 'Save the picture'), h('p', { class: 'muted small' }, 'Then tap Check my form and add this picture in Claude.')); gone.observe(document.body, { childList: true, subtree: true }); } catch { out.replaceChildren(h('p', { class: 'tr-warn', role: 'alert' }, 'That video could not be opened here. Try a shorter clip, or pause it in your photos app and take a few screenshots.')); } } });
  return [h('section', { class: 'card' }, h('h2', {}, 'Ask Claude for training'), h('div', { class: 'jobs' }, job('gym', 'Build my program', 'Goal, days, equipment and injuries, then a week you can use', () => J.ask(PROGRAM(J), { title: 'Build my program', code: true, tip: 'Answer the questions. When Claude gives you the code box, copy it and come back here. It replaces your weekly plan, and Undo brings the old one back.' })), job('eye', 'Check my form', 'Add photos, or frames from a video', () => J.ask(FORM, { title: 'Check my form', tip: 'In Claude, tap + and add your photos. Got a video? Make a picture from it first, right below on this page.' })), job('pen', 'Job help', 'Resume, applications and interviews, in plain words', () => J.ask(JOB, { title: 'Job help', tip: 'It asks for the facts and only uses what you tell it. Read every line before you send it to anyone.' })), job('food', 'Meal ideas for training', 'Quick, filling and high in protein', () => J.ask(MEALS(J), { title: 'Meal ideas for training' })))),
    h('section', { class: 'card' }, h('h2', {}, 'Video to picture'), h('p', { class: 'muted' }, 'Claude reads pictures, not videos. Pick a short clip of one or two reps and this turns it into one picture with 6 frames. The video stays on your phone.'), F(h, 'Your video', file), out)];
}

const VIEWS = [['today', 'Session'], ['log', 'Log'], ['ch', 'Challenges'], ['time', 'Timers'], ['goals', 'Goals'], ['claude', 'Claude']];
const INFO = {
  'Today’s session': 'What’s on your plan today. Tap Log to record sets, or the circle to check it off. Doing a different day? Pick it from the list.', 'Challenges': 'Short tests you can repeat. Pick a level, use the clock and save your score. Your best shows on each one.', 'Stopwatch': 'Start, pause and mark laps. It keeps the right time even if your screen locks.', 'Interval timer': 'Set how long to work, how long to rest and how many rounds. It counts you through it.',
  'Goals': 'A lift, a race or any number you want to reach. Lift goals update by themselves from your log.', 'Ask Claude for training': 'Four jobs Claude does well for training and work. Tap one and it opens with the words ready.', 'Video to picture': 'Turns a clip of your lift into one picture that Claude can look at for a form check.', 'Training': 'Your next goal and a quick way into Training HQ.'
};
export default {
  title: 'Training HQ', short: 'Train', icon: 'gym', about: 'Your weekly plan, workout log, challenges, timers and goals.',
  mount(el, J) {
    style(J); const { h } = J; if (!document.getElementById('tr-css')) document.head.append(h('style', { id: 'tr-css' }, CSS)); const box = h('div', { class: 'stack tr' }); el.append(box);
    const draw = () => { const u = ui(J), v = VIEWS.some(x => x[0] === u.v) ? u.v : 'today', c = v === 'ch' && ch(u.ch), body = h('div', { class: 'stack' }); box.replaceChildren(h('div', { class: 'tr-tabs', role: 'group', 'aria-label': 'Training sections' }, VIEWS.map(([k, l]) => h('button', { class: 'chip' + (v === k ? ' on' : ''), 'aria-pressed': String(v === k), onclick: () => { setUi(J, { v: k }); redraw(); } }, l))), body);
      if (v === 'log') lifts.page(body, J); else body.append(...[].concat(v === 'today' ? session(J, redraw) : v === 'ch' ? (c ? chPage(J, c, redraw) : chList(J, redraw)) : v === 'time' ? h('div', { class: 'cols' }, intervals(J, redraw), watch(J, redraw)) : v === 'goals' ? goalCard(J, redraw) : claude(J))); };
    const keep = hold(box, draw), redraw = up => { keep(); if (up) scrollTo(0, 0); }; draw();
  },
  paste(json, J) {
    if (json?.lifts) { setUi(J, { v: 'log' }); return liftPaste(json, J); }
    const w = json?.week?.days || json?.week, d = {}, line = x => typeof x === 'string' ? x : x && typeof x === 'object' ? [x.name || x.ex || x.exercise || x.t || '', x.sets && x.reps ? `${x.sets}x${x.reps}` : ''].join(' ') : '';
    for (const k of WK) { const key = Object.keys(w || {}).find(x => x.trim().slice(0, 3).toLowerCase() === k.toLowerCase()), v = key && w[key]; d[k] = [].concat(v?.items || v?.exercises || v || []).map(x => line(x).trim().slice(0, 200)).filter(x => x && !/^rest( day)?\.?$/i.test(x)).slice(0, 20); }
    const n = WK.filter(k => d[k].length).length; if (!n) throw new Error('That program had no training days in it. Ask Claude to make the code box again.'); setDays(J, d); setUi(J, { v: 'today', swap: null }); return `Your new week is in: ${some(n, 'training day')}`;
  },
  facts(J) { const g = goals(J).filter(x => x.k === 'race' && x.d >= J.today()).sort((a, b) => a.d.localeCompare(b.d))[0], l = days(J)[wd(J.today())]; return [!J.cfg().gym && l.length && 'Workout planned: ' + l.join(', '), ...liftFacts(J), g && `Training for: ${g.t}, ${J.nice(g.d)} (${until(J, g.d).toLowerCase()})`].filter(Boolean); },
  week(d, J) { const l = days(J)[wd(d)]; return [l.length && 'Workout: ' + l.join(', '), ...goals(J).filter(g => g.k === 'race' && g.d === d).map(g => g.t)].filter(Boolean); }, // same wording as core's weekly(), so the two can be deduped
  home(el, J) {
    style(J); const { h } = J, l = days(J)[swap(J)], g = goals(J).filter(x => x.k !== 'race' || x.d >= J.today()).sort((a, b) => (a.d || '9999').localeCompare(b.d || '9999'))[0], n = load(J).log.filter(x => x.day === J.today()).reduce((a, e) => a + e.sets.length, 0), go = v => { setUi(J, { v, ch: null }); J.go('star'); };
    el.append(h('section', { class: 'card' }, h('h2', {}, 'Training'), h('p', { class: n || l.length ? '' : 'muted' }, n ? `${some(n, 'set')} logged today.` : l.length ? `${some(l.length, 'thing')} on your plan today.` : 'Rest day. Nothing planned.'), g && h('p', { class: 'muted' }, g.k === 'race' ? `${g.t}: ${until(J, g.d).toLowerCase()}` : `${g.t}: ${goalNow(J, g)} of ${g.goal}${g.k === 'lift' ? ' ' + (g.u || 'lb') : ''}`), h('div', { class: 'row' }, h('button', { class: 'btn pri', onclick: () => go('today') }, l.length ? n ? 'Keep going' : 'Start my session' : 'Open Training HQ'), h('button', { class: 'btn', onclick: () => go('ch') }, 'Take a challenge'))));
  },
  info: t => INFO[t] || (ch(t) || CH.find(c => c.n === t) ? 'Read the steps, pick a level and start the clock. Save your score and try to beat it next time.' : lifts.info[t])
};
