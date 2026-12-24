// Recipe loading and the recipe sheets shared by bread.js, week.js and tata.js.
let cache;
export const loadRecipes = J => cache ||= fetch(J.base + 'data/recipes.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { cache = null; throw e; });
export const loadError = (J, retry) => J.h('div', { class: 'stack' }, J.h('p', { role: 'alert' }, 'The recipes did not load. Check your internet, then try again.'), J.h('button', { class: 'btn', onclick: retry }, 'Try again'));
export const facts = r => `${r.mins >= 60 ? Math.floor(r.mins / 60) + ' hr' + (r.mins % 60 ? ' ' + r.mins % 60 + ' min' : '') : r.mins + ' min'}, serves ${r.serves}`;

// Tick what you need, leave out what you have at home.
export function pickIngredients(J, r, label, onAdd) {
  const { h } = J, on = r.ing.map(() => true);
  const btn = h('button', { class: 'btn pri full', onclick: () => { const l = r.ing.filter((_, i) => on[i]); close(); onAdd(l); } });
  const count = () => { const c = on.filter(Boolean).length; btn.disabled = !c; btn.textContent = c ? `Add ${c} to my ${label}` : 'Tick at least one thing'; }; count();
  const close = J.sheet('What do you need?', h('p', { class: 'muted' }, 'Untick what you already have at home.'),
    h('ul', { class: 'list' }, r.ing.map((t, i) => { const b = h('button', { class: 'tick on', role: 'checkbox', 'aria-checked': 'true', 'aria-label': t, onclick: () => { on[i] = !on[i]; b.classList.toggle('on', on[i]); b.setAttribute('aria-checked', String(on[i])); count(); } }); return h('li', { class: 'item' }, b, h('span', { class: 'grow' }, t)); })), btn);
}
export function recipeSheet(J, r, ...actions) {
  const { h } = J;
  return J.sheet(r.name, h('p', { class: 'muted' }, r.ingAr && h('span', { lang: 'ar', dir: 'rtl' }, r.ar), r.ingAr && ' · ', facts(r)),
    h('h3', {}, 'Ingredients'), h('ul', { class: 'list' }, r.ing.map(t => h('li', { class: 'item' }, t))),
    h('h3', {}, 'Steps'), h('ol', { class: 'steps' }, r.steps.map(t => h('li', {}, h('span', {}, t)))), ...actions);
}
export const GAMES = [
  ['Wordle', 'https://www.nytimes.com/games/wordle/index.html'], ['Connections', 'https://www.nytimes.com/games/connections'], ['The Mini', 'https://www.nytimes.com/crosswords/game/mini'],
  ['Spelling Bee', 'https://www.nytimes.com/puzzles/spelling-bee'], ['Strands', 'https://www.nytimes.com/games/strands']
];
export const todayVerse = J => J.verses?.length ? J.verses[J.dayNo() % J.verses.length] : null;
export const verseBox = J => { const v = todayVerse(J); return J.h('section', { class: 'card' }, J.h('h2', {}, 'Today’s verse'), v ? [J.h('p', { style: 'font:550 1.16em/1.45 Display' }, v.t), J.h('p', { class: 'muted small' }, v.r)] : J.h('p', { class: 'muted' }, 'The verse did not load. Check your internet and open the page again.')); };
// Says what is missing right at the field, because a toast sits behind an open sheet.
export const miss = (i, msg) => { i.setCustomValidity(msg); i.reportValidity(); i.addEventListener('input', () => i.setCustomValidity(''), { once: true }); };
