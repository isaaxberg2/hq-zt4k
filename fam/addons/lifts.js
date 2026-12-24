// Workout log. Everything is saved on this device. Training HQ (feat/train.js) uses the same log and the same storage keys.
// lifts: {log:[{id,day,ex,u,sets:[[weight,reps]],note}], own:[{n,m,t}]}   lifts:cfg: units and timer choices   lifts:cur: what is on the entry form   lifts:rest: {end,len}
const LIST = {
  Chest: 'Bench press|Incline bench press|Decline bench press|Close-grip bench press|Dumbbell bench press|Incline dumbbell press|Dumbbell fly|Cable fly|Pec deck|Machine chest press|Push-up|Dip',
  Back: 'Deadlift|Rack pull|Barbell row|Pendlay row|T-bar row|Dumbbell row|Seated cable row|Machine row|Inverted row|Pull-up|Chin-up|Lat pulldown|Straight-arm pulldown|Shrug|Back extension',
  Shoulders: 'Overhead press|Push press|Dumbbell shoulder press|Arnold press|Machine shoulder press|Landmine press|Lateral raise|Cable lateral raise|Front raise|Rear delt fly|Face pull|Upright row',
  Biceps: 'Barbell curl|EZ-bar curl|Dumbbell curl|Hammer curl|Incline dumbbell curl|Preacher curl|Cable curl|Concentration curl',
  Triceps: 'Triceps pushdown|Rope pushdown|Skull crusher|Overhead triceps extension|Triceps kickback|Bench dip',
  Quads: 'Back squat|Front squat|Goblet squat|Hack squat|Leg press|Leg extension|Bulgarian split squat|Walking lunge|Reverse lunge|Step-up|Bodyweight squat|*Wall sit',
  Hamstrings: 'Romanian deadlift|Stiff-leg deadlift|Single-leg deadlift|Lying leg curl|Seated leg curl|Nordic curl|Good morning',
  Glutes: 'Hip thrust|Glute bridge|Sumo deadlift|Cable kickback|Hip abduction|Cable pull-through',
  Calves: 'Standing calf raise|Seated calf raise|Leg press calf raise',
  Core: '*Plank|*Side plank|*Hollow hold|Sit-up|Crunch|Cable crunch|Hanging leg raise|Lying leg raise|Russian twist|Ab wheel rollout|*Dead hang',
  'Full body': 'Power clean|Hang clean|Clean and press|Trap bar deadlift|Kettlebell swing|Thruster|Burpee|*Farmer carry|*Sled push|*Battle ropes'
};
export const EX = Object.entries(LIST).flatMap(([m, l]) => l.split('|').map(n => ({ n: n.replace('*', ''), m, t: n[0] === '*' })));
const ALIAS = { bench: 'Bench press', 'flat bench': 'Bench press', 'barbell bench press': 'Bench press', 'incline bench': 'Incline bench press', 'incline press': 'Incline bench press', squat: 'Back squat', squats: 'Back squat', 'barbell squat': 'Back squat', 'shoulder press': 'Overhead press', 'military press': 'Overhead press', ohp: 'Overhead press', rdl: 'Romanian deadlift', rdls: 'Romanian deadlift', deadlifts: 'Deadlift', 'bent over row': 'Barbell row', 'bent-over row': 'Barbell row', 'cable row': 'Seated cable row', curls: 'Dumbbell curl', curl: 'Dumbbell curl', 'leg curl': 'Lying leg curl', 'lat pull down': 'Lat pulldown', pullups: 'Pull-up', 'pull ups': 'Pull-up', chinups: 'Chin-up', pushups: 'Push-up', 'push ups': 'Push-up', situps: 'Sit-up', 'sit ups': 'Sit-up', lunges: 'Walking lunge', 'calf raise': 'Standing calf raise', 'tricep pushdown': 'Triceps pushdown', skullcrusher: 'Skull crusher', rows: 'Barbell row', row: 'Barbell row', triceps: 'Triceps pushdown', calves: 'Standing calf raise', 'dumbbell press': 'Dumbbell bench press', 'db bench press': 'Dumbbell bench press' };
const MUS = [...Object.keys(LIST), 'Other'];
export const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const quiet = (J, f) => J.quiet ? J.quiet(f) : f();
export const plus = (J, d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return J.ymd(x); };
export const monday = (J, d) => plus(J, d, -((new Date(d + 'T12:00').getDay() + 6) % 7));
export const mmss = s => { s = Math.max(0, Math.floor(s)); const a = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, z = String(s % 60).padStart(2, '0'); return a ? `${a}:${String(m).padStart(2, '0')}:${z}` : `${m}:${z}`; };
const some = (n, a, b) => `${n} ${n === 1 ? a : b || a + 's'}`;
const low = s => String(s).trim().toLowerCase().replace(/\s+/g, ' ');
const clean = x => x && typeof x.ex === 'string' && typeof x.day === 'string' && Array.isArray(x.sets) && x.sets.length;
export const load = J => { const s = J.get('lifts', {}); return { ...s, log: (Array.isArray(s.log) ? s.log : []).filter(clean), own: (Array.isArray(s.own) ? s.own : []).filter(x => x && x.n) }; };
const save = (J, o) => { const was = load(J).log; J.set('lifts', { ...load(J), ...o }); if (o.log) tickPlan(J, was, o.log); };
/* The weekly plan on the Today page (key: gym). When the last planned set of an exercise is logged, its line gets checked off there too; taking a set back unchecks it. */
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const days = J => { const g = J.get('gym'), d = (g && g.days) || J.me.gym || {}; return Object.fromEntries(WD.map(k => [k, [].concat(d[k] || []).filter(x => typeof x === 'string' && x.trim())])); };
const count = (log, day, n) => log.reduce((a, x) => a + (x.day === day && low(x.ex) === low(n) ? x.sets.length : 0), 0);
function tickPlan(J, was, now) {
  const t = J.today(), d = days(J), sw = J.get('train:ui', {}).swap, own = WD[new Date(t + 'T12:00').getDay()], s = J.get('ck:gym', {}), old = s.day === t && Array.isArray(s.on) ? s.on : []; let on = old;
  for (const l of new Set([...d[own], ...(sw?.day === t && d[sw.use] || [])])) { const p = parse(J, l); if (!p?.sets) continue; const a = count(was, t, p.n) >= p.sets, b = count(now, t, p.n) >= p.sets; if (!a && b && !on.includes(l)) on = [...on, l]; else if (a && !b) on = on.filter(x => x !== l); }
  if (on !== old) J.set('ck:gym', { day: t, on });
}
/** "Bench press 4x8" or "Pull-ups 4 sets" as {n, sets, reps}; anything else is just something to check off. */
export function parse(J, t) { const m = /^(.+?)[,:]?\s+(\d{1,2})\s*(?:[x×]|sets?\b(?:\s+of)?)\s*(\d+)?/i.exec(t), k = known(J, m ? m[1] : t) || (m && known(J, m[1].split(',')[0])); return m || k ? { n: k?.n || m[1].trim(), sets: m ? +m[2] : 0, reps: m?.[3] ? +m[3] : 0, same: !!k } : null; }
export const cfg = J => ({ unit: 'lb', rest: 90, auto: true, vib: false, snd: false, bar: 0, ...J.get('lifts:cfg', {}) });
export const setCfg = (J, o) => quiet(J, () => J.set('lifts:cfg', { ...cfg(J), ...o }));
const cur = J => { const c = J.get('lifts:cur', {}); return c.on === J.today() ? c : { ...c, day: J.today(), note: '', w: undefined, r: undefined }; };
const setCur = (J, o) => quiet(J, () => J.set('lifts:cur', { ...cur(J), on: J.today(), ...o }));
const all = J => [...EX, ...load(J).own];
export const known = (J, n) => { const k = low(n), l = all(J), f = v => l.find(x => low(x.n) === v); return f(k) || f(low(ALIAS[k] || ALIAS[k.replace(/s$/, '')] || '')) || f(k.replace(/s$/, '')) || f(k.replace(/es$/, '')); };
const inf = (J, n) => known(J, n) || { n, m: 'Other' };
/** Put an exercise on the entry form, so another page can send people straight to it. */
export const choose = (J, n) => setCur(J, { ex: known(J, n)?.n || String(n).trim().slice(0, 60), day: J.today(), note: '', w: undefined, r: undefined });

