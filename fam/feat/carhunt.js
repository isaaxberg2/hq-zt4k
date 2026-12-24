// Car hunt: what he wants, a search prompt, saved finds to compare, a payment calculator and an inspection list.
const uid = () => Math.random().toString(36).slice(2, 9);
const num = v => { const n = parseFloat(String(v ?? '').replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? n * (/\d\s*k\b/i.test(v) ? 1000 : 1) : 0; }; // 25k means 25,000
const guard = (n, hold) => n.addEventListener('click', e => { if (Date.now() < hold.t) { e.preventDefault(); e.stopPropagation(); } }, true); // a second quick tap must not hit whatever moved under the finger
const usd = n => '$' + Math.round(n).toLocaleString('en-US');
const cleanUrl = u => { u = String(u || '').trim(); if (!u) return ''; if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u; try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : null; } catch { return null; } };
// Standard loan formula. Tax is charged on the full price, then the down payment comes off.
export function payment({ price, tax = 0, fees = 0, down = 0, apr = 0, months = 60 }) {
  const loan = Math.max(0, price * (1 + tax / 100) + fees - down), r = apr / 1200, n = Math.max(1, Math.round(months));
  const pay = r ? loan * r / (1 - Math.pow(1 + r, -n)) : loan / n;
  return { loan, pay, interest: Math.max(0, pay * n - loan) };
}
const WANT = { make: 'BMW', model: '', y1: '', y2: '', price: '', miles: '', colors: '', must: '', dist: '50' };
const CALC = { price: '', tax: '8', fees: '400', down: '', apr: '7', months: '60' };
const CHECK = [
  ['Before you go', ['Ask for the VIN and run a history report', 'Look up open recalls with the VIN', 'Check that the title is clean and in the seller’s name', 'Get service records, especially oil changes', 'Get an insurance quote for this exact car']],
  ['Outside', ['Panels line up and the paint matches', 'No rust underneath or in the wheel wells', 'Tires match and wear evenly', 'No fresh oil or coolant on the ground', 'Glass and lights have no cracks or fog']],
  ['Cold start and drive', ['Engine is cold when you get there', 'No smoke, rattle or warning lights at startup', 'Shifts smoothly, with no jerks or slipping', 'Brakes straight, with no shaking', 'Temperature stays steady', 'Heat, AC, windows, screen and cameras all work']],
  ['Before you pay', ['Have your own mechanic inspect it on a lift', 'Have them scan for stored codes', 'If it’s a BMW, have them look for oil and coolant leaks', 'Get the full out-the-door price in writing', 'Read everything before you sign']]
];
export function huntPrompt(w) {
  const line = (l, v) => v ? `- ${l}: ${v}` : '';
  const years = w.y1 && w.y2 ? `${w.y1} to ${w.y2}` : w.y1 ? `${w.y1} or newer` : w.y2 ? `${w.y2} or older` : '';
  return `Help me find a used car. Search the web for listings that are up right now.

What I want:
${[line('Make and model', [w.make, w.model || '(open to models, suggest which fit)'].filter(Boolean).join(' ')), line('Years', years), line('Max price', num(w.price) ? usd(num(w.price)) : ''), line('Max miles', num(w.miles) ? num(w.miles).toLocaleString('en-US') : ''), line('Colors', w.colors), line('Must have', w.must), line('Distance', num(w.dist) ? `within ${num(w.dist)} miles of Columbus, Ohio` : 'near Columbus, Ohio')].filter(Boolean).join('\n')}

If my price, miles or years are missing or don't fit together, tell me first and ask.

Give me up to 5 real listings, best first. For each one:
1. Year, model and trim, price, miles, color, seller and city, with a direct link to the listing itself.
2. Price compared to what's typical for that year, trim and miles, and where you got the typical price.
3. Accident and title history, if the listing shows it. If not, say "not shown" and tell me which report to run.
4. Red flags: price too low, vague description, missing VIN, lots of owners, known problems for that engine and year.
5. Two or three questions to ask that seller.

Rules:
- Only include a listing you actually opened. If you can't open it or can't tell whether it's still for sale, say "not verified" next to it.
- Never make up a listing, link, price or VIN. If you find fewer than 5, give me fewer. If you find none, say so and tell me which sites and filters to use.
- Don't contact any sellers or fill out forms.
- Don't pick for me. Give me the tradeoffs and I'll decide.

End with what a pre-purchase inspection should focus on for this model.`;
}
const CSS = `.ch-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.ch-two .inp{min-width:0}.ch-cmp{width:100%;border-collapse:collapse;table-layout:fixed;font-size:15px}.ch-cmp th,.ch-cmp td{padding:10px 6px;border-bottom:1px solid var(--line);text-align:start;vertical-align:top;overflow-wrap:anywhere}.ch-cmp th:first-child{width:76px;font-weight:600;color:var(--mut)}.ch-best{color:var(--ok);font-weight:700}.ch-pay{font:700 38px/1 Display}`;

