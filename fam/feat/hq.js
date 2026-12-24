// Shifts, school due dates and college savings. Everything is saved on this device.
const MIN = t => { const [a, b] = t.split(':'); return +a * 60 + +b; };
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const at = d => new Date(d + 'T12:00');
const plus = (J, d, n) => { const x = at(d); x.setDate(x.getDate() + n); return J.ymd(x); };
const gap = (a, b) => Math.round((at(b) - at(a)) / 864e5);
const long = s => (MIN(s.e) - MIN(s.s) + 1440) % 1440; // minutes, past midnight is fine
const hours = s => Math.max(0, (long(s) - (s.br || 0)) / 60);
const hr = n => `${+n.toFixed(2)} ${n === 1 ? 'hour' : 'hours'}`;
const usd = n => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: n % 1 ? 2 : 0 });
const cents = n => Math.round(n * 100) / 100;
const span = (J, s) => `${J.clock(s.s)} to ${J.clock(s.e)}`;
const monday = (J, d) => plus(J, d, -((at(d).getDay() + 6) % 7));
const load = J => ({ shifts: [], due: [], rate: 0, goal: 0, dep: [], seen: [], ...J.get('hq', {}) });
const on = (s, d) => s.shifts.filter(x => !(x.skip || []).includes(d) && (x.d === d || (x.rep && d > x.d && gap(x.d, d) % 7 === 0 && !(x.until && d >= x.until)))).sort((a, b) => a.s.localeCompare(b.s));
const week = (J, s, m) => [0, 1, 2, 3, 4, 5, 6].flatMap(i => { const d = plus(J, m, i); return on(s, d).map(x => ({ ...x, on: d })); });
const guard = (n, hold) => n.addEventListener('click', e => { if (Date.now() < hold.t) { e.preventDefault(); e.stopPropagation(); } }, true); // a second quick tap must not hit whatever moved under the finger
// "Work shift 16:00-21:00", "4:00 PM-9:00 PM" or "4-9pm" as [start, end] in 24-hour time, or null
export function range(t) {
  const m = /^work shift\b.*?(\d{1,2})(?::(\d\d))?\s*([ap])?\.?(?:m\b\.?)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::(\d\d))?\s*([ap])?(?:\.?m\b)?/i.exec(t || ''); if (!m) return null;
  const [, h1, m1, a, h2, m2, b] = m; if (!(a || b) && !(m1 && m2)) return null;
  const at24 = (h, mi, p) => { h = +h; if (p) { if (h < 1 || h > 12) return -1; h = h % 12 + (p.toLowerCase() === 'p' ? 12 : 0); } return h < 24 && +(mi || 0) < 60 ? h * 60 + +(mi || 0) : -1; };
  const flip = p => p.toLowerCase() === 'p' ? 'a' : 'p'; let s, e;
  if (a && !b) { s = at24(h1, m1, a); e = at24(h2, m2, a); if (e <= s) e = at24(h2, m2, flip(a)); } else { e = at24(h2, m2, b); s = at24(h1, m1, a || b); if (!a && b && s >= e) s = at24(h1, m1, flip(b)); }
  const f = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); return s < 0 || e < 0 || s === e ? null : [f(s), f(e)];
}
function pull(J, save = f => quiet(J, f)) { // shifts from "Paste from Claude" land in the to-do list first; copy each one here once
  const s = load(J), before = s.seen.length; let n = 0;
  for (const t of J.get('todos', [])) {
    const m = range(t?.t); if (!m || !t.d || s.seen.includes(t.id)) continue; const [a, b] = m;
    s.seen = [...s.seen, t.id]; if (!on(s, t.d).some(x => x.s === a && x.e === b)) { s.shifts = [...s.shifts, { id: rid(), d: t.d, s: a, e: b }]; n++; }
  }
  if (s.seen.length !== before) { s.seen = s.seen.slice(-400); save(() => J.set('hq', s)); }
  return n;
}
function next(J, s) { const n = new Date(), now = n.getHours() * 60 + n.getMinutes();
  for (let i = -1; i < 60; i++) { const d = plus(J, J.today(), i); for (const x of on(s, d)) { const st = MIN(x.s) + i * 1440; if (st + long(x) > now) return { ...x, on: d, live: st <= now }; } } }
