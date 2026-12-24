// Birthdays, countdowns and anniversaries. Starts empty. Saved only on this device under 'dates'.
const pad = n => String(n).padStart(2, '0'), rid = () => Math.random().toString(36).slice(2, 9);
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dim = (y, m) => new Date(y, m, 0).getDate(), KIND = { birthday: 'Birthday', anniversary: 'Anniversary', countdown: 'Countdown' };
const num = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; }, days = (a, b) => num(b) - num(a);
const plus = (s, n) => new Date((num(s) + n) * 864e5).toISOString().slice(0, 10);
const str = (v, n = 60) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replace(/\s+/g, ' ').trim().slice(0, n);
const good = x => x && typeof x.t === 'string' && x.t && KIND[x.kind] && x.mo >= 1 && x.mo <= 12 && x.day >= 1 && x.day <= dim(x.y || 2024, x.mo) && (x.kind !== 'countdown' || x.y > 0);
const load = J => J.get('dates', []).filter(good), save = (J, l) => J.set('dates', l);
// A yearly date in a given year. February 29 lands on February 28 when there is no 29th.
const inYear = (x, y) => `${y}-${pad(x.mo)}-${pad(Math.min(x.day, dim(y, x.mo)))}`;
const next = (x, now) => { if (x.kind === 'countdown') return inYear(x, x.y); const y = +now.slice(0, 4), d = inYear(x, y); return d >= now ? d : inYear(x, y + 1); };
const nth = (x, on) => x.y && x.kind !== 'countdown' && +on.slice(0, 4) > x.y ? +on.slice(0, 4) - x.y : 0;
const long = s => { const [y, m, d] = s.split('-').map(Number); return `${new Date(y, m - 1, d, 12).toLocaleDateString('en-US', { weekday: 'long' })}, ${MON[m - 1]} ${d}`; };
const poss = t => t + (/s$/i.test(t) ? '’' : '’s');
const rtl = t => /[\u0590-\u08ff]/.test(t); // an English ’s scrambles next to Arabic, so those read "Birthday: name"
const label = x => x.kind !== 'birthday' || /birthday|b-?day|عيد ميلاد/i.test(x.t) ? x.t : rtl(x.t) ? 'Birthday: ' + x.t : poss(x.t) + ' birthday';
const extra = (x, on) => { const n = nth(x, on); return !n ? '' : x.kind === 'birthday' ? `turning ${n}` : `${n} year${n === 1 ? '' : 's'}`; };
const left = n => n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`;
const line = (x, now) => { const d = next(x, now); return [long(d) + (d.slice(0, 4) !== now.slice(0, 4) && x.kind === 'countdown' ? `, ${d.slice(0, 4)}` : ''), extra(x, d)].filter(Boolean).join(', '); };
const sorted = (l, now) => l.map(x => ({ x, d: next(x, now) })).map(o => ({ ...o, n: days(now, o.d) })).filter(o => o.n >= 0).sort((a, b) => a.n - b.n || a.x.t.localeCompare(b.x.t));
const css = h => document.getElementById('dt-css') || document.head.append(h('style', { id: 'dt-css' }, `.dt-err{color:var(--warn);font-weight:600}.dt-err:empty{display:none}.dt-r{display:flex;align-items:center;gap:14px;width:100%;text-align:start;border:0;background:none;color:var(--ink);font:inherit;padding:10px 0;min-height:56px;cursor:pointer}.dt-n{flex:none;width:58px;height:54px;border-radius:15px;background:var(--card2);border:1px solid var(--line);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:13px;line-height:1.1}.dt-n b{font:700 21px/1.1 Display,system-ui}.dt-n.now{background:var(--acc);color:var(--on);border-color:transparent;font-weight:650}.dt-l>li{border-bottom:1px solid var(--line)}.dt-l>li:last-child{border:0}.dt-g{white-space:pre-wrap}.dt-two{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:10px}`));

/* ---- Reading dates people and Claude really write ---- */
function readDate(v) {
  const s = str(v, 40).replace(/(\d)(st|nd|rd|th)\b/gi, '$1'); let m, y = 0, mo, d;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/.exec(s))) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = /^(?:--)?(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{4}))?$/.exec(s))) [mo, d, y] = [+m[1], +m[2], +(m[3] || 0)];
  else { const f = w => MON.findIndex(x => x.slice(0, 3).toLowerCase() === w.slice(0, 3).toLowerCase() && x.toLowerCase().startsWith(w.toLowerCase().replace(/^sept$/i, 'sep'))) + 1; if ((m = /^([a-z]{3,9})\.? (\d{1,2})(?:,? (\d{4}))?$/i.exec(s))) [mo, d, y] = [f(m[1]), +m[2], +(m[3] || 0)]; else if ((m = /^(\d{1,2}) ([a-z]{3,9})\.?(?:,? (\d{4}))?$/i.exec(s))) [d, mo, y] = [+m[1], f(m[2]), +(m[3] || 0)]; else return null; }
  return mo >= 1 && mo <= 12 && d >= 1 && d <= dim(y || 2024, mo) ? { y, mo, day: d } : null;
}

/* ---- Phone calendar ---- */
const esc = s => s.replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
const fold = s => { const en = new TextEncoder(), out = []; let cur = '', n = 0; for (const c of s) { const b = en.encode(c).length; if (n + b > 73) { out.push(cur); cur = ' '; n = 1; } cur += c; n += b; } return [...out, cur].join('\r\n'); };
// February 29 repeats on the last day of February, so it shows up every year.
const rule = x => x.mo === 2 && x.day === 29 ? 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'FREQ=YEARLY';
function ics(x, now) {
  const d = next(x, now), k = s => s.replace(/-/g, ''), al = (tr, t) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(t)}`, `TRIGGER:${tr}`, 'END:VALARM'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//My assistant//Dates//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:${x.id}-${k(d)}@my-dates`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${k(d)}`, `DTEND;VALUE=DATE:${k(plus(d, 1))}`, x.kind !== 'countdown' && `RRULE:${rule(x)}`, `SUMMARY:${esc(label(x))}`, 'TRANSP:TRANSPARENT', ...al('PT9H', label(x)), ...al('-P6DT15H', `${label(x)} is in one week`), 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).map(fold).join('\r\n') + '\r\n';
}
const gcal = (x, now) => { const d = next(x, now), k = s => s.replace(/-/g, ''); return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(label(x))}&dates=${k(d)}/${k(plus(d, 1))}` + (x.kind === 'countdown' ? '' : `&recur=${encodeURIComponent('RRULE:' + rule(x))}`); };
let url = ''; const link = t => { if (url) URL.revokeObjectURL(url); return url = URL.createObjectURL(new Blob([t], { type: 'text/calendar;charset=utf-8' })); };
function calSheet(J, x) {
  const { h } = J, now = J.today(), f = (x.t.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'date').slice(0, 40);
  J.sheet('Add to my calendar', h('p', {}, x.kind === 'countdown' ? `${label(x)}, ${long(next(x, now))}.` : `${label(x)}, every year.` + (x.mo === 2 && x.day === 29 ? ' In years without a February 29, it shows on February 28.' : '')),
    h('a', { class: 'btn pri full', href: link(ics(x, now)), download: f + '.ics' }, 'Add to my phone’s calendar'), h('a', { class: 'btn full', href: gcal(x, now), target: '_blank', rel: 'noopener' }, 'Add to Google Calendar'),
    h('p', { class: 'muted small' }, 'The phone one downloads a small file. Open it and tap Add. It reminds you a week before and at 9 AM that day. If nothing opens, look in your Downloads or Files app, or use Google Calendar.'));
}

/* ---- Add, edit, delete ---- */
function form(J, x) {
  const { h } = J, now = J.today(), err = h('p', { class: 'dt-err', role: 'alert' }); let kind = x?.kind || 'birthday';
  const t = h('input', { class: 'inp', dir: 'auto', maxlength: 60, value: x?.t || '' }), tl = h('span'), mo = h('select', { class: 'inp' }, h('option', { value: '' }, 'Pick'), MON.map((m, i) => h('option', { value: i + 1 }, m))), day = h('select', { class: 'inp' }, h('option', { value: '' }, 'Pick'), Array.from({ length: 31 }, (_, i) => h('option', { value: i + 1 }, i + 1)));
  const y = h('input', { class: 'inp', inputmode: 'numeric', maxlength: 4, value: x?.kind !== 'countdown' && x?.y || '' }), d = h('input', { class: 'inp', type: 'date', value: x?.kind === 'countdown' ? inYear(x, x.y) : '' }), gift = h('textarea', { class: 'inp', dir: 'auto', style: 'min-height:84px', maxlength: 2000 }); gift.value = x?.gift || ''; if (x) { mo.value = x.mo; day.value = x.day; }
  const box = h('div', { class: 'stack' }), chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Kind' }, Object.entries(KIND).map(([v, l]) => h('button', { type: 'button', class: 'chip', 'data-v': v, onclick: () => { kind = v; show(); } }, l)));
  const show = () => { chips.querySelectorAll('.chip').forEach(c => { const on = c.dataset.v === kind; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); tl.textContent = kind === 'birthday' ? 'Whose birthday' : 'What is it'; t.placeholder = { birthday: 'First name is enough', anniversary: 'Our anniversary', countdown: 'Beach trip' }[kind];
    box.replaceChildren(...(kind === 'countdown' ? [h('label', { class: 'f' }, 'Day', d)] : [h('div', { class: 'dt-two' }, h('label', { class: 'f' }, 'Month', mo), h('label', { class: 'f' }, 'Day', day)), h('label', { class: 'f' }, kind === 'birthday' ? 'Year born, if you know it' : 'Year it started, if you know it', y)]), h('label', { class: 'f' }, kind === 'countdown' ? 'Notes' : 'Gift ideas', gift)); };
  show();
  const close = J.sheet(x ? 'Edit' : 'Add a date', h('form', { class: 'stack', onsubmit: e => {
    e.preventDefault(); const bad = (m, f) => { err.textContent = m; f.focus(); }, n = { id: x?.id || rid(), t: str(t.value), kind, gift: gift.value.trim() };
    if (!n.t) return bad(kind === 'birthday' ? 'Type a name first.' : 'Give it a name first.', t);
    if (kind === 'countdown') { const r = readDate(d.value); if (!r?.y) return bad('Pick the day you’re counting down to.', d); if (d.value < now && d.value !== (x?.kind === 'countdown' ? inYear(x, x.y) : '')) return bad('That day already passed. Pick one that’s coming up.', d); Object.assign(n, r); }
    else { n.mo = +mo.value; n.day = +day.value; if (!n.mo) return bad('Pick the month.', mo); if (!n.day) return bad('Pick the day.', day); const v = y.value.trim(); if (v && !/^\d{4}$/.test(v)) return bad('Type the year with 4 numbers, or leave it empty.', y); n.y = +v || 0;
      if (n.day > dim(2024, n.mo)) return bad(`${MON[n.mo - 1]} has only ${dim(2024, n.mo)} days. Pick another day.`, day); if (n.y && (n.y < 1850 || inYear(n, n.y) > now)) return bad('That year can’t be right. Fix it, or leave it empty.', y); if (n.y && n.day > dim(n.y, n.mo)) return bad(`There was no February 29 in ${n.y}. Check the year.`, y); }
    const l = load(J); save(J, x ? l.map(o => o.id === x.id ? n : o) : [...l, n]); close(); J.redraw(); J.toast(x ? 'Saved' : `Added ${n.t}`);
  } }, chips, h('label', { class: 'f' }, tl, t), box, err, h('button', { class: 'btn pri full' }, x ? 'Save' : 'Add')));
}
const drop = (J, x) => { const l = load(J), at = l.findIndex(o => o.id === x.id); if (at < 0) return; l.splice(at, 1); save(J, l); J.redraw(); J.toast(`Deleted ${x.t}`, () => { const l = load(J); if (!l.some(o => o.id === x.id)) { l.splice(at, 0, x); save(J, l); J.redraw(); } }); };
function askText(J, x) {
  const now = J.today(), d = next(x, now), n = days(now, d), k = nth(x, d), b = x.kind === 'birthday';
  J.ask(`Help me write a ${b ? 'birthday' : 'anniversary'} text. ${b ? `It's for ${x.t}` : `It's for this: ${x.t}`}${k ? (b ? `, who is turning ${k}` : `, ${k} year${k === 1 ? '' : 's'}`) : ''}. The day is ${n === 0 ? 'today' : long(d)}.\n\nAsk me 2 quick questions first: how I know them, and one real thing or memory I could mention. Then give me 3 short texts I can copy: one warm, one funny, one very short. Make them sound like me texting, not like a store-bought card. Don't make up memories or facts.`, { title: b ? 'Write a birthday text' : 'Write an anniversary text', tip: 'Answer its two questions, then copy the one you like and send it yourself.' });
}
const textBtn = (J, x, c = 'btn full') => x.kind !== 'countdown' && J.h('button', { class: c, onclick: () => askText(J, x) }, x.kind === 'birthday' ? 'Write a birthday text' : 'Write an anniversary text');
function detail(J, x) {
  const { h } = J, now = J.today(), n = days(now, next(x, now)), then = f => () => { close(); f(); }; let close;
  close = J.sheet(label(x), h('p', {}, h('b', {}, n < 0 ? 'Already happened' : n > 1 ? `${n} days to go` : left(n)), h('br'), line(x, now)), x.gift && h('div', {}, h('b', {}, x.kind === 'countdown' ? 'Notes' : 'Gift ideas'), h('p', { class: 'dt-g', dir: 'auto' }, x.gift)),
    x.kind !== 'countdown' && h('button', { class: 'btn pri full', onclick: then(() => askText(J, x)) }, x.kind === 'birthday' ? 'Write a birthday text' : 'Write an anniversary text'), n >= 0 && h('button', { class: 'btn full', onclick: then(() => calSheet(J, x)) }, 'Add to my calendar'), h('button', { class: 'btn full', onclick: then(() => form(J, x)) }, x.gift || x.kind === 'countdown' ? 'Edit' : 'Edit or add gift ideas'), h('button', { class: 'btn full', onclick: then(() => drop(J, x)) }, 'Delete'));
}
const row = (J, { x, n }) => { const { h } = J, now = J.today(); return h('li', {}, h('button', { class: 'dt-r', onclick: () => detail(J, x) }, h('span', { class: 'dt-n' + (n === 0 ? ' now' : '') }, n === 0 ? 'Today' : n < 0 ? 'Past' : [h('b', {}, n), n === 1 ? 'day' : 'days']), h('span', { class: 'grow', dir: 'auto' }, h('b', {}, label(x)), h('span', { class: 'muted small', style: 'display:block' }, line(x, now)), x.gift && h('span', { class: 'muted small', style: 'display:block' }, x.kind === 'countdown' ? 'Has notes' : 'Has gift ideas')))); };
const big = o => o.x.kind === 'birthday' && rtl(o.x.t) ? `Birthday today: ${o.x.t}` : o.x.kind === 'birthday' ? `Today is ${label(o.x)}` : o.x.kind === 'countdown' ? `It’s here: ${o.x.t}` : `Today: ${o.x.t}`;

