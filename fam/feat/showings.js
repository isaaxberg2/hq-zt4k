// Showing-day planner, listing and client prompts, and a riding corner.
import { miss } from './_food.js';
const uid = () => Math.random().toString(36).slice(2, 9);
// A quick second tap in the same spot would hit the row that just slid up, so it is ignored.
let tapT = 0, tapY = 0; const twice = e => { const t = Date.now(), y = e.clientY || 0, no = t - tapT < 400 && Math.abs(y - tapY) < 30; if (!no) { tapT = t; tapY = y; } return no; };
// A stop on the plan keeps the id of its to-do, so changing or deleting the stop changes or deletes that one to-do.
const todoOf = (J, s) => J.get('todos', []).find(x => x && (s.todo ? x.id === s.todo : s.added && x.t === 'Showing: ' + s.t && x.d === s.d));
const toPlan = (J, s) => { const l = J.get('todos', []), old = todoOf(J, s), v = { ...(old || { id: uid() }), t: 'Showing: ' + s.t, d: s.d, at: s.at || '' }; J.set('todos', old ? l.map(x => x?.id === old.id ? v : x) : [...l, v]); return { ...s, added: true, todo: v.id }; };
const BARN = ['Water buckets full and clean', 'Hay and feed measured', 'Hooves picked', 'Check legs and body for cuts or heat', 'Girth, reins and stirrup leathers look good', 'Helmet on and buckled', 'Cool down and brush off', 'Gates latched and lights off'];
const FAIR = 'Follow fair housing rules: describe the property, not the people. Never say or hint at who should live there or who lives nearby (family, singles, age, religion, race, nationality, disability, sex). No "perfect for families", "walking distance", "safe area" or comments on schools or neighbors. Stick to features I can prove.';
const ASKS = [
  { i: 'pen', t: 'Write a listing from photos', s: 'Add photos, get a write-up you can edit', tip: 'In Claude, tap + and add the listing photos. Leave out anything private you can see in them.', p: `I'm a real estate agent. I'm adding photos of a home. Write the listing description.

First, list what you see room by room so I can fix mistakes. Then ask me for what photos can't show: beds, baths, square feet, year built, updates with dates, lot, parking and anything I must disclose. Don't guess any of it.

Then write: 1) a full version of about 150 words, 2) a short version under 400 characters, 3) five highlights.

${FAIR} No hype like "stunning" or "won't last". If a photo shows something a buyer should know about, tell me separately. Before you finish, check your own write-up against the fair housing rule and tell me what you changed.` },
  { i: 'reply', t: 'Follow up with a client', s: 'A text that sounds like you', tip: 'Say who it is, what you showed them and what happened. First names only.', p: `I'm a real estate agent. Write a follow-up text to a client. First ask me, one at a time: who it is, what we did or saw, how they felt about it, and what I want to happen next.

Then give me 2 versions I can text: one short and casual, one a little more polished. Sound like a real person, no pressure and no fake urgency. End with one easy question. ${FAIR} Don't promise anything about price, loans or legal matters.` },
  { i: 'today', t: 'Plan an open house', s: 'Timeline, supplies, sign-in and follow-up', tip: 'Have the date, start time and end time ready.', p: `I'm a real estate agent planning an open house. Ask me the date, start and end time, what's special about the home, my budget, and whether I'll have help.

Then give me: 1) a timeline from 3 days before to 1 day after, 2) a supply list, 3) a short social post, 4) a simple sign-in plan, 5) three questions to start conversations, 6) a thank-you text for visitors. Include basic safety, like telling someone where I am and keeping exits clear. Tell me to check my brokerage's rules for sign-in and representation forms. ${FAIR}` }
];
const mins = t => { const [a, b] = t.split(':'); return +a * 60 + +b; }, hm = m => { m = Math.max(0, Math.min(1439, Math.round(m / 15) * 15)); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
// Daily forecasts only have a high, a low and a chance of rain, so this picks a sensible part of the day, not an exact hour.
export function rideWindow(d, prev) {
  if (!d) return null;
  const up = mins(d.up || '07:00'), dn = mins(d.down || '18:00'), rain = d.rain ?? 0, wet = /rain|shower|drizzle|snow/i.test(d.txt), was = prev && /rain|shower|storm|snow/i.test(prev.txt);
  if (/storm/i.test(d.txt)) return { ok: 0, t: 'Skip the saddle', why: 'Storms are in the forecast. Do groundwork inside.' };
  if (d.hi < 20) return { ok: 0, t: 'Too cold for a real ride', why: `The high is only ${d.hi}°. Keep it to a walk or a grooming day.` };
  if (rain >= 60 && wet) return { ok: 0, t: 'Better inside', why: `${rain}% chance of ${/snow/i.test(d.txt) ? 'snow' : 'rain'}. Use the indoor arena if you have one.` };
  let a, b, why;
  if (d.hi >= 85) { a = up; b = Math.min(up + 180, 600); why = `It gets to ${d.hi}°, so go early and bring extra water.`; }
  else if (d.hi < 45) { a = 720; b = Math.min(900, dn - 60); why = `Midday is the warmest part, near ${d.hi}°. Warm up slowly.`; }
  else { a = Math.max(up + 60, 540); b = Math.min(dn - 60, 1080); why = `A comfortable ${d.hi}° day.`; }
  const notes = [why, rain >= 40 && `${rain}% chance of rain or snow, so check the radar first.`, was && 'It was wet the day before. Check the footing.', d.lo <= 32 && 'The ground may be frozen or icy early.'].filter(Boolean);
  return { ok: 1, a: hm(a), b: hm(b), why: notes.join(' ') };
}
const CSS = `.sh-stop{display:flex;gap:10px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--line)}.sh-stop:last-child{border:0}.sh-time{flex:none;width:76px;font-weight:700}.sh-act{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}.sh-act .btn{min-width:44px;min-height:44px;padding:8px 12px}`;

let seenDay = null, more = false; // the day on screen; starts at today again once the Today page has been open
const INFO = {
  'Showings today': 'The homes you are showing today and which one is next. Tap the button to open your plan for the day.',
  'Plan the day': 'A list of the homes you are showing, in order. Pick the day, then tap Add a stop for each home.',
  'Get it written': 'Claude helps you write listings, texts to clients and open house plans. Tap one and it opens Claude with the words ready.',
  'Riding corner': 'The best time to ride today and tomorrow, going by the weather. There is nothing to tap here.',
  'Barn checklist': 'Barn chores to check off each day. Tap the circle when one is done, or type your own at the bottom and tap Add.',
  'Ride log': 'A short diary of your rides. Tap Log a ride and write the horse and how it went.'
};
export default {
  title: 'Showing day', short: 'Homes', icon: 'trip',
  about: 'Plan the homes you are showing, get help with writing, and keep track of barn chores and rides. Tap Add a stop to start.',
  info: INFO,
  facts(J) { const n = J.get('stops', []).filter(s => s.d === J.today() && !todoOf(J, s) && !s.todo); return n.length ? 'Showings today: ' + n.map(s => s.t + (s.at ? ' at ' + J.clock(s.at) : '')).join(', ') : ''; },
  week(day, J) { return J.get('stops', []).filter(s => s.d === day && !s.todo && !todoOf(J, s)).sort((a, b) => (a.at || '99').localeCompare(b.at || '99')).map(s => (s.at ? J.clock(s.at) + ' ' : '') + 'Showing: ' + s.t); },
  home(el, J) {
    seenDay = null; more = false; const { h } = J, now = new Date().toTimeString().slice(0, 5), all = J.get('stops', []).filter(s => s.d === J.today()), n = all.filter(s => !todoOf(J, s)?.done && (!s.at || s.at >= now)).sort((a, b) => (a.at || '99').localeCompare(b.at || '99'));
    el.append(h('section', { class: 'card' }, h('h2', {}, 'Showings today'), h('p', { class: n.length ? '' : 'muted' }, n.length ? `${n.length} ${n.length === 1 ? 'stop' : 'stops'} left. Next up: ${n[0].t}${n[0].at ? ' at ' + J.clock(n[0].at) : ''}.` : all.length ? 'All done for today.' : 'None planned yet.'), h('button', { class: 'btn', onclick: () => J.go('star') }, n.length ? 'Open showing day' : 'Plan a showing day')));
  },
  mount(el, J) {
    const { h } = J; if (!document.getElementById('sh-css')) document.head.append(h('style', { id: 'sh-css' }, CSS));
    let day = seenDay || J.today(); const all = () => J.get('stops', []), ofDay = () => all().filter(s => s.d === day), put = l => { J.set('stops', [...all().filter(s => s.d !== day), ...l]); draw(); };
    const list = h('div', { class: 'stack' }), dayI = h('input', { class: 'inp', type: 'date', value: day, onchange: () => { day = seenDay = dayI.value || J.today(); dayI.value = day; draw(); } });
    const edit = s => {
      const t = h('input', { class: 'inp', value: s?.t || '', placeholder: 'Blue ranch, corner lot' }), at = h('input', { class: 'inp', type: 'time', value: s?.at || '' }), nt = h('textarea', { class: 'inp', value: s?.n || '', placeholder: 'Bring lockbox code card, ask about the roof', style: 'min-height:84px' });
      const close = J.sheet(s ? 'Edit stop' : 'Add a stop', h('label', { class: 'f' }, 'Nickname for the home', t), h('p', { class: 'muted small' }, 'Use a nickname, not the address, in case someone sees your screen. Keep lockbox codes out of here too.'), h('label', { class: 'f' }, 'Time', at), h('label', { class: 'f' }, 'Notes', nt),
        h('button', { class: 'btn pri full', onclick: () => { if (!t.value.trim()) return miss(t, 'Give the stop a nickname'); let v = { ...s, id: s?.id || uid(), d: day, t: t.value.trim(), at: at.value, n: nt.value.trim() }; const td = s && todoOf(J, s); if (td) v = toPlan(J, { ...v, todo: td.id }); close(); put(s ? ofDay().map(x => x.id === s.id ? v : x) : [...ofDay(), v]); } }, 'Save'),
        s && h('button', { class: 'btn full', onclick: () => { const td = todoOf(J, s); if (td) J.set('todos', J.get('todos', []).filter(x => x?.id !== td.id)); close(); put(ofDay().filter(x => x.id !== s.id)); J.toast(td ? 'Deleted, and taken off your plan' : 'Deleted'); } }, 'Delete this stop'));
    };
    const draw = () => {
      const l = ofDay(), mv = (i, k) => { const m = [...l]; [m[i], m[i + k]] = [m[i + k], m[i]]; put(m); }, late = l.some((s, i) => i && s.at && l[i - 1].at && s.at < l[i - 1].at);
      list.replaceChildren(...[l.length ? h('div', {}, l.map((s, i) => h('div', { class: 'sh-stop' }, h('span', { class: 'sh-time' }, J.clock(s.at) || 'Any time'), h('div', { class: 'grow' }, h('b', { style: 'overflow-wrap:anywhere' }, s.t), s.n && h('p', { class: 'muted small', style: 'overflow-wrap:anywhere;white-space:pre-line' }, s.n),
        h('div', { class: 'sh-act' }, h('button', { class: 'btn sm', disabled: !i, 'aria-label': 'Move up ' + s.t, onclick: () => mv(i, -1) }, '↑'), h('button', { class: 'btn sm', disabled: i === l.length - 1, 'aria-label': 'Move down ' + s.t, onclick: () => mv(i, 1) }, '↓'), h('button', { class: 'btn sm', 'aria-label': 'Edit ' + s.t, onclick: () => edit(s) }, 'Edit')))))) : h('p', { class: 'muted' }, 'No stops for this day yet. Add the first one.'),
      late && h('p', { style: 'color:var(--warn);font-weight:600' }, 'The times are out of order.'), late && h('button', { class: 'btn', onclick: () => put([...l].sort((a, b) => (a.at || '99').localeCompare(b.at || '99'))) }, 'Sort by time'),
      h('div', { class: 'row' }, h('button', { class: 'btn pri', onclick: () => edit() }, 'Add a stop'), l.length > 0 && h('button', { class: 'btn', onclick: () => { const n = l.filter(s => !todoOf(J, s)).length; if (!n) return J.toast('These are already on your plan'); put(l.map(s => todoOf(J, s) ? s : toPlan(J, s))); J.toast(`Added ${n} to your plan`); } }, 'Add to my plan'))].filter(Boolean));
    };

    const wk = J.data.weather?.[J.cfg().city || J.me.city]?.days || [], ti = wk.findIndex(d => d.k === J.today());
    const ride = (l, i) => { const r = i >= 0 && rideWindow(wk[i], wk[i - 1]); return h('div', {}, h('h3', {}, l), r ? [h('p', {}, h('b', {}, r.ok ? `${J.clock(r.a)} to ${J.clock(r.b)}` : r.t)), h('p', { class: 'muted small' }, r.why)] : h('p', { class: 'muted' }, 'No forecast yet. Check your internet and open the page again.')); };

    const barn = h('section', { class: 'card' }), items = () => J.get('barn', BARN), done = () => { const s = J.get('barnDone', {}); return s.d === J.today() ? s.on : []; };
    const drawB = () => { const on = done(), l = items(), add = h('input', { class: 'inp grow', style: 'width:auto', 'aria-label': 'New barn item', placeholder: 'Add your own' });
      barn.replaceChildren(h('h2', {}, 'Barn checklist'), h('p', { class: 'muted small' }, 'Clears itself every day.'), h('ul', { class: 'list' }, l.map(x => h('li', { class: 'item' }, h('button', { class: 'tick' + (on.includes(x) ? ' on' : ''), role: 'checkbox', 'aria-checked': String(on.includes(x)), 'aria-label': x, onclick: () => { const c = done(); J.set('barnDone', { d: J.today(), on: c.includes(x) ? c.filter(y => y !== x) : [...c, x] }); drawB(); } }), h('span', { class: 'grow' + (on.includes(x) ? ' done' : '') }, x), h('button', { class: 'x', 'aria-label': 'Remove ' + x, onclick: e => { if (twice(e)) return; J.set('barn', l.filter(y => y !== x)); drawB(); J.toast('Removed', () => { const c = items(); if (!c.includes(x)) c.splice(l.indexOf(x), 0, x); J.set('barn', c); drawB(); }); } }, '×')))),
        h('form', { class: 'row', style: 'flex-wrap:nowrap', onsubmit: e => { e.preventDefault(); const v = add.value.trim(); if (!v) return add.focus(); if (l.includes(v)) return J.toast('That is already on the list'); J.set('barn', [...l, v]); drawB(); } }, add, h('button', { class: 'btn' }, 'Add')), h('button', { class: 'btn', onclick: () => { J.set('barnDone', {}); drawB(); } }, 'Uncheck everything')); };

    const log = h('section', { class: 'card' });
    const addRide = () => { const last = J.get('rides', [])[0], d = h('input', { class: 'inp', type: 'date', value: J.today() }), hs = h('input', { class: 'inp', value: last?.h || '' }), n = h('textarea', { class: 'inp', placeholder: 'What went well, what to work on' });
      const close = J.sheet('Log a ride', h('label', { class: 'f' }, 'Day', d), h('label', { class: 'f' }, 'Horse', hs), h('label', { class: 'f' }, 'Note', n), h('button', { class: 'btn pri full', onclick: () => { if (!hs.value.trim()) return miss(hs, 'Which horse did you ride?'); J.set('rides', [{ id: uid(), d: d.value || J.today(), h: hs.value.trim(), n: n.value.trim() }, ...J.get('rides', [])].sort((a, b) => b.d.localeCompare(a.d))); close(); drawL(); J.toast('Saved'); } }, 'Save')); };
    const drawL = () => { const l = J.get('rides', []), m = l.filter(r => r.d.slice(0, 7) === J.today().slice(0, 7)).length;
      log.replaceChildren(...[h('h2', {}, 'Ride log', h('button', { class: 'btn sm', style: 'min-height:44px', onclick: addRide }, 'Log a ride')), l.length ? h('p', { class: 'muted' }, `${m} ${m === 1 ? 'ride' : 'rides'} this month`) : h('p', { class: 'muted' }, 'Log your first ride: the day, the horse and a quick note.'), l.length > 0 && h('ul', { class: 'list' }, (more ? l : l.slice(0, 6)).map(r => h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, r.h), h('small', {}, J.nice(r.d) + (r.n ? '. ' + r.n : ''))), h('button', { class: 'x', 'aria-label': 'Delete ride on ' + r.h, onclick: e => { if (twice(e)) return; J.set('rides', l.filter(x => x.id !== r.id)); drawL(); J.toast('Deleted', () => { J.set('rides', [...J.get('rides', []), r].sort((a, b) => b.d.localeCompare(a.d))); drawL(); }); } }, '×')))), l.length > 6 && !more && h('button', { class: 'btn', onclick: () => { more = true; drawL(); } }, `Show all ${l.length}`)].filter(Boolean)); };
    draw(); drawB(); drawL();
    el.append(h('div', { class: 'cols' }, h('div', { class: 'stack' }, h('section', { class: 'card' }, h('h2', {}, 'Plan the day'), h('label', { class: 'f' }, 'Day', dayI), list),
      h('section', { class: 'card' }, h('h2', {}, 'Get it written'), ASKS.map(a => h('button', { class: 'job', onclick: () => J.ask(a.p, { title: a.t, tip: a.tip }) }, h('i', { html: J.icon(a.i) }), h('span', { class: 'grow' }, h('b', {}, a.t), h('span', {}, a.s)))))),
    h('div', { class: 'stack' }, h('section', { class: 'card' }, h('h2', {}, 'Riding corner'), ride('Today', ti), ride('Tomorrow', ti < 0 ? -1 : ti + 1), h('p', { class: 'muted small' }, 'Based on the daily Columbus forecast, not hour by hour. Look outside first.')), barn, log)));
  }
};