const left = (J, d) => { const n = gap(J.today(), d); return n < 0 ? [`${-n} ${n === -1 ? 'day' : 'days'} late`, 1] : n === 0 ? ['Due today', 1] : n === 1 ? ['1 day left', 1] : [`${n} days left`, 0]; };
const IMPORT = J => `I'm adding a screenshot or photo of my work schedule. My name on it is probably ${J.cfg().call}. Today is ${J.today()}.

First show me the shifts you found for me in a short list: day, date, start and end. Flag anything you can't read instead of guessing, and ask if you're not sure which row is mine. If the schedule doesn't show the dates, ask me which week it is.

Once I say it's right, end with one code block I can copy, only valid JSON with straight quotes, one entry per shift, 24-hour times, in exactly this shape:
{"todos":[{"t":"Work shift 16:00-21:00","d":"YYYY-MM-DD","at":"16:00"}]}
Keep the words "Work shift" and the start and end times in every "t". Then tell me: "Copy that box, go back to your page, and tap Paste Claude's answer here."`;
const CSS = `
.hq-sum{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.hq-sum div{font-size:14px;line-height:1.3}.hq-sum b{display:block;font:700 clamp(21px,6.4vw,28px)/1.15 Display;overflow-wrap:anywhere}
.hq-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.hq .inp,.hqs .inp{min-width:0;max-width:100%}.hqs input[type=date],.hqs input[type=time]{-webkit-appearance:none;appearance:none;min-height:48px}
.hq .btn.sm{min-height:44px}.hq .x{width:44px;height:44px}.hq-hot{color:var(--warn)!important;font-weight:650}.hq-nav{display:flex;align-items:center;justify-content:space-between;gap:6px}
.hq-chk{display:flex;align-items:center;gap:12px;min-height:44px;font-weight:600}.hq-chk input{width:24px;height:24px;accent-color:var(--acc);flex:none}
.hq .bar{height:18px}.hq summary,.hqs summary{font-weight:600;padding:12px 0;cursor:pointer}`;
const quiet = (J, f) => (J.quiet || (g => g()))(f); // saves that happen by themselves don't count for the Undo button
let off = 0; // which week is showing; back to this week once the Today page has been open
const INFO = {
  'This week': 'Your work hours and what is due this week, added up for you. Tap Add my hourly pay and it also guesses what you will earn.',
  'Work shifts': 'Your work schedule, one week at a time. Tap Add to put in a shift, or use the arrows to look at another week.',
  'School': 'Tests, papers and applications, with the days left until each one. Tap Add to put in the first one, then tap the circle when it is done.',
  'College savings': 'Counts the money you put away for college. Set a goal first, then type an amount and tap Add deposit each time you save.',
  'Next shift': 'The next time you work, taken from the shifts you added. Tap Open HQ to see the whole week.',
  'You’re on shift': 'You are at work right now, going by the shifts you added. Tap Open HQ to see the whole week.',
  'Work and school': 'Your next shift and the next thing due show up here. Tap Add my shifts to start.'
};
export default {
  title: 'Your HQ', short: 'HQ', icon: 'money',
  about: 'Your work shifts, school due dates and college savings in one place. Add your next shift first and the rest adds up by itself.',
  info: INFO,
  sync: J => pull(J, f => f()), // core can call this right after it adds pasted to-dos, so one Undo takes back the to-dos and the shifts
  mount(el, J) {
    const { h } = J, F = (l, i) => h('label', { class: 'f' }, l, i); if (!document.getElementById('hq-css')) document.head.append(h('style', { id: 'hq-css' }, CSS));
    const got = pull(J), box = h('div', { class: 'stack hq' }); el.append(box); const hold = { t: 0 }; guard(box, hold); if (got) J.toast(`${got} ${got === 1 ? 'shift' : 'shifts'} added from your list`);
    const save = o => { hold.t = Date.now() + 450; J.set('hq', { ...load(J), ...o }); const y = scrollY; show(); scrollTo(0, y); }, bad = (e, m) => { e.textContent = m; };
    const err = () => h('p', { role: 'alert', style: 'color:var(--warn);font-weight:600' });
    const sheet = (t, ...b) => J.sheet(t, h('div', { class: 'stack hqs' }, b));

    function shiftSheet(x) {
      const v = x || J.get('hq:last', { s: '16:00', e: '21:00' }), d = h('input', { class: 'inp', type: 'date', value: x ? x.d : J.today() }), s = h('input', { class: 'inp', type: 'time', value: v.s }), e = h('input', { class: 'inp', type: 'time', value: v.e }), br = h('input', { class: 'inp', type: 'number', inputmode: 'numeric', min: 0, max: 240, placeholder: '0', value: v.br || '' }), rep = h('input', { type: 'checkbox' }), er = err(); rep.checked = !!x?.rep;
      const go = () => {
        if (!d.value) return bad(er, 'Pick a day.'); if (!s.value || !e.value) return bad(er, 'Add a start and an end time.'); if (s.value === e.value) return bad(er, 'The start and end are the same time.');
        const n = { ...x, id: x?.id || rid(), d: d.value, s: s.value, e: e.value, br: Math.max(0, +br.value || 0), rep: rep.checked }; if (!hours(n)) return bad(er, 'The break is longer than the shift.');
        if (x && (x.d !== n.d || !n.rep)) { delete n.skip; delete n.until; }
        quiet(J, () => J.set('hq:last', { s: n.s, e: n.e, br: n.br })); const all = load(J).shifts; close(); if (!x || x.d !== n.d) off = Math.round(gap(monday(J, J.today()), monday(J, n.d)) / 7); save({ shifts: x ? all.map(y => y.id === x.id ? n : y) : [...all, n] }); J.toast(x ? 'Shift updated' : n.rep ? 'Added for every week' : 'Shift added');
      };
      const close = sheet(x ? 'Edit shift' : 'Add a shift', x?.rep && h('p', {}, 'This changes every week it repeats.'), F(x?.rep ? 'First day' : 'Day', d), h('div', { class: 'hq-two' }, F('Start', s), F('End', e)), F('Unpaid break, in minutes', br), h('label', { class: 'hq-chk' }, rep, 'Repeat every week'), h('p', { class: 'muted small' }, 'Closing past midnight is fine. Just put the real end time.'), er, h('button', { class: 'btn pri full', onclick: go }, x ? 'Save' : 'Add shift'));
    }
    function delShift(x) {
      const all = load(J).shifts; if (!x.rep) { save({ shifts: all.filter(y => y.id !== x.id) }); return J.toast('Shift removed'); }
      const w = J.nice(x.on), born = Date.now(), early = () => Date.now() - born < 450, close = sheet('Remove this shift?', h('p', {}, 'It repeats every week.'), h('button', { class: 'btn full', onclick: () => { if (early()) return; close(); save({ shifts: all.map(y => y.id === x.id ? { ...y, skip: [...(y.skip || []), x.on] } : y) }); } }, `Just ${w}`),
        h('button', { class: 'btn full', onclick: () => { if (early()) return; close(); save({ shifts: x.on <= x.d ? all.filter(y => y.id !== x.id) : all.map(y => y.id === x.id ? { ...y, until: x.on } : y) }); } }, `${w} and every week after`));
    }
    function rateSheet() { const r = h('input', { class: 'inp', type: 'number', inputmode: 'decimal', step: '0.01', min: 0, value: load(J).rate || '' }), er = err(), close = sheet('Hourly pay', F('Dollars per hour', r), h('p', { class: 'muted small' }, 'Saved only on this phone. The estimate is hours times this number, before taxes. It doesn’t count tips or overtime.'), er, h('button', { class: 'btn pri full', onclick: () => { if (!(+r.value > 0)) return bad(er, 'Type a number, like 13.50.'); close(); save({ rate: +r.value }); } }, 'Save')); }
    function dueSheet(x) { const t = h('input', { class: 'inp', value: x?.t || '', maxlength: 100 }), c = h('input', { class: 'inp', value: x?.c || '', maxlength: 40 }), d = h('input', { class: 'inp', type: 'date', value: x?.d || plus(J, J.today(), 1) }), er = err();
      const close = sheet(x ? 'Edit this' : 'Add something due', F('What’s due', t), F('Class (optional)', c), F('Due date', d), er, h('button', { class: 'btn pri full', onclick: () => { if (!t.value.trim()) return bad(er, 'Type what’s due.'); if (!d.value) return bad(er, 'Pick a due date.'); const all = load(J).due, n = { ...(x || { id: rid() }), t: t.value.trim(), c: c.value.trim(), d: d.value }; close(); save({ due: x ? all.map(y => y.id === x.id ? n : y) : [...all, n] }); } }, x ? 'Save' : 'Add')); }
    function goalSheet() { const s = load(J), g = h('input', { class: 'inp', type: 'number', inputmode: 'decimal', min: 1, value: s.goal || '' }), a = h('input', { class: 'inp', type: 'number', inputmode: 'decimal', min: 0, step: '0.01', placeholder: '0' }), er = err();
      const close = sheet('College savings goal', F('How much do you want to save?', g), !s.dep.length && F('Already saved (optional)', a), er, h('button', { class: 'btn pri full', onclick: () => { if (!(+g.value > 0)) return bad(er, 'Type a goal, like 3000.'); close(); save({ goal: +g.value, dep: !s.dep.length && +a.value > 0 ? [{ id: rid(), d: J.today(), n: cents(+a.value) }] : s.dep }); } }, 'Save goal')); }

    const show = () => {
      const s = load(J), m0 = monday(J, J.today()), m = plus(J, m0, off * 7), end = plus(J, m0, 6), tot = l => l.reduce((a, x) => a + hours(x), 0), wk = week(J, s, m), W = tot(wk), NW = tot(week(J, s, m0)), sd = d => at(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const open = s.due.filter(x => !x.done).sort((a, b) => a.d.localeCompare(b.d)), fin = s.due.filter(x => x.done), soon = open.filter(x => x.d <= end).length, sum = cents(s.dep.reduce((a, x) => a + x.n, 0));
      const amt = h('input', { class: 'inp grow', type: 'number', inputmode: 'decimal', step: '0.01', min: 0, placeholder: 'Amount', 'aria-label': 'Deposit amount', style: 'width:auto' });
      const dueRow = x => { const [t, hot] = left(J, x.d); return h('li', { class: 'item' }, h('button', { class: 'tick' + (x.done ? ' on' : ''), 'aria-label': (x.done ? 'Undo ' : 'Finish ') + x.t, onclick: () => save({ due: load(J).due.map(y => y.id === x.id ? { ...y, done: !y.done } : y) }) }), h('span', { class: 'grow' + (x.done ? ' done' : '') }, x.t, h('small', {}, [x.c, J.nice(x.d)].filter(Boolean).join(', ')), !x.done && h('small', { class: hot ? 'hq-hot' : '' }, t)), !x.done && h('button', { class: 'btn sm', 'aria-label': 'Edit ' + x.t, onclick: () => dueSheet(x) }, 'Edit'), h('button', { class: 'x', 'aria-label': 'Delete ' + x.t, onclick: () => save({ due: load(J).due.filter(y => y.id !== x.id) }) }, '×')); };
      const move = n => { off += n; const y = scrollY; show(); scrollTo(0, y); };
      box.replaceChildren(
        h('section', { class: 'card hero' }, h('h2', {}, 'This week'), h('p', {}, `${sd(m0)} to ${sd(end)}`), h('div', { class: 'hq-sum' }, h('div', {}, h('b', {}, +NW.toFixed(1)), NW === 1 ? 'hour of work' : 'hours of work'), s.rate > 0 && h('div', {}, h('b', {}, usd(Math.round(NW * s.rate))), 'before taxes'), h('div', {}, h('b', {}, soon), soon === 1 ? 'thing due' : 'things due')), !s.rate && h('div', {}, h('button', { class: 'btn', onclick: rateSheet }, 'Add my hourly pay'))),
        h('div', { class: 'cols' }, h('div', { class: 'stack' },
          h('section', { class: 'card' }, h('h2', {}, 'Work shifts', h('button', { class: 'btn pri sm', onclick: () => shiftSheet() }, 'Add')), h('div', { class: 'hq-nav' }, h('button', { class: 'btn sm', 'aria-label': 'Week before', onclick: () => move(-1) }, '‹'), h('b', {}, off === 0 ? 'This week' : off === 1 ? 'Next week' : off === -1 ? 'Last week' : `Week of ${sd(m)}`), h('button', { class: 'btn sm', 'aria-label': 'Week after', onclick: () => move(1) }, '›')),
            wk.length ? h('ul', { class: 'list' }, wk.map(x => h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, J.nice(x.on)), h('small', {}, `${span(J, x)}, ${hr(hours(x))}${x.rep ? ', weekly' : ''}`)), h('button', { class: 'btn sm', 'aria-label': `Edit shift ${J.nice(x.on)}`, onclick: () => shiftSheet(s.shifts.find(y => y.id === x.id)) }, 'Edit'), h('button', { class: 'x', 'aria-label': `Remove shift ${J.nice(x.on)}`, onclick: () => delShift(x) }, '×')))) : h('p', { class: 'muted' }, s.shifts.length ? 'No shifts this week.' : 'No shifts yet. Tap Add, or pull them from a screenshot of your schedule.'),
            wk.length > 0 && h('p', {}, h('b', {}, hr(W)), s.rate ? `, about ${usd(cents(W * s.rate))} before taxes` : ''),
            h('button', { class: 'btn full', onclick: () => J.ask(IMPORT(J), { title: 'Shifts from a screenshot', code: true, tip: 'In Claude, tap + and add your schedule. Copy the code it gives you, come back here and paste it. Then open HQ and your shifts are in.' }) }, 'Import from a screenshot'), s.rate > 0 && h('button', { class: 'btn full', onclick: rateSheet }, `Change hourly pay (${usd(s.rate)})`))),
        h('div', { class: 'stack' }, h('section', { class: 'card' }, h('h2', {}, 'School', h('button', { class: 'btn pri sm', onclick: () => dueSheet() }, 'Add')), open.length ? h('ul', { class: 'list' }, open.map(dueRow)) : h('p', { class: 'muted' }, s.due.length ? 'Nothing due. Enjoy it.' : 'Add a test, paper or application and it counts down the days.'), fin.length > 0 && h('details', {}, h('summary', {}, `Finished (${fin.length})`), h('ul', { class: 'list' }, fin.map(dueRow)))),
          h('section', { class: 'card' }, h('h2', {}, 'College savings', s.goal > 0 && h('button', { class: 'btn sm', onclick: goalSheet }, 'Edit goal')), s.goal ? [h('p', {}, h('b', { style: 'font:700 28px/1.1 Display' }, usd(sum)), ` of ${usd(s.goal)}`), h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'College savings', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.min(100, Math.round(sum / s.goal * 100)) }, h('i', { style: `width:${Math.min(100, sum / s.goal * 100)}%` })), h('p', { class: 'muted' }, sum >= s.goal ? 'You did it. Goal reached.' : `${Math.floor(sum / s.goal * 100)}% there, ${usd(cents(s.goal - sum))} to go`),
            h('form', { class: 'row', style: 'flex-wrap:nowrap', onsubmit: e => { e.preventDefault(); const n = cents(+amt.value); if (!(n > 0)) { J.toast('Type how much you put away'); return amt.focus(); } save({ dep: [...load(J).dep, { id: rid(), d: J.today(), n }] }); J.toast(`${usd(n)} added`); } }, amt, h('button', { class: 'btn pri' }, 'Add deposit')),
            s.dep.length > 0 && h('details', {}, h('summary', {}, `Deposits (${s.dep.length})`), h('ul', { class: 'list' }, s.dep.slice().reverse().map(x => h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, usd(x.n)), h('small', {}, J.nice(x.d))), h('button', { class: 'x', 'aria-label': `Remove deposit of ${usd(x.n)}`, onclick: () => save({ dep: load(J).dep.filter(y => y.id !== x.id) }) }, '×')))))]
            : [h('p', { class: 'muted' }, 'Pick a number to aim for. Add to it every payday and watch it fill up.'), h('button', { class: 'btn pri full', onclick: goalSheet }, 'Set my goal')], h('p', { class: 'muted small' }, 'This only keeps count. The money stays in your own bank.')))));
    };
    show();
  },
  week(d, J) { // lines for this day on the Plan tab
    pull(J); const s = load(J), listed = J.get('todos', []).filter(t => t?.d === d).map(t => range(t.t)).filter(Boolean);
    return [...on(s, d).filter(x => !listed.some(r => r[0] === x.s && r[1] === x.e)).map(x => `Work, ${span(J, x)}`), ...s.due.filter(x => !x.done && x.d === d).map(x => `Due: ${x.t}`)];
  },
  facts(J) { pull(J); const s = load(J), x = next(J, s), d = s.due.filter(y => !y.done).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 5); return [x && `Next work shift: ${J.nice(x.on)}, ${span(J, x)}`, d.length && 'School due soon: ' + d.map(y => `${y.t} (${y.d < J.today() ? 'late, was due ' : ''}${J.nice(y.d)})`).join(', ')].filter(Boolean); },
  home(el, J) {
    off = 0; pull(J); const { h } = J, s = load(J), x = next(J, s), d = s.due.filter(y => !y.done).sort((a, b) => a.d.localeCompare(b.d))[0];
    el.append(h('section', { class: 'card' }, h('h2', {}, x ? (x.live ? 'You’re on shift' : 'Next shift') : 'Work and school'), x ? h('p', {}, h('b', {}, J.nice(x.on)), ', ' + span(J, x)) : h('p', { class: 'muted' }, 'Add your shifts and your next one shows up here.'), d && h('p', { class: 'muted' }, `${d.t}: ${left(J, d.d)[0].toLowerCase()}`), h('button', { class: 'btn', onclick: () => J.go('star') }, x ? 'Open HQ' : 'Add my shifts')));
  }
};