export default {
  id: 'dates', title: 'Birthdays and countdowns', icon: 'gift', s: 'Who has a birthday next and how many days until the fun stuff', code: 'dates',
  card(root, J) {
    const { h } = J; css(h); const now = J.today(), l = sorted(load(J), now), t = l.filter(o => o.n === 0), rest = l.filter(o => o.n > 0).slice(0, 3);
    root.append(h('section', { class: 'card' }, h('h2', {}, 'Coming up'), t.map(o => h('div', { class: 'stack', style: 'gap:8px' }, h('h3', { dir: 'auto' }, big(o)), extra(o.x, o.d) && h('p', { class: 'muted' }, o.x.kind === 'birthday' ? `Turning ${nth(o.x, o.d)}` : extra(o.x, o.d)), h('div', { class: 'row' }, textBtn(J, o.x, 'btn sm pri')))),
      rest.length > 0 && h('ul', { class: 'list dt-l' }, rest.map(o => row(J, o))), !l.length && h('p', { class: 'muted' }, 'Add a birthday or something you’re looking forward to, and I’ll count the days.'), h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => form(J) }, 'Add a date'), h('button', { class: 'btn sm', onclick: () => J.open('dates') }, 'See all'))));
  },
  page(root, J) {
    const { h } = J; css(h); const now = J.today(), all = load(J), l = sorted(all, now), past = all.filter(x => next(x, now) < now).map(x => ({ x, n: -1 }));
    for (const o of l.filter(o => o.n === 0)) root.append(h('section', { class: 'card hero' }, h('h2', { dir: 'auto' }, big(o)), extra(o.x, o.d) && h('p', {}, o.x.kind === 'birthday' ? `Turning ${nth(o.x, o.d)}` : extra(o.x, o.d)), o.x.gift && h('p', { class: 'dt-g', dir: 'auto' }, o.x.gift), o.x.kind !== 'countdown' && h('div', {}, textBtn(J, o.x, 'btn'))));
    root.append(h('section', { class: 'card' }, h('h2', {}, 'Next up', h('button', { class: 'btn sm pri', onclick: () => form(J) }, 'Add')), l.length ? h('ul', { class: 'list dt-l' }, l.map(o => row(J, o))) : h('p', { class: 'muted' }, 'Nothing here yet. Tap Add and put in the first birthday, trip or anniversary you don’t want to forget.')));
    if (past.length) root.append(h('section', { class: 'card' }, h('h2', {}, 'Already happened'), h('ul', { class: 'list dt-l' }, past.map(o => row(J, o)))));
    root.append(h('section', { class: 'card' }, h('h2', {}, 'Add a lot at once'), h('button', { class: 'job', onclick: () => J.ask(`Help me make a list of birthdays and dates I don't want to forget. I'll type them messy or add a screenshot. Read them back to me first and ask about anything unclear. Don't guess a date. When I say it looks right, give me one code box and nothing after it, exactly in this shape: {"dates":[{"t":"Name","d":"MM-DD","kind":"birthday"}]}. "kind" is "birthday", "anniversary" or "countdown". First names only. If I gave you the birth year or the year it started, use "YYYY-MM-DD". A countdown always needs "YYYY-MM-DD". Today is ${now}.`, { title: 'Make a list of dates', tip: 'Type the names and dates any way you like, or tap + in Claude to add a screenshot.', code: true }) }, h('i', { html: J.icon('shot') }), h('span', { class: 'grow' }, h('b', {}, 'Turn a messy list or screenshot into dates'), h('span', {}, 'Claude types them in for you'))), h('button', { class: 'btn full', onclick: () => J.paste() }, 'Paste from Claude')));
  },
  paste(json, J) {
    const l = load(J), now = J.today(), skip = []; let add = 0, same = 0;
    for (const x of (Array.isArray(json?.dates) ? json.dates : [json?.dates]).slice(0, 200)) {
      if (!x || typeof x !== 'object') continue; const t = str(x.t ?? x.name ?? x.title), k = String(x.kind ?? '').toLowerCase(), kind = /ann?iv/.test(k) ? 'anniversary' : /count|trip|event/.test(k) ? 'countdown' : !k || /birth|b-?day/.test(k) ? 'birthday' : '', r = readDate(x.d ?? x.date);
      if (!t || !kind || !r) { skip.push(t || 'one with no name'); continue; }
      const n = { id: rid(), t, kind, ...r, gift: typeof (x.gift ?? x.gifts) === 'string' ? (x.gift ?? x.gifts).trim().slice(0, 2000) : '' };
      if (kind === 'countdown') { if (!n.y) n.y = +next({ ...n, kind: 'birthday' }, now).slice(0, 4); if (n.day > dim(n.y, n.mo)) n.day = dim(n.y, n.mo); if (inYear(n, n.y) < now) { skip.push(t); continue; } }
      else if (n.y && (n.y < 1850 || n.y >= +now.slice(0, 4) && inYear(n, n.y) > now)) n.y = 0; // a coming date, not the year they were born
      const o = l.find(o => o.kind === kind && o.t.toLowerCase() === t.toLowerCase() && o.mo === n.mo && o.day === n.day && (kind !== 'countdown' || o.y === n.y));
      if (o) { if (!o.y && n.y || !o.gift && n.gift) { o.y = o.y || n.y; o.gift = o.gift || n.gift; add++; } else same++; continue; } l.push(n); add++;
    }
    const sk = skip.length ? `Skipped ${skip.slice(0, 3).join(', ')}${skip.length > 3 ? ` and ${skip.length - 3} more` : ''}, because the date was missing, wrong or already past` : '';
    if (!add) { if (same) return 'Those are already in here'; throw Error(sk ? sk + '. Ask Claude to fix that and send the box again.' : 'There were no dates in that code. Ask Claude to make the box again.'); }
    save(J, l); return `Added ${add} date${add === 1 ? '' : 's'}` + (sk ? '. ' + sk : '');
  },
  facts(J) { const now = J.today(), l = sorted(load(J), now).filter(o => o.n <= 7).slice(0, 8); return l.length ? ['Birthdays and dates coming up: ' + l.map(o => `${label(o.x)} ${o.n === 0 ? 'is today' : o.n === 1 ? 'is tomorrow' : `in ${o.n} days`}`).join('; ')] : []; },
  week(ymd, J) { return load(J).filter(x => inYear(x, x.kind === 'countdown' ? x.y : +ymd.slice(0, 4)) === ymd).map(x => { const e = extra(x, ymd); return label(x) + (e ? `, ${e}` : ''); }); },
  info(t) { return {
    'Coming up': 'The next birthdays and dates, soonest first. Tap one to see gift ideas or write a text.',
    'Next up': 'Everything you’ve added, soonest first. Tap one for gift ideas, a birthday text, your calendar, or to change it. A February 29 birthday shows on February 28 in most years.',
    'Already happened': 'Countdowns that are over. Tap one to delete it, or edit it with a new day.',
    'Add a lot at once': 'Opens your free Claude to turn a messy list into dates. Copy the code box it gives you and tap Paste from Claude.'
  }[t] || (/^(Today is |Today: |Birthday today: |It’s here: )/.test(t) ? 'This one is today. Tap the button if you want help with what to say.' : undefined); }
};
