// Bracelet studio, collection shelf and friends day. Everything is saved on this device.
const PALS = {
  sorbet: ['Sorbet', [['Pink', '#f48fb8'], ['Peach', '#ffb68a'], ['Lemon', '#ffe07a'], ['Lilac', '#c3a2ec']]],
  meadow: ['Meadow', [['Sage', '#8fbf8b'], ['Cream', '#fff0cf'], ['Poppy', '#ee6a5a'], ['Sky', '#8cc4ea']]],
  evening: ['Evening', [['Navy', '#2b3a75'], ['Silver', '#c9ced9'], ['Violet', '#7a55c0'], ['Ice blue', '#a9d8f2']]],
  sunset: ['Sunset', [['Coral', '#ff7d66'], ['Orange', '#ffa53e'], ['Rose', '#e25488'], ['Plum', '#8a4595']]],
  ocean: ['Ocean', [['Teal', '#2a9d9b'], ['Aqua', '#8be0dc'], ['Sand', '#f0d9ae'], ['Deep blue', '#2466a6']]],
  rainbow: ['Rainbow', [['Red', '#ee5a5a'], ['Orange', '#ffa347'], ['Yellow', '#ffd94a'], ['Green', '#5fc07a'], ['Blue', '#55a4ea'], ['Purple', '#a678e0']]],
  cherry: ['Cherry', [['Cherry', '#c9203f'], ['Blush', '#ffc9d4'], ['White', '#fbf7f2'], ['Leaf', '#4d9455']]],
  honey: ['Honey', [['Gold', '#dfa93a'], ['Pearl', '#f6efe4'], ['Caramel', '#b97a43'], ['Rosewood', '#8e4c4c']]]
};
const SHAPES = { round: 'Round', square: 'Square', heart: 'Heart', star: 'Star', disc: 'Flat disc' };
const PATS = { alt: 'Take turns', fade: 'Color fade', block: 'Threes', tiny: 'Big and tiny' };
const CHARMS = { heart: 'Heart', star: 'Star', moon: 'Moon', bolt: 'Lightning' };
const GOLD = '#e2b44c';
const EASE = .5; // inches of slack so it rolls on
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lum = c => { const n = parseInt(c.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255; };
const inkOn = c => lum(c) > .55 ? '#2a2230' : '#ffffff';
const mix = (c, t, a) => '#' + [16, 8, 0].map(s => Math.round((parseInt(c.slice(1), 16) >> s & 255) * (1 - a) + t * a).toString(16).padStart(2, '0')).join('');
const clean = s => [...String(s).replace(/<3/g, '♥').replace(/[❤♡💜🩷]/gu, '♥').toUpperCase()].filter(c => /[\p{L}\p{N}&!?♥ ]/u.test(c)).join('').replace(/\s+/g, ' ').trim().slice(0, 24);
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
// Beads sit left to right, so Arabic runs are flipped to read right to left. English and numbers keep their order.
function visual(t) {
  const c = [...t], dir = c.map(x => RTL.test(x) ? 'r' : /[\p{L}\p{N}]/u.test(x) ? 'l' : ''), base = dir.find(Boolean) || 'l';
  for (let i = 0; i < c.length; i++) if (!dir[i]) { const next = dir.slice(i).find(Boolean) || base, prev = dir[i - 1] || base; dir[i] = prev === next ? prev : base; }
  const runs = []; c.forEach((x, i) => { if (i && dir[i] === dir[i - 1]) runs.at(-1).l.push(x); else runs.push({ d: dir[i], l: [x] }); });
  for (const r of runs) if (r.d === 'r') r.l.reverse();
  return (base === 'r' ? runs.reverse() : runs).flatMap(r => r.l);
}
let tapped = 0; // one action per tap, even when someone double taps
const once = f => (...a) => { if (Date.now() - tapped < 500) return; tapped = Date.now(); return f(...a); };
const back = (now, was, id) => { const i = was.findIndex(x => x.id === id), l = now.filter(x => x.id !== id); l.splice(i, 0, was[i]); return l; }; // undo a delete, keep anything added since
const blank = () => ({ text: 'Best day ever', shape: 'round', let: 'white', lshape: 'round', pal: 'sorbet', pat: 'alt', charms: ['heart'], wrist: 6.5 });
const sum = l => l.reduce((a, b) => a + b.w, 0);

function plan(d) { // beads in order, sizes in mm
  const cols = (PALS[d.pal] || PALS.sorbet)[1], t = clean(d.text); let ci = 0;
  const words = visual(t).map(c => c === ' ' ? { k: 'gold', w: 4 } : c === '♥' ? { k: 'pat', sh: 'heart', c: cols[0], w: 7 } : { k: 'let', t: c, w: 7, c: d.let === 'candy' ? cols[ci++ % cols.length] : null });
  const W = sum(words), target = (d.wrist + EASE) * 25.4, L = Math.max(16, (target - W) / 2), bw = d.shape === 'disc' ? 3 : 6;
  const side = s => {
    const out = [], mine = d.charms.filter((_, i) => i % 2 === s), n = Math.max(1, L / bw); let len = 0, i = 0;
    const put = b => { out.push(b); len += b.w; };
    while (len < L - 1.5 || mine.length) {
      if (i && i % 2 === 0 && mine.length) put({ k: 'charm', ch: mine.shift(), w: 3 });
      const k = d.pat === 'fade' ? Math.min(cols.length - 1, Math.floor(i / n * cols.length)) : d.pat === 'block' ? Math.floor(i / 3) % cols.length : i % cols.length;
      put({ k: 'pat', sh: d.shape, c: cols[k], w: bw });
      if (d.pat === 'tiny' && len < L) put({ k: 'gold', w: 3 });
      i++;
    }
    return out;
  };
  const a = side(1).reverse(), beads = [...a, ...words, ...side(0)], m = new Map();
  for (const b of beads) { const k = b.k === 'let' ? 'Letter ' + b.t : b.k === 'gold' ? 'Small gold spacer' : b.k === 'charm' ? CHARMS[b.ch] + ' charm' : `${b.c[0]} ${SHAPES[b.sh].toLowerCase()} bead`; m.set(k, (m.get(k) || 0) + 1); }
  const rank = k => /^Letter /.test(k) ? 0 : /charm$/.test(k) ? 2 : /spacer/.test(k) ? 3 : 1;
  return { beads, mm: sum(beads), mid: sum(a) + W / 2, target, words: t, count: [...m].sort((x, y) => rank(x[0]) - rank(y[0]) || x[0].localeCompare(y[0])) };
}
const HEART = 'M0 .92C-.35.62-1 .2-1-.32-1-.72-.72-.94-.44-.94-.2-.94-.05-.78 0-.62.05-.78.2-.94.44-.94.72-.94 1-.72 1-.32 1 .2.35.62 0 .92z';
const STAR = 'M0-1 .29-.37.95-.31.46.14.6.81 0 .46-.6.81-.46.14-.95-.31-.29-.37z';
const MOON = 'M.35-.95A1 1 0 1 0 .35.95 .78.78 0 0 1 .35-.95z';
const BOLT = 'M.2-1-.62.15H-.06L-.25 1 .62-.25H.06z';
const CH = { heart: [HEART, '#ef6f95'], star: [STAR, '#f3c64d'], moon: [MOON, '#c5cbe0'], bolt: [BOLT, '#f6b13c'] };
let uid = 0;
function draw(d, { w, bg } = {}) {
  const P = plan(d), id = 'b' + (++uid), CX = 220, CY = 150, RX = 154, RY = 116, N = 720, pts = [], defs = new Map();
  for (let i = 0; i <= N; i++) { const a = Math.PI / 2 - i / N * 2 * Math.PI; pts.push([CX + RX * Math.cos(a), CY + RY * Math.sin(a)]); } // from the bottom, moving right
  const cum = [0]; for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const per = cum[N], u = per / P.mm, f1 = n => n.toFixed(1);
  const at = s => { s = ((s % per) + per) % per; let i = 1; while (i < N && cum[i] < s) i++; const f = (s - cum[i - 1]) / (cum[i] - cum[i - 1]), a = pts[i - 1], b = pts[i]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI]; };
  const paint = c => { if (!defs.has(c)) defs.set(c, `${id}g${defs.size}`); return `fill="url(#${defs.get(c)})" stroke="${mix(c, 0, .28)}"`; };
  const shine = z => `<ellipse cx="${f1(-z * .32)}" cy="${f1(-z * .42)}" rx="${f1(z * .3)}" ry="${f1(z * .17)}" fill="#fff" opacity=".6" transform="rotate(-28)"/>`;
  const path = (p, z, c) => `<path d="${p}" transform="scale(${z.toFixed(2)})" ${paint(c)} stroke-width="${(.9 / z).toFixed(3)}" stroke-linejoin="round"/>`;
  const rect = (a, b, r, c) => `<rect x="${f1(-a)}" y="${f1(-b)}" width="${f1(2 * a)}" height="${f1(2 * b)}" rx="${f1(r)}" ${paint(c)} stroke-width=".8"/>`;
  const dot = (r, c) => `<circle r="${f1(r)}" ${paint(c)} stroke-width=".8"/>`;
  const charms = [], body = []; let pre = 0, top = 18, bot = 286;
  for (const b of P.beads) {
    const [x, y, r] = at((pre + b.w / 2 - P.mid) * u), s = b.w * u / 2 * .97; pre += b.w;
    const g = inner => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(r)})">${inner}</g>`;
    if (b.k === 'let') {
      const c = b.c ? b.c[1] : d.let === 'black' ? '#2b2730' : '#fffdf9';
      body.push(g((d.lshape === 'square' ? rect(s, s, s * .28, c) : dot(s, c)) + `<text text-anchor="middle" y="${f1(s * .47)}" font-family="Arial Rounded MT Bold,Avenir Next,Helvetica Neue,Arial,sans-serif" font-weight="800" font-size="${f1(s * 1.32)}" fill="${inkOn(c)}">${esc(b.t)}</text>`));
    } else if (b.k === 'pat') {
      const c = b.c[1], z = b.sh === 'disc' ? 3 * u : s;
      body.push(g(b.sh === 'heart' ? path(HEART, z * 1.06, c) + shine(z * .8) : b.sh === 'star' ? path(STAR, z * 1.14, c) : b.sh === 'square' ? rect(z, z, z * .3, c) + shine(z) : b.sh === 'disc' ? rect(s, z, s * .6, c) : dot(z, c) + shine(z)));
    } else {
      body.push(g(dot(Math.min(s, 2 * u), GOLD)));
      if (b.k === 'charm') { const z = 4.4 * u, ln = mix(GOLD, 0, .2), up = Math.cos(r * Math.PI / 180), tip = y + up * z * 2.1 + Math.sign(up) * z * 1.1; top = Math.min(top, tip - 8); bot = Math.max(bot, tip + 8); charms.push(g(`<path d="M0 0V${f1(z * .8)}" stroke="${ln}" stroke-width="1.6"/><circle cy="${f1(z * .95)}" r="${f1(z * .2)}" fill="none" stroke="${ln}" stroke-width="1.6"/><g transform="translate(0 ${f1(z * 1.98)})">${path(CH[b.ch][0], z, CH[b.ch][1])}</g>`)); }
    }
  }
  const grads = [...defs].map(([c, i]) => `<radialGradient id="${i}" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="${mix(c, 255, .42)}"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, 0, .2)}"/></radialGradient>`).join('');
  const H = Math.round(bot - top);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${f1(top)} 440 ${H}"${w ? ` width="${w}" height="${Math.round(w * H / 440)}"` : ''} role="img" aria-label="Bracelet that says ${esc(P.words.toLowerCase() || 'nothing yet')}"><defs>${grads}</defs>${bg ? `<rect y="${f1(top)}" width="440" height="${H}" fill="${bg}"/>` : ''}<ellipse cx="${CX}" cy="${CY + 7}" rx="${RX}" ry="${RY}" fill="none" stroke="#000" stroke-opacity=".1" stroke-width="${f1(5 * u)}"/><ellipse cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}" fill="none" stroke="#b9a58e" stroke-width="2.5"/>${charms.join('')}${body.join('')}</svg>`;
}
async function toPng(d) {
  const url = URL.createObjectURL(new Blob([draw(d, { w: 1320, bg: mix((PALS[d.pal] || PALS.sorbet)[1][0][1], 255, .84) })], { type: 'image/svg+xml' }));
  try {
    const im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = url; });
    const c = document.createElement('canvas'); c.width = 1320; c.height = Math.round(1320 * im.naturalHeight / im.naturalWidth); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('empty')), 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}