const LB = 2.2046226, conv = (w, a, b) => a === b ? w : Math.round((a === 'lb' ? w / LB : w * LB) * 10) / 10;
const num = n => (+n.toFixed(2)).toLocaleString('en-US');
export const setTxt = (J, n, w, r) => inf(J, n).t ? `${w ? num(w) + ' × ' : ''}${mmss(r)}` : w ? `${num(w)} × ${r}` : some(r, 'rep');
const line = (J, e, u) => e.sets.map(([w, r]) => setTxt(J, e.ex, conv(w, e.u || 'lb', u), r)).join(', ');
const epley = (w, r) => r === 1 ? w : w * (1 + r / 30); // an estimate, and a poor one past about 12 reps
const byDay = (a, b) => b.day.localeCompare(a.day);
const forEx = (J, n) => load(J).log.filter(x => low(x.ex) === low(n)).sort(byDay);
export function best(J, n, list) { // heaviest set, best estimated max, most reps (or longest hold)
  const u = cfg(J).unit, b = {};
  for (const e of (list || forEx(J, n)).slice().reverse()) for (const [w0, r] of e.sets) {
    const w = conv(w0, e.u || 'lb', u), o = { w, r, day: e.day };
    if (w && (!b.top || w > b.top.w || (w === b.top.w && r > b.top.r))) b.top = o;
    if (w && r <= 12 && !inf(J, n).t) { const v = epley(w, r); if (!b.max || v > b.max.v) b.max = { ...o, v }; }
    if (!b.reps || r > b.reps.r) b.reps = o;
  }
  return b;
}
function addSet(J, ex, day, w, r, note) {
  const s = load(J), u = cfg(J).unit, was = best(J, ex), e = s.log.find(x => x.day === day && low(x.ex) === low(ex)); let n = 1;
  if (e) { n = e.sets.length + 1; save(J, { log: s.log.map(x => x === e ? { ...e, sets: [...e.sets, [conv(w, u, e.u || 'lb'), r]], note: note || e.note } : x) }); }
  else save(J, { log: [...s.log, { id: rid(), day, ex, u, sets: [[w, r]], ...(note ? { note } : {}) }] });
  const now = best(J, ex), t = inf(J, ex).t;
  if (was.reps && now.top?.w > (was.top?.w || 0)) return `New record: ${num(now.top.w)} ${u}`;
  if (was.max && now.max?.v > was.max.v + .05) return `Best estimated max yet: ${Math.round(now.max.v)} ${u}`;
  if (was.reps && !w && now.reps.r > was.reps.r) return t ? `Longest yet: ${mmss(r)}` : `New record: ${r} reps`;
  return `Set ${n} saved`;
}
function nextSet(J, ex, day) { // last time's numbers for this set, or the set just done
  const u = cfg(J).unit, l = forEx(J, ex), now = l.find(x => x.day === day), last = l.find(x => x.day < day), i = now?.sets.length || 0, src = last?.sets[i] ? last : now || last, s = last?.sets[i] || now?.sets[i - 1] || last?.sets[last.sets.length - 1];
  if (!s) return [undefined, undefined]; const w = conv(s[0], src.u || 'lb', u); return [(src.u || 'lb') === u ? w : Math.round(w * 2) / 2, s[1]];
}

