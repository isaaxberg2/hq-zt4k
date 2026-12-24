// Daily bread: verse, recipe, garden tip and word games.
import { loadRecipes, loadError, facts, pickIngredients, recipeSheet, GAMES, verseBox } from './_food.js';

// One tip per week of the year, starting January 1. Central Ohio, zone 6: last frost is usually early to mid May, first frost usually mid October.
const TIPS = [
  'Look through seed catalogs and sketch what goes where. Move tomatoes to a spot that did not have them last year.',
  'Check stored bulbs and dahlia roots. Toss any that are soft or moldy, and mist any that look shriveled.',
  'Water houseplants less right now. Wait until the top inch of soil feels dry.',
  'After heavy snow, brush it gently off evergreens with an upward sweep. Leave ice alone so branches do not snap.',
  'Clean and sharpen pruners and shovels. A little oil on the metal keeps rust away.',
  'Start onion and leek seeds indoors under a bright light. They need the longest head start.',
  'Prune apple and pear trees on a dry day while they are still asleep. Take out dead and crossing branches first.',
  'Cut a few forsythia branches and bring them inside in warm water. They bloom in a week or two.',
  'Start broccoli, cabbage and kale seeds indoors. They go outside in April.',
  'Prune roses when the buds start to swell, late this month in most years. Cut just above a bud that faces out.',
  'Start pepper and eggplant seeds indoors somewhere warm. They are slow, so give them 8 weeks or more.',
  'Plant peas and spinach as soon as the soil crumbles in your hand. If it makes a sticky ball, wait.',
  'Start tomato seeds indoors now. They will be the right size for planting in mid May.',
  'Cut back ornamental grasses and last year’s perennial stems before the new growth gets tall.',
  'Sow lettuce, radishes and carrots outside. Plant a short row every two weeks so they do not all come at once.',
  'Set out broccoli, cabbage and onion plants. Keep an old sheet ready for hard freezes.',
  'Plant potatoes about 4 inches deep. Mound soil around the stems as they grow.',
  'Let tulip and daffodil leaves turn yellow before you cut them. They are feeding next spring’s flowers.',
  'Start hardening off tomatoes and peppers. Give them an hour or two outside, then a little longer each day.',
  'Frost can still show up this week. Check the overnight low before you plant anything tender.',
  'Mid to late May is tomato time. Bury the stem up to the top leaves so it grows more roots.',
  'Plant beans, cucumbers, zucchini and basil now that the soil is warm.',
  'Put 2 to 3 inches of mulch around plants, but keep it off the stems.',
  'Stake or cage tomatoes while they are small. It is much harder in July.',
  'Stop cutting asparagus and rhubarb about now, so the plants can build strength for next year.',
  'Water deeply once or twice a week instead of a little every day. Aim for about an inch, counting rain.',
  'Pinch the tops off basil before it flowers. You get more leaves and they taste better.',
  'Pick zucchini when it is 6 to 8 inches long. Check daily, because they double overnight.',
  'Look under squash and bean leaves for eggs and beetles. Drop them in soapy water in the morning.',
  'Snip off faded flowers on petunias, zinnias and roses so they keep blooming.',
  'If tomatoes have a dark, sunken bottom, water more evenly. It is usually about water, not a disease.',
  'Sow a second round of beans, and set out broccoli and cabbage plants for a fall harvest.',
  'Pull the lowest, spotted leaves off tomato plants and throw them in the trash, not the compost.',
  'Sow lettuce and spinach again. A little shade helps the seeds sprout in the heat.',
  'Harvest herbs on a dry morning. Chop and freeze them in olive oil for winter cooking.',
  'Pinch the growing tips of tomato plants. New flowers will not have time to become ripe tomatoes.',
  'This is the best time all year to seed bare spots in the lawn. Keep the seed damp for two weeks.',
  'Start bringing houseplants back in before nights drop below 50. Check the leaves for bugs first.',
  'Divide crowded hostas, daylilies and peonies. Replant them right away and water well.',
  'Pull out finished bean and squash vines. Compost the healthy ones and throw out anything with mildew.',
  'Plant mums and pansies for fall color. Water mums at the soil, not over the top.',
  'Watch for the first frost. Cover basil and peppers at night, or pick what is left.',
  'Pick green tomatoes before a frost and let them ripen inside on the counter, out of the sun.',
  'Plant garlic now, pointed end up and 2 inches deep. You will pull it in early July.',
  'After frost blackens the tops, dig up dahlias and cannas. Let them dry, then store them somewhere cool.',
  'Drain the garden hoses and shut off the outdoor faucets before a hard freeze.',
  'Plant tulips and daffodils. A hole about three times as deep as the bulb is right.',
  'Shred fallen leaves with the mower. They make free mulch and good compost.',
  'Keep watering young trees and evergreens until the ground freezes. They go into winter stronger.',
  'Leave some seed heads standing for the birds, like coneflowers and sunflowers.',
  'Cut a few evergreen and holly branches for the house. Keep them in water and away from heat.',
  'Write down what grew well this year and what did not. It makes next spring easy.'
];
export const weekNo = (d = new Date()) => Math.min(51, Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) / 6048e5));
const pickToday = (J, l) => l[(J.dayNo() * 7) % l.length]; // 7 and 40 share no factor, so all 40 come up before one repeats

