// Bills and a simple budget. Everything lives under one key ('bills') on this device. No account or card numbers, ever.
const pad = n => String(n).padStart(2, '0'), rid = () => Math.random().toString(36).slice(2, 9);
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const cents = n => Math.round(n * 100) / 100, sum = l => cents(l.reduce((a, x) => a + x, 0));
const usd = n => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', Math.round(n * 100) % 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });
const dim = (y, m) => new Date(y, m, 0).getDate(); // m is 1 to 12
const plus = (ymd, n) => { const [y, m, d] = ymd.split('-').map(Number), t = new Date(y, m - 1, d + n, 12); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
const shift = (ym, n) => { const [y, m] = ym.split('-').map(Number), t = new Date(y, m - 1 + n, 1, 12); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}`; };
const ymName = ym => `${MON[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`;
const th = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const realDay = v => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || ''); return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= dim(+m[1], +m[2]) ? v : ''; };
const anyDay = (v, now) => { v = String(v ?? '').trim(); let m = /^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d\d))?$/.exec(v); if (m) v = `${m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : now.slice(0, 4)}-${pad(m[1])}-${pad(m[2])}`; else if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/.exec(v))) v = `${m[1]}-${pad(m[2])}-${pad(m[3])}`; return realDay(v); };
const amount = v => { if (typeof v === 'number') return isFinite(v) ? cents(Math.abs(v)) : 0; const m = /(\d[\d,]*(?:\.\d+)?|\.\d+)\s*(k\b)?/i.exec(String(v ?? '')); return m ? cents(+m[1].replace(/,/g, '') * (m[2] ? 1000 : 1)) : 0; };
const okAmt = n => n > 0 && n < 1e7;
// Long digit runs and "ending in 1234" are account or card numbers. They are never kept.
const NUMS = /(?:\b(?:ending|ends)\s+(?:in|with)\b|\b(?:ending|ends)\b(?!\s+20\d\d\b)|\b(?:acct|account)\b(?:\s+(?:no\.?|number))?(?=\D*\p{Nd}{3})|\bcard\b(?:\s+(?:no\.?|number))?)[\s:#.]*[x*•.\s-]*\p{Nd}{3,}(?<=\p{Nd}{4}|\b(?:acct|account)\b.*)[\p{Nd}\s-]*|[x*•]{2,}[\s-]*\p{Nd}{2,}|\bx\p{Nd}{4}\b|\p{Nd}(?:[\s.-]{0,3}\p{Nd}){7,}|\p{Nd}(?:[\s.\/-]{0,3}\p{Nd}){11,}/giu;
// Digits in groups, or 8 or more in a row, are a card number typed in the wrong box, not a price.
const CARDY = /\p{Nd}[\s-]+\p{Nd}|\p{Nd}{8,}|\p{Nd}\.\p{Nd}+\.\p{Nd}/u;
const amtBad = v => { v = String(v ?? '').trim(); return CARDY.test(v) ? 'Type only the amount, like 60. Leave out account and card numbers.' : /^[$\s]*[-−–(]/.test(v) ? 'Type the amount without a minus sign.' : ''; };
const hasNum = s => s.search(NUMS) >= 0;
const clean = (v, n = 60) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replace(NUMS, ' ').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const NONUM = 'Leave out account and card numbers. A name like "Phone" is enough.';

const load = J => {
  const s = J.get('bills', {}), arr = x => Array.isArray(x) ? x.filter(y => y && typeof y.t === 'string') : [];
  return { list: arr(s.list).filter(b => ['month', 'year', 'once'].includes(b.every)), spend: arr(s.spend).filter(x => realDay(x.d)), cats: arr(s.cats), inn: s.inn && typeof s.inn === 'object' ? s.inn : {} };
};
const save = (J, s) => J.set('bills', s);
// The day a bill falls on in a month, or '' if it doesn't. Day 31 means the last day of shorter months.
const due = (b, ym) => {
  if (b.every === 'once') return b.d?.slice(0, 7) === ym ? b.d : '';
  const [y, m] = ym.split('-').map(Number); if (b.every === 'year' && b.mo !== m) return '';
  return `${ym}-${pad(Math.min(b.day, dim(y, m)))}`;
};
const pk = (b, ymd) => b.every === 'once' ? 'once' : ymd.slice(0, 7);
const isPaid = (b, ymd) => b.paid?.[pk(b, ymd)] != null;
const amt = (b, ymd) => b.paid?.[pk(b, ymd)] ?? b.amt; // a paid month keeps the price it was paid at
const nextDue = (b, from) => { if (b.every === 'once') return b.d; for (let i = 0, ym = from.slice(0, 7); i < 14; i++, ym = shift(ym, 1)) { const d = due(b, ym); if (d && d >= from) return d; } return ''; };
const inMonth = (s, ym) => s.list.map(b => ({ b, d: due(b, ym) })).filter(x => x.d && (x.d.slice(0, 7) >= b0(x.b) || isPaid(x.b, x.d))).sort((a, b) => a.d.localeCompare(b.d) || a.b.t.localeCompare(b.b.t));
const b0 = b => (b.from || '0000-00-00').slice(0, 7); // no bills in months before it was added
function dueSoon(s, now) { // unpaid from the last 45 days (one-time bills: any age), then the next 14 days
  const out = [], end = plus(now, 14), back = plus(now, -45);
  for (const b of s.list) {
    if (b.every === 'once') { if (b.d <= end && (b.d >= now || !isPaid(b, b.d))) out.push({ b, d: b.d }); continue; }
    for (let ym = back.slice(0, 7); ym <= end.slice(0, 7); ym = shift(ym, 1)) { const d = due(b, ym); if (d && d <= end && (d >= now || (d >= back && d >= (b.from || '') && !isPaid(b, d)))) out.push({ b, d }); }
  }
  return out.sort((a, b) => a.d.localeCompare(b.d) || a.b.t.localeCompare(b.b.t));
}
const income = (s, ym) => { const k = Object.keys(s.inn).filter(k => k <= ym && isFinite(s.inn[k])).sort().pop(); return k ? s.inn[k] : null; };
const steady = s => sum(s.list.map(b => b.every === 'month' ? b.amt : b.every === 'year' ? b.amt / 12 : 0));
const when = b => b.every === 'month' ? (b.day > 28 ? `Monthly on the ${th(b.day)}, or the last day` : `Monthly on the ${th(b.day)}`) : b.every === 'year' ? `Yearly on ${MON[b.mo - 1]} ${b.day}` : 'One time';

let draft = { t: '', amt: '', cat: '', d: '' }, view = null, more = false; const openD = new Set();
const css = h => document.getElementById('bl-css') || document.head.append(h('style', { id: 'bl-css' }, `.bl-amt{flex:none;font-weight:650;font-variant-numeric:tabular-nums}.bl-n{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--line)}.bl-n b{font-variant-numeric:tabular-nums}.bl-left{font:700 34px/1.1 Display,system-ui;font-variant-numeric:tabular-nums}.bl-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}.bl-two .inp{min-width:0}.bl-two input[type=date]{-webkit-appearance:none;appearance:none;padding-inline:9px}.bl-bad,.item small.bl-bad{color:var(--warn);font-weight:600}.bl-bad:empty{display:none}.bar i.bl-over{background:var(--warn)}.bl-sum{font-weight:600;padding:12px 0;cursor:pointer}`));

function dueRow(x, J) {
  const { h } = J, now = J.today(), paid = isPaid(x.b, x.d), late = !paid && x.d < now;
  return h('li', { class: 'item' }, h('button', { class: 'tick' + (paid ? ' on' : ''), 'aria-label': `${paid ? 'Mark not paid' : 'Mark paid'}: ${x.b.t}`, 'aria-pressed': String(paid), onclick: () => flip(x, J) }),
    h('span', { class: 'grow' + (paid ? ' done' : ''), dir: 'auto' }, x.b.t, h('small', late ? { class: 'bl-bad' } : {}, paid ? `Paid, due ${J.nice(x.d)}` : late ? `Was due ${J.nice(x.d)}` : J.nice(x.d))), h('span', { class: 'bl-amt' }, usd(amt(x.b, x.d))));
}
function flip(x, J) {
  const s = load(J), b = s.list.find(b => b.id === x.b.id); if (!b) return; const k = pk(b, x.d), was = b.paid?.[k];
  b.paid = { ...b.paid }; if (was != null) delete b.paid[k]; else b.paid[k] = b.amt;
  save(J, s); J.redraw();
  if (was == null) J.toast(`${b.t} is marked paid`, () => { const s = load(J), c = s.list.find(c => c.id === b.id); if (c?.paid) { delete c.paid[k]; save(J, s); J.redraw(); } });
}
function billForm(J, b) {
  const { h } = J, now = J.today(), err = h('p', { class: 'bl-bad', role: 'alert' }); let every = b?.every || 'month';
  const t = h('input', { class: 'inp', value: b?.t || '', maxlength: 60, placeholder: 'Phone, rent, gym' }), a = h('input', { class: 'inp', value: b?.amt ?? '', inputmode: 'decimal', placeholder: '60' });
  const day = h('select', { class: 'inp' }, Array.from({ length: 31 }, (_, i) => h('option', { value: i + 1 }, th(i + 1) + (i > 27 ? ' or last day' : '')))); day.value = b?.every === 'month' ? b.day : +now.slice(8);
  const mo = h('select', { class: 'inp' }, MON.map((m, i) => h('option', { value: i + 1 }, m))); mo.value = b?.mo || +now.slice(5, 7);
  const yd = h('select', { class: 'inp' }, Array.from({ length: 31 }, (_, i) => h('option', { value: i + 1 }, i + 1))); yd.value = b?.every === 'year' ? b.day : +now.slice(8);
  const d = h('input', { class: 'inp', type: 'date', value: b?.d || now }), box = h('div');
  const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'How often' }, [['month', 'Monthly'], ['year', 'Yearly'], ['once', 'One time']].map(([v, l]) => h('button', { type: 'button', class: 'chip', 'data-v': v, onclick: () => { every = v; show(); } }, l)));
  const show = () => { chips.querySelectorAll('button').forEach(c => { const on = c.dataset.v === every; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); box.replaceChildren(every === 'month' ? h('label', { class: 'f' }, 'Due every month on the', day) : every === 'year' ? h('div', { class: 'bl-two' }, h('label', { class: 'f' }, 'Month', mo), h('label', { class: 'f' }, 'Day', yd)) : h('label', { class: 'f' }, 'Due on', d)); };
  show();
  const close = J.sheet(b ? 'Edit bill' : 'Add a bill', h('form', { class: 'stack', onsubmit: e => {
    e.preventDefault(); const bad = (m, f) => { err.textContent = m; f.focus(); }, name = t.value.trim();
    if (!name) return bad('Give the bill a name first.', t); if (hasNum(name)) return bad(NONUM, t);
    const n = amount(a.value), no = amtBad(a.value); if (no) return bad(no, a); if (!okAmt(n)) return bad('Type how much it is, like 60 or 60.50.', a);
    if (every === 'year' && +yd.value > dim(2024, +mo.value)) return bad(`${MON[mo.value - 1]} has only ${dim(2024, +mo.value)} days. Pick another day.`, yd);
    if (every === 'once' && !realDay(d.value)) return bad('Pick the day it is due.', d);
    const s = load(J), n2 = { id: b?.id || rid(), t: name, amt: n, every, from: b?.from || now, paid: b && b.every === every && (every !== 'once' || b.d === d.value) ? b.paid || {} : {} };
    if (every === 'month') n2.day = +day.value; else if (every === 'year') { n2.mo = +mo.value; n2.day = +yd.value; } else n2.d = d.value;
    s.list = b ? s.list.map(x => x.id === b.id ? n2 : x) : [...s.list, n2]; save(J, s); close(); J.redraw(); J.toast(b ? 'Saved' : `Added ${name}`);
  } }, h('label', { class: 'f' }, 'What is it', t), h('label', { class: 'f' }, 'Amount in dollars', a), chips, box, err, h('p', { class: 'muted small' }, 'Never type an account or card number here. This page doesn’t pay anything, it only reminds you.'), h('button', { class: 'btn pri full' }, b ? 'Save' : 'Add bill')),
    b && h('button', { class: 'btn full', onclick: () => { close(); drop(J, 'list', b); } }, 'Delete this bill'));
}
function drop(J, key, x) { const s = load(J), at = s[key].findIndex(y => y.id === x.id); if (at < 0) return; const [gone] = s[key].splice(at, 1); save(J, s); J.redraw(); J.toast(`Deleted ${gone.t}`, () => { const s = load(J); if (!s[key].some(y => y.id === gone.id)) { s[key].splice(at, 0, gone); save(J, s); J.redraw(); } }); }
function inForm(J, ym) {
  const { h } = J, a = h('input', { class: 'inp', inputmode: 'decimal', value: income(load(J), ym) ?? '', placeholder: '2500' }), err = h('p', { class: 'bl-bad', role: 'alert' });
  const close = J.sheet('Money in', h('form', { class: 'stack', onsubmit: e => { e.preventDefault(); const v = a.value.trim(), n = amount(v), no = amtBad(v); if (no) { err.textContent = no; return a.focus(); } if (!/\d/.test(v) || n >= 1e7) { err.textContent = 'Type a number, like 2500.'; return a.focus(); } const s = load(J); s.inn = { ...s.inn, [ym]: n }; save(J, s); close(); J.redraw(); J.toast('Saved'); } }, h('label', { class: 'f' }, `Take-home money for ${ymName(ym)}`, a), h('p', { class: 'muted small' }, 'Paychecks after taxes, plus anything else coming in. Later months use the same number until you change it.'), err, h('button', { class: 'btn pri full' }, 'Save')));
}
function catForm(J, c) {
  const { h } = J, t = h('input', { class: 'inp', value: c?.t || '', maxlength: 40, placeholder: 'Food, gas, fun' }), a = h('input', { class: 'inp', inputmode: 'decimal', value: c?.lim || '', placeholder: '300' }), err = h('p', { class: 'bl-bad', role: 'alert' });
  const close = J.sheet(c ? 'Edit category' : 'Add a category', h('form', { class: 'stack', onsubmit: e => {
    e.preventDefault(); const name = t.value.trim(), s = load(J); if (!name) { err.textContent = 'Give it a name first.'; return t.focus(); } if (hasNum(name)) { err.textContent = NONUM; return t.focus(); }
    if (s.cats.some(x => x.id !== c?.id && x.t.toLowerCase() === name.toLowerCase())) { err.textContent = 'You already have that one.'; return t.focus(); }
    const lim = amount(a.value), no = amtBad(a.value); if (no) { err.textContent = no; return a.focus(); } if ((a.value.trim() && !/\d/.test(a.value)) || lim >= 1e7) { err.textContent = 'Type the limit as a number, like 300.'; return a.focus(); }
    const n = { id: c?.id || rid(), t: name, lim }; s.cats = c ? s.cats.map(x => x.id === c.id ? n : x) : [...s.cats, n]; save(J, s); close(); J.redraw(); J.toast('Saved');
  } }, h('label', { class: 'f' }, 'Name', t), h('label', { class: 'f' }, 'Limit for a month, in dollars', a), err, h('button', { class: 'btn pri full' }, 'Save')),
    c && h('button', { class: 'btn full', onclick: () => { close(); drop(J, 'cats', c); } }, 'Delete this category'));
}
function spendForm(J, x) {
  const { h } = J, s0 = load(J), t = h('input', { class: 'inp', value: x.t, maxlength: 60 }), a = h('input', { class: 'inp', inputmode: 'decimal', value: x.amt }), d = h('input', { class: 'inp', type: 'date', value: x.d }), c = catPick(J, s0, s0.cats.some(y => y.id === x.cat) ? x.cat : ''), err = h('p', { class: 'bl-bad', role: 'alert' });
  const close = J.sheet('Edit spending', h('form', { class: 'stack', onsubmit: e => { e.preventDefault(); const n = amount(a.value), m = !t.value.trim() ? 'Say what it was for.' : hasNum(t.value) ? NONUM : amtBad(a.value) ? amtBad(a.value) : !okAmt(n) ? 'Type how much it was, like 40.' : !realDay(d.value) ? 'Pick a day.' : ''; if (m) { err.textContent = m; return; } const s = load(J); s.spend = s.spend.map(y => y.id === x.id ? { ...y, t: t.value.trim(), amt: n, d: d.value, cat: c.value } : y); save(J, s); close(); J.redraw(); J.toast('Saved'); } },
    h('label', { class: 'f' }, 'What for', t), h('label', { class: 'f' }, 'Amount in dollars', a), h('label', { class: 'f' }, 'Category', c), h('label', { class: 'f' }, 'Day', d), err, h('button', { class: 'btn pri full' }, 'Save')), h('button', { class: 'btn full', onclick: () => { close(); drop(J, 'spend', x); } }, 'Delete this spending'));
}
const catPick = (J, s, v, on) => { const { h } = J, e = h('select', { class: 'inp', onchange: on }, h('option', { value: '' }, 'No category'), s.cats.map(c => h('option', { value: c.id }, c.t))); e.value = v; if (e.selectedIndex < 0) e.value = ''; return e; };
function quickAdd(J, s) {
  const { h } = J, now = J.today(), ym = view || now.slice(0, 7), base = ym === now.slice(0, 7) ? now : ym + '-01', err = h('p', { class: 'bl-bad', role: 'alert' });
  const a = h('input', { class: 'inp', inputmode: 'decimal', placeholder: '40', value: draft.amt, oninput: () => { draft.amt = a.value; } }), t = h('input', { class: 'inp', placeholder: 'Gas', maxlength: 60, value: draft.t, oninput: () => { draft.t = t.value; } });
  const c = catPick(J, s, draft.cat, () => { draft.cat = c.value; }), d = h('input', { class: 'inp', type: 'date', value: draft.d || base, onchange: () => { draft.d = d.value; } });
  return h('form', { class: 'stack', onsubmit: e => {
    e.preventDefault(); const n = amount(a.value), no = amtBad(a.value); if (no) { err.textContent = no; return a.focus(); } if (!okAmt(n)) { err.textContent = 'Type how much you spent, like 40.'; return a.focus(); } if (hasNum(t.value)) { err.textContent = NONUM; return t.focus(); } if (!realDay(d.value)) { err.textContent = 'Pick a day.'; return d.focus(); }
    const s = load(J), cat = s.cats.find(x => x.id === c.value); s.spend.push({ id: rid(), t: t.value.trim() || cat?.t || 'Spending', amt: n, cat: cat?.id || '', d: d.value }); draft = { t: '', amt: '', cat: draft.cat, d: '' }; save(J, s); J.redraw();
    J.toast(`Added ${usd(n)}` + (d.value.slice(0, 7) !== ym ? ` to ${ymName(d.value.slice(0, 7))}` : ''));
  } }, h('div', { class: 'bl-two' }, h('label', { class: 'f' }, 'Spent', a), h('label', { class: 'f' }, 'What for', t), h('label', { class: 'f' }, 'Category', c), h('label', { class: 'f' }, 'Day', d)), err, h('button', { class: 'btn pri full' }, 'Add spending'));
}
const CODE = `When I say it looks right, give me one code box and nothing after it, exactly in this shape: {"bills":[{"t":"Phone","amt":60,"day":15,"every":"month"}],"spend":[{"t":"Gas","amt":40,"cat":"Car","d":"YYYY-MM-DD"}]}. "every" is "month", "year" or "once". For "year" and "once" also add "d":"YYYY-MM-DD" with the next due date. Always keep "bills" in it, even if the list is empty. "spend" is only for one-off purchases. Plain numbers, no $ signs. Never write any account number, card number or login, not even the last 4 digits.`;
const askShot = J => J.ask(`Pull my bills out of the screenshot I'm adding. It could be a bill, an email or a list of bank charges. First list what you see: name, amount, due day and how often. If something repeats every month, call it a bill. If it's a one-time purchase, call it spending. If you can't read an amount or a due day, ask me, don't guess. Ignore any account or card numbers. Today is ${J.today()}.\n\n${CODE}`, { title: 'Pull bills out of a screenshot', tip: 'Cover or crop out account numbers, card numbers and your address before you add the screenshot. In Claude, tap + to add it.', code: true });
const askCut = J => {
  const s = load(J), ym = J.today().slice(0, 7), cap = s.list.slice(0, 40).map(b => `- ${b.t}: ${usd(b.amt)}, ${when(b)[0].toLowerCase() + when(b).slice(1)}`), cats = s.cats.map(c => `- ${c.t}: spent ${usd(sum(s.spend.filter(x => x.cat === c.id && x.d.slice(0, 7) === ym).map(x => x.amt)))} this month${c.lim ? `, limit ${usd(c.lim)}` : ''}`);
  J.ask(`Help me cut my bills. ${cap.length ? `Here is what I pay:\n${cap.join('\n')}` : 'Ask me what I pay for each month and how much.'}${cats.length ? `\n\nOther spending:\n${cats.join('\n')}` : ''}\n\nAsk me up to 3 quick questions first. Then pick the 3 changes that save the most for the least hassle: cancel, switch, or call and ask for less. For each one, say about how much it could save a year and how sure you are, and search the web for current prices with links. If a call would help, write me a short script. Don't suggest skipping a payment, and don't cancel or sign up for anything for me.`, { title: 'Help me cut my bills', tip: 'Your bill names and amounts are in the message, so read it over first. No account numbers needed.' });
};

export default {
  id: 'bills', title: 'Bills and budget', icon: 'money', s: 'What is due, what is paid, and what is left this month', code: 'bills',
  card(root, J) {
    const { h } = J; css(h); const s = load(J), now = J.today(), l = dueSoon(s, now).filter(x => !isPaid(x.b, x.d)), top = l.slice(0, 3), ym = now.slice(0, 7), m = money(s, ym);
    root.append(h('section', { class: 'card' }, h('h2', {}, 'Bills'),
      top.length ? h('ul', { class: 'list' }, top.map(x => dueRow(x, J))) : h('p', { class: 'muted' }, s.list.length ? 'Nothing is due in the next 14 days.' : 'Add your first bill and I’ll show you when it’s due.'),
      l.length > 3 && h('p', { class: 'muted small' }, `${l.length - 3} more due soon`), m.inn != null && h('p', {}, h('b', {}, usd(m.left)), m.left < 0 ? ' this month. More is going out than coming in.' : ' left this month'),
      h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => billForm(J) }, 'Add a bill'), h('button', { class: 'btn sm', onclick: () => J.open('bills') }, 'Open bills'))));
  },
  page(root, J) {
    const { h } = J; css(h); const s = load(J), now = J.today(), cur = now.slice(0, 7), ym = view || cur, soon = dueSoon(s, now), un = soon.filter(x => !isPaid(x.b, x.d)), m = money(s, ym);
    root.append(h('section', { class: 'card' }, h('h2', {}, 'What’s due', h('button', { class: 'btn sm pri', onclick: () => billForm(J) }, 'Add a bill')),
      soon.length ? [h('p', {}, un.length ? [h('b', {}, usd(sum(un.map(x => amt(x.b, x.d))))), un.some(x => x.d < now) ? ' to pay, late ones included' : ' to pay in the next 14 days'] : 'All paid for the next 14 days.'), h('ul', { class: 'list' }, soon.map(x => dueRow(x, J)))]
        : h('p', { class: 'muted' }, s.list.length ? 'Nothing is due in the next 14 days.' : 'Add a bill with its amount and due day. Then tap the circle each time you pay it.'),
      h('p', { class: 'muted small' }, 'Never put account or card numbers in here. This stays on your device and doesn’t pay anything.')));

    const bm = inMonth(s, ym), go = n => { const v = shift(ym, n); view = v === cur ? null : v; draft.d = ''; more = false; J.redraw(); };
    root.append(h('section', { class: 'card' }, h('h2', {}, 'Budget'),
      h('div', { class: 'row between', style: 'flex-wrap:nowrap' }, h('button', { class: 'btn sm', 'aria-label': 'Month before', onclick: () => go(-1) }, '‹'), h('b', { 'aria-live': 'polite' }, ymName(ym)), h('button', { class: 'btn sm', 'aria-label': 'Month after', onclick: () => go(1) }, '›')),
      view && h('button', { class: 'btn sm', onclick: () => { view = null; draft.d = ''; J.redraw(); } }, 'Back to this month'),
      m.inn == null ? h('p', { class: 'muted' }, 'Start with how much money comes in each month. Then you can see what’s left.') : h('div', {}, h('div', { class: 'bl-left', style: m.left < 0 ? 'color:var(--warn)' : '' }, usd(m.left)), h('p', { class: 'muted' }, m.left < 0 ? 'over. More is going out than coming in.' : 'left after bills and spending')),
      h('div', {}, h('div', { class: 'bl-n' }, 'Money in', h('b', {}, m.inn == null ? 'Not set' : usd(m.inn))), h('div', { class: 'bl-n' }, 'Bills', h('b', {}, usd(m.bills))), h('div', { class: 'bl-n', style: 'border:0' }, 'Spending', h('b', {}, usd(m.spent)))),
      h('button', { class: 'btn' + (m.inn == null ? ' pri' : ''), onclick: () => inForm(J, ym) }, m.inn == null ? 'Set money in' : 'Change money in'),
      bm.length > 0 && h('details', { open: openD.has('m'), ontoggle: e => openD[e.target.open ? 'add' : 'delete']('m') }, h('summary', { class: 'bl-sum' }, `${bm.filter(x => isPaid(x.b, x.d)).length} of ${bm.length} bills paid`), h('ul', { class: 'list' }, bm.map(x => dueRow(x, J))))));

    const sp = s.spend.filter(x => x.d.slice(0, 7) === ym).sort((a, b) => b.d.localeCompare(a.d)), cn = id => s.cats.find(c => c.id === id)?.t;
    root.append(h('section', { class: 'card' }, h('h2', {}, 'Spending'), quickAdd(J, s),
      sp.length ? h('ul', { class: 'list' }, (more ? sp : sp.slice(0, 6)).map(x => h('li', { class: 'item' }, h('span', { class: 'grow', dir: 'auto' }, x.t, h('small', {}, [J.nice(x.d), cn(x.cat)].filter(Boolean).join(', '))), h('span', { class: 'bl-amt' }, usd(x.amt)), h('button', { class: 'btn sm', 'aria-label': 'Edit ' + x.t, onclick: () => spendForm(J, x) }, 'Edit')))) : h('p', { class: 'muted' }, `No spending written down for ${ymName(ym)}.`),
      sp.length > 6 && h('button', { class: 'btn sm', onclick: () => { more = !more; J.redraw(); } }, more ? 'Show less' : `Show all ${sp.length}`)));

    root.append(h('section', { class: 'card' }, h('h2', {}, 'Spending limits', h('button', { class: 'btn sm', onclick: () => catForm(J) }, 'Add')),
      s.cats.length ? h('ul', { class: 'list' }, s.cats.map(c => { const n = sum(sp.filter(x => x.cat === c.id).map(x => x.amt)), left = cents(c.lim - n); return h('li', { class: 'item' }, h('div', { class: 'grow stack', style: 'gap:6px' }, h('span', { dir: 'auto' }, h('b', {}, c.t), h('small', c.lim && left < 0 ? { class: 'bl-bad' } : {}, !c.lim ? `${usd(n)} spent, no limit set` : left < 0 ? `${usd(-left)} over your ${usd(c.lim)} limit` : `${usd(left)} left of ${usd(c.lim)}`)), c.lim > 0 && h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { class: left < 0 ? 'bl-over' : '', style: `width:${Math.min(100, n / c.lim * 100)}%` }))), h('button', { class: 'btn sm', 'aria-label': 'Edit ' + c.t, onclick: () => catForm(J, c) }, 'Edit')); }))
        : h('p', { class: 'muted' }, 'Add a category like food or gas with a monthly limit, then pick it when you add spending.')));

    if (s.list.length) root.append(h('section', { class: 'card' }, h('h2', {}, 'All my bills'), h('p', {}, h('b', {}, usd(steady(s))), ` a month${s.list.some(b => b.every === 'year') ? ', with yearly bills spread out' : ''}`),
      h('ul', { class: 'list' }, s.list.slice().sort((a, b) => (nextDue(a, now) || '9').localeCompare(nextDue(b, now) || '9')).map(b => h('li', { class: 'item' }, h('span', { class: 'grow', dir: 'auto' }, b.t, h('small', {}, b.every === 'once' ? `One time, ${J.nice(b.d)}${isPaid(b, b.d) ? ', paid' : ''}` : when(b))), h('span', { class: 'bl-amt' }, usd(b.amt)), h('button', { class: 'btn sm', 'aria-label': 'Edit ' + b.t, onclick: () => billForm(J, b) }, 'Edit'))))));
    const jb = (i, t, x, f) => h('button', { class: 'job', onclick: f }, h('i', { html: J.icon(i) }), h('span', { class: 'grow' }, h('b', {}, t), h('span', {}, x)));
    root.append(h('section', { class: 'card' }, h('h2', {}, 'Let Claude help'), jb('shot', 'Pull bills out of a screenshot', 'Cover account numbers first', () => askShot(J)), jb('money', 'Help me cut my bills', 'The 3 changes that save the most', () => askCut(J)), h('button', { class: 'btn full', onclick: () => J.paste() }, 'Paste from Claude')));
  },
  paste(json, J) {
    const s = load(J), now = J.today(), skip = [], n = { b: 0, up: 0, sp: 0, same: 0 }, arr = x => (Array.isArray(x) ? x : x && typeof x === 'object' ? [x] : []).slice(0, 100);
    const price = v => typeof v === 'string' && CARDY.test(v) ? 0 : amount(v);
    const had = new Set(s.spend.map(x => [x.t.toLowerCase(), x.amt, x.d].join('|')));
    for (const x of arr(json?.bills)) {
      if (!x || typeof x !== 'object') continue; const t = clean(x.t ?? x.name ?? x.title), a = price(x.amt ?? x.amount), miss = () => skip.push(t || 'one with no name');
      if (!t || !okAmt(a)) { miss(); continue; }
      const e = String(x.every ?? 'month').toLowerCase(), every = /^(one|once|single)/.test(e) ? 'once' : /^(year|annual)/.test(e) ? 'year' : /^(month|$)/.test(e) ? 'month' : ''; if (!every) { miss(); continue; }
      const raw = String(x.d ?? x.date ?? x.day ?? '').trim(), noYear = /^\d{1,2}[/-]\d{1,2}$/.test(raw); let full = anyDay(raw, noYear && every === 'year' ? '2024' : now);
      if (noYear && every === 'once' && full < plus(now, -45)) full = anyDay(raw, String(+now.slice(0, 4) + 1)); // "1/5" in December means next January
      const dn = +(/^\s*(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\s*$/i.exec(String(x.day ?? ''))?.[1] || 0), b = { id: rid(), t, amt: a, every, from: now, paid: {} };
      if (every === 'month') { b.day = dn || +full.slice(8) || 0; if (b.day < 1 || b.day > 31) { miss(); continue; } }
      else if (!full) { miss(); continue; } else if (every === 'year') { b.mo = +full.slice(5, 7); b.day = +full.slice(8); } else b.d = full;
      const same = s.list.find(y => y.t.toLowerCase() === t.toLowerCase() && y.every === every && y.day === b.day && y.mo === b.mo && y.d === b.d);
      if (same) { if (same.amt !== a) { same.amt = a; n.up++; } else n.same++; } else { s.list.push(b); n.b++; }
    }
    for (const x of arr(json?.spend)) {
      if (!x || typeof x !== 'object') continue; const cat = clean(x.cat ?? x.category, 40), t = clean(x.t ?? x.name) || cat, a = price(x.amt ?? x.amount), dv = x.d ?? x.date, d = dv ? anyDay(dv, now) : now;
      if (!t || !okAmt(a) || !d) { skip.push(t || 'one with no name'); continue; } if (had.has([t.toLowerCase(), a, d].join('|'))) { n.same++; continue; }
      let c = cat && s.cats.find(y => y.t.toLowerCase() === cat.toLowerCase()); if (cat && !c) s.cats.push(c = { id: rid(), t: cat, lim: 0 });
      s.spend.push({ id: rid(), t, amt: a, cat: c ? c.id : '', d }); n.sp++;
    }
    const pl = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`, sk = skip.length ? `Skipped ${skip.slice(0, 3).join(', ')}${skip.length > 3 ? ` and ${skip.length - 3} more` : ''}, because each one needs an amount and a day, and has to be monthly, yearly or one time` : '';
    if (!n.b && !n.up && !n.sp) { if (n.same) return 'Those are already in here'; throw Error(sk ? sk + '. Ask Claude to fill that in and send the box again.' : 'There were no bills or spending in that code. Ask Claude to make the box again.'); }
    save(J, s);
    return [[n.b && `Added ${pl(n.b, 'bill')}`, n.up && `Updated ${pl(n.up, 'bill')}`, n.sp && `Added ${n.sp} spending`].filter(Boolean).join('. '), sk].filter(Boolean).join('. ');
  },
  facts(J) { const now = J.today(), l = dueSoon(load(J), now).filter(x => !isPaid(x.b, x.d) && x.d <= plus(now, 7)).slice(0, 8); return l.length ? ['Bills to pay: ' + l.map(x => `${x.b.t}, ${usd(x.b.amt)}, ${x.d < now ? 'was due' : 'due'} ${J.nice(x.d).replace(/^To/, 'to')}`).join('; ')] : []; },
  week(ymd, J) { return load(J).list.filter(b => due(b, ymd.slice(0, 7)) === ymd && !isPaid(b, ymd)).map(b => `Bill due: ${b.t}, ${usd(b.amt)}`); },
  info: {
    'Bills': 'The next bills you need to pay. Tap the circle when you pay one.',
    'What’s due': 'Bills due in the next 14 days, plus any you haven’t marked paid. Tap the circle when you pay one. It starts fresh the next month.',
    'Budget': 'Money in, minus bills, minus spending, for one month. Use the arrows to see other months.',
    'Spending': 'Write down what you buy so you can see where it goes. Don’t add your bills here, they’re already counted.',
    'Spending limits': 'Pick the most you want to spend on something each month. The bar fills up as you add spending in that category.',
    'All my bills': 'Every bill you’ve added and what they cost you in a normal month. Tap Edit to change or delete one.',
    'Let Claude help': 'These open your free Claude with the words ready. If it gives you a code box, copy it and tap Paste from Claude.'
  }
};
function money(s, ym) { const inn = income(s, ym), bills = sum(inMonth(s, ym).map(x => amt(x.b, x.d))), spent = sum(s.spend.filter(x => x.d.slice(0, 7) === ym).map(x => x.amt)); return { inn, bills, spent, left: cents((inn || 0) - bills - spent) }; }