/* ---- Timers: always worked out from the clock on the wall, so a locked screen changes nothing ---- */
export function every(el, f) { let seen = false, n = 0; const t = setInterval(() => { if (el.isConnected) { seen = true; f(); } else if (seen || ++n > 40) { clearInterval(t); document.removeEventListener('visibilitychange', v); } }, 200), v = () => { if (!document.hidden && el.isConnected) f(); }; document.addEventListener('visibilitychange', v); f(); }
let AC; export const wakeSound = J => { if (cfg(J).snd) try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); } catch { } }; // must run inside a tap
export function signal(J, long) {
  const c = cfg(J); if (c.vib) try { navigator.vibrate?.(long ? [300, 120, 300] : 180); } catch { }
  if (c.snd && AC) try { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime, d = long ? .5 : .18; o.frequency.value = long ? 880 : 660; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d); } catch { }
}
export function alerts(J, redraw) {
  const { h } = J, c = cfg(J), chip = (k, l) => h('button', { class: 'chip' + (c[k] ? ' on' : ''), 'aria-pressed': String(!!c[k]), onclick: () => { setCfg(J, { [k]: !c[k] }); wakeSound(J); if (!c[k]) signal(J); redraw(); } }, l), v = !!navigator.vibrate;
  return [h('div', { class: 'row' }, v && chip('vib', 'Vibrate at the end'), chip('snd', 'Sound at the end')), h('p', { class: 'muted small' }, `Both are off until you turn them on.${v ? '' : ' This phone doesn’t let web pages vibrate.'} The time stays right if your screen locks, but a locked phone can’t alert you.`)];
}
const startRest = (J, len) => { rang = 0; wakeSound(J); quiet(J, () => J.set('lifts:rest', { end: Date.now() + len * 1000, len })); };
const stopRest = J => quiet(J, () => J.set('lifts:rest', {}));
let rang = 0;
function restLine(J, big, redraw) {
  const { h } = J, r = J.get('lifts:rest', {}); if (!r.end || Date.now() - r.end > 6e5) return null;
  const t = h('b', { class: big ? 'lf-big' : '', role: 'timer', 'aria-label': 'Rest timer' }), bar = h('i'), w = h('span', { class: 'grow' });
  const box = h('div', { class: 'lf-rest' }, h('div', { class: 'row', style: 'flex-wrap:nowrap' }, t, w, h('button', { class: 'btn sm', onclick: () => { stopRest(J); redraw(); } }, 'Stop')), h('div', { class: 'bar' }, bar));
  every(box, () => { const left = (r.end - Date.now()) / 1000; t.textContent = left > 0 ? mmss(Math.ceil(left)) : '0:00'; w.textContent = left > 0 ? 'rest left' : -left < 5 ? 'Rest is over' : `Rest ended ${mmss(-left)} ago`; bar.style.width = Math.max(0, Math.min(100, left / r.len * 100)) + '%'; if (left <= 0 && rang !== r.end) { rang = r.end; if (left > -2) signal(J, true); } });
  return box;
}

const CSS = `.lf-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.lf-st{display:flex;flex-direction:column;gap:6px;font-weight:600;font-size:.94em;min-width:0}.lf-st div{display:flex;border:1px solid var(--line);background:var(--card2);border-radius:16px;overflow:hidden}
.lf-st button{flex:none;width:44px;min-height:54px;border:0;background:none;color:var(--ink);font:650 15px/1 Body,system-ui;padding:0;cursor:pointer;touch-action:manipulation}.lf-st input{flex:1;min-width:0;width:0;border:0;background:none;color:var(--ink);font:700 19px/1 Display,system-ui;text-align:center;padding:0;-moz-appearance:textfield;appearance:textfield}.lf-st input::-webkit-inner-spin-button{display:none}
.lf-pick{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;text-align:start;font:700 20px/1.2 Display,system-ui;color:var(--ink);background:var(--card2);border:1px solid var(--line);border-radius:16px;padding:12px 16px;min-height:56px;cursor:pointer}.lf-pick span{font:600 14px Body,system-ui;color:var(--mut);flex:none}
.lf-rest{display:flex;flex-direction:column;gap:8px}.lf-rest b{font:700 24px/1 Display,system-ui;font-variant-numeric:tabular-nums}.lf-rest b.lf-big{font-size:52px}
.lf-rec{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:10px}.lf-rec div{background:var(--card2);border-radius:16px;padding:12px;font-size:14px;line-height:1.35;color:var(--mut)}.lf-rec b{display:block;font:700 23px/1.2 Display,system-ui;color:var(--ink)}
.lf-ch{width:100%;height:auto;display:block;touch-action:manipulation}.lf-ch text{font:600 12px Body,system-ui;fill:var(--mut)}.lf-mus{display:grid;grid-template-columns:86px minmax(0,1fr) auto;align-items:center;gap:6px 10px;font-size:15px}.lf-mus .muted{min-width:58px;text-align:end}
.lf-pl{display:flex;align-items:center;gap:4px;min-height:96px;overflow:hidden}.lf-pl i{flex:none;display:grid;place-items:center;width:32px;border-radius:7px;background:var(--acc);color:var(--on);font:700 13px Body,system-ui;font-style:normal;box-shadow:inset 0 0 0 1px var(--line)}.lf-pl u{height:14px;width:26px;background:var(--mut);border-radius:3px;flex:none}.lf-pl u:last-child{width:auto;flex:1;max-width:60px;height:10px}
.lf details summary{font-weight:600;padding:12px 0;cursor:pointer;min-height:44px}.lf .inp,.lfs .inp{min-width:0;max-width:100%}.lf input[type=date],.lfs input[type=date]{-webkit-appearance:none;appearance:none;min-height:48px}.lf-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 44px;gap:8px;align-items:end}.lf-warn{color:var(--warn);font-weight:600}`;
export const style = J => { if (!document.getElementById('lf-css')) document.head.append(J.h('style', { id: 'lf-css' }, CSS)); };
const F = (h, l, i) => h('label', { class: 'f' }, l, i);
function stepper(J, label, val, by, change) {
  const { h } = J, i = h('input', { type: 'number', inputmode: 'decimal', step: 'any', min: 0, 'aria-label': label, placeholder: '0', value: val ?? '', onfocus: () => i.select(), oninput: () => change(i.value) });
  const b = (s, t) => h('button', { type: 'button', 'aria-label': `${s > 0 ? 'Add' : 'Take off'} ${by}, ${label.toLowerCase()}`, onclick: () => { i.value = Math.max(0, Math.round(((+i.value || 0) + s * by) * 100) / 100); change(i.value); } }, t + by);
  return h('div', { class: 'lf-st', role: 'group', 'aria-label': label }, label, h('div', {}, b(-1, '−'), i, b(1, '+')));
}
/** A second quick tap must not hit whatever moved under the finger. Returns a redraw wrapper. */
export function hold(box, draw) { let t = 0; box.addEventListener('click', e => { if (e.detail && Date.now() < t) { e.preventDefault(); e.stopPropagation(); } }, true); return () => { t = Date.now() + 450; const y = scrollY; draw(); scrollTo(0, y); }; }