const quiet = (J, f) => (J.quiet || (g => g()))(f); // saves that happen by themselves don't count for the Undo button
const INFO = {
  'What are you looking for?': 'Tell it what car you want: make, year, price and miles. Then tap Hunt for it, and Claude looks for real ones for sale.',
  'Saved cars': 'Keep the cars you like here. Tap Add a car, then tap Compare on two or three to see them side by side.',
  'Monthly payment': 'Shows about what a car would cost you each month. Type the price first, then fix the other numbers if you know them.',
  'Before you buy': 'A checklist to go through when you look at a car in person. Tap the circle next to each thing you have checked.'
};
export default {
  title: 'Car hunt', short: 'Cars', icon: 'cart',
  about: 'Helps you find your next car, compare the ones you like and work out the payment. Start by filling in what you want.',
  info: INFO,
  mount(el, J) {
    const { h } = J; if (!document.getElementById('ch-css')) document.head.append(h('style', { id: 'ch-css' }, CSS));
    const want = { ...WANT, ...J.get('carWant', {}) }, calc = { ...CALC, ...J.get('carCalc', {}) };
    const field = (o, key, k, l, a = {}) => { const i = h('input', { class: 'inp', value: o[k], ...a, oninput: () => { o[k] = i.value; quiet(J, () => J.set(key, o)); a.after?.(); } }); return h('label', { class: 'f' }, l, i); };
    const wf = (k, l, a) => field(want, 'carWant', k, l, a), n = { inputmode: 'numeric' };
    const form = h('section', { class: 'card' }, h('h2', {}, 'What are you looking for?'),
      h('div', { class: 'ch-two' }, wf('make', 'Make'), wf('model', 'Model', { placeholder: '340i, X3, M3' }), wf('y1', 'Oldest year', { ...n, placeholder: '2019' }), wf('y2', 'Newest year', { ...n, placeholder: 'Any' }), wf('price', 'Max price', { ...n, placeholder: '$' }), wf('miles', 'Max miles', { ...n, placeholder: '60,000' })),
      wf('colors', 'Colors', { placeholder: 'Black, gray, no white' }), wf('must', 'Must-haves', { placeholder: 'All-wheel drive, heated seats' }), wf('dist', 'How far would you drive? (miles)', n),
      h('button', { class: 'btn pri full', onclick: () => J.ask(huntPrompt(want), { title: 'Hunt for it', tip: 'Claude searches live listings. Open every link yourself before you trust it, then save the good ones here.' }) }, 'Hunt for it'), h('p', { class: 'muted small' }, 'What you type here saves by itself.'));

    /* Saved finds */
    const finds = () => J.get('carFinds', []); let picked = J.get('carPick', []);
    const box = h('section', { class: 'card' });
    const edit = f => {
      const born = Date.now(), o = f ? { ...f, price: f.price || '', miles: f.miles || '' } : { id: uid(), name: '', url: '', price: '', miles: '', note: '' }, err = h('p', { role: 'alert', style: 'color:var(--warn);font-weight:600' });
      const inp = (k, l, a = {}) => { const i = h('input', { class: 'inp', value: o[k], ...a, oninput: () => { o[k] = i.value; } }); return h('label', { class: 'f' }, l, i); };
      const close = J.sheet(f ? 'Edit this car' : 'Save a car', inp('name', 'What is it?', { placeholder: '2021 330i xDrive, gray' }), inp('url', 'Link to the listing', { inputmode: 'url', autocapitalize: 'off' }), h('div', { class: 'ch-two' }, inp('price', 'Price', n), inp('miles', 'Miles', n)), inp('note', 'Note', { placeholder: 'One owner, needs tires' }), err,
        h('button', { class: 'btn pri full', onclick: () => {
          const u = cleanUrl(o.url); if (!o.name.trim()) { err.textContent = 'Give it a name so you can tell them apart.'; return; } if (u === null) { err.textContent = 'That link does not look right. Copy it again from the listing, or leave it empty.'; return; }
          const v = { ...o, name: o.name.trim(), url: u, price: num(o.price), miles: num(o.miles), note: o.note.trim() }; hold.t = Date.now() + 450; J.set('carFinds', f ? finds().map(x => x.id === f.id ? v : x) : [...finds(), v]); close(); draw(); J.toast('Saved');
        } }, 'Save'),
        f && h('button', { class: 'btn full', onclick: () => { if (Date.now() - born < 450) return; hold.t = Date.now() + 450; J.set('carFinds', finds().filter(x => x.id !== f.id)); close(); draw(); J.toast('Deleted', () => { J.set('carFinds', [...finds(), f]); draw(); }); } }, 'Delete this car'));
    };
    const draw = () => {
      const l = finds(), cmp = l.filter(f => picked.includes(f.id));
      const best = k => { const v = cmp.map(f => f[k]).filter(Boolean); return v.length > 1 && new Set(v).size > 1 ? Math.min(...v) : null; }, bp = best('price'), bm = best('miles');
      const row = (t, fn) => h('tr', {}, h('th', { scope: 'row' }, t), cmp.map(f => h('td', {}, fn(f))));
      const mark = (ok, t) => ok ? h('span', { class: 'ch-best' }, t, h('br'), h('span', { class: 'small' }, 'lowest')) : t;
      box.replaceChildren(h('h2', {}, 'Saved cars', h('button', { class: 'btn sm', style: 'min-height:44px', onclick: () => edit() }, 'Add a car')),
        l.length ? h('ul', { class: 'list' }, l.map(f => h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, f.name), h('small', {}, [f.price ? usd(f.price) : 'No price yet', f.miles ? f.miles.toLocaleString('en-US') + ' miles' : ''].filter(Boolean).join(', '))),
          h('button', { class: 'chip' + (picked.includes(f.id) ? ' on' : ''), 'aria-pressed': String(picked.includes(f.id)), 'aria-label': 'Compare ' + f.name, onclick: () => { if (picked.includes(f.id)) picked = picked.filter(x => x !== f.id); else if (cmp.length > 2) return J.toast('Three at a time. Turn one off first.'); else picked = [...cmp.map(x => x.id), f.id]; quiet(J, () => J.set('carPick', picked)); draw(); } }, 'Compare'),
          h('button', { class: 'chip', 'aria-label': 'Edit ' + f.name, onclick: () => edit(f) }, 'Edit')))) : h('p', { class: 'muted' }, 'Found one you like? Tap Add a car and paste the link. Save two and you can compare them side by side.'),
        cmp.length > 1 ? h('table', { class: 'ch-cmp' }, h('tbody', {}, row('Car', f => h('b', {}, f.name)), row('Price', f => f.price ? mark(f.price === bp, usd(f.price)) : 'Not set'), row('Miles', f => f.miles ? mark(f.miles === bm, f.miles.toLocaleString('en-US')) : 'Not set'), row('A month', f => f.price ? usd(payment({ ...terms(), price: f.price }).pay) : 'Not set'), row('Note', f => f.note || 'None'), row('Listing', f => f.url ? h('a', { href: f.url, target: '_blank', rel: 'noopener noreferrer', style: 'display:inline-block;padding:10px 0' }, 'Open') : 'No link'))) : l.length > 1 && h('p', { class: 'muted small' }, 'Tap Compare on two or three cars.'),
        cmp.length > 1 && h('p', { class: 'muted small' }, 'Monthly cost uses the loan terms in the calculator.'));
    };

    /* Payment */
    const terms = () => ({ price: num(calc.price), tax: num(calc.tax), fees: num(calc.fees), down: num(calc.down), apr: num(calc.apr), months: (num(calc.months) || 60) * (/y/i.test(calc.months) ? 12 : 1) });
    const out = h('div', { 'aria-live': 'polite' });
    const show = () => { const t = terms(), p = payment(t); out.replaceChildren(...(t.price ? [h('p', { class: 'ch-pay' }, usd(p.pay)), h('p', { class: 'muted', style: 'margin-top:8px' }, `a month for ${t.months} months. You borrow ${usd(p.loan)} and pay ${usd(p.interest)} in interest.`)] : [h('p', { class: 'muted' }, 'Put in a price to see the monthly payment.')])); draw(); };
    const cf = (k, l, a = {}) => field(calc, 'carCalc', k, l, { inputmode: 'decimal', ...a, after: show });
    const pay = h('section', { class: 'card' }, h('h2', {}, 'Monthly payment'), h('div', { class: 'ch-two' }, cf('price', 'Price', { placeholder: '$' }), cf('down', 'Down payment', { placeholder: '$' }), cf('apr', 'Interest rate %'), cf('months', 'Months'), cf('tax', 'Sales tax %'), cf('fees', 'Fees')), out, h('p', { class: 'muted small' }, 'An estimate. The rate, tax and fees are starting guesses, so swap in the ones from your bank and the dealer.'));

    /* Inspection */
    const insp = h('section', { class: 'card' });
    const drawI = () => { const on = J.get('carCheck', []), all = CHECK.flatMap(c => c[1]).length; insp.replaceChildren(h('h2', {}, 'Before you buy'), h('p', { class: 'muted' }, `${on.length} of ${all} checked`), ...CHECK.map(([t, l]) => h('div', {}, h('h3', {}, t), h('ul', { class: 'list' }, l.map(x => h('li', { class: 'item' }, h('button', { class: 'tick' + (on.includes(x) ? ' on' : ''), role: 'checkbox', 'aria-checked': String(on.includes(x)), 'aria-label': x, onclick: () => { J.set('carCheck', on.includes(x) ? on.filter(y => y !== x) : [...on, x]); drawI(); } }), h('span', { class: 'grow' }, x)))))),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: 'https://www.nhtsa.gov/recalls', target: '_blank', rel: 'noopener' }, 'Look up recalls'), h('button', { class: 'btn', onclick: () => { const was = J.get('carCheck', []); J.set('carCheck', []); drawI(); if (was.length) J.toast('Checks cleared', () => { J.set('carCheck', was); drawI(); }); } }, 'Start over for a new car'))); };
    const hold = { t: 0 }; guard(el, hold); show(); drawI();
    el.append(h('div', { class: 'cols' }, h('div', { class: 'stack' }, form, box), h('div', { class: 'stack' }, pay, insp)));
  }
};