// i indoor, o outdoor. cost: 0 free, 1 about $20 or less each, 2 more than that
const IDEAS = [
  ['Bead night', 'Everyone brings a phrase and leaves with a stack of bracelets.', 'i', 1], ['Thrift swap challenge', 'Split into pairs, $15 each, style the other person. Loser buys fries.', 'i', 1], ['Pottery painting', 'Paint mugs for each other and trade at the end.', 'i', 2], ['Sunrise walk and bagels', 'Pick a riverfront path, then sit somewhere warm.', 'o', 1],
  ['Bookstore scavenger hunt', 'Find a cover that matches each friend, then read the first page out loud.', 'i', 0], ['Cook one hard recipe', 'One person reads, one chops, nobody panics. Fresh pasta is a good start.', 'i', 1], ['Outdoor movie at home', 'Sheet on a fence, borrowed projector, too many blankets.', 'o', 0], ['Metro park day', 'Pick a trail none of you has done and pack real sandwiches.', 'o', 0],
  ['Food hall taste test', 'Everyone orders one thing from a different counter and rates it.', 'i', 2], ['Photo walk', 'One neighborhood, 24 photos each, share your best three.', 'o', 0], ['Roller skating', 'Matching socks are not required but strongly suggested.', 'i', 1], ['Conservatory visit', 'Warm plants on a cold day. Good light for photos too.', 'i', 1],
  ['Farmers market breakfast', 'Buy things you can’t pronounce and build brunch from them.', 'o', 1], ['Karaoke room', 'Rent a private room so the shy friend sings too.', 'i', 2], ['Kayak or canoe', 'Rent boats on a slow stretch of river. Phones in a dry bag.', 'o', 2], ['Flower arranging', 'Split a few grocery store bunches and make five small vases.', 'i', 1],
  ['Board game café', 'Pick the game with the strangest box.', 'i', 1], ['Gallery hop', 'Walk the arts district and choose one piece each you would hang at home.', 'i', 0], ['Pick-your-own fruit', 'Berries in summer, apples in fall, pie at someone’s place after.', 'o', 1], ['Climbing gym', 'Beginner walls, big cheers, tired arms.', 'i', 2],
  ['Slideshow night', 'Five minutes each on a topic you care about way too much.', 'i', 0], ['Minor league game', 'Cheap seats, soft pretzels, make up your own walk-up songs.', 'o', 1], ['Ice skating', 'Go early on a weekday, then hot chocolate.', 'o', 1], ['Volunteer morning', 'Food pantry or animal shelter shift together, then lunch.', 'i', 0],
  ['Candle making', 'Order a simple kit and name your own scents.', 'i', 2], ['Garden brunch', 'Potluck outside. Everyone brings one thing in a bowl.', 'o', 0], ['Mini golf tournament', 'Handwritten scorecards and a trophy from the thrift store.', 'o', 1], ['Small-town day trip', 'Pick a town under an hour away: main street, antiques, pie.', 'o', 2],
  ['Life admin party', 'Laptops, snacks and the emails you’ve all been avoiding.', 'i', 0], ['Stargazing', 'Drive to a darker park, bring blankets and a free star app.', 'o', 0]
].map(([t, s, p, c], i) => ({ i, t, s, p, c }));
// Warm-weather ideas move to the back from November to March
const WARM = ['Outdoor movie at home', 'Farmers market breakfast', 'Kayak or canoe', 'Pick-your-own fruit', 'Minor league game', 'Garden brunch', 'Mini golf tournament'];
const late = x => WARM.includes(x.t) && [10, 11, 0, 1, 2].includes(new Date().getMonth());
const COST = ['Free', 'About $20 or less each', 'More of a treat'];
const KINDS = { vinyl: 'Vinyl', merch: 'Merch', book: 'Book' };
const SWATCH = ['#c94f7c', '#7a55c0', '#3e6fb0', '#2f8f86', '#5f9a57', '#e0a63a', '#d9694a', '#8a5a44', '#2d2a33', '#efe6d8'];
const CSS = `
.va-stage svg{display:block;width:100%;height:auto;max-width:560px;margin:0 auto}
.va-sw{display:flex;gap:3px}.va-sw i{width:13px;height:13px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)}
.va-pal{display:inline-flex;align-items:center;gap:8px}
.va .chip,.va .btn.sm,.va-s .chip{min-height:44px}
.va-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.va-tabs .chip{padding:12px 6px;text-align:center}
.va-cta{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.va-saved{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}
.va-saved>div{position:relative;background:var(--card2);border:1px solid var(--line);border-radius:18px}
.va-saved .o{display:block;width:100%;border:0;background:none;color:inherit;font:600 14px/1.3 Body,system-ui;padding:26px 8px 12px;cursor:pointer;overflow-wrap:anywhere}
.va-saved .o svg{width:100%;display:block;margin-bottom:4px}.va-saved .x{position:absolute;right:0;top:0;width:44px;height:44px}
.va-count{columns:2 130px;column-gap:20px;margin:0;padding:0;list-style:none}.va-count li{display:flex;justify-content:space-between;gap:8px;padding:5px 0;break-inside:avoid}
.va-shelf{display:flex;flex-wrap:wrap;align-items:flex-end;column-gap:7px;padding:0 12px;border-radius:16px;overflow:hidden;background:repeating-linear-gradient(180deg,rgba(120,80,40,.1) 0 136px,#a8794c 136px 139px,#835832 139px 148px)}
.va-it{height:148px;padding:0 0 12px;border:0;background:none;display:flex;align-items:flex-end;cursor:pointer;font:650 14px/1.15 Body,system-ui;max-width:100%}
.va-it span{overflow:hidden;box-shadow:0 3px 7px rgba(0,0,0,.28);overflow-wrap:anywhere}
.va-book span{width:44px;height:var(--h);writing-mode:vertical-rl;border-radius:3px 4px 4px 3px;padding:8px 0;display:flex;align-items:center;justify-content:center;text-align:center;background-image:linear-gradient(90deg,rgba(0,0,0,.24),transparent 18%,rgba(255,255,255,.18) 40%,transparent 60%,rgba(0,0,0,.18))}
.va-vinyl{position:relative;width:134px}.va-vinyl::before{content:"";position:absolute;right:0;bottom:18px;width:92px;height:92px;border-radius:50%;background:radial-gradient(circle,#efe6d8 0 5%,var(--c) 6% 20%,#1c1a20 21% 34%,#2c2932 35% 37%,#1c1a20 38% 50%,#2c2932 51% 53%,#1c1a20 54%)}
.va-vinyl span{position:relative;width:104px;height:104px;border-radius:3px;padding:10px;text-align:start;display:block}
.va-merch{filter:drop-shadow(0 3px 4px rgba(0,0,0,.28))}.va-merch span{width:128px;height:114px;padding:36px 26px 6px;text-align:center;box-shadow:none;clip-path:polygon(28% 0,38% 8%,62% 8%,72% 0,100% 18%,90% 42%,80% 37%,80% 100%,20% 100%,20% 37%,10% 42%,0 18%);display:block}
.va-dots{display:flex;flex-wrap:wrap;gap:4px}.va-dots button{width:44px;height:44px;border-radius:50%;border:0;background:none;padding:6px;cursor:pointer}.va-dots i{display:block;width:100%;height:100%;border-radius:50%;border:1px solid var(--line)}.va-dots .on i{outline:3px solid var(--acc);outline-offset:2px}
.va-idea{display:flex;flex-direction:column;gap:8px;padding:14px 0;border-bottom:1px solid var(--line)}.va-idea:last-child{border:0}`;
let view = 'make', cur = null, editing = null, booted = false, fil = { p: '', c: 'x' }, seed = 0;
const quiet = (J, f) => (J.quiet || (g => g()))(f); // saves that happen by themselves don't count for the Undo button
const INFO = {
  'Your bracelet': 'Type the words you want and watch the bracelet change. Tap Save design to keep it, or Get picture to share it.',
  'Pick the beads': 'Choose the colors, beads, charms and wrist size. Tap any of them and the picture changes right away.',
  'Saved designs': 'Bracelets you saved. Tap one to open it and change it.',
  'Bead count': 'How many of each bead you need to make this bracelet. Tap Copy the bead list to take it to the store.',
  'The collection': 'A shelf for the records, shirts and books you collect. Tap Add to put something on it, or tap a thing to change it.',
  'What kind of day?': 'Choose indoor or outdoor and how much to spend. The ideas below change to match.',
  'With friends': 'One idea for a day with friends. Tap More ideas to see the rest, or Make a bracelet to open the studio.'
};