export function pickEx(J, done) {
  const { h } = J, q = h('input', { class: 'inp', type: 'search', placeholder: 'Search or type your own', 'aria-label': 'Search exercises', oninput: () => show() }), out = h('div', { class: 'stack' }), chips = h('div', { class: 'row' }); let m = '';
  const recent = [...new Set(load(J).log.slice().sort(byDay).map(x => x.ex))].slice(0, 6), take = n => { close(); done(n); };
  const row = x => h('li', { class: 'item', style: 'padding:0' }, h('button', { class: 'grow', style: 'border:0;background:none;color:inherit;font:inherit;text-align:start;min-height:48px;padding:8px 0;cursor:pointer', onclick: () => take(x.n) }, x.n, h('small', {}, x.m)), load(J).own.some(y => y.n === x.n) && h('button', { class: 'x', 'aria-label': 'Remove ' + x.n + ' from the list', onclick: () => { const own = load(J).own; save(J, { own: own.filter(y => y.n !== x.n) }); show(); J.toast('Removed from the list. Your log keeps it.', () => { const o = load(J).own; if (!o.some(y => y.n === x.n)) save(J, { own: [...o, x] }); show(); }); } }, '×'));
  const show = () => {
    const k = low(q.value), l = all(J).filter(x => (!m || x.m === m) && k.split(' ').every(w => low(x.n + ' ' + x.m).includes(w)));
    chips.replaceChildren(...['', ...MUS.filter(y => y !== 'Other' || load(J).own.some(o => o.m === y))].map(y => h('button', { class: 'chip' + (m === y ? ' on' : ''), 'aria-pressed': String(m === y), onclick: () => { m = y; show(); } }, y || 'All')));
    const kids = []; if (!k && !m && recent.length) kids.push(h('h3', {}, 'Recent'), h('ul', { class: 'list' }, recent.map(n => row(inf(J, n)))), h('h3', {}, 'All exercises'));
    if (l.length) kids.push(h('ul', { class: 'list' }, l.map(row)));
    if (k && !known(J, q.value)) { const sel = h('select', { class: 'inp' }, MUS.map(y => h('option', { value: y }, y))), sec = h('input', { type: 'checkbox', style: 'width:24px;height:24px' }); sel.value = m || 'Other'; const n = q.value.trim().slice(0, 60);
      kids.push(h('section', { class: 'stack' }, h('h3', {}, `Add “${n}”`), F(h, 'Main muscle', sel), h('label', { class: 'row', style: 'min-height:44px' }, sec, 'Count seconds, not reps'), h('button', { class: 'btn pri full', onclick: () => { save(J, { own: [...load(J).own, { n, m: sel.value, t: sec.checked }] }); take(n); } }, 'Add it'))); }
    out.replaceChildren(...kids);
  };
  show(); const close = J.sheet('Pick an exercise', h('div', { class: 'stack lfs' }, q, chips, out));
}
function editEntry(J, e, redraw) {
  const { h } = J, u = e.u || 'lb', t = inf(J, e.ex).t, day = h('input', { class: 'inp', type: 'date', value: e.day, max: J.today() }), note = h('textarea', { class: 'inp', maxlength: 500, style: 'min-height:80px' }), err = h('p', { class: 'lf-warn', role: 'alert' }), rows = h('div', { class: 'stack' }); note.value = e.note || '';
  const add = (w, r) => { const n = h('div', { class: 'lf-row' }, F(h, `Weight, ${u}`, h('input', { class: 'inp', type: 'number', inputmode: 'decimal', step: 'any', min: 0, value: w ?? '' })), F(h, t ? 'Seconds' : 'Reps', h('input', { class: 'inp', type: 'number', inputmode: 'numeric', min: 1, value: r ?? '' })), h('button', { class: 'x', 'aria-label': 'Remove this set', onclick: () => n.remove() }, '×')); rows.append(n); };
  e.sets.forEach(s => add(...s));
  const close = J.sheet(e.ex, h('div', { class: 'stack lfs' }, rows, h('button', { class: 'btn', onclick: () => { const l = [...rows.querySelectorAll('.lf-row')].pop()?.querySelectorAll('input'); add(l?.[0].value, l?.[1].value); } }, 'Add a set'), F(h, 'Day', day), F(h, 'Notes', note), err,
    h('button', { class: 'btn pri full', onclick: () => {
      const sets = [...rows.children].map(n => [...n.querySelectorAll('input')].map(i => +i.value || 0)); if (!sets.length) return void (err.textContent = 'Add at least one set, or delete the whole thing.'); if (sets.some(([w, r]) => !(r >= 1) || w < 0 || w > 3000 || r > 9999)) return void (err.textContent = `Every set needs a number of ${t ? 'seconds' : 'reps'}, 1 or more.`); if (!day.value || day.value > J.today()) return void (err.textContent = 'Pick today or an earlier day.');
      const log = load(J).log, n = { ...e, day: day.value, sets: sets.map(([w, r]) => [w, Math.round(r)]), note: note.value.trim() }, twin = log.find(x => x.id !== e.id && x.day === n.day && low(x.ex) === low(n.ex));
      save(J, { log: twin ? log.filter(x => x.id !== e.id).map(x => x === twin ? { ...twin, sets: [...twin.sets, ...n.sets.map(([w, r]) => [conv(w, u, twin.u || 'lb'), r])], note: [twin.note, n.note].filter(Boolean).join('. ') } : x) : log.map(x => x.id === e.id ? n : x) }); close(); redraw(); J.toast('Saved'); } }, 'Save'),
    h('button', { class: 'btn full', onclick: () => { close(); del(J, e, redraw); } }, 'Delete this exercise')));
}
function del(J, e, redraw) { const at = load(J).log.findIndex(x => x.id === e.id); save(J, { log: load(J).log.filter(x => x.id !== e.id) }); redraw(); J.toast(`Deleted ${e.ex}`, () => { const l = load(J).log.slice(); if (!l.some(x => x.id === e.id)) l.splice(at, 0, e); save(J, { log: l }); redraw(); }); }

