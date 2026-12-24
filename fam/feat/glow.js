// Daily quest game: strength, skill, style and fun. Never about weight, food or looks.
const CATS = { gym: ['Gym', 'gym'], style: ['Style', 'star'], thrift: ['Thrift', 'cart'], makeup: ['Makeup', 'pen'], bold: ['Confidence', 'heart'], job: ['Job hunt', 'mail'] };
// [title, details, xp]
const Q = {
  gym: [
    ['Pause and own it', 'Add a 2-second pause at the bottom of every rep on your first big lift today.', 30], ['Slow it down', 'Take 4 seconds to lower each rep on one lift. Drop the load so it stays clean.', 30], ['Film one set', 'Record a working set from the side and pick one thing to sharpen next time.', 20], ['Weak link day', 'Put the exercise you always skip first instead of last.', 30],
    ['One arm, one leg', 'Swap one two-sided lift for the single-side version. Start with your less coordinated side.', 20], ['Beat your logbook', 'Add one clean rep or the smallest plate to one lift you did last week.', 40], ['Pull-up practice', 'Spread 5 easy sets through your session. Stop each set before it gets ugly.', 40], ['Grip test', 'Finish with 3 heavy carries. Walk tall and set them down with control.', 30],
    ['New move', 'Try one exercise you’ve never done. Go light and learn the pattern.', 20], ['Real warm-up', 'Do 3 ramp-up sets before your first heavy lift instead of jumping in.', 20], ['Superset showdown', 'Pair two opposite muscle groups, like rows and presses, for 4 rounds.', 30], ['Teach it', 'Explain how to do your favorite lift in three short cues. Bonus if a friend tries it.', 20], ['Mobility ten', 'Ten minutes for hips, ankles and shoulders. Counts on a rest day too.', 20]
  ],
  style: [
    ['One piece, three ways', 'Pick one thing from your closet and build three different outfits around it.', 30], ['Color of the day', 'Close your eyes, pull one item, and match the rest to it.', 20], ['Wear the special one', 'That piece you’re saving for an occasion? Today is the occasion.', 30], ['Third piece rule', 'Add a jacket, vest, scarf or belt to a simple outfit and see what changes.', 20],
    ['Mix two prints', 'Keep one big and one small, with a color in common.', 30], ['Shoes first', 'Start from the shoes and work your way up.', 20], ['Save the look', 'Take a photo of an outfit you love and start a lookbook album.', 20], ['Gym to dinner', 'Build one outfit that works for both with a single swap.', 30],
    ['Closet recreate', 'Find an outfit photo you like and remake it with only what you own.', 40], ['One-color outfit', 'Head to toe in shades of one color. Mix the textures.', 30], ['Borrow and swap', 'Trade one piece with a friend for the week.', 20]
  ],
  thrift: [
    ['Ten-dollar outfit', 'Build a full look for $10 or less. Shoes can be from home.', 40], ['Wrong section, right find', 'Check a section you never shop in. The best jackets hide there.', 20], ['Fabric hunter', 'Find something in wool, silk, linen or real leather by reading the tags.', 30], ['Fix one thing', 'Sew a button, hem some pants or shave a sweater back to life.', 30],
    ['The flip', 'List one thing you don’t wear anymore. Good light, honest description.', 40], ['Five-item limit', 'Take only five things to the fitting room and be picky about it.', 20], ['Home edition', 'Find one glass, frame or vase that looks like it cost four times more.', 20], ['Decade challenge', 'Put together a look from one decade using secondhand pieces.', 30],
    ['Wish list', 'Write down three pieces you’re hunting for so you shop with a plan.', 20], ['Tailor test', 'Pick one piece worth taking to a tailor and get the price.', 30], ['Online dig', 'Save three secondhand finds online. Sleep on them before you buy.', 20]
  ],
  makeup: [
    ['Color you never use', 'Pick the shade in your palette with no dent in it and build a look around it.', 30], ['Five-minute look', 'Set a timer and see what you can do in five minutes.', 20], ['Graphic liner', 'Try one shape you’ve never drawn. Tape helps. So does patience.', 40], ['Monochrome', 'Same color family on eyes, cheeks and lips.', 30],
    ['One product, three places', 'Use a single product three different ways.', 20], ['Bold lip day', 'Let one lip color do all the talking.', 20], ['Copy a painting', 'Pick a painting or a sunset and turn its colors into an eye look.', 40], ['Glitter with a plan', 'One placed accent. Inner corner, center lid or a tiny star.', 20],
    ['Clean the kit', 'Wash your brushes and toss anything expired. Future you says thanks.', 30], ['Switch hands', 'Do one step with your other hand. Laugh, then fix it.', 20], ['Do a friend’s look', 'Give a friend a full look, or let them do yours.', 30]
  ],
  bold: [
    ['Say it first', 'Give a real compliment to someone you don’t know well.', 20], ['Take the photo', 'Get in the picture instead of only taking it.', 20], ['Speak up once', 'Share an opinion you would normally keep to yourself.', 30], ['Table for one', 'Take yourself out for coffee and stay a while.', 30],
    ['Win list', 'Write down three things you handled well this month.', 20], ['No sorry day', 'Swap every extra "sorry" for "thank you" today.', 30], ['Ask for it', 'Ask for one thing you want: a discount, a favor, a better table.', 40], ['Main song', 'Pick one song that puts you in a good mood and walk to it.', 20],
    ['Text the friend', 'Message someone you miss. Skip the "sorry it’s been so long."', 20], ['Try it badly', 'Spend 20 minutes on something you’re a beginner at.', 30], ['Clear no', 'Say no to one thing without a long explanation.', 40]
  ],
  job: [
    ['Fifteen-minute sprint', 'Set a timer, send one application, stop when it rings.', 40], ['Put a number on it', 'Rewrite one resume line with a real number in it.', 30], ['Ask someone who does it', 'Message one person whose job looks interesting and ask a single question.', 40], ['Three saves', 'Save three openings you’d be excited to tell people about.', 20],
    ['Thirty-second intro', 'Practice "tell me about yourself" out loud, twice.', 20], ['Follow up', 'Send a short, friendly check-in on something you applied to.', 30], ['Story bank', 'Write down one time you fixed a problem. It will answer five interview questions.', 30], ['Profile refresh', 'Update your headline or photo on one job site.', 20],
    ['Interview outfit', 'Put a full interview look together now, so it’s ready when they call.', 20], ['Reference check', 'Ask one person if they’d be a reference for you.', 30], ['Skill snack', 'Spend 20 minutes on a free lesson for a skill you see in listings.', 30], ['Pay research', 'Look up what one job really pays near you, so you know your number.', 20]
  ]
};
const ALL = {}; for (const c in Q) Q[c].forEach(([t, s, xp], i) => { ALL[c + i] = { id: c + i, c, t, s, xp }; });
const LEVELS = [[0, 'Warming up'], [100, 'First pump'], [240, 'Rack regular'], [420, 'Clearance queen'], [650, 'Sharp liner'], [930, 'Plate stacker'], [1260, 'Closet curator'], [1650, 'Main character'], [2100, 'Certified problem solver'], [2620, 'Heavy hitter'], [3220, 'The one they text for advice'], [3900, 'Local legend'], [4700, 'Fully glowing']];
const HYPE = [
  'You showed up. That’s the part most people skip.', 'Somewhere a barbell just got nervous.', 'You have never once needed permission to be good at things.', 'Today’s forecast: you, handling it.', 'Your future boss has no idea how good their week is about to get.', 'You make a $6 jacket look like a decision.',
  'Strong is a skill, and you practice it.', 'If confidence was a gym, you’d be re-racking everyone else’s plates.', 'That thing you’re nervous about? It should be a little nervous about you.', 'You’re allowed to be a beginner and still walk in like you own the place.', 'You’ve already done hard things on busier days than this.', 'The group chat would vote for you. Unanimously.',
  'Some people find great things at the thrift store. You find them on the way in.', 'Your playlist would like credit, but this was all you.', 'One good set, one good email, one good outfit. That’s a real day.', 'Rest days count. Even legends sit down.', 'You don’t need it all figured out to have today figured out.', 'Your eyeliner and your boundaries: both sharp.',
  'Somebody learned to be braver by watching you. You probably didn’t notice.', 'A no from them just clears the calendar for a better yes.', 'You bring the good energy and usually the good snacks.', 'Look at you, collecting wins like they’re on clearance.', 'Whoever gets to work with you is about to brag about it.', 'You’re not behind. You’re mid-story.',
  'You from last year would be so impressed right now.', 'You carry all the groceries in one trip. You can carry this.', 'Isaac was right, they’re lucky to get you.', 'Quietly unstoppable is still unstoppable.'
];
const DEF = { xp: 0, by: {}, n: 0, days: 0, full: 0, day: '', q: [], fin: [], rr: 0, recent: [] };
const BADGES = [
  ['First quest', 'Finish 1 quest', s => [s.n, 1]], ['Full set', 'Finish all 3 in one day', s => [s.full, 1]], ['Iron habit', '10 gym quests', s => [s.by.gym || 0, 10]], ['Stylist', '10 style quests', s => [s.by.style || 0, 10]], ['Treasure hunter', '8 thrift quests', s => [s.by.thrift || 0, 8]], ['Steady hand', '8 makeup quests', s => [s.by.makeup || 0, 8]],
  ['Bold move', '8 confidence quests', s => [s.by.bold || 0, 8]], ['Hire me', '8 job hunt quests', s => [s.by.job || 0, 8]], ['All-rounder', 'One from every category', s => [Object.keys(CATS).filter(c => s.by[c]).length, 6]], ['Two weeks in', 'Play on 14 days', s => [s.days, 14]], ['Fifty club', 'Finish 50 quests', s => [s.n, 50]], ['Hundred club', 'Finish 100 quests', s => [s.n, 100]]
];
const quiet = (J, f) => (J.quiet || (g => g()))(f); // saves that happen by themselves don't count for the Undo button
const got = s => BADGES.filter(b => { const [a, g] = b[2](s); return a >= g; });
const levelOf = xp => { let i = 0; while (LEVELS[i + 1] && xp >= LEVELS[i + 1][0]) i++; return i; };
const unlocked = s => Math.min(HYPE.length, 1 + Math.floor(s.n / 2)); // a new message every 2 quests
const rnd = a => a[Math.floor(Math.random() * a.length)];
function pick(s, cat, avoid = []) { const pool = Q[cat].map((_, i) => cat + i).filter(id => !avoid.includes(id)), fresh = pool.filter(id => !s.recent.includes(id)); return rnd(fresh.length ? fresh : pool); }
function load(J) {
  const s = { ...DEF, ...J.get('glow', {}) }; s.by = { ...s.by };
  if (s.day !== J.today()) {
    const side = Object.keys(CATS).slice(1), n = J.dayNo(), at = i => side[(n * 2 + i) % 5]; // gym two days out of three, the rest take turns
    const cats = n % 3 ? ['gym', at(0), at(1)] : [at(0), at(1), at(2)];
    s.day = J.today(); s.fin = []; s.rr = 0; s.q = cats.map(c => pick(s, c)); s.recent = [...s.recent, ...s.q].slice(-24); quiet(J, () => J.set('glow', s));
  }
  s.q = s.q.filter(id => ALL[id]); return s;
}
function toggle(J, id) {
  const s = load(J), q = ALL[id]; if (!s.q.includes(id)) return { s, stale: true };
  const was = levelOf(s.xp), on = !s.fin.includes(id), k = on ? 1 : -1, had = got(s).length;
  s.fin = on ? [...s.fin, id] : s.fin.filter(x => x !== id); s.xp = Math.max(0, s.xp + k * q.xp); s.n = Math.max(0, s.n + k); s.by[q.c] = Math.max(0, (s.by[q.c] || 0) + k);
  if (s.fin.length === (on ? 1 : 0)) s.days = Math.max(0, s.days + k);
  if (s.fin.length === (on ? 3 : 2)) s.full = Math.max(0, s.full + k);
  J.set('glow', s);
  return { s, on, xp: q.xp, up: levelOf(s.xp) > was, badge: on && got(s).length > had, hype: on && s.n % 2 === 0 && s.n / 2 < HYPE.length };
}
const JOBASK = `Be my job hunt helper. Start by asking me, one at a time: what kind of work I want next, what I've done so far, where I want to work and how much I need to make, and whether I have a resume to paste or screenshot. Then:
1) Tell me 3 job titles worth searching that I may not have thought of.
2) Look up real openings near Columbus, Ohio with links and the date posted. If you can't check, say so and give me the exact searches to run.
3) Fix my resume one section at a time. Keep it true and in my voice. Never make up experience.
4) Practice interview questions with me and give honest, kind feedback.
End with one small thing I can do today.`;
const STYLEASK = `I'm adding photos of my closet or a few pieces in it. Style me using only what you can see. First list the pieces you see so I can correct you. Then ask where I'm going, the weather and the mood I want. Give me 3 full outfits: one easy, one dressed up, one I'd never have thought of, with shoes and jewelry. Add one thing that would be worth hunting for at a thrift store to unlock more outfits. Talk about color, shape, texture and fun. Don't comment on my body or what's "flattering."`;
const CSS = `
.gl-q{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 14px;padding:15px 0;border-bottom:1px solid var(--line)}
.gl-q .btn.sm{min-height:44px;justify-self:start;grid-column:2}.gl-q .tick{margin-top:2px;width:34px;height:34px}.gl-q .tick.on::after{left:11px;top:6px}
.gl-tag{font-weight:650;font-size:14px;color:var(--mut);display:flex;align-items:center;gap:6px}.gl-tag svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.gl-hero .bar{background:rgba(255,255,255,.28)}.gl-hero .bar i{background:var(--on);transition:width .5s}
.gl-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;font-size:14px;line-height:1.3}.gl-stats b{display:block;font:700 26px/1.1 Display}
.gl-b{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}.gl-b>div{border:1px dashed var(--line);border-radius:18px;padding:12px;font-size:14px;line-height:1.35}.gl-b .got{background:var(--card2);border:2px solid var(--acc)}.gl-b b{display:block;font-size:15px}.gl-b .bar{height:7px;margin-top:9px}
.gl-say{font:600 1.22em/1.4 Display;text-wrap:balance}`;
const INFO = {
  'Today’s quests': 'Three small things to do today, new every morning. Tap the circle when you finish one, or tap Swap this one if it does not fit your day.',
  'A message for you': 'A little boost to read. Finish more quests to unlock more of them, and tap Another one to see the next.',
  'Need backup?': 'Bigger help from Claude, for finding a job or picking an outfit. Tap one and it opens Claude with the words ready.',
  'Badges': 'Small awards you earn by doing quests. The bar shows how close you are to each one.',
  'All three quests done': 'You finished everything for today. New quests show up tomorrow morning.'
};
export default {
  title: 'Glow quests', short: 'Quests', icon: 'star',
  about: 'Three small quests a day that earn points and badges. Tap the circle next to a quest when you have done it.',
  info: t => INFO[t.replace(/\d.*$/, '').trim()] || (/^\d+ quests? left/.test(t) ? 'How many of today’s small quests you still have to do. Tap See my quests to open them.' : LEVELS.some(l => t === l[1]) ? 'This is your level. Every quest you finish adds points, and the bar shows how close the next level is.' : undefined),
  mount(el, J) {
    const { h } = J; if (!document.getElementById('gl-css')) document.head.append(h('style', { id: 'gl-css' }, CSS));
    const box = h('div', { class: 'stack' }); el.append(box); let hypeAt = null, tapped = 0;
    let last; const twice = id => { const n = Date.now(), d = n - tapped < 500 && last === id; if (!d) { tapped = n; last = id; } return d; }; // a double tap counts once
    const stay = () => { const y = scrollY; show(); scrollTo(0, y); };
    const finish = id => { if (twice(id)) return; const r = toggle(J, id); stay(); if (r.stale) return J.toast('It’s a new day, so here are new quests');
      if (r.up) { const i = levelOf(r.s.xp); return void J.sheet(`Level ${i + 1}: ${LEVELS[i][1]}`, h('p', { class: 'gl-say' }, HYPE[unlocked(r.s) - 1]), h('p', { class: 'muted' }, `${r.s.xp} XP so far, all of it earned.`)); }
      J.toast(!r.on ? 'Undone. It’s back on your list.' : `+${r.xp} XP` + (r.badge ? '. New badge!' : r.hype ? '. New message unlocked.' : r.s.fin.length === 3 ? '. That’s all three today.' : '')); };
    const swap = id => { if (twice()) return; const s = load(J); if (s.rr || !s.q.includes(id)) return stay(); const others = Object.keys(CATS).filter(c => !s.q.some(x => ALL[x].c === c)), nid = pick(s, rnd(others)); s.q = s.q.map(x => x === id ? nid : x); s.rr = 1; s.recent = [...s.recent, nid].slice(-24); J.set('glow', s); stay(); J.toast('Swapped. You get another swap tomorrow.'); };
    const show = () => {
      const s = load(J), l = levelOf(s.xp), nx = LEVELS[l + 1], lo = LEVELS[l][0], pct = nx ? Math.round((s.xp - lo) / (nx[0] - lo) * 100) : 100, un = unlocked(s), hi = (hypeAt ?? J.dayNo()) % un;
      box.replaceChildren(
        h('section', { class: 'card hero gl-hero' }, h('p', {}, `Level ${l + 1}`), h('h2', {}, LEVELS[l][1]), h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Progress to next level', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct }, h('i', { style: `width:${pct}%` })), h('p', {}, nx ? `${nx[0] - s.xp} XP to ${nx[1]}` : `${s.xp} XP. Top level, and quests keep coming.`)),
        h('div', { class: 'cols' }, h('div', { class: 'stack' },
          h('section', { class: 'card', style: 'gap:4px' }, h('h2', {}, 'Today’s quests', h('span', { class: 'muted small' }, `${s.fin.length} of ${s.q.length}`)), s.q.map(id => { const q = ALL[id], on = s.fin.includes(id); return h('div', { class: 'gl-q' }, h('button', { class: 'tick' + (on ? ' on' : ''), 'aria-pressed': String(on), 'aria-label': (on ? 'Undo ' : 'Finish ') + q.t, onclick: () => finish(id) }), h('div', {}, h('span', { class: 'gl-tag', html: J.icon(CATS[q.c][1]) + `<span>${CATS[q.c][0]}, ${q.xp} XP</span>` }), h('h3', { class: on ? 'done' : '', style: 'margin:3px 0 4px' }, q.t), h('p', {}, q.s)), !on && !s.rr && h('button', { class: 'btn sm', 'aria-label': 'Swap ' + q.t, onclick: () => swap(id) }, 'Swap this one')); }),
            h('p', { class: 'muted small', style: 'padding-top:8px' }, s.fin.length === 3 ? 'All done. New ones show up tomorrow.' : s.rr ? 'Swap used for today. Skip anything that doesn’t fit your day.' : 'You can swap one a day. If something hurts, skip it.')),
          h('section', { class: 'card' }, h('h2', {}, 'A message for you'), h('p', { class: 'gl-say' }, HYPE[hi]), h('div', { class: 'row between' }, h('span', { class: 'muted small' }, `${un} of ${HYPE.length} messages unlocked`), un > 1 && h('button', { class: 'btn', onclick: () => { hypeAt = hi + 1; stay(); } }, 'Another one')))),
        h('div', { class: 'stack' },
          h('section', { class: 'card' }, h('div', { class: 'gl-stats' }, h('div', {}, h('b', {}, s.days), 'day streak'), h('div', {}, h('b', {}, s.n), s.n === 1 ? 'quest done' : 'quests done'), h('div', {}, h('b', {}, s.xp), 'XP')), h('p', { class: 'muted small' }, 'Your streak never resets. Miss a day and it waits for you.')),
          h('section', { class: 'card' }, h('h2', {}, 'Need backup?'), [['mail', 'Job hunt helper', 'Openings, resume and interview practice', JOBASK, 'Paste your resume or add a screenshot of it. Cover your address and phone number.'], ['star', 'Style me from my closet photo', 'Three outfits from what you already own', STYLEASK, 'In Claude, tap + and add your closet photos before you send.']].map(([i, t, sub, p, tip]) => h('button', { class: 'job', onclick: () => J.ask(p, { title: t, tip }) }, h('i', { html: J.icon(i) }), h('span', { class: 'grow' }, h('b', {}, t), h('span', {}, sub))))),
          h('section', { class: 'card' }, h('h2', {}, 'Badges'), h('div', { class: 'gl-b' }, BADGES.map(([t, d, f]) => { const [a, g] = f(s), ok = a >= g; return h('div', { class: ok ? 'got' : '' }, h('b', {}, t), h('span', { class: 'muted' }, ok ? 'Earned' : `${d} (${a}/${g})`), !ok && h('div', { class: 'bar' }, h('i', { style: `width:${a / g * 100}%` }))); }))))));
    };
    show();
  },
  home(el, J) {
    const { h } = J, s = load(J), l = levelOf(s.xp), left = s.q.filter(id => !s.fin.includes(id));
    el.append(h('section', { class: 'card' }, h('h2', {}, left.length ? `${left.length} ${left.length === 1 ? 'quest' : 'quests'} left today` : 'All three quests done'), left.length ? h('p', {}, 'Next up: ' + ALL[left[0]].t) : h('p', {}, HYPE[J.dayNo() % unlocked(s)]), h('p', { class: 'muted small' }, `Level ${l + 1}, ${LEVELS[l][1]}`), h('button', { class: 'btn', onclick: () => J.go('star') }, left.length ? 'See my quests' : 'Open quests')));
  }
};
