// The week: dinners, shopping and errands in one place.
import { loadRecipes, facts, pickIngredients, recipeSheet, miss } from './_food.js';
const uid = () => Math.random().toString(36).slice(2, 9);
const DW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const strip = t => t.replace(/ \(x\d+\)$/, '').toLowerCase();
// Adds to the shopping list. The same thing twice becomes one line; from recipes it also says how many times, so no amount is lost.
const shopAdd = (J, l, count) => {
  const have = J.get('shop', []), low = have.filter(x => !x.done).map(x => strip(x.t)), n = new Map();
  for (const t of l.map(t => String(t).trim()).filter(Boolean)) { const k = strip(t); if (low.includes(k)) continue; const o = n.get(k) || { t, c: 0 }; o.c++; n.set(k, o); }
  J.set('shop', [...have, ...[...n.values()].map(o => ({ id: uid(), t: count && o.c > 1 ? `${o.t} (x${o.c})` : o.t }))]); return n.size;
};
const next7 = J => [0, 1, 2, 3, 4, 5, 6].map(i => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return { k: J.ymd(d), w: DW[d.getDay()], l: i ? d.toLocaleDateString('en-US', { weekday: 'long' }) : 'Today' }; });
// A quick second tap in the same spot would hit the row that just slid up, so it is ignored.
let tapT = 0, tapY = 0; const twice = e => { const t = Date.now(), y = e.clientY || 0, no = t - tapT < 400 && Math.abs(y - tapY) < 30; if (!no) { tapT = t; tapY = y; } return no; };
const PLAN = `Help me plan the next 7 days so it isn't all in my head. Here is what I have so far:

{{NOW}}

Ask me a few quick questions first, one at a time: what's already set this week, which nights are too busy to cook, anything we don't eat, and who can help with what.

Then give me: 1) seven easy dinners that share ingredients, 2) one shopping list grouped by aisle, 3) errands and chores split fairly, with a name and a day on each. Leave some evenings open. Let me change it before you finish.

IMPORTANT, for my page: when we're done, end with one code block I can copy, containing only valid JSON with straight quotes, in exactly this shape:
{"week":{"dinners":{"Mon":"Tacos","Tue":"..."},"shop":["2 pounds ground beef","Milk"],"errands":[{"t":"Pick up dry cleaning","who":"Name","d":"YYYY-MM-DD"}]}}
Today is {{DAY}}. Put in all seven dinners, the whole shopping list and every errand. Skip errands and shopping I already listed above. Use "" for who or d when it's open.
Then tell me: "Copy that box, go back to your page, and tap Paste from Claude."`;
const quiet = (J, f) => (J.quiet || (g => g()))(f); // saves that happen by themselves don't count for the Undo button
const INFO = {
  'Tonight’s dinner': 'What you are having tonight. Tap the button to pick something or change it.',
  'Get it out of your head': 'Claude asks you a few questions and plans the whole week for you. Tap Plan our week for me to start.',
  'Dinners': 'One dinner for each of the next 7 days. Tap Pick next to a day to choose a recipe or type your own.',
  'Errands': 'Things that need doing and who is doing them. Tap Add for a new one, then tap the circle when it is done.',
  'Shopping list': 'What to buy at the store. Type something and tap Add, then tap the circle when it is in the cart.',
  'Send it': 'Puts your week into a text you can send to the family. Tap Copy the week, then paste it into a message.'
};
export default {
  title: 'The week', short: 'Week', icon: 'food',
  about: 'Dinners, shopping and errands for the week in one place. Pick tonight’s dinner first, then add what you need to buy.',
  info: INFO,
  facts(J) { const d = J.get('dinners', {})[J.today()], e = J.get('errands', []).filter(x => !x.done && (!x.d || x.d <= J.today())); return [d && 'Dinner tonight: ' + d.t, e.length && 'Errands: ' + e.map(x => x.t + (x.who ? ` (${x.who})` : '')).join(', ')].filter(Boolean); },
  week(day, J) { const d = J.get('dinners', {})[day]; return [d && 'Dinner: ' + d.t, ...J.get('errands', []).filter(x => !x.done && x.d === day).map(x => x.t + (x.who ? ` (${x.who})` : ''))].filter(Boolean); },
  paste(json, J) { // the {"week": ...} code from "Plan our week for me"
    const w = json?.week; if (!w || typeof w !== 'object') throw new Error('That weekly plan was empty.');
    const str = v => String(v && typeof v === 'object' ? v.t || v.name || v.title || v.item || '' : v ?? '').trim().slice(0, 200), key = k => String(k).trim().slice(0, 3).toLowerCase(), list = v => Array.isArray(v) ? v : v ? [v] : [];
    const days = next7(J), day = v => { v = String(v ?? '').trim(); if (/^\d{4}-\d\d-\d\d$/.test(v)) { const d = new Date(v + 'T12:00'); return !isNaN(d) && J.ymd(d) === v ? v : ''; } return days.find(x => key(x.w) === key(v))?.k || ''; };
    const plan = {}; for (const [k, v] of Object.entries(w.dinners && typeof w.dinners === 'object' ? w.dinners : {})) { const k2 = day(k), t = list(v).map(str).filter(Boolean).join(', '); if (k2 && t) plan[k2] = t; }
    const shop = list(w.shop).map(str).filter(Boolean).slice(0, 120), jobs = list(w.errands).slice(0, 60).map(x => ({ t: str(x), who: str(x?.who), d: day(x?.d) })).filter(x => x.t);
    if (!Object.keys(plan).length && !shop.length && !jobs.length) throw new Error('That weekly plan was empty. Ask Claude for the code box again.');
    const have = { ...J.get('dinners', {}) }; let a = 0; for (const x of days) if (plan[x.k] && !have[x.k]) { have[x.k] = { t: plan[x.k] }; a++; } J.set('dinners', have);
    const b = shopAdd(J, shop), low = J.get('errands', []).filter(x => !x.done).map(x => x.t.toLowerCase()), add = []; for (const x of jobs) if (!low.includes(x.t.toLowerCase())) { low.push(x.t.toLowerCase()); add.push({ id: uid(), ...x }); } J.set('errands', [...J.get('errands', []), ...add]);
    const c = add.length, n = (k, one, many) => k && `${k} ${k === 1 ? one : many}`, p = [n(a, 'dinner', 'dinners'), n(b, 'thing to buy', 'things to buy'), n(c, 'errand', 'errands')].filter(Boolean);
    return p.length ? 'Added ' + p.join(', ') : 'Your week already has all of that';
  },
  home(el, J) { const { h } = J, d = J.get('dinners', {})[J.today()]; el.append(h('section', { class: 'card' }, h('h2', {}, 'Tonight’s dinner'), h('p', { class: d ? '' : 'muted' }, d ? d.t : 'Nothing picked yet.'), h('button', { class: 'btn', onclick: () => J.go('star') }, d ? 'Open the week' : 'Pick one'))); },
  mount(el, J) {
    const { h } = J, days = next7(J);
    let recipes = []; const get = k => J.get(k, k === 'dinners' ? {} : []);
    const old = J.get('dinners', {}), keep = Object.fromEntries(Object.entries(old).filter(([k]) => k >= days[0].k)); if (Object.keys(keep).length !== Object.keys(old).length) quiet(J, () => J.set('dinners', keep));
    const dBox = h('section', { class: 'card' }), sBox = h('section', { class: 'card' }), eBox = h('section', { class: 'card' });
    const buy = (l, count) => { const n = shopAdd(J, l, count); drawS(); return n; };
    const setDinner = (k, v) => { const d = { ...get('dinners') }; if (v) d[k] = v; else delete d[k]; J.set('dinners', d); drawD(); };
    const pick = day => {
      const cur = get('dinners')[day.k], own = h('input', { class: 'inp', value: cur && !cur.id ? cur.t : '', placeholder: 'Leftovers, pizza night' }), q = h('input', { class: 'inp', type: 'search', placeholder: 'chicken, soup, quick', oninput: () => fill() }), ul = h('ul', { class: 'list' });
      const fill = () => { const s = q.value.trim().toLowerCase(), l = recipes.filter(r => !r.tags.includes('dessert') && !r.tags.includes('breakfast') && (!s || (r.name + ' ' + r.tags.join(' ')).toLowerCase().includes(s))); ul.replaceChildren(...(l.length ? l.map(r => h('li', { class: 'item' }, h('span', { class: 'grow' }, r.name, h('small', {}, facts(r))), h('button', { class: 'btn', 'aria-label': 'Pick ' + r.name, onclick: () => { setDinner(day.k, { t: r.name, id: r.id }); close(); } }, 'Pick'))) : [h('li', { class: 'muted' }, recipes.length ? 'No recipe matches that. Try one word, like chicken.' : 'The recipes did not load. You can still type your own above.')])); }; fill();
      const close = J.sheet('Dinner, ' + (day.l === 'Today' ? 'today' : day.l), h('form', { class: 'stack', onsubmit: e => { e.preventDefault(); if (!own.value.trim()) return own.focus(); setDinner(day.k, { t: own.value.trim() }); close(); } }, h('label', { class: 'f' }, 'Type your own', own), h('button', { class: 'btn pri full' }, 'Use this')), cur && h('button', { class: 'btn full', onclick: () => { setDinner(day.k, null); close(); } }, 'Clear this day'), h('label', { class: 'f' }, 'Or pick a recipe', q), ul);
    };
    const drawD = () => {
      const d = get('dinners'), sec = J.get('secs', []).filter(s => s.kind === 'week' && /dinner|meal/i.test(s.title)).pop();
      dBox.replaceChildren(...[h('h2', {}, 'Dinners'), h('ul', { class: 'list' }, days.map(x => { const v = d[x.k], r = v?.id && recipes.find(r => r.id === v.id);
        return h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, x.l), h('small', { style: 'font-size:.95em' }, v ? v.t : 'Open')), r && h('button', { class: 'btn', 'aria-label': 'Recipe for ' + v.t, onclick: () => { const close = recipeSheet(J, r, h('button', { class: 'btn pri full', onclick: () => { close(); pickIngredients(J, r, 'shopping list', l => J.toast(`Added ${buy(l)} to the shopping list`)); } }, 'Add ingredients to the shopping list')); } }, 'Recipe'), h('button', { class: 'btn', 'aria-label': (v ? 'Change dinner for ' : 'Pick dinner for ') + x.l, onclick: () => pick(x) }, v ? 'Change' : 'Pick')); })),
        days.some(x => d[x.k]?.id) && h('button', { class: 'btn full', onclick: () => { const l = days.flatMap(x => recipes.find(r => r.id === d[x.k]?.id)?.ing || []); const n = buy(l, true); J.toast(n ? `Added ${n} to the shopping list` : 'Those are already on the list'); } }, 'Add all ingredients to the shopping list'),
        sec && h('button', { class: 'btn full', onclick: () => { const n = { ...get('dinners') }; let c = 0; for (const x of days) { const t = (sec.days[x.w] || []).join(', '); if (t && !n[x.k]) { n[x.k] = { t }; c++; } } J.set('dinners', n); drawD(); J.toast(c ? `Filled ${c} open days` : 'No open days to fill'); } }, 'Fill open days from Claude’s plan')].filter(Boolean));
    };
    const checks = (key, redraw, sub) => get(key).slice().sort((a, b) => !!a.done - !!b.done).map(x => h('li', { class: 'item' }, h('button', { class: 'tick' + (x.done ? ' on' : ''), role: 'checkbox', 'aria-checked': String(!!x.done), 'aria-label': x.t, onclick: e => { if (twice(e)) return; J.set(key, get(key).map(y => y.id === x.id ? { ...y, done: !y.done } : y)); redraw(); } }), h('span', { class: 'grow' + (x.done ? ' done' : '') }, x.t, sub?.(x)), h('button', { class: 'x', 'aria-label': 'Delete ' + x.t, onclick: e => { if (twice(e)) return; J.set(key, get(key).filter(y => y.id !== x.id)); redraw(); } }, '×')));
    const clear = (key, redraw) => get(key).some(x => x.done) && h('button', { class: 'btn', onclick: () => { J.set(key, get(key).filter(x => !x.done)); redraw(); } }, 'Clear checked');
    let half = ''; const drawS = () => { const l = get('shop'), i = h('input', { class: 'inp grow', value: half, oninput: () => { half = i.value; }, style: 'width:auto', 'aria-label': 'Add to shopping list', placeholder: 'Milk, eggs', enterkeyhint: 'done' });
      sBox.replaceChildren(...[h('h2', {}, 'Shopping list'), h('form', { class: 'row', style: 'flex-wrap:nowrap', onsubmit: e => { e.preventDefault(); if (!i.value.trim()) return i.focus(); half = ''; if (!buy(i.value.split(','))) J.toast('That is already on the list'); sBox.querySelector('input').focus(); } }, i, h('button', { class: 'btn pri' }, 'Add')), l.length ? h('ul', { class: 'list' }, checks('shop', drawS)) : h('p', { class: 'muted' }, 'Type something, or pick a recipe above and add its ingredients.'), clear('shop', drawS)].filter(Boolean)); };
    const addE = () => { const t = h('input', { class: 'inp' }), w = h('input', { class: 'inp', placeholder: 'A name, or leave it open' }), d = h('select', { class: 'inp' }, h('option', { value: '' }, 'Any day'), days.map(x => h('option', { value: x.k }, x.l))), names = [...new Set(get('errands').map(x => x.who).filter(Boolean))].slice(0, 5);
      const close = J.sheet('Add an errand', h('label', { class: 'f' }, 'What needs doing?', t), h('label', { class: 'f' }, 'Who’s doing it?', w), names.length > 0 && h('div', { class: 'row' }, names.map(n => h('button', { class: 'chip', onclick: () => { w.value = n; } }, n))), h('label', { class: 'f' }, 'Day', d), h('button', { class: 'btn pri full', onclick: () => { if (!t.value.trim()) return miss(t, 'Type the errand first'); J.set('errands', [...get('errands'), { id: uid(), t: t.value.trim(), who: w.value.trim(), d: d.value }]); close(); drawE(); } }, 'Add')); };
    const drawE = () => eBox.replaceChildren(...[h('h2', {}, 'Errands', h('button', { class: 'btn sm', style: 'min-height:44px', onclick: addE }, 'Add')), get('errands').length ? h('ul', { class: 'list' }, checks('errands', drawE, x => h('small', {}, [x.who || 'Nobody yet', x.d && J.nice(x.d)].filter(Boolean).join(', ')))) : h('p', { class: 'muted' }, 'Add an errand and who’s doing it. Then copy the week and text it.'), clear('errands', drawE)].filter(Boolean));
    const text = () => { const d = get('dinners'), s = get('shop').filter(x => !x.done), e = get('errands').filter(x => !x.done);
      return ['Our week', 'Dinners\n' + (days.filter(x => d[x.k]).map(x => `${x.l}: ${d[x.k].t}`).join('\n') || 'Nothing picked yet'), e.length && 'Errands\n' + e.map(x => `- ${x.t}: ${x.who || 'who can?'}${x.d ? ' (' + J.nice(x.d) + ')' : ''}`).join('\n'), s.length && 'Shopping\n' + s.map(x => '- ' + x.t).join('\n')].filter(Boolean).join('\n\n'); };
    const copy = async (t, m) => J.toast(await J.copy(t) ? m : 'Could not copy on this phone. Take a screenshot instead.');
    drawD(); drawS(); drawE(); loadRecipes(J).then(l => { recipes = l; drawD(); }).catch(() => J.toast('The recipes did not load. Everything else still works.'));
    el.append(h('section', { class: 'card hero' }, h('h2', {}, 'Get it out of your head'), h('p', {}, 'Claude asks a few questions and plans the dinners, the list and who does what.'), h('div', {}, h('button', { class: 'btn', onclick: () => J.ask(PLAN.replace('{{NOW}}', () => text()).replace('{{DAY}}', J.today()), { title: 'Plan our week for me', code: true, tip: 'Answer the questions. Then paste the code box back here and it fills in your open days, the list and the errands.' }) }, 'Plan our week for me'))),
      h('div', { class: 'cols' }, h('div', { class: 'stack' }, dBox, eBox), h('div', { class: 'stack' }, sBox, h('section', { class: 'card' }, h('h2', {}, 'Send it'), h('p', { class: 'muted' }, 'Copy it, then paste it into a text.'), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => copy(text(), 'Copied. Paste it into a text.') }, 'Copy the week'), h('button', { class: 'btn', onclick: () => { const s = get('shop').filter(x => !x.done); s.length ? copy('Shopping list\n' + s.map(x => '- ' + x.t).join('\n'), 'Copied. Paste it into a text.') : J.toast('The shopping list is empty'); } }, 'Copy just the shopping list'))))));
  }
};