/* ---- Cards ---- */
function logCard(J, redraw) {
  const { h } = J, c = cur(J), ex = c.ex, u = cfg(J).unit, day = c.day || J.today(), sw = h('button', { class: 'btn sm', onclick: () => { const to = u === 'lb' ? 'kg' : 'lb'; setCfg(J, { unit: to }); setCur(J, { w: +c.w ? Math.round(conv(+c.w, u, to) * 2) / 2 : c.w }); redraw(); } }, `Switch to ${u === 'lb' ? 'kg' : 'lb'}`);
  const pick = () => pickEx(J, n => { choose(J, n); setCur(J, { day }); redraw(); });
  if (!ex) return h('section', { class: 'card' }, h('h2', {}, 'Log a set', sw), h('p', { class: 'muted' }, load(J).log.length ? 'Pick an exercise to keep going.' : 'Pick your first exercise. After that, last time’s numbers fill in for you.'), h('button', { class: 'btn pri full', onclick: pick }, 'Pick an exercise'));
  const t = inf(J, ex).t, [pw, pr] = nextSet(J, ex, day), v = { w: c.w ?? pw, r: c.r ?? pr }, l = forEx(J, ex), now = l.find(x => x.day === day), last = l.find(x => x.day < day), i = now?.sets.length || 0;
  const note = h('input', { class: 'inp', maxlength: 500, placeholder: 'Felt easy, go up next time', value: c.note || now?.note || '', oninput: () => setCur(J, { note: note.value }), onchange: () => { const s = load(J), e = s.log.find(x => x.id === now?.id); if (e && (e.note || '') !== note.value.trim()) save(J, { log: s.log.map(x => x === e ? { ...e, note: note.value.trim() } : x) }); setCur(J, { note: note.value }); } });
  const go = () => { const w = Math.max(0, +v.w || 0), r = Math.round(+v.r || 0); if (!(r >= 1)) return J.toast(t ? 'Add how many seconds you held it' : 'Add how many reps you did'); if (w > 3000 || r > 9999) return J.toast('That number looks too big. Check it and try again.'); const m = addSet(J, ex, day, w, r, note.value.trim()); setCur(J, { w: undefined, r: undefined, note: '' }); if (day === J.today() && cfg(J).auto) startRest(J, cfg(J).rest); redraw(); J.toast(m); };
  return h('section', { class: 'card' }, h('h2', {}, 'Log a set', sw), h('button', { class: 'lf-pick', 'aria-label': `${ex}. Change exercise`, onclick: pick }, ex, h('span', {}, 'Change')),
    h('p', { class: 'muted' }, last ? `Last time, ${J.nice(last.day)}: ${line(J, last, u)}${last.note ? '. ' + last.note : ''}` : now ? 'First day with this one.' : 'First time logging this one.'),
    h('div', { class: 'lf-two' }, stepper(J, `Weight, ${u}`, v.w, u === 'lb' ? 5 : 2.5, x => { v.w = x; setCur(J, { w: x }); }), stepper(J, t ? 'Seconds' : 'Reps', v.r, t ? 5 : 1, x => { v.r = x; setCur(J, { r: x }); })),
    h('button', { class: 'btn pri full', onclick: go }, `Save set ${i + 1}`), !l.length && h('p', { class: 'muted small' }, 'Leave the weight empty for bodyweight. For dumbbells, use the weight of one.'), restLine(J, false, redraw),
    now && h('ul', { class: 'list' }, now.sets.map(([w, r], k) => h('li', { class: 'item' }, h('span', { class: 'grow' }, `Set ${k + 1}: `, h('b', {}, setTxt(J, ex, conv(w, now.u || 'lb', u), r)), w ? ` ${u}` : ''), h('button', { class: 'x', 'aria-label': `Delete set ${k + 1}`, onclick: () => {
      const s = load(J), rest = now.sets.filter((_, z) => z !== k); save(J, { log: rest.length ? s.log.map(x => x.id === now.id ? { ...x, sets: rest } : x) : s.log.filter(x => x.id !== now.id) }); redraw();
      J.toast(`Deleted set ${k + 1}`, () => { const q = load(J), e = q.log.find(x => x.id === now.id); if (e) { const z = e.sets.slice(); z.splice(k, 0, [w, r]); save(J, { log: q.log.map(x => x === e ? { ...e, sets: z } : x) }); } else save(J, { log: [...q.log, { ...now, sets: [[w, r]] }] }); redraw(); }); } }, '×')))),
    F(h, 'Notes', note), F(h, 'Day', h('input', { class: 'inp', type: 'date', value: day, max: J.today(), onchange: e => { if (!e.target.value || e.target.value > J.today()) J.toast('Pick today or an earlier day'); else setCur(J, { day: e.target.value, w: undefined, r: undefined, note: '' }); redraw(); } })));
}
function restCard(J, redraw) {
  const { h } = J, c = cfg(J), r = J.get('lifts:rest', {}), on = r.end > Date.now(), bump = s => { const x = J.get('lifts:rest', {}); quiet(J, () => J.set('lifts:rest', { end: Math.max(Date.now(), x.end + s * 1000), len: Math.max(1, x.len + s) })); redraw(); };
  return h('section', { class: 'card' }, h('h2', {}, 'Rest timer'), restLine(J, true, redraw), on && h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => bump(-15) }, '−15 sec'), h('button', { class: 'btn', onclick: () => bump(15) }, '+15 sec')),
    h('div', { class: 'row' }, [30, 60, 90, 120, 180, 240, 300].map(s => h('button', { class: 'chip' + (c.rest === s ? ' on' : ''), 'aria-pressed': String(c.rest === s), 'aria-label': s < 60 ? '30 seconds' : `${s / 60} minutes`, onclick: () => { setCfg(J, { rest: s }); startRest(J, s); redraw(); } }, mmss(s)))), h('p', { class: 'muted small' }, 'Tap a time to start it. It also becomes your usual rest.'),
    h('div', { class: 'row between' }, 'Start by itself after each set', h('button', { class: 'chip' + (c.auto ? ' on' : ''), role: 'switch', 'aria-checked': String(!!c.auto), 'aria-label': 'Start rest by itself after each set', onclick: () => { setCfg(J, { auto: !c.auto }); redraw(); } }, c.auto ? 'On' : 'Off')), alerts(J, redraw));
}
const SVG = (t, a, ...k) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const x in a) e.setAttribute(x, a[x]); e.append(...k); return e; };
function chart(J, pts, unit, what) { // pts: [{day,v,txt}] oldest first
  const { h } = J, W = 320, H = 170, L = 40, R = 14, T = 16, B = 28, t = d => +new Date(d + 'T12:00'), a = t(pts[0].day), z = t(pts[pts.length - 1].day); let lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v)); const gap = Math.max((hi - lo) * .15, hi * .03, 1); lo = Math.max(0, lo - gap); hi += gap;
  const x = p => L + (z === a ? .5 : (t(p.day) - a) / (z - a)) * (W - L - R), y = v => H - B - (v - lo) / (hi - lo) * (H - T - B), f = v => unit === 'sec' ? mmss(v) : num(Math.round(v)), sd = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const say = h('p', { class: 'muted small', 'aria-live': 'polite' }, 'Tap the chart to read a day.'), dot = SVG('circle', { r: 6, fill: 'var(--acc2)', stroke: 'var(--ink)', 'stroke-width': 2 }), at = p => { dot.setAttribute('cx', x(p)); dot.setAttribute('cy', y(p.v)); };
  const s = SVG('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lf-ch', role: 'img', 'aria-label': `${what} over ${some(pts.length, 'workout')}: from ${f(pts[0].v)} on ${sd(pts[0].day)} to ${f(pts[pts.length - 1].v)} on ${sd(pts[pts.length - 1].day)}. Every workout is listed below.` });
  for (const v of [lo + (hi - lo) * .1, (lo + hi) / 2, hi - (hi - lo) * .1]) { const l = SVG('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }); l.textContent = f(v); s.append(SVG('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: 'var(--line)' }), l); }
  [[pts[0], 'start'], z !== a && [pts[pts.length - 1], 'end']].filter(Boolean).forEach(([p, k]) => { const l = SVG('text', { x: x(p), y: H - 8, 'text-anchor': z === a ? 'middle' : k }); l.textContent = sd(p.day); s.append(l); });
  s.append(SVG('polyline', { points: pts.map(p => `${x(p)},${y(p.v)}`).join(' '), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-linejoin': 'round' })); if (pts.length < 40) for (const p of pts) s.append(SVG('circle', { cx: x(p), cy: y(p.v), r: 3, fill: 'var(--ink)' })); at(pts[pts.length - 1]); s.append(dot);
  s.addEventListener('click', e => { const b = s.getBoundingClientRect(), k = (e.clientX - b.left) / b.width * W, p = pts.reduce((m, q) => Math.abs(x(q) - k) < Math.abs(x(m) - k) ? q : m); at(p); say.textContent = `${J.nice(p.day)}: ${p.txt}`; }); return [s, say];
}
function progressCard(J, st, redraw) {
  const { h } = J, u = cfg(J).unit, names = [...new Set(load(J).log.slice().sort(byDay).map(x => x.ex))]; if (!names.length) return h('section', { class: 'card' }, h('h2', {}, 'Progress'), h('p', { class: 'muted' }, 'Log a few sets and your records and a chart show up here.'));
  const want = st.ex || cur(J).ex, n = names.find(x => low(x) === low(want || '')) || names[0], l = forEx(J, n), b = best(J, n, l), t = inf(J, n).t, sel = h('select', { class: 'inp', onchange: () => { st.ex = sel.value; redraw(); } }, names.map(x => h('option', { value: x }, x))); sel.value = n;
  const mode = b.top && !t ? (st.m === 'max' && b.max ? 'max' : 'top') : 'reps', days = [...new Set(l.map(x => x.day))].reverse(), pts = days.map(d => { const x = best(J, n, l.filter(e => e.day === d)), o = mode === 'max' ? x.max : mode === 'top' ? x.top : x.reps; return o && { day: d, v: mode === 'max' ? o.v : mode === 'top' ? o.w : o.r, txt: mode === 'max' ? `about ${Math.round(o.v)} ${u}, estimated from ${num(o.w)} × ${o.r}` : setTxt(J, n, o.w, o.r) + (o.w ? ' ' + u : '') }; }).filter(Boolean);
  const rec = (v, k, d) => h('div', {}, h('b', {}, v), k, h('br'), J.nice(d)), what = mode === 'max' ? 'Estimated max' : mode === 'top' ? 'Heaviest set' : t ? 'Longest hold' : 'Most reps', show = st.more ? l : l.slice(0, 5);
  return h('section', { class: 'card' }, h('h2', {}, 'Progress'), F(h, 'Exercise', sel), h('div', { class: 'lf-rec' }, b.top && rec(`${num(b.top.w)} ${u}`, `Heaviest, for ${t ? mmss(b.top.r) : some(b.top.r, 'rep')}`, b.top.day), b.max && rec(`${Math.round(b.max.v)} ${u}`, 'One-rep max, estimate', b.max.day), (!b.top || t) && rec(t ? mmss(b.reps.r) : b.reps.r, t ? 'Longest' : 'Most reps', b.reps.day)),
    b.max && h('div', { class: 'row' }, [['top', 'Heaviest'], ['max', 'Estimated max']].map(([k, z]) => h('button', { class: 'chip' + (mode === k ? ' on' : ''), 'aria-pressed': String(mode === k), onclick: () => { st.m = k; redraw(); } }, z))), pts.length > 1 ? chart(J, pts, t ? 'sec' : u, what) : h('p', { class: 'muted' }, 'Log this on one more day and a chart shows up here.'),
    b.max && h('p', { class: 'muted small' }, 'The estimate uses the Epley formula (weight × (1 + reps ÷ 30)) on sets of 12 or fewer. It’s a guess, not a number to load up and try.'),
    h('h3', {}, 'History'), h('ul', { class: 'list' }, show.map(e => entryRow(J, e, redraw, true))), l.length > 5 && h('button', { class: 'btn', onclick: () => { st.more = !st.more; redraw(); } }, st.more ? 'Show less' : `Show all ${l.length}`));
}
const entryRow = (J, e, redraw, day) => { const { h } = J, u = cfg(J).unit; return h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, day ? J.nice(e.day) : e.ex), h('small', {}, `${line(J, e, u)}${e.sets.some(s => s[0]) ? ' ' + u : ''}`), e.note && h('small', { dir: 'auto' }, e.note)), h('button', { class: 'btn sm', 'aria-label': `Edit ${e.ex}, ${J.nice(e.day)}`, onclick: () => editEntry(J, e, redraw) }, 'Edit'), h('button', { class: 'x', 'aria-label': `Delete ${e.ex}, ${J.nice(e.day)}`, onclick: () => del(J, e, redraw) }, '×')); };
const weekSets = (J, m) => { const o = {}, l = load(J).log.filter(x => x.day >= m && x.day < plus(J, m, 7)); for (const e of l) { const k = inf(J, e.ex).m; o[k] = (o[k] || 0) + e.sets.length; } return { o, sets: l.reduce((a, e) => a + e.sets.length, 0), days: new Set(l.map(e => e.day)).size }; };
function weekCard(J) {
  const { h } = J, m = monday(J, J.today()), a = weekSets(J, m), b = weekSets(J, plus(J, m, -7)), ks = MUS.filter(k => a.o[k] || b.o[k]), top = Math.max(1, ...ks.map(k => Math.max(a.o[k] || 0, b.o[k] || 0)));
  return h('section', { class: 'card' }, h('h2', {}, 'This week by muscle'), ks.length ? [h('p', {}, h('b', {}, some(a.days, 'workout')), `, ${some(a.sets, 'set')}. Last week: ${some(b.days, 'workout')}, ${some(b.sets, 'set')}.`), h('div', { class: 'lf-mus' }, ks.flatMap(k => [h('span', {}, k), h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${(a.o[k] || 0) / top * 100}%` })), h('span', { style: 'text-align:end' }, h('b', {}, some(a.o[k] || 0, 'set')), h('small', { class: 'muted', style: 'display:block' }, `last ${b.o[k] || 0}`))])), h('p', { class: 'muted small' }, 'Each set counts for the main muscle only. Weeks start on Monday.')] : h('p', { class: 'muted' }, 'Sets you log this week get added up here.'));
}
const PL = { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] }, BARS = { lb: [45, 35, 15], kg: [20, 15, 10] };
export function plates(total, bar, unit) { let left = Math.round((total - bar) / 2 * 1000) / 1000; if (left < 0) return null; const out = []; for (const p of PL[unit]) while (left >= p - 1e-6) { out.push(p); left -= p; } return { side: out, made: Math.round((bar + 2 * out.reduce((a, b) => a + b, 0)) * 100) / 100 }; }
function plateCard(J, redraw) {
  const { h } = J, c = cfg(J), u = c.unit, bi = c.bar, bar = BARS[u][bi], out = h('div', { class: 'stack', 'aria-live': 'polite' }), start = c.tot?.u === u ? c.tot.v : u === 'lb' ? 135 : 60;
  const show = v => { const n = +v; if (!(n > 0)) return out.replaceChildren(h('p', { class: 'muted' }, 'Type the total you want on the bar.')); if (n > 2000) return out.replaceChildren(h('p', { class: 'lf-warn' }, 'That’s more than a bar can hold. Check the number.')); const p = plates(n, bar, u); if (!p) return out.replaceChildren(h('p', { class: 'lf-warn' }, `The bar alone is ${bar} ${u}. Pick a lighter bar or a bigger total.`));
    const step = PL[u][PL[u].length - 1] * 2, cnt = [...new Set(p.side)].map(x => { const k = p.side.filter(y => y === x).length; return k > 1 ? `${k} × ${x}` : `${x}`; });
    out.replaceChildren(h('p', {}, h('b', {}, p.side.length ? `Each side: ${cnt.join(', ')}` : 'Just the bar')), p.side.length > 0 && p.side.length < 9 && h('div', { class: 'lf-pl', 'aria-hidden': 'true' }, h('u'), p.side.map(x => h('i', { style: `height:${Math.round(38 + 54 * x / PL[u][0])}px` }, x)), h('u')), Math.abs(p.made - n) > .01 && h('p', { class: 'lf-warn' }, `Standard plates can’t make ${num(n)}. This is ${num(p.made)}. The next one up is ${num(p.made + step)}.`)); };
  const st = stepper(J, `Total, ${u}`, start, u === 'lb' ? 5 : 2.5, v => { setCfg(J, { tot: { u, v } }); show(v); }); show(start);
  return h('section', { class: 'card' }, h('h2', {}, 'Plate calculator'), st, h('div', { class: 'row', role: 'group', 'aria-label': 'Bar weight' }, BARS[u].map((b, i) => h('button', { class: 'chip' + (i === bi ? ' on' : ''), 'aria-pressed': String(i === bi), onclick: () => { setCfg(J, { bar: i }); redraw(); } }, `${b} ${u} bar`))), out);
}
function pastCard(J, st, redraw) {
  const { h } = J, by = {}; for (const e of load(J).log) (by[e.day] ||= []).push(e); const days = Object.keys(by).sort().reverse(), show = days.slice(0, st.n);
  return h('section', { class: 'card' }, h('h2', {}, 'Past workouts'), days.length ? h('div', {}, show.map(d => h('details', { open: st.open.has(d), ontoggle: e => st.open[e.target.open ? 'add' : 'delete'](d) }, h('summary', {}, `${J.nice(d)}: ${some(by[d].length, 'exercise')}, ${some(by[d].reduce((a, e) => a + e.sets.length, 0), 'set')}`), h('ul', { class: 'list' }, by[d].map(e => entryRow(J, e, redraw)))))) : h('p', { class: 'muted' }, 'Nothing logged yet. Save a set above and the day shows up here.'), days.length > st.n && h('button', { class: 'btn', onclick: () => { st.n += 20; redraw(); } }, 'Show older'));
}
const IMPORT = J => `I'm adding a screenshot, photo or note of my workouts. Turn it into my workout log. Today is ${J.today()}. I log weights in ${cfg(J).unit}.

First show me what you found in a short list: day, exercise, and each set as weight x reps. Flag anything you can't read instead of guessing. If the day isn't shown, ask me. If the weights are in ${cfg(J).unit === 'lb' ? 'kg' : 'lb'}, tell me and convert them to ${cfg(J).unit}. Use 0 for bodyweight. For holds like planks, put seconds where the reps go.

Once I say it's right, end with one code block I can copy, only valid JSON with straight quotes, one entry per exercise per day, in exactly this shape:
{"lifts":[{"day":"YYYY-MM-DD","ex":"Bench press","sets":[[185,8],[185,7]]${cfg(J).unit === 'kg' ? ',"unit":"kg"' : ''}}]}
Use common exercise names. Then tell me: "Copy that box, go back to your page, and tap Paste Claude's answer here."`;
const importCard = J => J.h('section', { class: 'card' }, J.h('h2', {}, 'Bring in old workouts'), J.h('p', { class: 'muted' }, 'Got workouts in another app, a notes page or on paper? Take a picture and Claude types them in for you.'), J.h('button', { class: 'btn full', onclick: () => J.ask(IMPORT(J), { title: 'Turn it into my log', code: true, tip: 'In Claude, tap + and add your screenshot, or paste your note. Copy the code it gives you, then come back and paste it here.' }) }, 'Turn a screenshot or note into my log'));

const n1 = v => typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/,/g, '').replace(/^\D*?(?=[\d.])/, ''));
function readSet(s) {
  let w, r; if (Array.isArray(s)) s.length === 1 ? [w, r] = [0, s[0]] : [w, r] = s; else if (s && typeof s === 'object') { w = s.w ?? s.weight ?? 0; r = s.r ?? s.reps ?? s.seconds ?? s.sec; } else if (typeof s === 'string') { const m = /([\d.,]+|bw|bodyweight)\s*(?:lbs?|kgs?)?\s*[x×*]\s*(\d+)/i.exec(s); if (m) [w, r] = [m[1], m[2]]; }
  const kg = /kg/i.test(Array.isArray(s) ? s[0] : typeof s === 'string' ? s : s?.w ?? s?.weight ?? ''); w = w == null || /^\s*(bw|body.*)?\s*$/i.test(String(w)) ? 0 : n1(w); r = Math.round(n1(r)); return w >= 0 && w <= 3000 && r >= 1 && r <= 9999 ? [Math.round(w * 100) / 100, r, kg] : null;
}
export function paste(json, J) {
  const rows = Array.isArray(json?.lifts) ? json.lifts : json?.lifts && typeof json.lifts === 'object' ? [json.lifts] : []; if (!rows.length) throw new Error('There were no workouts in that code. Ask Claude to make the box again.');
  const exs = new Set(); let log = load(J).log.slice(), ns = 0, bad = 0, dup = 0;
  for (const x of rows.slice(0, 1000)) {
    const name = String(x?.ex ?? x?.exercise ?? x?.name ?? '').trim().slice(0, 60), us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(x?.day ?? x?.date ?? '').trim()), day = us ? `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}` : String(x?.day ?? x?.date ?? '').trim(), d = new Date(day + 'T12:00'), got = [].concat(Array.isArray(x?.sets) && x.sets.length && !Array.isArray(x.sets[0]) && x.sets.every(v => typeof v === 'number') ? (x.sets.length === 2 ? [x.sets] : []) : x?.sets ?? []).map(readSet), sets = got.filter(Boolean);
    if (!name || !/^\d{4}-\d\d-\d\d$/.test(day) || isNaN(d) || J.ymd(d) !== day || day > J.today() || !sets.length) { bad++; continue; } bad += got.length > sets.length ? 1 : 0;
    const u = /^k/i.test(x.unit || x.u || '') || sets.some(s => s[2]) ? 'kg' : x.unit || x.u ? 'lb' : cfg(J).unit, ex = known(J, name)?.n || name, e = log.find(y => y.day === day && low(y.ex) === low(ex)), have = (e?.sets || []).map(s => s.join()), add = [];
    for (const [w0, r] of sets) { const w = e ? conv(w0, u, e.u || 'lb') : w0, k = have.indexOf([w, r].join()); if (k >= 0) { have.splice(k, 1); dup++; } else add.push([w, r]); }
    if (!add.length) continue; exs.add(low(ex)); ns += add.length; const note = String(x.note || '').trim().slice(0, 500);
    if (e) log = log.map(y => y === e ? { ...e, sets: [...e.sets, ...add] } : y); else log.push({ id: rid(), day, ex, u, sets: add, ...(note ? { note } : {}) });
  }
  if (!ns && !dup) throw new Error('I couldn’t read any workouts in that code. Each one needs a day that isn’t in the future, an exercise and its sets. Ask Claude to fix the box.');
  if (ns) save(J, { log }); return (ns ? `Added ${some(ns, 'set')} across ${some(exs.size, 'exercise')}` : 'Those workouts are already in your log') + (bad ? `. Skipped ${some(bad, 'line')} I couldn’t read fully` : '');
}
export function facts(J) { const l = load(J).log.slice().sort(byDay); if (!l.length) return []; const d = l[0].day, w = weekSets(J, monday(J, J.today())); return [`Last workout: ${J.nice(d)}, ${l.filter(x => x.day === d).map(x => x.ex).slice(0, 6).join(', ')}. This week: ${some(w.days, 'workout')}, ${some(w.sets, 'set')}.`]; }

export default {
  id: 'lifts', title: 'Workout log', icon: 'gym', s: 'Sets, records, rest timer and plate math', code: 'lifts',
  card(root, J) {
    style(J); const { h } = J, ex = cur(J).ex, u = cfg(J).unit, today = load(J).log.filter(x => x.day === J.today()), [w, r] = ex ? nextSet(J, ex, J.today()) : [], redraw = () => J.redraw(), n = today.reduce((a, e) => a + e.sets.length, 0), t = ex && setTxt(J, ex, w || 0, r || 0) + (w ? ' ' + u : '');
    root.append(h('section', { class: 'card lf' }, h('h2', {}, 'Workout log'), h('p', { class: today.length ? '' : 'muted' }, today.length ? `${some(n, 'set')} today: ${today.map(x => x.ex).join(', ')}` : 'Nothing logged today.'), days(J)[WD[new Date(J.today() + 'T12:00').getDay()]].length > 0 && J.cfg().gym && h('p', { class: 'muted small' }, 'Today’s workout is your plan. This is where you write down what you lifted.'), restLine(J, false, redraw),
      r && h('button', { class: 'btn full', onclick: () => { const m = addSet(J, ex, J.today(), w || 0, r); setCur(J, { day: J.today(), w: undefined, r: undefined }); if (cfg(J).auto) startRest(J, cfg(J).rest); J.redraw(); J.toast(m); } }, `Save ${ex}, ${t}`), h('button', { class: 'btn pri full', onclick: () => J.open?.('lifts') }, today.length ? 'Open the log' : 'Start logging')));
  },
  page(root, J) {
    style(J); const { h } = J, box = h('div', { class: 'lf' }), st = { n: 10, open: new Set() }; root.append(box);
    const draw = () => box.replaceChildren(h('div', { class: 'cols' }, h('div', { class: 'stack' }, logCard(J, redraw), restCard(J, redraw), plateCard(J, redraw)), h('div', { class: 'stack' }, progressCard(J, st, redraw), weekCard(J), pastCard(J, st, redraw), importCard(J)))), redraw = hold(box, draw); draw();
  },
  paste, facts: J => J.me.feat === 'train' ? [] : facts(J), // Training HQ already reports it
  week(d, J) { if (J.me.feat === 'train') return []; const l = load(J).log.filter(x => x.day === d); return l.length ? [`Logged: ${l.map(x => x.ex).slice(0, 4).join(', ')}`] : []; },
  info: {
    'Workout log': 'What you lifted today. The top button repeats your last exercise with the same numbers in one tap.', 'Log a set': 'Pick an exercise, fix the numbers with the plus and minus buttons, and save each set as you finish it. Last time’s numbers are already filled in.',
    'Rest timer': 'Tap how long you want to rest. It keeps the right time even if your screen locks, and stays silent unless you turn on a sound.', 'Plate calculator': 'Type the total weight and it tells you which plates go on each side of the bar.',
    'Progress': 'Your records and a chart for one exercise. The one-rep max is an estimate from your best set, not something you’ve proven.', 'This week by muscle': 'How many sets each muscle got since Monday, next to last week. Use it to spot what you’re skipping.',
    'Past workouts': 'Every day you logged. Tap a day to see it, fix it or delete it.', 'Bring in old workouts': 'Claude reads a picture or note of your old workouts and gives you a code. Paste the code and they land in your log.'
  }
};