let openId = null; // the recipe on screen, so Undo doesn't jump back to today's
export default {
  title: 'Daily bread', short: 'Bread', icon: 'food',
  about: 'A verse, a recipe and a garden tip for each day, plus word games. Tap See the recipe to start.',
  info: {
    'Cook this today': 'One dinner idea, new every day. Tap Open Daily bread to see how to make it.',
    'Today’s verse': 'A Bible verse to read, with a new one each day. There is nothing to tap here.',
    'Today’s recipe': 'The recipe picked for today. Tap See the recipe for what you need and the steps, or Another one if you want something else.',
    'How about this': 'Another recipe to look at. Tap See the recipe to open it, or Save to keep it in your favorites.',
    'Favorites': 'The recipes you saved. Tap Open to cook one again.',
    'In the garden this week': 'What to do in an Ohio garden this week. It changes by itself every week.',
    'Word games': 'Links to word puzzles from the New York Times. Tap one and it opens on their website.'
  },
  home(el, J) {
    openId = null; const { h } = J, name = h('b', {}, 'Finding something good'), sub = h('span', { class: 'muted small' }, ' ');
    el.append(h('section', { class: 'card' }, h('h2', {}, 'Cook this today'), h('div', {}, name, h('br'), sub), h('button', { class: 'btn', onclick: () => J.go('star') }, 'Open Daily bread')));
    loadRecipes(J).then(l => { const r = pickToday(J, l); name.textContent = r.name; sub.textContent = facts(r); }).catch(() => { name.textContent = 'The recipe did not load'; sub.textContent = 'Check your internet, then open Daily bread.'; });
  },
  mount(el, J) {
    const { h } = J, box = h('section', { class: 'card' }), favBox = h('section', { class: 'card' });
    const favs = () => J.get('favRecipes', []);
    let list = [], cur, tapped = 0;
    const toList = r => pickIngredients(J, r, 'to-do list', l => { l.forEach(t => J.addTodo('Buy ' + t)); J.toast(`Added ${l.length} to your to-do list`); });
    const flip = r => { if (Date.now() - tapped < 400) return; tapped = Date.now(); const on = favs().includes(r.id); J.set('favRecipes', on ? favs().filter(x => x !== r.id) : [...favs(), r.id]); J.toast(on ? 'Removed from favorites' : 'Saved to favorites'); draw(); };
    const open = r => { const b = h('button', { class: 'btn full', onclick: () => { flip(r); b.textContent = label(r); } }, label(r)); const close = recipeSheet(J, r, h('button', { class: 'btn pri full', onclick: () => { close(); toList(r); } }, 'Add ingredients to my to-dos'), b); };
    const label = r => favs().includes(r.id) ? 'Remove from favorites' : 'Save to favorites';
    const draw = () => {
      openId = cur.id; box.replaceChildren(h('h2', {}, cur === pickToday(J, list) ? 'Today’s recipe' : 'How about this'), h('div', {}, h('h3', {}, cur.name), h('p', { class: 'muted small', style: 'margin-top:6px' }, facts(cur) + '. Good for: ' + cur.tags.filter(x => x !== 'levantine').join(', '))),
        h('button', { class: 'btn pri full', onclick: () => open(cur) }, 'See the recipe'),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { cur = list[(list.indexOf(cur) + 11) % list.length]; draw(); } }, 'Another one'), h('button', { class: 'btn', 'aria-pressed': String(favs().includes(cur.id)), onclick: () => flip(cur) }, favs().includes(cur.id) ? 'Saved' : 'Save')));
      const f = favs().map(id => list.find(r => r.id === id)).filter(Boolean);
      favBox.replaceChildren(h('h2', {}, 'Favorites'), f.length ? h('ul', { class: 'list' }, f.map(r => h('li', { class: 'item' }, h('span', { class: 'grow' }, r.name, h('small', {}, facts(r))), h('button', { class: 'btn', 'aria-label': 'Open ' + r.name, onclick: () => open(r) }, 'Open')))) : h('p', { class: 'muted' }, 'Tap Save on a recipe you like and it stays here.'));
    };
    const load = () => { const top = () => h('h2', {}, 'Today’s recipe'); box.replaceChildren(top(), h('p', { class: 'muted' }, 'Getting today’s recipe')); loadRecipes(J).then(l => { list = l; cur = l.find(r => r.id === openId) || pickToday(J, l); draw(); }).catch(() => box.replaceChildren(top(), loadError(J, load))); };
    load();
    el.append(verseBox(J), h('div', { class: 'cols' }, h('div', { class: 'stack' }, box, favBox), h('div', { class: 'stack' },
      h('section', { class: 'card' }, h('h2', {}, 'In the garden this week'), h('p', {}, TIPS[weekNo()]), h('p', { class: 'muted small' }, 'Timed for central Ohio. Weather changes every year, so trust your own yard.')),
      h('section', { class: 'card' }, h('h2', {}, 'Word games'), h('div', { class: 'row' }, GAMES.map(([n, u]) => h('a', { class: 'btn', href: u, target: '_blank', rel: 'noopener' }, n))), h('p', { class: 'muted small' }, 'These open on the New York Times site. Some may ask you to sign in or subscribe.')))));
  }
};