const an = n => (/^(8|11|18)/.test(n) ? 'an ' : 'a ') + n;
export default {
  title: 'Bracelet studio', short: 'Studio', icon: 'heart',
  about: 'Design bead bracelets, keep a shelf of the things you collect and find ideas for a day with friends. Type a few words to start your first bracelet.',
  info: t => INFO[t] || (/^\d+ ideas?/.test(t) ? 'Ideas for a day with friends. Tap Plan it and Claude helps with the details, or tap Add to my list to save the idea.' : undefined),
  mount(el, J) {
    const { h } = J, F = (l, i) => h('label', { class: 'f' }, l, i);
    if (!document.getElementById('va-css')) document.head.append(h('style', { id: 'va-css' }, CSS));
    // Everything comes from storage again, because Undo and a restore can change it. ed: the saved design being changed, only while the page stays open.
    const { ed, ...kept } = J.get('vault:cur', {}); cur = { ...blank(), ...kept }; editing = booted && J.get('vault:designs', []).some(x => x.id === ed) ? ed : null; booted = true;
    const keepCur = () => J.set('vault:cur', editing ? { ...cur, ed: editing } : cur);
    const box = h('div', { class: 'stack va' }); el.append(box);
    // opts are [key, label] pairs so the order is always the one written here
    const chips = (label, opts, val, on) => h('div', { class: 'stack', style: 'gap:8px' }, h('h3', {}, label), h('div', { class: 'row', role: 'group', 'aria-label': label, style: 'gap:8px' }, (Array.isArray(opts) ? opts : Object.entries(opts)).map(([k, v]) => h('button', { class: 'chip' + (val === k ? ' on' : ''), 'aria-pressed': String(val === k), onclick: () => on(k) }, v))));
    const stay = () => { const y = scrollY; show(); scrollTo(0, y); };
    const show = () => {
      const head = document.querySelector('main h1'); if (head) head.textContent = { make: 'Bracelet studio', shelf: 'My shelf', day: 'Friends day' }[view];
      box.replaceChildren(h('div', { class: 'va-tabs' }, [['make', 'Bracelets'], ['shelf', 'My shelf'], ['day', 'Friends day']].map(([k, l]) => h('button', { class: 'chip' + (view === k ? ' on' : ''), 'aria-pressed': String(view === k), onclick: () => { view = k; show(); } }, l))), ...{ make, shelf, day }[view]());
    };

    function make() {
      const stage = h('div', { class: 'va-stage' }), info = h('div'), opts = h('div', { class: 'stack', style: 'gap:18px' }), saved = h('section', { class: 'card' }), list = h('section', { class: 'card' });
      let typing = false; // a run of typing is one Undo step, not one for each letter
      const paint = () => {
        quiet(J, keepCur); stage.innerHTML = draw(cur);
        const p = plan(cur), inch = p.mm / 25.4, over = p.mm - p.target > 9;
        info.replaceChildren(h('p', {}, h('b', {}, `About ${inch.toFixed(1)} inches, ${p.beads.length} beads. `), over ? h('span', { style: 'color:var(--warn);font-weight:600' }, `That’s long for ${an(cur.wrist)} inch wrist. Shorten the words or take off a charm.`) : `Made for ${an(cur.wrist)} inch wrist with a little room. Bead sizes vary, so try it on before you tie it.`), RTL.test(p.words) ? h('p', { class: 'muted small' }, 'Arabic letters go on from right to left, just like the picture.') : '');
        const cord = `about ${Math.ceil(inch + 6)} inches`;
        list.replaceChildren(h('h2', {}, 'Bead count'), h('ul', { class: 'va-count' }, p.count.map(([k, n]) => h('li', {}, h('span', {}, k), h('b', {}, n)))), h('p', { class: 'muted small' }, `Plus ${cord} of stretch cord, which leaves room to tie. Based on 7 mm letters, 6 mm beads (3 mm for discs) and 3 to 4 mm spacers.`),
          h('button', { class: 'btn', onclick: async () => J.toast(await J.copy(`Bracelet: ${p.words}\n` + p.count.map(([k, n]) => `${n} x ${k}`).join('\n') + `\nStretch cord, ${cord}`) ? 'Bead list copied' : 'Could not copy on this phone') }, 'Copy the bead list'));
      };
      const upd = o => { Object.assign(cur, o); typing = false; keepCur(); paint(); options(); }; // a tap on a bead counts for Undo
      const options = () => opts.replaceChildren(
        chips('Colors', Object.entries(PALS).map(([k, [n, cs]]) => [k, h('span', { class: 'va-pal' }, h('span', { class: 'va-sw' }, cs.slice(0, 4).map(c => h('i', { style: 'background:' + c[1] }))), n)]), cur.pal, k => upd({ pal: k })),
        chips('Pattern beads', SHAPES, cur.shape, k => upd({ shape: k })), chips('Pattern', PATS, cur.pat, k => upd({ pat: k })),
        chips('Letter beads', { white: 'White', black: 'Black', candy: 'Colorful' }, cur.let, k => upd({ let: k })), chips('Letter shape', { round: 'Round', square: 'Square' }, cur.lshape, k => upd({ lshape: k })),
        h('div', { class: 'stack', style: 'gap:8px' }, h('h3', {}, `Charms (${cur.charms.length} of 6)`), h('div', { class: 'row', style: 'gap:8px' }, Object.entries(CHARMS).map(([k, v]) => h('button', { class: 'chip', 'aria-label': `Add a ${v.toLowerCase()} charm`, onclick: () => cur.charms.length < 6 ? upd({ charms: [...cur.charms, k] }) : J.toast('Six is the most that fits. Take one off first.') }, '+ ' + v)), cur.charms.length > 0 && h('button', { class: 'chip', onclick: () => upd({ charms: cur.charms.slice(0, -1) }) }, 'Take one off'))),
        chips('Wrist size', [5.5, 6, 6.5, 7, 7.5, 8].map(n => [n, n + ' in']), cur.wrist, k => upd({ wrist: k })));
      const txt = h('input', { class: 'inp', value: cur.text, maxlength: 24, autocomplete: 'off', enterkeyhint: 'done', oninput: () => { cur.text = txt.value; if (!typing) keepCur(); typing = true; paint(); }, onchange: () => { typing = false; } });
      const drawSaved = () => { const ds = J.get('vault:designs', []);
        saved.replaceChildren(h('h2', {}, 'Saved designs'), ds.length ? h('div', { class: 'va-saved' }, ds.map(d => h('div', {}, h('button', { class: 'o', 'aria-label': 'Open ' + d.text, onclick: once(() => { const { id, ...r } = d; cur = { ...blank(), ...r, charms: [...r.charms] }; editing = id; keepCur(); show(); scrollTo(0, 0); }) }, h('span', { html: draw(d) }), d.text || 'No words'), h('button', { class: 'x', 'aria-label': 'Delete ' + d.text, onclick: once(() => { const was = J.get('vault:designs', []); J.set('vault:designs', was.filter(x => x.id !== d.id)); if (editing === d.id) editing = null; stay(); J.toast('Design deleted', () => { J.set('vault:designs', back(J.get('vault:designs', []), was, d.id)); if (el.isConnected) stay(); }); }) }, '×')))) : h('p', { class: 'muted' }, 'Nothing saved yet. Make one you like and tap Save design.')); };
      const save = asNew => { const ds = J.get('vault:designs', []), old = !asNew && ds.some(x => x.id === editing), rec = { ...cur, charms: [...cur.charms], id: old ? editing : Date.now().toString(36) };
        J.set('vault:designs', old ? ds.map(x => x.id === rec.id ? rec : x) : [rec, ...ds]); editing = rec.id; J.toast(old ? 'Design updated' : 'Design saved'); stay(); };
      const share = async () => {
        let blob; try { blob = await toPng(cur); } catch { return J.toast('The picture did not work. Take a screenshot instead.'); }
        const file = new File([blob], 'bracelet.png', { type: 'image/png' }), url = URL.createObjectURL(blob);
        J.sheet('Your bracelet picture', h('img', { src: url, alt: 'Bracelet picture', style: 'border-radius:16px;display:block' }),
          navigator.canShare?.({ files: [file] }) && h('button', { class: 'btn pri full', onclick: () => navigator.share({ files: [file] }).catch(e => e.name !== 'AbortError' && J.toast('Sharing did not open. Save the image instead.')) }, 'Share'),
          h('a', { class: 'btn full', href: url, download: 'bracelet.png' }, 'Save image'), h('p', { class: 'muted small' }, 'On iPhone you can also press and hold the picture, then tap Save to Photos.'));
        const dl = [...document.querySelectorAll('dialog')].pop(), mo = new MutationObserver(() => { if (!dl.isConnected) { mo.disconnect(); setTimeout(() => URL.revokeObjectURL(url), 4e3); } }); mo.observe(document.body, { childList: true });
      };
      paint(); options(); drawSaved();
      return [h('div', { class: 'cols' }, h('div', { class: 'stack' }, h('section', { class: 'card' }, h('h2', {}, 'Your bracelet'), F('Your words', txt), h('p', { class: 'muted small' }, 'Up to 24 characters. Type <3 for a heart bead.'), stage, info, h('div', { class: 'va-cta' }, h('button', { class: 'btn pri', onclick: once(() => save()) }, editing ? 'Save changes' : 'Save design'), h('button', { class: 'btn', onclick: once(share) }, 'Get picture')),
        editing && h('div', { class: 'va-cta' }, h('button', { class: 'btn', onclick: once(() => save(true)) }, 'Save as new'), h('button', { class: 'btn', onclick: once(() => { cur = blank(); editing = null; keepCur(); show(); }) }, 'Start fresh'))), saved),
        h('div', { class: 'stack' }, h('section', { class: 'card' }, h('h2', {}, 'Pick the beads'), opts), list))];
    }

    function itemSheet(it) {
      const v = { kind: 'vinyl', color: SWATCH[0], ...it }, t = h('input', { class: 'inp', value: v.title || '', maxlength: 60 }), col = h('input', { type: 'color', class: 'inp', value: v.color, style: 'padding:6px;height:48px', oninput: () => { v.color = col.value; paint(); } }), top = h('div', { class: 'stack va-s' });
      const paint = () => top.replaceChildren(chips('What is it?', KINDS, v.kind, k => { v.kind = k; paint(); }), h('h3', {}, 'Color'), h('div', { class: 'va-dots' }, SWATCH.map((c, i) => h('button', { class: v.color === c ? 'on' : '', 'aria-label': 'Color ' + (i + 1), 'aria-pressed': String(v.color === c), onclick: () => { v.color = col.value = c; paint(); } }, h('i', { style: 'background:' + c })))));
      paint();
      const put = f => J.set('vault:shelf', f(J.get('vault:shelf', [])));
      const close = J.sheet(it ? 'Edit this' : 'Add to my shelf', F('Title', t), top, F('Or pick any color', col), h('button', { class: 'btn pri full', onclick: () => { v.title = t.value.trim(); if (!v.title) { J.toast('Give it a title first'); return t.focus(); } put(l => it ? l.map(x => x.id === it.id ? v : x) : [...l, { ...v, id: Date.now().toString(36) }]); close(); stay(); } }, it ? 'Save' : 'Put it on the shelf'),
        it && h('button', { class: 'btn full', onclick: once(() => { const was = J.get('vault:shelf', []); put(l => l.filter(x => x.id !== it.id)); close(); stay(); J.toast('Taken off the shelf', () => { J.set('vault:shelf', back(J.get('vault:shelf', []), was, it.id)); if (el.isConnected) stay(); }); }) }, 'Take it off the shelf'));
    }
    function shelf() {
      const all = J.get('vault:shelf', []), n = k => all.filter(x => x.kind === k).length;
      return [h('section', { class: 'card' }, h('h2', {}, 'The collection', all.length > 0 && h('button', { class: 'btn pri sm', onclick: () => itemSheet() }, 'Add')),
        all.length ? [h('p', { class: 'muted' }, `${n('vinyl')} vinyl, ${n('merch')} merch, ${n('book')} ${n('book') === 1 ? 'book' : 'books'}. Tap one to change it.`), h('div', { class: 'va-shelf' }, Object.keys(KINDS).flatMap(k => all.filter(x => x.kind === k)).map(x => h('button', { class: 'va-it va-' + x.kind, style: '--c:' + x.color, 'aria-label': `${KINDS[x.kind]}: ${x.title}`, onclick: () => itemSheet(x) }, h('span', { style: `background-color:${x.color};color:${inkOn(x.color)};--h:${108 + x.title.length * 7 % 20}px` }, (n => x.title.length > n ? x.title.slice(0, n - 1).trim() + '…' : x.title)(x.kind === 'book' ? 20 : 36)))))]
          : [h('p', { class: 'muted' }, 'Records, tees, books, whatever you collect. Add the first one and it goes on the shelf.'), h('button', { class: 'btn pri full', onclick: () => itemSheet() }, 'Add my first thing')])];
    }
    const planIt = x => J.ask(`Help me plan a day with my friends. The idea: ${x.t}. ${x.s}\nWe're adults in Columbus, Ohio. Budget: ${COST[x.c].toLowerCase()}.\n\nAsk me the date, how many people and anything to avoid (allergies, long drives, early mornings). Then look up real places that are open that day and give me: 1) a simple schedule, 2) what each person pays or brings, 3) a backup if the weather or the place falls through, 4) a short text I can drop in the group chat. Give links and don't guess hours or prices.`, { title: 'Plan it: ' + x.t, tip: 'Add the date and who’s coming if you know, then send.' });
    function day() {
      const list = h('div'), out = h('section', { class: 'card' }); let max = 5;
      const key = x => (x.i * 17 + seed * 7 + 3) % 31 + (late(x) ? 100 : 0);
      const paint = () => { const ok = IDEAS.filter(x => (!fil.p || x.p === fil.p) && (fil.c === 'x' || x.c === +fil.c)).sort((a, b) => key(a) - key(b));
        out.replaceChildren(h('h2', {}, `${ok.length} ideas`, h('button', { class: 'btn sm', onclick: () => { seed++; paint(); } }, 'Shuffle')), list);
        list.replaceChildren(...ok.slice(0, max).map(x => h('div', { class: 'va-idea' }, h('div', {}, h('h3', {}, x.t), h('p', {}, x.s), h('p', { class: 'muted small' }, `${x.p === 'i' ? 'Indoor' : 'Outdoor'}, ${COST[x.c].toLowerCase()}`)), h('div', { class: 'row' }, h('button', { class: 'btn sm pri', onclick: () => planIt(x) }, 'Plan it'), h('button', { class: 'btn sm', onclick: once(() => { const t = 'Friends day: ' + x.t; if (J.get('todos', []).some(y => y && y.t === t && !y.done)) return J.toast('That is already on your list'); J.addTodo(t); J.toast('Added to your list'); }) }, 'Add to my list')))), ok.length > max ? h('button', { class: 'btn full', onclick: () => { max = 30; paint(); } }, 'Show all of them') : ''); };
      paint();
      return [h('section', { class: 'card' }, h('h2', {}, 'What kind of day?'), chips('Where', [['', 'Anywhere'], ['i', 'Indoor'], ['o', 'Outdoor']], fil.p, k => { fil.p = k; stay(); }), chips('Cost', [['x', 'Any'], ['0', 'Free'], ['1', '$20 or less'], ['2', 'A treat']], fil.c, k => { fil.c = k; stay(); })), out];
    }
    show();
  },
  home(el, J) {
    const { h } = J, ok = IDEAS.filter(i => !late(i)), x = ok[J.dayNo() % ok.length], open = v => () => { view = v; J.go('star'); };
    el.append(h('section', { class: 'card' }, h('h2', {}, 'With friends'), h('div', {}, h('h3', {}, x.t), h('p', { class: 'muted' }, x.s)), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: open('day') }, 'More ideas'), h('button', { class: 'btn', onclick: open('make') }, 'Make a bracelet'))));
  }
};
