// Tarzan's Adventure (an original little runner starring a small tan dog) plus a beach page with tides.
// Order: 1 physics and levels (no DOM, so a bot can play them), 2 drawing, 3 game screen, 4 beach page.

/* ---------- 1. Physics and levels ---------- */
// World units: y = 0 is the ground line and up is negative. The dog runs by itself; the only input is jump.
const STEP = 1 / 120, JUMP = 640, JUMP2 = 580, G_UP = 1500, G_CUT = 3400, G_DOWN = 2300;
// w, h: size of the thing you can bump. top: you can land on it safely.
const KIND = {
  castle: { w: 44, h: 30 }, tower: { w: 40, h: 58 }, ball: { w: 32, h: 32 }, gull: { w: 28, h: 28 }, flygull: { w: 40, h: 20 }, crab: { w: 34, h: 20 },
  bucket: { w: 26, h: 30 }, crate: { w: 46, h: 44, top: 1 }, crates: { w: 46, h: 88, top: 1 }, urchin: { w: 34, h: 20 }, rock: { w: 66, h: 42, top: 1 },
  pot: { w: 30, h: 36 }, barrow: { w: 58, h: 40 }, bee: { w: 26, h: 22 }, snowman: { w: 36, h: 62 }, pile: { w: 52, h: 24 },
  rocky: { w: 84, h: 42 }, charlee: { w: 76, h: 30 }, hay: { w: 60, h: 46, top: 1 }, hays: { w: 60, h: 92, top: 1 }, fence: { w: 22, h: 46 }, chicken: { w: 28, h: 28 }, pumpkin: { w: 38, h: 28 }
};
function build(meta, plan) {
  const L = { ...meta, g: [], obs: [], plats: [], picks: [], springs: [], flags: [], zones: [], signs: [] };
  let x = -400, y = 0, seg = [[x, y]];
  const pick = (k, px, up) => L.picks.push({ k, x: px, y: y - up });
  const b = {
    run(d, dy = 0) { x += d; y += dy; seg.push([x, y]); return b; },
    gap(w, dy = 0) { L.g.push(seg); x += w; y += dy; seg = [[x, y]]; return b; },
    ob(kind, o = {}) { L.obs.push({ kind, x: x + (o.dx || 0), y: y - (o.up || 0), ...KIND[kind], ph: L.obs.length * 1.7, ...o }); return b; },
    plat(kind, w, up, o = {}) { L.plats.push({ kind, w, x: x + (o.dx || 0), y: y - up, ph: L.plats.length * 1.3, ...o }); return b; },
    spring(kind, p, o = {}) { L.springs.push({ kind, x: x + (o.dx || 0), y: y - (o.up || 0), w: o.w || 60, p }); return b; },
    row(n, up = 24, dx = 0, sp = 40) { for (let i = 0; i < n; i++) pick('treat', x + dx + i * sp, up); return b; },
    arc(w = 130, top = 96, dx = 0, n = 5) { for (let i = 0; i < n; i++) { const k = i / (n - 1) * 2 - 1; pick('treat', x + dx + k * w / 2, top - k * k * (top - 34)); } return b; },
    tennis(up, dx = 0) { pick('tennis', x + dx, up); return b; }, heart(up = 60, dx = 0) { pick('heart', x + dx, up); return b; },
    flag() { L.flags.push(x); return b; }, sign(t, dx = 0) { L.signs.push({ t, x: x + dx, y }); return b; },
    zone(d, k, kind) { L.zones.push({ x0: x, x1: x + d, k, kind }); return b; },
    hop(kind, after, o) { const h = KIND[kind].h; b.ob(kind, o).arc(120 + h * .4, 58 + h * .85); return b.run(after); }
  };
  plan(b); L.end = x; b.run(900); L.g.push(seg);
  L.treats = L.picks.filter(p => p.k === 'treat').length; L.balls = L.picks.filter(p => p.k === 'tennis').length;
  return L;
}
export const LEVELS = [
  build({ name: 'Carlsbad beach', sub: 'Sunny and easy', theme: 'beach', v: 185 }, b => b
    .run(400).run(330).sign('Tap to jump', -130).hop('castle', 380).row(4, 24, -230)
    .hop('ball', 330, { roll: .25 }).sign('Hold to jump higher', -140).hop('tower', 400).row(4, 24, -250)
    .spring('umbrella', 860, { up: 40, w: 84 }).tennis(268, 70).arc(170, 220, 70).run(460).row(3, 24, -180)
    .hop('gull', 330).hop('castle', 340).flag().run(240)
    .sign('Tap again in the air for a second jump', -100).run(120).plat('board', 130, 118, { dx: 130 }).row(3, 142, 90).tennis(210, 130).run(430)
    .gap(64).run(330).row(4, 24, -230).hop('ball', 320, { roll: .3 }).hop('castle', 300).heart(66, -140)
    .spring('umbrella', 860, { up: 40, w: 84 }).tennis(268, 70).arc(170, 220, 70).run(440).hop('tower', 330).gap(70).run(280).hop('gull', 330).row(5, 24, -240)),
  build({ name: 'Sunset pier', sub: 'Mind the gaps', theme: 'pier', v: 200 }, b => b
    .run(400).run(300).gap(78).arc(130, 100, -39).run(300).hop('bucket', 270).hop('crate', 300).row(3, 24, -190)
    .gap(86).arc(130, 104, -43).run(260).ob('flygull', { up: 96, fly: .4 }).row(4, 24, -80).run(330)
    .ob('crate').ob('crates', { dx: 110 }).plat('awning', 150, 120, { dx: 250 }).row(3, 146, 210).tennis(216, 250).run(480)
    .gap(92).arc(130, 104, -46).run(300).flag().run(240).hop('bucket', 230).hop('bucket', 280)
    .gap(80).run(130).gap(80).arc(130, 100, -40).run(280).ob('flygull', { up: 100, fly: .45 }).row(4, 24, -80).run(340)
    .spring('net', 880, { up: 26, w: 80 }).tennis(276, 80).arc(180, 226, 80).run(460).heart(60, -140)
    .hop('crate', 260).gap(104).arc(140, 108, -52).run(290).ob('crate').plat('awning', 140, 112, { dx: 130 }).plat('awning', 140, 150, { dx: 320 }).row(3, 136, 90).row(3, 174, 280).tennis(236, 330).run(480).hop('bucket', 330)),
  build({ name: 'Tide pools', sub: 'Crabs and blowholes', theme: 'pools', v: 205 }, b => b
    .run(400).run(300).hop('crab', 300, { walk: 26 }).gap(90).arc(130, 100, -45).run(230).hop('urchin', 270)
    .spring('blow', 900, { w: 56 }).tennis(284, 80).arc(190, 236, 80).run(450)
    .gap(300).plat('log', 120, 8, { dx: -170, bob: 8 }).row(3, 40, -205).run(300).hop('rock', 290).hop('crab', 270, { walk: 30 }).flag().run(260)
    .gap(110, -34).run(190).gap(100, 34).arc(130, 108, -50).run(260).hop('urchin', 230).hop('urchin', 270).heart(64, -130)
    .gap(520).plat('log', 120, 10, { dx: -390, bob: 10 }).plat('log', 120, 34, { dx: -170, bob: 12 }).row(3, 44, -425).row(3, 68, -205).tennis(130, -280).run(320)
    .ob('crab', { walk: 34 }).spring('blow', 900, { dx: 170, w: 56 }).tennis(290, 256).arc(190, 238, 252).run(590).ob('rock').ob('urchin', { dx: 130 }).arc(150, 130, 66).run(420)
    .gap(118).arc(140, 108, -59).run(290).hop('crab', 330, { walk: 30 })),
  build({ name: 'Flower fields', sub: 'Hills and busy bees', theme: 'flowers', v: 218 }, b => b
    .run(400).run(260).run(240, -50).hop('pot', 270).run(200, 50).run(120).hop('barrow', 320).ob('bee', { up: 88, buzz: 16 }).row(4, 24, -80).run(330)
    .spring('bloom', 900, { up: 18, w: 70 }).tennis(286, 90).arc(200, 232, 90).run(470).gap(110).arc(140, 106, -55).run(260)
    .run(220, -70).run(180).hop('pot', 230).run(240, 70).ob('bee', { up: 96, buzz: 18 }).row(4, 24, -80).run(300).flag().run(240)
    .hop('barrow', 270).hop('pot', 230).hop('pot', 280).gap(120, -30).arc(140, 116, -60).run(280, 30).heart(64, -120)
    .plat('trellis', 130, 108, { dx: 60 }).plat('trellis', 130, 176, { dx: 270 }).row(3, 134, 20).row(3, 202, 230).tennis(262, 290).ob('bee', { dx: 250, up: 60, buzz: 14 }).run(560)
    .run(200, -60).ob('bee', { up: 26, buzz: 8 }).arc(150, 118).run(260).run(200, 60).gap(126).arc(150, 112, -63).run(270).hop('barrow', 240).hop('pot', 270)
    .spring('bloom', 900, { up: 18, w: 70 }).tennis(286, 90).arc(200, 232, 90).run(460).hop('barrow', 330)),
  build({ name: 'Ohio backyard', sub: 'Rocky and Charlee are out', theme: 'snow', v: 226, bonus: 1 }, b => b
    .run(400).run(300).hop('pile', 280).hop('snowman', 330).sign('That is Rocky with his bowl', -130).run(110).hop('rocky', 400, { walk: 34 })
    .gap(116).arc(140, 106, -58).run(260).sign('Shh, Charlee is asleep', -90).run(100).hop('charlee', 340).row(3, 24, -190)
    .zone(520, 1.22, 'ice').run(260).hop('pile', 330).gap(130).arc(160, 110, -65).run(290).flag().run(250)
    .hop('rocky', 380, { walk: 40 }).plat('table', 150, 112, { dx: 40 }).row(3, 138, 0).tennis(212, 60).ob('snowman', { dx: 40 }).run(400)
    .spring('tramp', 920, { up: 24, w: 88 }).tennis(296, 90).arc(200, 240, 90).run(500).hop('charlee', 280).heart(66, -110).hop('pile', 260)
    .zone(700, 1.22, 'ice').run(200).gap(140).arc(170, 112, -70).run(280).hop('snowman', 330)
    .gap(124).run(290).hop('charlee', 330).hop('rocky', 420, { walk: 44 }).row(5, 24, -270)),
  build({ name: 'The farm', sub: 'Hay, hens and a tractor ride', theme: 'farm', v: 236, bonus: 1 }, b => b
    .run(400).run(300).hop('hay', 300).hop('chicken', 280, { hop: 22 }).hop('fence', 290).row(3, 24, -180)
    .ob('hay').ob('hays', { dx: 140 }).row(3, 70, -30).row(3, 116, 110).tennis(190, 150).run(470).zone(180, .74, 'mud').run(300).hop('pumpkin', 270)
    .gap(130).arc(160, 110, -65).run(300).flag().run(240).sign('Hop on the wagon', -60).run(60)
    .gap(560).plat('wagon', 190, 22, { dx: -440, ferry: .6 }).row(9, 56, -440).run(320).hop('chicken', 260, { hop: 26 }).hop('fence', 300)
    .spring('tramp', 920, { up: 24, w: 88 }).tennis(296, 96).arc(200, 240, 96).run(500).hop('hay', 270).hop('pumpkin', 240).heart(66, -110)
    .gap(136).run(230).gap(136).arc(160, 112, -68).run(290).hop('fence', 250).hop('chicken', 290, { hop: 26 })
    .ob('hay').ob('hays', { dx: 130 }).plat('loft', 160, 160, { dx: 330 }).row(3, 186, 290).tennis(250, 340).run(560).zone(160, .74, 'mud').run(330).hop('fence', 260).hop('hay', 340).row(5, 24, -240))
];
function groundAt(L, x) {
  for (const s of L.g) { if (x < s[0][0]) return null; if (x > s[s.length - 1][0]) continue; for (let i = 1; i < s.length; i++) if (x <= s[i][0]) { const a = s[i - 1], b = s[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1); } }
  return null;
}
const segAt = (L, x) => L.g.find(s => x >= s[0][0] && x <= s[s.length - 1][0]);
// Moving things follow either the clock (short, slow loops) or the dog's own position, so they always meet in the same spot.
function obPos(o, S) {
  let x = o.x, y = o.y; const near = Math.max(-120, S.x - (o.x - 520));
  if (o.walk) x += Math.sin(S.t * 1.3 + o.ph) * o.walk; if (o.roll) x += (520 - Math.max(0, near)) * o.roll; if (o.fly) x += (520 - Math.max(0, near)) * o.fly;
  if (o.buzz) y += Math.sin(S.t * 2.4 + o.ph) * o.buzz; if (o.hop) y -= Math.abs(Math.sin(S.t * 3 + o.ph)) * o.hop;
  return [x, y];
}
function platPos(p, S) { return [p.ferry ? p.x + Math.min(360, Math.max(0, S.x - (p.x - p.w / 2)) * p.ferry) : p.x, p.y + (p.bob ? Math.sin(S.t * 1.8 + p.ph) * p.bob : 0)]; }
export function newRun(L) { return { L, t: 0, x: 0, y: 0, vy: 0, v: L.v, on: true, plat: null, jn: 0, cut: false, coy: 0, buf: 0, wait: 0, hearts: 3, inv: 0, treats: 0, balls: 0, got: new Set(), cp: 0, flags: 0, seg: L.g[0], cont: 0, lost: 0, status: 'run', ev: [] }; }
export const copyRun = S => ({ ...S, got: new Set(S.got), ev: [] });
function hurt(S) { S.hearts--; S.lost++; S.inv = 1.7; S.ev.push('hit'); if (S.hearts <= 0) { S.status = 'out'; S.ev.push('out'); } }
function place(S, x, wait) { Object.assign(S, { x, y: (groundAt(S.L, x) ?? 0) - 90, vy: 0, jn: 2, on: false, plat: null, wait, inv: 2, v: 0, buf: 0, sunk: false, boost: false }); }
export function carryOn(S) { S.hearts = 3; S.cont++; S.status = 'run'; place(S, S.cp, .5); S.seg = segAt(S.L, S.cp) || S.seg; }
export function step(S, press, hold, dt = STEP) {
  if (S.status !== 'run') return; const L = S.L; S.t += dt; S.inv = Math.max(0, S.inv - dt); S.buf = press ? .13 : S.buf - dt; if (!hold) S.cut = true;
  if (S.wait > 0) { S.wait -= dt; return; }
  let tv = L.v; for (const z of L.zones) if (S.on && S.x > z.x0 && S.x < z.x1) tv *= z.k;
  S.v += (tv - S.v) * Math.min(1, dt * 7); const x0 = S.x; if (S.sunk) S.v = 0; S.x += S.v * dt;
  if (S.on) S.coy = .1; else if ((S.coy -= dt) <= 0 && S.jn === 0) S.jn = 1;
  if (S.buf > 0 && !S.sunk) {
    if (S.jn === 0 && (S.on || S.coy > 0)) { S.vy = -JUMP; S.jn = 1; S.on = false; S.plat = null; S.cut = !hold; S.buf = 0; S.coy = 0; S.boost = false; S.ev.push('jump'); }
    else if (S.jn === 1) { S.vy = -JUMP2; S.jn = 2; S.cut = !hold; S.buf = 0; S.boost = false; S.ev.push('jump2'); }
  }
  const y0 = S.y, g0 = groundAt(L, x0), g = groundAt(L, S.x);
  if (!S.on) { S.vy += (S.vy < 0 ? (S.cut && !S.boost ? G_CUT : G_UP) : G_DOWN) * dt; if (S.vy >= 0) S.boost = false; S.vy = Math.min(S.vy, 900); S.y += S.vy * dt; }
  if (S.on && S.plat) { const p = S.plat, [px, py] = p.top ? [p.x, p.y - p.h] : platPos(p, S); if (Math.abs(S.x - px) < p.w / 2 + 12) S.y = py; else { S.on = false; S.plat = null; } }
  else if (S.on) { if (g == null) S.on = false; else S.y = g; }
  if (!S.on && S.vy >= 0) {
    let land = null;
    for (const p of L.plats) { const [px, py] = platPos(p, S); if (Math.abs(S.x - px) < p.w / 2 + 12 && y0 <= py + 8 && S.y >= py) { land = p; S.y = py; } }
    for (const o of L.obs) if (o.top && Math.abs(S.x - o.x) < o.w / 2 + 14 && y0 <= o.y - o.h + 8 && S.y >= o.y - o.h) { land = o; S.y = o.y - o.h; }
    if (!land && g != null && S.y >= g && !S.sunk) { if (y0 <= (g0 ?? g) + 22) { land = 'g'; S.y = g; } else { S.sunk = true; S.x = x0; } } // the 22 is a kind little boost onto a ledge
    if (land) { S.on = true; S.plat = land === 'g' ? null : land; S.jn = 0; if (S.vy > 260) S.ev.push('land'); S.vy = 0; }
  }
  if (S.on && !S.plat) S.seg = segAt(L, S.x) || S.seg;
  for (const s of L.springs) if (Math.abs(S.x - s.x) < s.w / 2 && S.vy >= 0 && S.y >= s.y - 2 && S.y <= s.y + 60 && s !== S.lastS) { S.y = Math.min(S.y, s.y); S.vy = -s.p; S.on = false; S.plat = null; S.jn = 1; S.boost = true; S.lastS = s; S.ev.push('spring'); }
  if (S.lastS && (S.x > S.lastS.x + S.lastS.w || S.x < S.lastS.x - S.lastS.w)) S.lastS = null;
  if (S.y > 210) { const e = S.seg[S.seg.length - 1][0]; S.ev.push('splash'); hurt(S); if (S.status === 'run') place(S, Math.max(S.seg[0][0] + 24, e - 230), .55); return; }
  if (S.inv <= 0 && !S.sunk) for (const o of L.obs) {
    if (Math.abs(o.x - S.x) > 420 || S.plat === o) continue; const [ox, oy] = obPos(o, S);
    if (Math.abs(S.x - ox) < o.w / 2 + 9 && S.y > oy - o.h + 7 && S.y - 30 < oy) { hurt(S); break; }
  }
  for (let i = 0; i < L.picks.length; i++) { const p = L.picks[i]; if (p.x < S.x - 40 || p.x > S.x + 40 || S.got.has(i)) continue;
    if (Math.abs(p.x - S.x) < 32 && Math.abs(p.y - (S.y - 22)) < 36) { S.got.add(i); if (p.k === 'treat') S.treats++; else if (p.k === 'tennis') S.balls++; else S.hearts = Math.min(3, S.hearts + 1); S.ev.push(p.k); S.at = p; } }
  while (S.flags < L.flags.length && S.x > L.flags[S.flags]) { S.cp = L.flags[S.flags++]; S.ev.push('flag'); }
  if (S.x >= L.end) { S.status = 'win'; S.ev.push('win'); }
}
export const score = S => S.treats * 10 + S.balls * 50 + S.hearts * 100;
export const stars = S => 1 + (S.treats >= S.L.treats * .7 ? 1 : 0) + (S.hearts === 3 && !S.cont ? 1 : 0);

/* ---------- 2. Drawing (all original shapes) ---------- */
const TAU = Math.PI * 2, sin = Math.sin, rnd = n => { const v = sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const E = (c, x, y, rx, ry, f, r = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, r, 0, TAU); c.fill(); };
const R = (c, x, y, w, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const P = (c, f, ...p) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const S_ = (c, w, f, path) => { c.strokeStyle = f; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); path(c); c.stroke(); };
const line = (c, w, f, x, y, X, Y) => S_(c, w, f, c => { c.moveTo(x, y); c.lineTo(X, Y); });
function drawDog(c, { ph = 0, air = false, vy = 0, t = 0, wear = [], blink = false, happy = false, still = false } = {}) {
  const T = '#dba569', D = '#bb8147', CR = '#f8e4c4', O = '#6a4325', has = k => wear.includes(k), wag = sin(t * (happy ? 16 : 9)) * (happy ? 7 : 4);
  const sw = k => still ? 0 : air ? (k > 1 ? .75 : -.85) : sin(ph + [0, .7, Math.PI, Math.PI + .7][k]) * .85, bob = still || air ? 0 : Math.abs(sin(ph)) * 2.2;
  const leg = (x, a, f, o) => S_(c, 7.5 + o * 3.4, o ? O : f, c => { c.moveTo(x, -14 - bob); c.lineTo(x + sin(a) * 13, Math.min(-3.6, -14 + Math.cos(a) * 10.5)); });
  for (const o of [1, 0]) { // first pass is a dark outline, second pass is the fur
    const e = (x, y, rx, ry, f, r) => E(c, x, y - bob, rx + o * 1.7, ry + o * 1.7, o ? O : f, r);
    S_(c, 8 + o * 3.4, o ? O : T, c => { c.moveTo(-19, -25 - bob); c.quadraticCurveTo(-30, -28 - bob, -30 + wag * .6, -42 - bob - Math.abs(wag) * .3); });
    leg(-10, sw(1), D, o); leg(16, sw(3), D, o); leg(-15, sw(0), T, o); leg(10, sw(2), T, o);
    e(-2, -22, 21, 12, T); e(17, -38, 14.5, 13.5, T);
    if (!o) { E(c, 2, -15.5 - bob, 14, 5, CR); E(c, -30 + wag * .6, -43 - bob - Math.abs(wag) * .3, 4.4, 4.4, CR); E(c, -7, -27 - bob, 7, 4, '#e6b981'); }
    e(28.5, -33.5, 8.2, 6.6, CR);
    if (has('surfboard')) { c.save(); c.translate(-10, -35 - bob); c.rotate(-.16); E(c, 0, 0, 31 + o * 1.7, 5.6 + o * 1.7, o ? O : '#fdf3dc'); if (!o) { E(c, 0, 0, 30, 2, '#e8683f'); R(c, -6, -6, 5, 12, 2, '#0d6b70'); } c.restore(); }
    if (o) continue;
    if (!has('bandana') && !has('scarf')) { line(c, 5, '#0f8a8f', 5, -31 - bob, 14, -25 - bob); E(c, 14, -21.5 - bob, 3, 3, '#ffd35c'); }
    if (has('bandana')) { P(c, '#d8432f', 3, -33 - bob, 21, -24 - bob, 9, -11 - bob); for (const [x, y] of [[8, -27], [13, -23], [9, -19]]) E(c, x, y - bob, 1.3, 1.3, '#fff'); }
    if (has('scarf')) { const f = sin(t * 8) * 4 - Math.max(-6, Math.min(8, vy / 60)); S_(c, 6.5, '#2f7d4f', c => { c.moveTo(3, -27 - bob); c.quadraticCurveTo(-8, -30 - bob, -18, -34 - bob + f); }); line(c, 8, '#2f7d4f', 4, -31 - bob, 17, -24 - bob); for (const k of [.2, .5, .8]) line(c, 2.4, '#fff', 2.6 + 13 * k, -28 + 7 * k - bob, 5.4 + 13 * k, -34 + 7 * k - bob); }
    E(c, 35.5, -36.5 - bob, 3.4, 2.7, '#33231c'); E(c, 34.6, -37.4 - bob, 1, .7, '#8d766b');
    S_(c, 1.7, O, c => { c.moveTo(34.5, -31.5 - bob); c.quadraticCurveTo(30, -27.5 - bob, 25.5, -30 - bob); }); if (happy || air) E(c, 30, -27 - bob, 2.6, 3.8, '#f0787c', .15);
    E(c, 18, -33 - bob, 3.4, 2, 'rgba(240,130,100,.45)');
    if (has('sunglasses')) { line(c, 2, '#1c1c24', 10, -42 - bob, 28, -41 - bob); R(c, 17, -45.5 - bob, 9.5, 8.5, 3, '#1c1c24'); R(c, 27, -44.5 - bob, 5.5, 7, 2.5, '#1c1c24'); line(c, 1.5, '#8fd6de', 19.5, -39.5 - bob, 22.5, -43.5 - bob); }
    else if (blink) S_(c, 2, '#33231c', c => { c.moveTo(20, -40 - bob); c.quadraticCurveTo(22.5, -38 - bob, 25, -40 - bob); });
    else { E(c, 22.5, -40 - bob, 2.9, 3.6, '#33231c'); E(c, 23.4, -41.4 - bob, 1.1, 1.2, '#fff'); }
    c.save(); c.translate(9, -48 - bob); c.rotate(.28 + Math.max(-.6, Math.min(.9, vy / 800)) + (still || air ? 0 : sin(ph * 2) * .1)); E(c, -1, 9, 6.9, 12.4, O); E(c, -1, 9, 5.4, 10.8, D); c.restore();
  }
}
function bulldog(c, { main, patch, sleep, t }) { // faces left, toward Tarzan
  const O = '#59412f', W = '#fbf5ea', br = sin(t * 2) * 1.2;
  if (sleep) {
    for (const o of [1, 0]) { const e = (x, y, a, b, f) => E(c, x, y, a + o * 1.8, b + o * 1.8, o ? O : f); e(12, -14 - br * .5, 28, 14 + br * .5, main); e(-10, -4.5, 9, 4.5, W); e(34, -4.5, 9, 4.5, W); e(-20, -13, 17, 12.5, W); e(-29, -7, 10, 7, W); }
    E(c, 18, -20, 13, 7, patch); E(c, -14, -17, 8, 7, patch); E(c, -5, -21, 5, 7, patch, -.5); E(c, -33, -12, 3.6, 2.8, '#33231c'); S_(c, 2, '#33231c', c => { c.moveTo(-24, -15); c.quadraticCurveTo(-21, -13, -18, -15); c.moveTo(-36, -5); c.quadraticCurveTo(-30, -8, -24, -4); });
    c.fillStyle = '#fff'; c.font = '700 14px Display, sans-serif'; for (let i = 0; i < 3; i++) { const k = (t * .4 + i / 3) % 1; c.globalAlpha = sin(k * Math.PI); c.fillText('z', -30 - k * 12, -30 - k * 34); } c.globalAlpha = 1; return;
  }
  const st = Math.abs(sin(t * 9)) * 2;
  for (const o of [1, 0]) { const e = (x, y, a, b, f) => E(c, x, y, a + o * 1.8, b + o * 1.8, o ? O : f); for (const [x, k] of [[2, 0], [30, 1], [10, 1], [36, 0]]) line(c, 9 + o * 3.6, o ? O : W, x, -12, x + (k ? st : -st), -5); e(18, -22, 24, 14.5, main); e(-6, -28, 17, 15.5, W); e(-15, -21, 10.5, 8, W); }
  E(c, 24, -27, 12, 8, patch); E(c, 1, -33, 8, 8, patch); E(c, 6, -40, 6, 4, patch, .6); E(c, -8, -41, 5, 3.6, patch, -.5);
  E(c, -20, -27, 4, 3, '#33231c'); E(c, -8, -32, 2.6, 3, '#33231c'); E(c, -8.8, -33, .9, 1, '#fff'); S_(c, 2, '#33231c', c => { c.moveTo(-24, -18); c.quadraticCurveTo(-16, -23, -8, -17); }); P(c, '#fff', -20, -19, -17, -24, -15, -20); line(c, 4.5, '#b03838', 6, -16, 9, -30);
}
const gull = (c, t, fly) => { const f = fly ? sin(t * 11) * 11 : 0; for (const o of [1, 0]) { const e = (x, y, a, b, k, r) => E(c, x, y, a + o * 1.5, b + o * 1.5, o ? '#5b6670' : k, r); e(0, -13, 13, 7.5, '#fff', -.12); e(-11, -20, 6.5, 6.2, '#fff'); if (fly) S_(c, 7 + o * 3, o ? '#5b6670' : '#b9c4cd', c => { c.moveTo(1, -16); c.quadraticCurveTo(8, -24 - f, 21, -20 - f * 1.6); }); else e(5, -14, 10, 4.5, '#b9c4cd', -.1); } if (!fly) { line(c, 2.2, '#e8963a', -2, -6, -2, 0); line(c, 2.2, '#e8963a', 4, -6, 4, 0); } P(c, '#f0a02e', -17, -21, -25, -18, -16, -17); E(c, -12.5, -21, 1.5, 1.7, '#222'); };
const ART = { // every one is drawn standing on (0, 0)
  castle(c) { R(c, -24, -18, 48, 18, 3, '#c98d42'); for (const x of [-24, -6, 12]) { R(c, x, -28, 12, 14, 2, '#dda255'); R(c, x + 1, -31, 3, 5, 1, '#dda255'); R(c, x + 8, -31, 3, 5, 1, '#dda255'); } R(c, -5, -11, 10, 11, [5, 5, 0, 0], '#8a5a26'); line(c, 1.6, '#7a4e22', 0, -30, 0, -43); P(c, '#e0503f', 0, -43, 11, -39, 0, -35); },
  tower(c) { R(c, -22, -22, 44, 22, 3, '#c98d42'); R(c, -15, -44, 30, 24, 3, '#d99c4d'); P(c, '#b87632', -17, -43, 0, -64, 17, -43); R(c, -4, -36, 8, 11, 4, '#8a5a26'); R(c, -14, -13, 8, 13, [4, 4, 0, 0], '#8a5a26'); R(c, 6, -13, 8, 13, [4, 4, 0, 0], '#8a5a26'); line(c, 1.6, '#7a4e22', 0, -62, 0, -75); P(c, '#1f8d92', 0, -75, 12, -71, 0, -67); },
  ball(c, t, o) { c.save(); c.translate(0, -18); c.rotate((o.px || 0) / 18); ['#ee5d4c', '#fff', '#ffc845', '#fff', '#2f9fb0', '#fff'].forEach((f, i) => { c.fillStyle = f; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 18, i * TAU / 6, (i + 1) * TAU / 6 + .02); c.fill(); }); E(c, 0, 0, 4, 4, '#fff'); c.restore(); S_(c, 1.6, 'rgba(60,40,30,.55)', c => c.arc(0, -18, 18, 0, TAU)); E(c, -6, -25, 4, 3, 'rgba(255,255,255,.6)', -.6); },
  gull: (c, t) => gull(c, t, false), flygull: (c, t) => gull(c, t, true),
  crab(c, t) { const k = sin(t * 10) * 2; for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) line(c, 2.6, '#a83224', s * 10, -8, s * (17 + i * 2.5), -1 + (i % 2 ? k : -k) * .5); line(c, 3.4, '#c94431', s * 13, -11, s * 19, -19); E(c, s * 20, -22 + k * .6, 5.6, 4.6, '#e25a40', s * .6); line(c, 2.6, '#e25a40', s * 5, -16, s * 6, -23); E(c, s * 6, -24, 3, 3, '#fff'); E(c, s * 6 - .8, -24, 1.4, 1.6, '#222'); } E(c, 0, -10, 16, 9.5, '#a83224'); E(c, 0, -11, 15, 8.4, '#e25a40'); S_(c, 1.6, '#8d2a1d', c => { c.moveTo(-4, -8); c.quadraticCurveTo(0, -5, 4, -8); }); },
  bucket(c) { P(c, '#2b5d84', -15, -29, 15, -29, 11, 0, -11, 0); P(c, '#3a7cae', -13, -27, 6, -27, 4, -2, -10, -2); E(c, 0, -29, 15, 4, '#1d4463'); for (const x of [-6, 1, 7]) { E(c, x, -32, 3.6, 6, '#b9ccd8', x / 20); E(c, x + .5, -35, .9, .9, '#222'); } S_(c, 1.8, '#d5dde3', c => { c.moveTo(-14, -30); c.quadraticCurveTo(0, -52, 14, -30); }); },
  crate(c, y = 0) { R(c, -24, y - 46, 48, 46, 3, '#6d3f21'); R(c, -21, y - 43, 42, 40, 2, '#c98a50'); for (const k of [-32, -21]) line(c, 1.6, '#8a5229', -20, y + k, 20, y + k); line(c, 6, '#94592f', -17, y - 7, 17, y - 39); R(c, -21, y - 43, 42, 6, 1, '#e0a066'); R(c, -21, y - 9, 42, 6, 1, '#e0a066'); },
  crates(c) { ART.crate(c, 0); ART.crate(c, -45); },
  urchin(c, t) { for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI, l = 21 + sin(t * 3 + i) * 1.4; line(c, 2.8, '#5a2f78', 0, -5, Math.cos(a) * l, -5 + sin(a) * l * .9); } E(c, 0, -7, 13, 10, '#8b52b5'); E(c, -4, -11, 4, 3, '#c79be4'); },
  rock(c) { P(c, '#2c3842', -37, 0, -34, -26, -20, -43, 20, -43, 33, -28, 37, 0); P(c, '#8698a4', -30, -26, -18, -40, 16, -40, 8, -28, -14, -22); E(c, 16, -14, 7, 4, '#1e282f'); E(c, -20, -8, 5, 5, '#e2793f'); R(c, -21, -45, 42, 5, 3, '#7cb873'); },
  pot(c, t) { line(c, 3, '#3f8a45', 0, -20, sin(t * 2) * 2, -36); P(c, '#8f3c1e', -15, -22, 15, -22, 11, 0, -11, 0); R(c, -18, -27, 36, 8, 3, '#c55a32'); for (const [x, y, f] of [[-9, -33, '#ff7f50'], [9, -33, '#ffd23f'], [0, -39, '#f0487f']]) bloom(c, x + sin(t * 2) * 1.5, y, 7.5, f); },
  barrow(c) { line(c, 4, '#7b4a2a', 8, -16, 38, -26); line(c, 4, '#7b4a2a', 14, -14, 18, 0); P(c, '#1f5470', -26, -32, 26, -32, 15, -11, -14, -11); P(c, '#3f8fb5', -22, -29, 4, -29, 0, -14, -13, -14); E(c, -17, -8, 9, 9, '#39332f'); E(c, -17, -8, 3.6, 3.6, '#c5c5c5');['#ff7f50', '#ffd23f', '#f0487f', '#fff', '#ff9c3a'].forEach((f, i) => bloom(c, -20 + i * 10, -36 - (i % 2) * 4, 7.5, f)); },
  bee(c, t) { const w = sin(t * 50) * 4; E(c, 3, -20 - w * .4, 6, 8 + w * .5, 'rgba(255,255,255,.85)', .5); E(c, -4, -20 + w * .4, 5, 7, 'rgba(255,255,255,.7)', -.3); E(c, 0, -10, 14.5, 10.5, '#4b3510'); E(c, 0, -10, 13, 9, '#ffc929'); c.save(); c.beginPath(); c.ellipse(0, -10, 13, 9, 0, 0, TAU); c.clip(); R(c, -1, -20, 5, 20, 0, '#3b2a10'); R(c, 7, -20, 4, 20, 0, '#3b2a10'); c.restore(); E(c, -8, -12, 1.8, 2.2, '#222'); S_(c, 1.4, '#3b2a10', c => { c.moveTo(-11, -7); c.quadraticCurveTo(-8, -5, -6, -7); }); },
  snowman(c) { E(c, 0, -15, 21, 17, '#8fabc9'); E(c, -1, -16, 19.5, 16, '#fff'); E(c, 0, -41, 15, 14, '#8fabc9'); E(c, -1, -42, 13.5, 13, '#fff'); line(c, 3, '#6b4a30', 17, -24, 30, -36); line(c, 3, '#6b4a30', -17, -24, -29, -32); R(c, -14, -34, 28, 6, 3, '#d8432f'); R(c, 4, -32, 7, 15, 3, '#d8432f'); R(c, -14, -55, 28, 4, 2, '#2e3440'); R(c, -9, -68, 18, 15, 2, '#2e3440'); P(c, '#f08a2e', -4, -43, -19, -39, -4, -38); for (const [x, y] of [[-7, -47], [3, -47], [-2, -20], [-2, -12]]) E(c, x, y, 2, 2, '#222'); },
  pile(c) { c.save(); c.beginPath(); c.rect(-40, -40, 80, 40); c.clip(); E(c, 0, 0, 31, 25, '#86a5c6'); E(c, -3, 0, 27, 21, '#fff'); c.restore(); line(c, 5, '#8a5a34', 12, -16, 25, -46); R(c, 3, -22, 17, 16, 3, '#cf4337'); },
  rocky(c, t) { const k = Math.abs(sin(t * 7)); c.save(); c.translate(-33, -k * 5); c.rotate(sin(t * 7) * .18); P(c, '#6f7d89', -17, 0, 17, 0, 12, -13, -12, -13); P(c, '#c6d0d8', -14, -2, 6, -2, 4, -11, -10, -11); E(c, 0, -13, 12, 3, '#55616c'); c.restore(); if (k < .4) for (const s of [-1, 0, 1]) line(c, 2.6, '#ffd35c', -46 + Math.abs(s) * 3, -16 + s * 9, -55, -18 + s * 14); c.save(); c.translate(10, 0); bulldog(c, { main: '#6b4a35', patch: '#fbf5ea', t }); c.restore(); },
  charlee(c, t) { bulldog(c, { main: '#cf9d55', patch: '#b98540', sleep: true, t }); },
  hay(c, y = 0) { R(c, -32, y - 47, 64, 47, 6, '#8f641a'); R(c, -30, y - 45, 60, 43, 5, '#e6b84a'); for (let i = 0; i < 9; i++) line(c, 1.7, i % 2 ? '#f7d984' : '#c4932f', -26 + rnd(i) * 40, y - 40 + i * 4.2, -14 + rnd(i) * 40, y - 41 + i * 4.2); line(c, 3, '#b2543a', -13, y - 45, -13, y - 2); line(c, 3, '#b2543a', 13, y - 45, 13, y - 2); },
  hays(c) { ART.hay(c, 0); ART.hay(c, -46); },
  fence(c) { for (const y of [-34, -16]) R(c, -17, y, 34, 7, 2, '#e9e4da'); for (const x of [-13, 5]) { P(c, '#8f8677', x - 1.5, 0, x - 1.5, -43, x + 3.5, -50, x + 8.5, -43, x + 8.5, 0); P(c, '#fffdf6', x, 0, x, -42, x + 3.5, -47, x + 7, -42, x + 7, 0); } },
  chicken(c, t) { const f = sin(t * 9) * 2; line(c, 2.4, '#e8963a', -2, -8, -3, 0); line(c, 2.4, '#e8963a', 4, -8, 5, 0); for (const o of [1, 0]) { const e = (x, y, a, b, k, r) => E(c, x, y, a + o * 1.6, b + o * 1.6, o ? '#6d3d24' : k, r); e(2, -15, 13, 10, '#e08a55'); e(13, -22, 5, 8, '#a85430', .5); e(-9, -25, 7, 7, '#eb9a66'); } E(c, 4, -15 + f * .5, 7, 5, '#c26a3c'); E(c, -11, -33, 3, 3, '#e0382f'); E(c, -7, -33.5, 3, 3, '#e0382f'); P(c, '#f5b335', -15, -27, -22, -24, -15, -22); E(c, -14, -19, 2.2, 3.4, '#e0382f'); E(c, -10.5, -27, 1.7, 1.9, '#222'); },
  pumpkin(c) { for (const [x, w, f] of [[-12, 10, '#c55a14'], [12, 10, '#c55a14'], [-6, 10, '#e4731f'], [6, 10, '#e4731f'], [0, 9, '#f58b35']]) E(c, x, -14, w, 14, f); line(c, 5, '#3f5a20', 0, -27, 4, -34); S_(c, 2.4, '#3f5a20', c => { c.moveTo(3, -30); c.quadraticCurveTo(14, -38, 18, -28); }); }
};
function bloom(c, x, y, r, f) { c.fillStyle = f; c.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - .3, X = x + Math.cos(a) * r * .5, Y = y + sin(a) * r * .5; c.moveTo(X + r * .55, Y); c.arc(X, Y, r * .55, 0, TAU); } c.fill(); E(c, x, y, r * .36, r * .36, '#fff0b4'); }
const wheel = (c, x, y, r, t) => { E(c, x, y, r, r, '#2b2724'); E(c, x, y, r * .6, r * .6, '#f2c230'); for (let i = 0; i < 3; i++) { const a = t * 5 + i * TAU / 6; line(c, 2, '#a97a24', x - Math.cos(a) * r * .5, y - sin(a) * r * .5, x + Math.cos(a) * r * .5, y + sin(a) * r * .5); } };
const PLAT = { // drawn with the top edge at y = 0, centered
  board(c, w, up) { for (const s of [-.3, .3]) line(c, 5, '#8a5a34', w * s, 8, w * s, up); E(c, 0, 6, w / 2 + 4, 9, '#b8542f'); E(c, 0, 5, w / 2 + 2, 7, '#fff4dd'); E(c, 0, 5, w / 2, 2, '#f0713f'); },
  awning(c, w, up) { for (const s of [-1, 1]) line(c, 5, '#3d2030', s * (w / 2 - 12), 8, s * (w / 2 - 12), up); R(c, -w / 2, 0, w, 8, 3, '#7c4a2c'); const n = Math.round(w / 20); for (let i = 0; i < n; i++) R(c, -w / 2 + i * w / n, 5, w / n + .5, 20, [0, 0, 9, 9], i % 2 ? '#fff1dc' : '#d94f4a'); },
  log(c, w) { R(c, -w / 2, 0, w, 24, 12, '#4a2f1d'); R(c, -w / 2 + 3, 2, w - 6, 13, 7, '#a87547'); E(c, w / 2 - 9, 12, 8, 10, '#dfb27e'); S_(c, 1.6, '#96683f', c => c.arc(w / 2 - 9, 12, 4.5, 0, TAU)); for (const x of [-30, 4]) line(c, 1.8, '#74492b', x, 7, x + 22, 7); R(c, -w / 2 + 14, -2, 26, 5, 3, '#6fa06a'); },
  trellis(c, w, up) { for (const s of [-1, 1]) line(c, 5, '#f4efe4', s * (w / 2 - 10), 6, s * (w / 2 - 10), up); for (let x = -w / 2 + 10; x < w / 2 - 20; x += 22) { line(c, 1.8, 'rgba(255,255,255,.75)', x, 10, x + 22, 34); line(c, 1.8, 'rgba(255,255,255,.75)', x + 22, 10, x, 34); } R(c, -w / 2, 0, w, 9, 4, '#fffaf0'); for (let i = 0; i < w / 18; i++) bloom(c, -w / 2 + 8 + i * 18, 10 + rnd(i) * 8, 7, ['#f0487f', '#ffd23f', '#ff7f50'][i % 3]); },
  table(c, w, up) { for (const s of [-1, 1]) line(c, 7, '#6d4429', s * w * .28, 8, s * w * .38, up); R(c, -w / 2, 0, w, 12, 3, '#92603a'); R(c, -w / 2 - 2, -3, w + 4, 8, 5, '#fff'); },
  loft(c, w, up) { for (const s of [-1, 1]) line(c, 7, '#7a2620', s * (w / 2 - 10), 6, s * (w / 2 - 10), up); line(c, 5, '#7a2620', -w / 2 + 10, 40, w / 2 - 10, 100); R(c, -w / 2, 0, w, 11, 3, '#a8352c'); R(c, -w / 2, 0, w, 4, 2, '#fff1dc'); },
  wagon(c, w, up, t) { line(c, 6, '#6b4a30', w / 2 - 6, 18, w / 2 + 40, 20); R(c, -w / 2, 0, w, 26, 4, '#7c4a2c'); R(c, -w / 2 + 3, 3, w - 6, 9, 2, '#c08455'); for (const s of [-1, 1]) wheel(c, s * (w / 2 - 34), 34, 17, t); c.save(); c.translate(w / 2 + 72, 30); R(c, -44, -32, 88, 28, 6, '#2f7d3f'); R(c, -42, -74, 42, 46, 5, '#2f7d3f'); R(c, -36, -68, 28, 24, 3, '#cdeaf2'); R(c, 20, -60, 6, 30, 2, '#39332f'); wheel(c, -22, -4, 26, t); wheel(c, 32, 6, 15, t); c.restore(); }
};
const SPR = { // k: 0..1, how squashed it is right after a bounce
  umbrella(c, t, k) { line(c, 4, '#8a6a4a', 0, 40, 0, 4); c.save(); c.scale(1 + k * .12, 1 - k * .4); const n = 6, q = 92 / n; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#fff6e6' : '#ee5d4c'; c.beginPath(); c.moveTo(0, -8); c.quadraticCurveTo(-46 + i * q, -6, -46 + i * q, 18); c.quadraticCurveTo(-46 + (i + .5) * q, 11, -46 + (i + 1) * q, 18); c.quadraticCurveTo(-46 + (i + 1) * q, -6, 0, -8); c.fill(); } E(c, 0, -8, 4, 3, '#c43d2f'); c.restore(); },
  net(c, t, k) { for (const x of [-36, 36]) line(c, 6, '#3d2030', x, 2, x * 1.1, 26); S_(c, 5, '#2f9fb0', c => { c.moveTo(-38, 2); c.quadraticCurveTo(0, 8 + k * 26, 38, 2); }); for (let i = -3; i <= 3; i++) line(c, 1.4, '#cfe9ec', i * 10, 5 + k * 6, i * 9, 16); },
  blow(c, t, k) { E(c, 0, 2, 30, 7, '#26323b'); for (let i = 0; i < 7; i++) { const q = (t * 1.6 + i / 7) % 1; c.globalAlpha = 1 - q; E(c, (rnd(i) - .5) * 26, -q * (54 + k * 120), 5 + q * 7, 5 + q * 7, '#e9fbff'); } c.globalAlpha = 1; },
  bloom(c, t, k) { line(c, 7, '#2f6b36', 0, 18, 0, 4); c.save(); c.scale(1 + k * .15, 1 - k * .45); for (const [r, f] of [[42, '#a81f54'], [33, '#f0487f'], [23, '#ff86ab'], [12, '#ffd0de']]) E(c, 0, 5 - (42 - r) * .12, r, r * .3, f); c.restore(); },
  tramp(c, t, k) { for (const x of [-38, 38]) line(c, 5, '#3a4450', x, 2, x * 1.08, 24); E(c, 0, 3, 46, 7, '#2f6fa8'); E(c, 0, 3 + k * 7, 38, 4 + k * 4, '#22272e'); }
};
const bone = (c, x, y) => { c.save(); c.translate(x, y); c.rotate(-.5); for (const o of [1.7, 0]) { const f = o ? '#7a4a22' : '#ffdf9e'; R(c, -7 - o, -3 - o, 14 + o * 2, 6 + o * 2, 3, f); for (const [a, b] of [[-7, -3.4], [-7, 3.4], [7, -3.4], [7, 3.4]]) E(c, a, b, 3.9 + o, 3.9 + o, f); } c.restore(); };
const tennisBall = (c, x, y, r = 11) => { E(c, x, y, r + 1.6, r + 1.6, '#6d8412'); E(c, x, y, r, r, '#d6ee3f'); S_(c, 1.9, '#fff', c => { for (const s of [-1, 1]) { c.moveTo(x + s * r * .55, y - r * .78); c.quadraticCurveTo(x + s * r * .1, y, x + s * r * .55, y + r * .78); } }); };
const heartAt = (c, x, y, s = 1) => { c.save(); c.translate(x, y); c.scale(s, s); for (const o of [1, 0]) { c.fillStyle = o ? '#fff' : '#e8404f'; c.beginPath(); const k = 1 + o * .22; c.moveTo(0, 11 * k); c.bezierCurveTo(-18 * k, -2, -9 * k, -14 * k, 0, -5 * k); c.bezierCurveTo(9 * k, -14 * k, 18 * k, -2, 0, 11 * k); c.fill(); } c.restore(); };

const cloud = (c, x, y, s, f) => { c.fillStyle = f; c.beginPath(); for (const [a, b, r] of [[-30, 4, 16], [-10, -6, 22], [16, -2, 19], [36, 6, 13]]) { c.moveTo(x + (a + r) * s, y + b * s); c.arc(x + a * s, y + b * s, r * s, 0, TAU); } c.roundRect(x - 44 * s, y + 4 * s, 92 * s, 16 * s, 8 * s); c.fill(); };
const palm = (c, x, y, s, f, g) => { S_(c, 6 * s, f, c => { c.moveTo(x, y); c.quadraticCurveTo(x + 6 * s, y - 50 * s, x + 16 * s, y - 100 * s); }); for (let i = 0; i < 7; i++) { const a = -Math.PI * (.02 + i / 6 * .96); S_(c, 5 * s, g, c => { c.moveTo(x + 16 * s, y - 100 * s); c.quadraticCurveTo(x + 16 * s + Math.cos(a) * 26 * s, y - 100 * s + sin(a) * 30 * s - 8 * s, x + 16 * s + Math.cos(a) * 46 * s, y - 84 * s + sin(a) * 18 * s); }); } };
const hills = (c, W, y, a, f, k = 1, p = 0) => { c.fillStyle = f; c.beginPath(); c.moveTo(-10, 60); for (let x = -10; x <= W + 10; x += 10) c.lineTo(x, y + sin(x / W * TAU * k + p) * a + sin(x / W * TAU * (k * 2 + 1) + p * 2) * a * .35); c.lineTo(W + 10, 60); c.fill(); };
const rep3 = (W, x, fn) => { for (const o of [-W, 0, W]) fn(x + o); };
const sea = (c, W, y, a, b, n = 26) => { const g = c.createLinearGradient(0, y, 0, 40); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, y, W, 60 - y); for (let i = 0; i < n; i++) { const k = rnd(i * 3), yy = y + 4 + k * (-y + 10); rep3(W, rnd(i * 7) * W, x => line(c, 1 + k * 1.8, 'rgba(255,255,255,.4)', x, yy, x + 14 + k * 34, yy)); } };
const TH = {
  beach: { sky: ['#3fa9dd', '#9fdcf0', '#e6f7f3'], sun: [.76, .2, 36, '#fff6c9'], soil: ['#f3d79c', '#d9ac66'], edge: '#fbe8bd', water: ['#4fc0cd', '#1b86a3'], dot: ['#fff6e2', '#e79c7c', '#c08a4a'],
    far(c, W) { for (let i = 0; i < 5; i++) rep3(W, i * W / 5 + rnd(i) * 90, x => cloud(c, x, -330 - rnd(i + 3) * 190, .7 + rnd(i + 5) * .6, 'rgba(255,255,255,.9)')); sea(c, W, -96, '#2b98bd', '#6fd3d6'); rep3(W, W * .3, x => { P(c, '#fff', x, -104, x, -150, x + 26, -104); P(c, '#ffb35c', x - 4, -104, x - 4, -140, x - 22, -104); P(c, '#8a4b2c', x - 26, -101, x + 30, -101, x + 22, -92, x - 18, -92); }); },
    mid(c, W) { hills(c, W, -34, 9, '#e6c184', 2); rep3(W, 130, x => palm(c, x, -28, 1.15, '#8a6238', '#2f8a5b')); rep3(W, 205, x => palm(c, x, -26, .85, '#8a6238', '#3b9d69')); rep3(W, 560, x => { for (const s of [-24, 24]) line(c, 5, '#c9e5ec', x + s, -28, x + s * .7, -76); line(c, 3, '#c9e5ec', x - 22, -40, x + 18, -70); R(c, x - 28, -80, 56, 6, 2, '#fff'); R(c, x - 21, -114, 42, 36, 3, '#e8f6f8'); R(c, x - 12, -106, 24, 14, 2, '#2f7f9c'); P(c, '#ee5d4c', x - 30, -112, x - 20, -126, x + 20, -126, x + 30, -112); line(c, 2, '#fff', x + 22, -124, x + 22, -150); P(c, '#ffc845', x + 22, -150, x + 42, -144, x + 22, -138); }); rep3(W, 800, x => { line(c, 3, '#8a6a4a', x, -24, x + 5, -66); P(c, '#1f8d92', x - 32, -58, x + 5, -84, x + 42, -54); R(c, x - 26, -30, 40, 6, 3, '#ffb35c'); }); } },
  pier: { sky: ['#4a2c6e', '#d9577a', '#ffb25e'], sun: [.68, .56, 58, '#ffe9a6'], soil: ['#7a4a2e', '#4a2a1d'], edge: '#d9a273', water: ['#e07a62', '#4b2a62'], dot: [], deck: 1,
    far(c, W) { for (let i = 0; i < 5; i++) rep3(W, i * W / 5 + rnd(i) * 100, x => { E(c, x, -260 - rnd(i + 2) * 200, 90, 8, 'rgba(255,190,160,.5)'); E(c, x + 40, -250 - rnd(i + 2) * 200, 60, 6, 'rgba(255,220,180,.45)'); }); for (let i = 0; i < 9; i++) rep3(W, W * .05 + i * 46, x => palm(c, x, -118 + sin(x / W * TAU + 1) * 16 + 6, .34 + rnd(i) * .1, '#6b2f5e', '#6b2f5e')); hills(c, W, -118, 16, '#8c3f6b', 1, 1); sea(c, W, -92, '#ef8a5f', '#7c3a6c', 34); },
    mid(c, W) { for (const x of [0, W / 3, W * 2 / 3]) rep3(W, x, x => { line(c, 6, '#3d2030', x + 20, 0, x + 20, -190); S_(c, 5, '#3d2030', c => { c.moveTo(x + 20, -190); c.quadraticCurveTo(x + 22, -210, x + 42, -206); }); E(c, x + 44, -200, 26, 26, 'rgba(255,226,140,.25)'); E(c, x + 44, -200, 9, 9, '#fff0b0'); S_(c, 1.6, '#3d2030', c => { c.moveTo(x + 20, -172); c.quadraticCurveTo(x + 20 + W / 6, -120, x + 20 + W / 3, -172); }); for (let i = 1; i < 9; i++) { const k = i / 9; E(c, x + 20 + W / 3 * k, -172 + 104 * k * (1 - k) + 5, 3.8, 4.6, ['#ffe08a', '#ff9d7a', '#fff3d0'][i % 3]); } }); for (const y of [-52, -30]) R(c, 0, y, W, 5, 0, '#5b3140'); for (let x = 0; x < W; x += 48) R(c, x, -56, 6, 60, 0, '#5b3140'); } },
  pools: { sky: ['#5f9fb4', '#b6dcd8', '#f6eedb'], sun: [.24, .2, 30, '#fffbe8'], soil: ['#55656f', '#2f3b44'], edge: '#8fa89c', water: ['#3fb0ad', '#155a6c'], dot: ['#e2793f', '#8c5fb0', '#7fb59a'], rocky: 1,
    far(c, W) { for (let i = 0; i < 4; i++) rep3(W, i * W / 4 + rnd(i) * 110, x => cloud(c, x, -340 - rnd(i + 9) * 160, 1, 'rgba(255,255,255,.65)')); sea(c, W, -104, '#6fbcc4', '#3f9ea5'); rep3(W, 210, x => P(c, '#6f8e95', x - 70, -88, x - 54, -190, x - 20, -222, x + 40, -214, x + 76, -170, x + 84, -88, x + 40, -88, x + 34, -140, x + 8, -158, x - 16, -138, x - 20, -88)); rep3(W, 600, x => P(c, '#86a4a8', x - 40, -92, x - 26, -178, x - 4, -206, x + 20, -170, x + 36, -92)); rep3(W, 700, x => P(c, '#7898a0', x - 20, -92, x - 10, -140, x + 8, -150, x + 24, -92)); },
    mid(c, W) { hills(c, W, -40, 16, '#6f9291', 2, 1); hills(c, W, -20, 10, '#5a7c7c', 3, 2); for (let i = 0; i < 6; i++) rep3(W, 60 + i * 150, x => { E(c, x, -14, 34, 6, '#a9e3df'); E(c, x - 8, -15, 14, 2, '#e8fbf8'); }); for (let i = 0; i < 4; i++) rep3(W, 130 + i * 230, x => { for (let k = 0; k < 5; k++) S_(c, 4, ['#4d8f62', '#6aa85f'][k % 2], c => { c.moveTo(x + k * 7, -16); c.quadraticCurveTo(x + k * 7 + 9, -34, x + k * 8 - 4, -52 - k % 3 * 9); }); }); } },
  flowers: { sky: ['#5bb7ea', '#b9e6f5', '#fdf6dd'], sun: [.8, .16, 34, '#fff3b0'], soil: ['#6da544', '#3f6f34'], edge: '#93c957', water: ['#6fc3dc', '#2f7fa0'], dot: ['#8b5a34', '#7bb84e', '#8b5a34'], flowers: 1,
    far(c, W) { for (let i = 0; i < 4; i++) rep3(W, i * W / 4 + rnd(i + 4) * 90, x => cloud(c, x, -360 - rnd(i) * 150, .95, '#fff')); sea(c, W, -150, '#5fb3d4', '#8fd0e0', 12); hills(c, W, -150, 12, '#9cc48c', 1);['#fff2c2', '#ffd23f', '#ff9c3a', '#ff6b4a', '#f0487f', '#c23b8a', '#ff86ab', '#fff', '#ffd23f'].forEach((f, i) => { const y = -140 + i * i * 1.15 + i * 3.4; hills(c, W, y, 12 - i * .7, f, 1, i * .05); hills(c, W, y + 5 + i * .9, 12 - i * .7, '#6fae5b', 1, i * .05); }); },
    mid(c, W) { rep3(W, 440, x => { P(c, '#f6f1e6', x - 17, -20, x - 11, -118, x + 11, -118, x + 17, -20); P(c, '#b8542f', x - 15, -117, x, -136, x + 15, -117); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .5; line(c, 9, '#fffdf5', x + Math.cos(a) * 10, -116 + sin(a) * 10, x + Math.cos(a) * 50, -116 + sin(a) * 50); line(c, 2, '#8a6a4a', x, -116, x + Math.cos(a) * 54, -116 + sin(a) * 54); } E(c, x, -116, 5, 5, '#8a6a4a'); }); ['#f0487f', '#ffd23f', '#ff7f50'].forEach((f, r) => { hills(c, W, -30 + r * 12, 5, '#5a9a4a', 2, r); for (let i = 0; i < W / 15; i++) { const x = i * 15 + rnd(i + r * 50) * 6; bloom(c, x, -38 + r * 12 + sin(x / W * TAU * 2 + r) * 5 + sin(x / W * TAU * 5 + r * 2) * 1.8 - rnd(i) * 4, 6 + r, f); } }); } },
  snow: { sky: ['#26345f', '#5f78a8', '#f0c4b0'], sun: [.22, .17, 24, '#fdf8e8'], soil: ['#e3ecf7', '#a9c1dc'], edge: '#ffffff', water: ['#7fb6d9', '#2c5c8c'], dot: ['#c5d6e8', '#b6cbe1', '#d3e0ee'], snow: 1,
    far(c, W) { for (let i = 0; i < 26; i++) E(c, rnd(i) * W, -300 - rnd(i + 40) * 330, 1.5, 1.5, 'rgba(255,255,255,.85)'); hills(c, W, -118, 14, '#7a8fb8', 1); hills(c, W, -94, 10, '#a9bbd6', 2, 1); for (let i = 0; i < 12; i++) rep3(W, i * W / 12 + rnd(i) * 40, x => { const s = .7 + rnd(i + 8) * .5; for (const k of [0, 1, 2]) P(c, k ? '#3f5b6d' : '#37505f', x - (26 - k * 6) * s, -88 - k * 24 * s, x, -136 * s - k * 22 * s + (s - 1) * 60, x + (26 - k * 6) * s, -88 - k * 24 * s); }); },
    mid(c, W) { rep3(W, 660, x => { R(c, x - 95, -170, 190, 170, 0, '#75505a'); for (let i = 0; i < 8; i++) line(c, 1.5, '#664450', x - 95, -160 + i * 18, x + 95, -160 + i * 18); P(c, '#4b3946', x - 112, -164, x, -238, x + 112, -164); P(c, '#fff', x - 114, -166, x, -242, x + 114, -166, x + 104, -172, x, -230, x - 104, -172); for (const k of [-60, 34]) { R(c, x + k - 4, -134, 38, 44, 3, '#fff'); R(c, x + k, -130, 30, 36, 2, '#ffd98a'); line(c, 2, '#fff', x + k + 15, -130, x + k + 15, -94); } R(c, x - 16, -72, 32, 72, 2, '#a8352c'); });
      rep3(W, 300, x => { line(c, 11, '#4c3a3c', x, 0, x + 4, -110); for (const [a, b] of [[-40, -170], [44, -176], [8, -196], [-24, -140], [34, -138]]) S_(c, 5, '#4c3a3c', c => { c.moveTo(x + 3, -84); c.quadraticCurveTo(x + a * .3, -130, x + a, b); }); }); for (let x = 0; x < W; x += 24) { R(c, x + 1, -58, 22, 62, [6, 6, 0, 0], '#7d5f4e'); R(c, x + 1, -61, 22, 8, 4, '#fff'); } R(c, 0, -28, W, 5, 0, '#6a4e3f'); for (let i = 0; i < W / 24; i++) { const x = i * 24 + 12; S_(c, 1.3, '#2f4a3a', c => { c.moveTo(x - 12, -50); c.quadraticCurveTo(x, -40, x + 12, -50); }); E(c, x, -42, 3.4, 4.2, ['#ff6b5e', '#ffd35c', '#7fe0a4', '#7fc4ff'][i % 4]); } } },
  farm: { sky: ['#4fa3d8', '#bfe3ee', '#fdeac0'], sun: [.7, .22, 40, '#ffeeb0'], soil: ['#8a5a34', '#5b3820'], edge: '#7fae45', water: ['#8a6a48', '#4a3220'], dot: ['#a97a4c', '#6b4427', '#a97a4c'],
    far(c, W) { for (let i = 0; i < 4; i++) rep3(W, i * W / 4 + rnd(i + 1) * 80, x => cloud(c, x, -350 - rnd(i + 6) * 160, 1.05, 'rgba(255,255,255,.92)')); hills(c, W, -108, 7, '#a9c777', 1); rep3(W, 150, x => { for (let k = 0; k < 5; k++) E(c, x + k * 20, -112, 15, 15 + k % 2 * 4, '#5f8f4a'); }); hills(c, W, -88, 6, '#e2c765', 2, 1); hills(c, W, -68, 5, '#8fb558', 2, 3); },
    mid(c, W) { rep3(W, 260, x => { R(c, x + 88, -190, 46, 194, 0, '#c9d2d8'); E(c, x + 111, -190, 23, 20, '#9fb0ba'); for (let i = 0; i < 6; i++) line(c, 1.5, '#a9b6be', x + 88, -170 + i * 28, x + 134, -170 + i * 28); P(c, '#a8352c', x - 78, 4, x - 78, -96, x - 52, -140, x, -164, x + 52, -140, x + 78, -96, x + 78, 4); S_(c, 7, '#6b4a45', c => { c.moveTo(x - 84, -94); c.lineTo(x - 54, -143); c.lineTo(x, -168); c.lineTo(x + 54, -143); c.lineTo(x + 84, -94); }); R(c, x - 30, -66, 60, 70, 0, '#fff4e2'); R(c, x - 26, -62, 52, 66, 0, '#8d2a22'); line(c, 4, '#fff4e2', x - 26, -62, x + 26, 0); line(c, 4, '#fff4e2', x + 26, -62, x - 26, 0); R(c, x - 13, -122, 26, 24, 3, '#fff4e2'); R(c, x - 9, -118, 18, 16, 2, '#4a2320'); });
      for (let i = 0; i < 36; i++) { const x = W * .5 + 14 + i * 12, k = rnd(i) * 10; line(c, 3.6, '#5f8f3a', x, 4, x, -54 - k); S_(c, 3, '#7fae45', c => { c.moveTo(x, -20); c.quadraticCurveTo(x + 10, -38, x + 15, -28); c.moveTo(x, -34); c.quadraticCurveTo(x - 10, -50, x - 15, -38); }); E(c, x, -58 - k, 2.4, 6, '#e6b84a'); } for (let x = 0; x < W * .5; x += 60) R(c, x, -34, 5, 38, 1, '#fffaf0'); for (const y of [-29, -16]) R(c, 0, y, W * .5, 4, 0, '#fffaf0'); } }
};
// Backdrops are painted once onto off-screen tiles, so each frame only slides pictures around.
const TW = 960;
function scenery(name, vw, vh, gy, k) {
  const th = TH[name], mk = (w, hh) => { const cv = document.createElement('canvas'); cv.width = Math.ceil(w * k); cv.height = Math.ceil(hh * k); const c = cv.getContext('2d'); c.scale(cv.width / w, k); return [cv, c]; };
  const [sky, c] = mk(vw, vh), g = c.createLinearGradient(0, 0, 0, gy); th.sky.forEach((s, i) => g.addColorStop(i / 2 * .92, s)); c.fillStyle = g; c.fillRect(0, 0, vw, vh);
  const [sx, sy, r, f] = th.sun, Y = name === 'pier' ? gy - 105 : sy * gy + 50; for (const m of [3, 2.1, 1.45]) { c.globalAlpha = .16; E(c, sx * vw, Y, r * m, r * m, f); } c.globalAlpha = 1; E(c, sx * vw, Y, r, r, f);
  const H = Math.min(gy, 640) + 60, tile = fn => { const [cv, c] = mk(TW, H); c.translate(0, H - 60); fn(c, TW); return cv; };
  return { sky, far: tile(th.far), mid: tile(th.mid), H };
}
function paint(c, S, V, A) { // V: view {vw, vh, gy, k, sc, camX, dogX, dogY}; A: animation {ph, sq, wear, parts, t, still}
  const { L } = S, th = TH[L.theme], { vw, vh, gy, k, sc } = V, cam = V.camX, t = A.t;
  c.setTransform(k, 0, 0, k, 0, 0); c.drawImage(sc.sky, 0, 0, vw, vh);
  for (const [im, f] of [[sc.far, .12], [sc.mid, .42]]) for (let x = -((cam * f) % TW + TW) % TW; x < vw; x += TW) c.drawImage(im, Math.round(x * k) / k, gy - sc.H + 60, TW + .5, sc.H);
  c.translate(-cam, gy);
  const x0 = cam - 40, x1 = cam + vw + 40;
  if (!V.wg) { V.wg = c.createLinearGradient(0, 30, 0, vh - gy); th.water.forEach((s, i) => V.wg.addColorStop(i, s)); V.sg = c.createLinearGradient(0, 0, 0, Math.min(260, vh - gy)); th.soil.forEach((s, i) => V.sg.addColorStop(i, s)); }
  c.fillStyle = V.wg; c.beginPath(); c.moveTo(x0, vh); for (let x = Math.floor(x0 / 14) * 14; x <= x1 + 14; x += 14) c.lineTo(x, 30 + sin(x / 26 + t * 2.4) * 3); c.lineTo(x1 + 14, vh); c.fill(); // water shows in every gap
  if (th.deck) for (let i = 0; i < 16; i++) { const X = cam + ((rnd(i) * vw * 2 - cam * .9) % vw + vw) % vw, Y = 48 + rnd(i + 30) * 170; line(c, 2, 'rgba(255,225,190,.35)', X, Y, X + 24 + rnd(i + 4) * 30, Y); }
  for (const s of L.g) {
    const a = s[0][0], b = s[s.length - 1][0]; if (b < x0 || a > x1) continue; const lo = Math.max(a, x0), hi = Math.min(b, x1);
    if (th.deck) { for (let x = Math.ceil(lo / 120) * 120 + 20; x < hi - 8; x += 120) { R(c, x - 7, 18, 14, 340, 0, '#4a2a1d'); R(c, x - 7, 18, 4, 340, 0, '#6b3f2a'); } line(c, 6, '#3d2218', lo + 3, 34, hi - 3, 34); R(c, a, 0, b - a, 22, 3, '#7a4a2e'); R(c, a, 0, b - a, 8, 3, '#d9a273'); for (let x = Math.ceil(lo / 30) * 30; x < hi; x += 30) R(c, x, 0, 1.8, 20, 0, '#5a3421'); continue; }
    const pts = [[lo + (lo === a ? 6 : 0), groundAt(L, lo)], ...s.filter(p => p[0] > lo && p[0] < hi), [hi - (hi === b ? 6 : 0), groundAt(L, hi)]];
    c.fillStyle = V.sg; c.beginPath(); c.moveTo(pts[0][0], vh); for (const p of pts) c.lineTo(p[0], p[1] + 2); c.lineTo(pts[pts.length - 1][0], vh); c.fill();
    for (let i = Math.ceil((lo + 14) / 34); i * 34 < hi - 14; i++) { const x = i * 34, q = rnd(i), y = groundAt(L, x) + 28 + q * 190, f = th.dot[i % 3]; if (th.rocky) E(c, x, y, 9 + q * 8, 5 + q * 4, i % 4 ? 'rgba(20,30,36,.28)' : f); else E(c, x, y, 3 + q * 4, 2 + q * 2.4, f); }
    S_(c, th.snow ? 15 : 11, th.edge, c => pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1] + 5)));
    if (th.flowers) for (let i = Math.ceil((lo + 8) / 21); i * 21 < hi - 8; i++) bloom(c, i * 21, groundAt(L, i * 21) + 14 + rnd(i) * 8, 6, ['#f0487f', '#ffd23f', '#ff7f50', '#fff', '#c23b8a'][Math.floor(Math.abs(i) / 10) % 5]);
  }
  const vis = (x, w = 100) => x > x0 - w && x < x1 + w;
  for (const z of L.zones) if (z.x1 > x0 && z.x0 < x1) for (const s of L.g) { const ice = z.kind === 'ice', a = Math.max(z.x0, s[0][0] + 6), b = Math.min(z.x1, s[s.length - 1][0] - 6); if (b <= a) continue; R(c, a, -2, b - a, ice ? 13 : 15, 6, ice ? '#8ccaec' : '#4d2f1b'); if (ice) for (let x = a + 14; x < b - 30; x += 58) line(c, 2, '#fff', x, 3, x + 22, 3); else for (let x = a + 12; x < b - 12; x += 26) E(c, x, 3 + rnd(x) * 4, 7, 2.4, '#7b5231'); }
  for (const s of L.signs) if (vis(s.x)) { c.font = '650 14px Body, sans-serif'; const rows = ['']; for (const w of s.t.split(' ')) { const n = (rows[rows.length - 1] + ' ' + w).trim(); if (c.measureText(n).width > 132 && rows[rows.length - 1]) rows.push(w); else rows[rows.length - 1] = n; } const W = Math.max(...rows.map(r => c.measureText(r).width)) + 22, H = rows.length * 18 + 14, y = s.y - 128 - H; line(c, 6, '#7c4a2c', s.x, s.y + 4, s.x, y + 10); R(c, s.x - W / 2 - 2, y - 2, W + 4, H + 4, 9, '#7c4a2c'); R(c, s.x - W / 2, y, W, H, 8, '#fff6e2'); c.fillStyle = '#3b2415'; c.textAlign = 'center'; rows.forEach((r, i) => c.fillText(r, s.x, y + 20 + i * 18)); c.textAlign = 'start'; }
  L.flags.forEach((x, i) => { if (!vis(x)) return; const y = groundAt(L, x), up = S.flags > i, w = sin(t * 6) * 4, Y = y - (up ? 80 : 46); line(c, 5, '#fffaf0', x, y + 4, x, y - 84); E(c, x, y - 86, 5, 5, '#ffd35c'); c.fillStyle = up ? '#2fa36b' : '#8f897d'; c.beginPath(); c.moveTo(x + 2, Y); c.quadraticCurveTo(x + 22, Y - 6 + w, x + 42, Y + 3); c.lineTo(x + 42, Y + 27); c.quadraticCurveTo(x + 22, Y + 18 + w, x + 2, Y + 24); c.fill(); E(c, x + 21, Y + 14, 4.6, 3.8, '#fff'); for (const [a, b] of [[14, 9], [19, 6], [25, 7], [29, 11]]) E(c, x + a, Y + b, 1.9, 2.3, '#fff'); });
  if (vis(L.end, 400)) { const x = L.end + 60, y = groundAt(L, x) ?? 0; for (const s of [-1, 1]) { R(c, x + s * 74 - 5, y - 158, 10, 162, 3, '#fffaf0'); for (let i = 0; i < 5; i++) R(c, x + s * 74 - 5, y - 150 + i * 32, 10, 15, 0, '#ee5d4c'); } R(c, x - 94, y - 190, 188, 42, 12, '#7c4a2c'); R(c, x - 90, y - 186, 180, 34, 9, '#ffcf6b'); c.fillStyle = '#4a2a14'; c.font = '750 20px Display, sans-serif'; c.textAlign = 'center'; c.fillText('Good boy, Tarzan', x, y - 162); c.textAlign = 'start'; P(c, '#0d6b70', x + 120, y + 2, x + 170, y + 2, x + 162, y - 18, x + 128, y - 18); E(c, x + 145, y - 18, 17, 6, '#a5642e'); for (const k of [-9, 0, 9]) E(c, x + 145 + k, y - 21, 5, 4, '#c98544'); }
  for (const p of L.plats) { const [px, py] = platPos(p, S); if (!vis(px, 260)) continue; c.save(); c.translate(px, py); PLAT[p.kind](c, p.w, Math.max(20, (groundAt(L, p.x) ?? 0) - p.y + 4), t); c.restore(); }
  for (const s of L.springs) if (vis(s.x)) { c.save(); c.translate(s.x, s.y); SPR[s.kind](c, t, A.spr === s ? Math.max(0, 1 - (t - A.sprT) * 3) : 0); c.restore(); }
  for (const o of L.obs) { if (!vis(o.x, 340)) continue; const [ox, oy] = obPos(o, S); o.px = ox; const g = o.up || o.hop ? groundAt(L, ox) : null; if (g != null) E(c, ox, g + 3, o.w * .4, 3, 'rgba(0,0,0,.16)'); c.save(); c.translate(ox, oy + (o.up ? 0 : 2)); if (o.top) ART[o.kind](c); else ART[o.kind](c, t + o.ph, o); c.restore(); }
  L.picks.forEach((p, i) => { if (!vis(p.x, 0) || S.got.has(i)) return; const y = p.y + sin(t * 3 + p.x / 40) * 3; if (p.k === 'treat') bone(c, p.x, y); else if (p.k === 'tennis') { E(c, p.x, y, 20 + sin(t * 5) * 2, 20 + sin(t * 5) * 2, 'rgba(255,255,220,.35)'); tennisBall(c, p.x, y); } else heartAt(c, p.x, y, 1.05 + sin(t * 5) * .08); });
  const X = V.dogX, Y = V.dogY, g = groundAt(L, X); if (g != null && Y <= g + 2) { const s = Math.max(.35, 1 + (Y - g) / 260); E(c, X, g + 3, 25 * s, 4 * s, 'rgba(0,0,0,.2)'); }
  if (!(S.inv > 0 && S.status === 'run' && Math.floor(t * 9) % 2)) { c.save(); c.translate(X, Y + 2); c.rotate(S.on ? 0 : Math.max(-.32, Math.min(.36, S.vy / 1700))); c.scale(1 + A.sq * .9, 1 - A.sq); drawDog(c, { ph: A.ph, air: !S.on && !A.still, vy: S.on ? 0 : S.vy, t, wear: A.wear, blink: t % 3.4 < .12, happy: S.status === 'win', still: A.still }); c.restore(); }
  if (S.wait > 0) { E(c, X, Y - 22, 42, 42, 'rgba(255,255,255,.28)'); S_(c, 2, 'rgba(255,255,255,.9)', c => c.arc(X, Y - 22, 42, 0, TAU)); }
  for (const p of A.parts) { c.globalAlpha = Math.min(1, p.l / p.m * 1.6); if (p.txt) { c.fillStyle = '#fff'; c.strokeStyle = 'rgba(40,20,10,.75)'; c.lineWidth = 3.5; c.lineJoin = 'round'; c.font = '750 15px Display, sans-serif'; c.strokeText(p.txt, p.x - 9, p.y); c.fillText(p.txt, p.x - 9, p.y); } else if (p.sq) { c.save(); c.translate(p.x, p.y); c.rotate(p.l * p.sq); R(c, -p.r, -p.r * .5, p.r * 2, p.r, 1, p.f); c.restore(); } else E(c, p.x, p.y, p.r, p.r, p.f); } c.globalAlpha = 1;
  if (th.snow) { c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); for (let i = 0; i < 42; i++) { const q = rnd(i), X = cam + ((rnd(i + 60) * vw * 3 + sin(t + i) * 14 - cam * (.3 + q * .5)) % vw + vw) % vw, Y = -gy + ((rnd(i + 90) * vh + t * (38 + q * 50)) % vh); c.moveTo(X + 3, Y); c.arc(X, Y, 1.4 + q * 2, 0, TAU); } c.fill(); }
}
/* ---------- 3. Game screens ---------- */
const WEAR = [['bandana', 'Bandana', 1], ['sunglasses', 'Sunglasses', 2], ['surfboard', 'Surfboard', 4], ['scarf', 'Tiny scarf', 5]]; // the number is the level that unlocks it
const CSS = `.tz-top{display:grid;grid-template-columns:120px minmax(0,1fr);gap:14px;align-items:center}.tz-dog{width:132px;height:120px;display:block;max-width:100%;object-fit:contain}
.tz-lv{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}@media(min-width:700px){.tz-lv{grid-template-columns:repeat(4,minmax(0,1fr))}}
.tz-l{border:1px solid var(--line);background:var(--card2);color:var(--ink);border-radius:18px;padding:0 0 11px;overflow:hidden;font:inherit;text-align:start;cursor:pointer;display:flex;flex-direction:column;gap:2px}
.tz-l canvas{width:100%;aspect-ratio:16/10;display:block;margin-bottom:8px}.tz-l b,.tz-l small{padding:0 12px;line-height:1.3}.tz-l b{font-weight:650;font-size:15.5px}.tz-l small{color:var(--mut);font-size:14px}
.tz-l[disabled]{cursor:default}.tz-l[disabled] canvas{filter:grayscale(.85) brightness(.75)}.tz-l:active:not([disabled]){transform:scale(.98)}
.tz-st{color:var(--mut);letter-spacing:2px;font-size:17px;padding:0 12px;line-height:1.35}.tz-st i,.tz-big i{font-style:normal;color:var(--warn);color:color-mix(in srgb,var(--acc2) 62%,var(--warn))}
.tz-g{position:fixed;inset:0;z-index:60;background:#10252c;overflow:hidden;touch-action:none;overscroll-behavior:contain;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;color:#fff}
.tz-g>canvas{position:absolute;inset:0;width:100%;height:100%;display:block;outline:0;touch-action:none}
.tz-h{position:absolute;left:0;right:0;top:0;padding:calc(10px + env(safe-area-inset-top)) 12px 0;display:flex;gap:8px;align-items:center;pointer-events:none;z-index:2}
.tz-p{background:rgba(16,24,34,.68);border-radius:999px;height:44px;padding:0 12px;display:flex;align-items:center;gap:6px;font:700 16px/1 Body,system-ui;white-space:nowrap}
.tz-p svg{width:20px;height:20px;flex:none}.tz-h button{pointer-events:auto;border:0;color:#fff;width:46px;height:46px;padding:0;justify-content:center;cursor:pointer;flex:none}.tz-h button svg{width:22px;height:22px}
.tz-bar{position:absolute;left:14px;right:14px;top:calc(64px + env(safe-area-inset-top));height:8px;border-radius:9px;background:rgba(16,24,34,.45);pointer-events:none}.tz-bar i{display:block;height:100%;width:0;border-radius:9px;background:#ffcf6b}.tz-bar u{position:absolute;top:-3px;width:4px;height:14px;border-radius:3px;background:#fff}
.tz-ov{position:absolute;inset:0;display:grid;place-items:center;padding:calc(84px + env(safe-area-inset-top)) 18px calc(20px + env(safe-area-inset-bottom));overflow:auto;touch-action:pan-y}
.tz-ov.tap{place-items:start center;cursor:pointer;touch-action:none}
.tz-box{width:min(360px,100%);background:var(--solid);color:var(--ink);border-radius:28px;padding:22px 20px;display:flex;flex-direction:column;gap:12px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.35);animation:tzin .28s cubic-bezier(.2,.9,.3,1.25)}
.tz-box .btn{width:100%}.tz-big{font-size:46px;line-height:1;letter-spacing:6px;color:var(--mut)}.tz-big i{display:inline-block;animation:tzpop .45s backwards cubic-bezier(.2,.9,.3,1.6)}.tz-big i:nth-child(2){animation-delay:.18s}.tz-big i:nth-child(3){animation-delay:.36s}
.tz-chk{display:flex;flex-direction:column;gap:4px;text-align:start}.tz-chk span{display:flex;justify-content:space-between;gap:10px}
@keyframes tzin{from{transform:translateY(26px) scale(.94);opacity:0}}@keyframes tzpop{from{transform:scale(0) rotate(-50deg)}}
.tz-num{font:700 46px/1 Display,system-ui}
@media(prefers-reduced-motion:reduce){.tz-box,.tz-big i{animation:none}}`;
const addCss = () => { if (!document.getElementById('tz-css')) { const s = document.createElement('style'); s.id = 'tz-css'; s.textContent = CSS; document.head.append(s); } };
const speaker = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z${p}"/></svg>`;
const IC = { pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>', on: speaker('M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11'), off: speaker('M17 9.5l5 5M22 9.5l-5 5'), bone: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="#ffdf9e"><path d="M7.5 13.5l6-6 3 3-6 6z"/><circle cx="14.500" cy="6.500" r="3"/><circle cx="17.500" cy="9.500" r="3"/><circle cx="6.500" cy="14.500" r="3"/><circle cx="9.500" cy="17.500" r="3"/></g></svg>', ball: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#d6ee3f"/><path d="M6 5.500c3.500 3 3.500 10 0 13M18 5.500c-3.500 3-3.500 10 0 13" stroke="#fff" stroke-width="2" fill="none"/></svg>' };
const load = J => { const s = J.get('tarzan', {}); return { best: s.best || {}, wear: s.wear || [], snd: !!s.snd }; };
const quiet = (J, f) => (J.quiet || (g => g()))(f); // saves that happen by themselves don't count for the Undo button
const save = (J, o) => quiet(J, () => J.set('tarzan', { ...load(J), ...o })); // stars, outfits and sound share one save, so none of it is undone
const total = s => Object.values(s.best).reduce((a, b) => a + b.stars, 0);
const starRow = (J, n, cls = 'tz-st') => J.h('span', { class: cls, role: 'img', 'aria-label': `${n} of 3 stars` }, [1, 2, 3].map(i => i <= n ? J.h('i', {}, '★') : '☆'));
const portrait = (cv, wear) => { const k = Math.min(2, devicePixelRatio || 1); cv.width = 132 * k; cv.height = 120 * k; const c = cv.getContext('2d'); c.scale(k, k); c.translate(68, 106); c.scale(1.56, 1.56); E(c, 0, 1, 27, 3.5, 'rgba(0,0,0,.18)'); drawDog(c, { wear, still: true, happy: true, t: .1 }); };

const NOTE = { jump: [420, 620, .1], jump2: [560, 860, .11], treat: [880, 1180, .07], tennis: [660, 1320, .16], heart: [520, 1040, .22], hit: [240, 120, .2], splash: [300, 90, .28], spring: [300, 900, .2], flag: [660, 990, .2] };
function audio() {
  let ac; const quiet = p => p?.catch?.(() => { });
  return { on() { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); quiet(ac.resume()); } catch { } }, off() { quiet(ac?.suspend()); }, stop() { quiet(ac?.close()); ac = null; },
    play(k) { if (!ac) return; const seq = k === 'win' ? [[523, 523, .12, 0], [659, 659, .12, .12], [784, 784, .12, .24], [1047, 1047, .3, .36]] : NOTE[k] ? [[...NOTE[k], 0]] : []; for (const [a, b, d, at] of seq) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.11, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .03); } } };
}

function openGame(J, first, done) {
  const { h } = J; let idx = first, S, V, A, mode = 'ready', raf = 0, last = 0, acc = 0, press = false, hold = false, hudKey = '', panel = null, winT = 0, calm = 0, closed = false, result;
  const snd = audio(), calmer = matchMedia('(prefers-reduced-motion: reduce)').matches; let sound = load(J).snd;
  const cv = h('canvas', { tabindex: '-1', role: 'img', 'aria-label': 'Game. Tap, or press space, to jump.' }), c = cv.getContext('2d', { alpha: false });
  const hearts = h('div', { class: 'tz-p', role: 'img' }), tr = h('span'), ba = h('span'), fill = h('i'), bar = h('div', { class: 'tz-bar', 'aria-hidden': 'true' }, fill);
  const sbDraw = () => { sb.innerHTML = sound ? IC.on : IC.off; sb.setAttribute('aria-label', sound ? 'Sound is on. Turn it off' : 'Sound is off. Turn it on'); };
  const sb = h('button', { class: 'tz-p', onclick: () => { sound = !sound; save(J, { snd: sound }); if (sound) { snd.on(); setTimeout(() => snd.play('flag'), 60); } else snd.off(); sbDraw(); } }), pb = h('button', { class: 'tz-p', 'aria-label': 'Pause', html: IC.pause, onclick: () => pause() }); sbDraw();
  const root = h('div', { class: 'tz-g', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Tarzan’s Adventure' }, cv, h('div', { class: 'tz-h' }, hearts, h('div', { class: 'tz-p' }, h('span', { html: IC.bone, style: 'display:grid' }), tr, h('span', { html: IC.ball, style: 'display:grid;margin-inline-start:4px' }), ba), h('span', { style: 'flex:1' }), sb, pb), bar);
  function show(node, tap) { panel?.remove(); panel = node && h('div', { class: 'tz-ov' + (tap ? ' tap' : '') }, node); if (!panel) return cv.focus({ preventScroll: true }); root.append(panel); if (tap) { panel.addEventListener('click', begin); cv.focus({ preventScroll: true }); } else panel.querySelector('.btn')?.focus({ preventScroll: true }); }
  const box = (...k) => h('div', { class: 'tz-box' }, ...k), btn = (t, f, pri) => h('button', { class: 'btn' + (pri ? ' pri' : ''), onclick: f }, t);
  function size() {
    const W = root.clientWidth, H = root.clientHeight; if (!W || !H) return; const s = Math.min(W / 420, H / 440), dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const vw = W / s, vh = H / s, gy = Math.round(vh * (vh > vw ? .7 : .8)), k = cv.width / vw; V = { vw, vh, gy, k, sc: scenery(S.L.theme, vw, vh, gy, k), camX: S.x - vw * .24, dogX: S.x, dogY: S.y }; paint(c, S, V, A);
  }
  function level(i) {
    idx = i; S = newRun(LEVELS[i]); A = { ph: 0, sq: 0, sv: 0, t: 0, parts: [], wear: load(J).wear, still: true }; mode = 'ready'; press = hold = false; winT = 0; hudKey = ''; size(); hudDraw();
    bar.querySelectorAll('u').forEach(x => x.remove()); for (const f of S.L.flags) bar.append(h('u', { style: `left:${f / S.L.end * 100}%` }));
    show(box(h('p', { class: 'muted' }, `Level ${i + 1} of ${LEVELS.length}`), h('h2', {}, S.L.name), h('p', {}, i ? S.L.sub + '.' : 'Tarzan runs by himself. You tell him when to jump.'), h('p', { class: 'muted small' }, 'Tap to jump. Tap again in the air. Hold to go higher.'), h('button', { class: 'btn pri' }, 'Start')), true);
  }
  function begin() { if (mode !== 'ready') return; mode = 'play'; A.still = false; show(null); if (sound) snd.on(); last = acc = 0; press = hold = false; }
  function pause() { if (mode !== 'play') return; mode = 'pause'; hold = false; show(box(h('h2', {}, 'Paused'), h('p', { class: 'muted' }, `${S.L.name}, ${Math.min(99, Math.floor(S.x / S.L.end * 100))}% of the way`), btn('Keep going', resume, true), btn('Start this level over', () => level(idx)), btn('All levels', quit))); }
  function resume() { mode = 'play'; calm = .7; last = acc = 0; press = false; show(null); }
  function hudDraw() { const key = S.hearts + '|' + S.treats + '|' + S.balls; if (key !== hudKey) { hudKey = key; hearts.innerHTML = [1, 2, 3].map(i => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.200C20 15 12 20 12 20z" fill="${i <= S.hearts ? '#ff5a69' : 'rgba(255,255,255,.28)'}"/></svg>`).join(''); hearts.setAttribute('aria-label', S.hearts + ' hearts left'); tr.textContent = S.treats; ba.textContent = S.balls + '/' + S.L.balls; } fill.style.width = Math.min(100, S.x / S.L.end * 100) + '%'; }
  const puff = (n, o) => { if (calmer) n = Math.ceil(n / 3); for (let i = 0; i < n && A.parts.length < 150; i++) { const m = (o.m || .5) * (.6 + Math.random() * .7); A.parts.push({ x: o.x + (Math.random() - .5) * 20, y: o.y + (Math.random() - .5) * 8, vx: (Math.random() - .5) * (o.s || 120) + (o.vx || 0), vy: -Math.random() * (o.u || 90), g: o.g ?? 260, r: (o.r || 4) * (.6 + Math.random() * .8), f: Array.isArray(o.f) ? o.f[i % o.f.length] : o.f, l: m, m, sq: o.sq }); } };
  const say = (x, y, txt, m = .9) => A.parts.push({ x, y, vx: 50, vy: -45, g: 0, l: m, m, txt });
  function events() {
    const th = TH[S.L.theme], x = S.x, y = S.y; for (const e of S.ev) { if (sound) snd.play(e);
      if (e === 'jump') { A.sq = -.2; puff(6, { x: x - 12, y, f: th.edge, vx: -40 }); }
      else if (e === 'jump2') { A.sq = -.24; puff(9, { x, y: y - 4, f: ['#fff', '#ffe9a6'], u: 10, g: 120, s: 170 }); }
      else if (e === 'land') { A.sq = .26; puff(8, { x, y, f: th.edge, u: 50, s: 170 }); }
      else if (e === 'spring') { A.sq = -.34; A.spr = S.lastS; A.sprT = A.t; puff(12, { x, y, f: ['#fff', '#ffd35c'], s: 220 }); }
      else if (e === 'treat') puff(5, { x: S.at.x, y: S.at.y, f: ['#ffdf9e', '#fff'], g: 40, r: 3 });
      else if (e === 'tennis' || e === 'heart') { puff(16, { x: S.at.x, y: S.at.y, f: e === 'heart' ? ['#ff8a95', '#fff'] : ['#d6ee3f', '#fff'], g: 60, s: 240, u: 160 }); say(S.at.x, S.at.y - 16, e === 'heart' ? 'Heart' : '+50'); }
      else if (e === 'hit') { A.sq = .3; puff(12, { x, y: y - 24, f: ['#ffd35c', '#fff', '#ff8a5c'], s: 260, u: 200 }); navigator.vibrate?.(35); }
      else if (e === 'splash') puff(18, { x: V.dogX, y: 34, f: ['#e9fbff', th.water[0]], u: 330, s: 160, g: 700, r: 5, m: .8 });
      else if (e === 'flag') { puff(18, { x: S.cp + 20, y: y - 70, f: ['#7fe0a4', '#fff', '#ffd35c'], s: 220, sq: 9 }); say(S.cp, y - 110, 'Saved here', 1.2); }
      else if (e === 'win') { mode = 'win'; hold = false; finish(); }
      else if (e === 'out') { mode = 'out'; hold = false; setTimeout(() => { if (mode === 'out' && !closed) show(box(...[h('h2', {}, 'Tarzan needs a breather'), h('p', { class: 'muted' }, S.cp ? 'Your flag is saved, so you don’t have to start over.' : 'He’s ready when you are.'), btn(S.cp ? 'Keep going from the flag' : 'Try again', () => { if (!S.cp) return level(idx); carryOn(S); A.parts = []; resume(); }, true), S.cp && btn('Start this level over', () => level(idx)), btn('All levels', quit)].filter(Boolean))); }, 750); }
    } S.ev.length = 0;
  }
  function finish() { const st = load(J), b = st.best[idx], sc = score(S), n = stars(S), fresh = b ? null : WEAR.find(w => w[2] === idx + 1); result = { sc, n, nb: !b || sc > b.score, fresh }; st.best[idx] = { score: Math.max(sc, b?.score || 0), stars: Math.max(n, b?.stars || 0) }; if (fresh) st.wear = [...st.wear.filter(w => fresh[0] !== 'scarf' || w !== 'bandana'), fresh[0]]; save(J, { best: st.best, wear: st.wear }); }
  function winPanel() {
    const r = result, need = Math.ceil(S.L.treats * .7), row = (ok, t, v) => h('span', {}, h('span', { style: 'justify-content:flex-start' }, h('b', { style: `color:var(--${ok ? 'ok' : 'mut'})` }, ok ? '✓' : '○'), t), h('b', {}, v)), nx = LEVELS[idx + 1], n = r.fresh?.[1].toLowerCase();
    const p = r.fresh && h('canvas', { class: 'tz-dog', style: 'margin:-6px auto -4px', role: 'img', 'aria-label': 'Tarzan wearing his new ' + n });
    show(box(...[h('h2', {}, !nx ? 'You finished every level' : idx === 3 ? 'California is done. Ohio is next' : 'Level complete'), starRow(J, r.n, 'tz-big'), h('div', { class: 'tz-chk' }, row(true, 'Reach the end', ''), row(S.treats >= need, `Get ${need} treats`, `${S.treats}/${S.L.treats}`), row(S.hearts === 3 && !S.cont, 'Finish with 3 hearts', S.cont ? 'Used the flag' : `${S.hearts}/3`)), h('p', {}, h('b', { style: 'font-size:1.25em' }, r.sc + ' points'), r.nb ? '. New best.' : `. Best: ${load(J).best[idx].score}`), p, p && h('p', { style: 'font-weight:650' }, n === 'sunglasses' ? 'Tarzan got new sunglasses' : `Tarzan got a new ${n}`),
      nx ? btn('Next: ' + nx.name, () => level(idx + 1), true) : btn('All levels', quit, true), btn('Play this one again', () => level(idx)), nx && btn('All levels', quit)].filter(Boolean)));
    if (p) portrait(p, load(J).wear);
  }
  function frame(now) {
    raf = requestAnimationFrame(frame); const dt = last ? Math.min(.1, (now - last) / 1000) : 1 / 60; last = now; if (mode === 'pause') return;
    A.t += dt; let ox = S.x, oy = S.y;
    if (mode === 'play') { if (calm > 0) calm -= dt; else { acc += dt; while (acc >= STEP && S.status === 'run') { ox = S.x; oy = S.y; step(S, press, hold); press = false; acc -= STEP; } if (S.ev.length) events(); } }
    else if (mode === 'win') { // trot to the food bowl
      winT += dt; const stop = S.L.end + 158, g = groundAt(S.L, S.x) ?? 0; if (S.x < stop) { S.x += Math.min(S.v, (stop - S.x) * 3 + 30) * dt; if (stop - S.x < 6) A.still = true; } S.vy += G_DOWN * dt; S.y = Math.min(g, S.y + S.vy * dt); if (S.y >= g) { S.on = true; S.vy = 0; } S.inv = 0;
      if (winT < 3 && Math.random() < dt * 14) puff(5, { x: V.camX + Math.random() * V.vw, y: -Math.min(V.gy, 420), f: ['#ee5d4c', '#ffcf6b', '#2f9fb0', '#fff', '#7fe0a4'], g: 150, u: 10, s: 80, sq: 7, r: 5, m: 2.4 }); if (winT > 1.5 && !panel) winPanel(); ox = S.x; oy = S.y;
    }
    const al = mode === 'play' && S.status === 'run' && calm <= 0 ? Math.min(1, acc / STEP) : 1; V.dogX = ox + (S.x - ox) * al; V.dogY = oy + (S.y - oy) * al;
    if (!A.still) A.ph += dt * (S.on ? S.v / 13 : 3); A.sv += (-A.sq * 420 - A.sv * 19) * dt; A.sq = Math.max(-.4, Math.min(.36, A.sq + A.sv * dt));
    if (mode === 'play' && S.on && S.v > 100 && Math.random() < dt * 9) puff(1, { x: S.x - 22, y: S.y, f: TH[S.L.theme].edge, r: 3.4, u: 36, s: 40 });
    const tx = V.dogX - V.vw * .24; V.camX = mode === 'win' ? V.camX + (S.x - V.vw * .46 - V.camX) * Math.min(1, dt * 3) : Math.abs(tx - V.camX) > 30 ? V.camX + (tx - V.camX) * Math.min(1, dt * 9) : tx;
    for (let i = A.parts.length; i--;) { const p = A.parts[i]; p.l -= dt; if (p.l <= 0) { A.parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    paint(c, S, V, A); hudDraw();
  }
  const jumpKey = e => e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW', up = () => { hold = false; };
  cv.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); if (mode === 'play') press = hold = true; });
  root.addEventListener('contextmenu', e => e.preventDefault()); root.addEventListener('touchmove', e => { if (!panel || panel.classList.contains('tap')) e.preventDefault(); }, { passive: false });
  const kd = e => {
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); return mode === 'play' ? pause() : mode === 'pause' ? resume() : mode === 'ready' ? quit() : undefined; }
    if (e.code === 'Tab' && panel) { const b = [...root.querySelectorAll('button')], i = b.indexOf(document.activeElement); e.preventDefault(); return b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length]?.focus(); }
    if (!jumpKey(e) || (mode !== 'ready' && mode !== 'play') || e.target.closest?.('button')) return; e.preventDefault(); if (e.repeat) return; if (mode === 'ready') begin(); else press = hold = true;
  };
  const ku = e => { if (jumpKey(e)) hold = false; }, vis = () => { if (document.hidden) { pause(); snd.off(); } else if (sound) snd.on(); last = 0; };
  document.addEventListener('keydown', kd); document.addEventListener('keyup', ku); document.addEventListener('visibilitychange', vis); addEventListener('blur', pause); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const ro = new ResizeObserver(() => { if (cv.width !== Math.round(root.clientWidth * Math.min(2, devicePixelRatio || 1)) || cv.height !== Math.round(root.clientHeight * Math.min(2, devicePixelRatio || 1))) size(); }), bf = document.body.style.overflow, behind = [...document.body.children].filter(n => n.id !== 'toast');
  function close() { if (closed) return; closed = true; cancelAnimationFrame(raf); ro.disconnect(); snd.stop(); document.removeEventListener('keydown', kd); document.removeEventListener('keyup', ku); document.removeEventListener('visibilitychange', vis); removeEventListener('blur', pause); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('popstate', close); document.body.style.overflow = bf; for (const n of behind) n.inert = false; root.remove(); done(); }
  function quit() { if (history.state?.tz) history.back(); else close(); } // so the phone's back button leaves the game, not the page
  for (const n of behind) n.inert = true; document.body.style.overflow = 'hidden'; document.body.append(root); history.pushState({ tz: 1 }, ''); addEventListener('popstate', close);
  level(first); ro.observe(root); raf = requestAnimationFrame(frame);
  return { get S() { return S; }, get mode() { return mode; }, press(p, hd) { press ||= p; hold = hd; } };
}
function thumb(cv, i) { const k = 1.24, vw = 355, vh = 222, gy = 180; cv.width = vw * k; cv.height = vh * k; const L = { ...LEVELS[i], obs: [], picks: [], signs: [], springs: [], plats: [], flags: [], zones: [], g: [[[-500, 0], [9000, 0]]] }, x = [80, 200, 420, 960, 1330, 460][i]; paint(cv.getContext('2d'), { ...newRun(LEVELS[i]), L, x }, { vw, vh, gy, k, sc: scenery(L.theme, vw, vh, gy, k), camX: x, dogX: x + 100, dogY: 0 }, { ph: 1, sq: 0, t: .5, parts: [], wear: [], still: true }); }
function gamePage(el, J) {
  const { h } = J, st = load(J), n = total(st), next = LEVELS.findIndex((_, i) => !st.best[i]), go = i => { window.__tz = openGame(J, i, () => { el.replaceChildren(); gamePage(el, J); }); };
  const dog = h('canvas', { class: 'tz-dog', role: 'img', 'aria-label': 'Tarzan, a small tan dog' }), wear = h('div', { class: 'row' });
  const dress = () => { portrait(dog, st.wear); wear.replaceChildren(...WEAR.map(([k, t, need]) => { const open = !!st.best[need - 1], on = st.wear.includes(k); return h('button', { class: 'chip' + (on ? ' on' : ''), 'aria-pressed': String(on), disabled: !open, style: 'min-height:44px' + (open ? '' : ';color:var(--mut);cursor:default'), onclick: () => { st.wear = on ? st.wear.filter(x => x !== k) : [...st.wear.filter(x => !(k === 'scarf' && x === 'bandana') && !(k === 'bandana' && x === 'scarf')), k]; save(J, { wear: st.wear }); dress(); } }, open ? t : `${t}: finish level ${need}`); })); };
  const card = i => { const L = LEVELS[i], b = st.best[i], open = i === 0 || !!st.best[i - 1], cv = h('canvas', { 'aria-hidden': 'true' }); setTimeout(() => thumb(cv, i), 30 * i); return h('button', { class: 'tz-l', disabled: !open, onclick: () => go(i) }, cv, h('b', {}, `${i + 1}. ${L.name}`), h('small', {}, !open ? `Finish level ${i} to open` : b ? `Best ${b.score}` : L.sub), open && starRow(J, b?.stars || 0)); };
  el.append(h('section', { class: 'card' }, h('h2', {}, n ? `${n} of ${LEVELS.length * 3} stars` : 'Tarzan is ready to run'), h('div', { class: 'tz-top' }, dog, h('div', { class: 'stack', style: 'gap:8px' }, h('p', { class: 'muted' }, next < 0 ? 'Every level is done. Go back for the stars you missed.' : n ? `Next up: ${LEVELS[next].name}` : 'Run, jump and grab every treat.'), h('div', {}, h('button', { class: 'btn pri', onclick: () => go(next < 0 ? 0 : next) }, n ? 'Keep playing' : 'Play'))))),
    h('section', { class: 'card' }, h('h2', {}, 'California'), h('div', { class: 'tz-lv' }, [0, 1, 2, 3].map(card)), h('h2', {}, 'Bonus: Tarzan visits Ohio'), h('div', { class: 'tz-lv' }, [4, 5].map(card))),
    h('section', { class: 'card' }, h('h2', {}, 'Tarzan’s closet'), h('p', { class: 'muted' }, 'Finish levels to open these. Tap one to put it on or take it off.'), wear),
    h('section', { class: 'card' }, h('h2', {}, 'How to play'), h('p', {}, 'Tarzan runs by himself. Tap to jump, tap again in the air for a second jump, and hold for a higher one. On a computer, use the space bar or the up arrow.'), h('p', { class: 'muted' }, 'A flag in the middle saves your place. Sound is off until you tap the speaker in the game.')));
  dress();
}

/* ---------- 4. Beach page ---------- */
const STN = '9410230', TIDE_LINK = `https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=${STN}`, TZ = 'America/Los_Angeles';
// NOAA gives Carlsbad wall-clock times, so all the math here is on wall-clock minutes. It stays right even if the phone is in Ohio.
const mins = s => { const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(s); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) / 6e4 : NaN; };
const text = m => new Date(m * 6e4).toISOString().slice(0, 16).replace('T', ' ');
const wall = d => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value])); return mins(`${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`); };
export function heightAt(T, m) { for (let i = 1; i < T.length; i++) if (m >= T[i - 1].m && m <= T[i].m) { const a = T[i - 1], b = T[i]; return (a.v + b.v) / 2 + (a.v - b.v) / 2 * Math.cos(Math.PI * (m - a.m) / (b.m - a.m)); } return null; }
// Best walk: the lowest water in daylight, plus the time around it while the water stays within a foot of that, at most 90 minutes each side.
export function walkWindow(T, up, down, from) {
  const a = Math.ceil(Math.max(up, from) / 5) * 5; let best = null; for (let m = a; m <= down; m += 5) { const v = heightAt(T, m); if (v != null && (!best || v < best.v)) best = { m, v }; } if (!best) return null;
  const ok = m => { const v = heightAt(T, m); return m >= a && m <= down && Math.abs(m - best.m) <= 90 && v != null && v <= best.v + 1; }; let s = best.m, e = best.m; while (ok(s - 5)) s -= 5; while (ok(e + 5)) e += 5; return e - s >= 30 ? { ...best, s, e } : null;
}
export function sunCalc(day) { // standard sunrise formula for Carlsbad, only used until the page's own forecast has loaded
  const n = (Date.parse(day) - Date.UTC(+day.slice(0, 4), 0, 0)) / 864e5, B = TAU * (n - 81) / 365, eq = 9.87 * sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * sin(B), dec = .4093 * sin(B), la = 33.16 * Math.PI / 180, H = Math.acos((sin(-.01454) - sin(la) * sin(dec)) / (Math.cos(la) * Math.cos(dec))) * 720 / Math.PI;
  const off = wall(new Date(day + 'T20:00Z')) - mins(day + ' 20:00'), noon = mins(day + ' 00:00') + 720 + 117.35 * 4 - eq + off; return [Math.round(noon - H), Math.round(noon + H)];
}
function sunFor(J, day) { const d = J.data.weather?.carlsbad?.days?.find(x => x.k === day), [a, b] = d?.up && d?.down ? [mins(`${day} ${d.up}`), mins(`${day} ${d.down}`)] : sunCalc(day); return { up: a, down: b, d }; }
const DOGPARKS = 'https://www.carlsbadca.gov/departments/parks-recreation/parks-community-centers/parks/dog-parks';
const SPOTS = [ // each one confirmed on the linked official page
  ['North Beach, Del Mar', 'Sand between 29th Street and Solana Beach', 'Off leash from the day after Labor Day to June 15. In summer, off leash only from dawn to 8 AM.', 'https://ca-delmar.civicplus.com/206/Dog-Friendly-Beach'],
  ['Cardiff State Beach', 'Cardiff Reef and Seaside', 'Leash of 6 feet or less. Stay south of the lagoon mouth and off the dunes.', 'https://www.parks.ca.gov/dogs'],
  ['Batiquitos Lagoon north shore trail', 'Off Batiquitos Drive, Carlsbad', 'On a leash the whole time.', 'https://carlsbadca.prod.govaccess.org/residents/about-carlsbad/lagoons/batiquitos'],
  ['Alga Norte Dog Park', '6565 Alicante Road, Carlsbad', 'Dogs are allowed in the dog park only, not the rest of the park.', DOGPARKS],
  ['Poinsettia Dog Park', 'Carlsbad', 'All grass. Closed Wednesdays from 8 AM to 1 PM.', DOGPARKS]
];
async function getTides(J, day0) {
  const old = J.get('tz-tides'); if (old?.day === day0 && old.p?.length) return old.p;
  const b = text(mins(day0 + ' 00:00') - 1440).slice(0, 10).replace(/-/g, ''), u = `https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&station=${STN}&begin_date=${b}&range=120&interval=hilo&datum=MLLW&units=english&time_zone=lst_ldt&format=json`;
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 12000);
  try { const r = await fetch(u, { signal: ac.signal, referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('status ' + r.status); const p = ((await r.json()).predictions || []).filter(x => isFinite(mins(x.t)) && isFinite(parseFloat(x.v)) && /^[HL]$/.test(x.type)).map(x => ({ t: x.t, v: +x.v, type: x.type })); if (p.length < 4) throw new Error('no predictions'); quiet(J, () => J.set('tz-tides', { day: day0, p })); return p; }
  catch (e) { if (old?.p?.length && mins(old.p[old.p.length - 1].t) > wall(new Date()) + 2880) return old.p; throw e; } finally { clearTimeout(to); }
}
const visitLine = (J, d) => { const n = Math.round((Date.parse(d) - Date.parse(J.today())) / 864e5); return n > 0 ? [String(n), n === 1 ? 'day until Isaac visits' : 'days until Isaac visits'] : n === 0 ? ['Today', 'Isaac is here'] : null; };
function visitCard(J) {
  const { h } = J, box = h('section', { class: 'card' }), draw = edit => {
    const d = J.get('tz-visit', ''), l = d && visitLine(J, d);
    if (l && !edit) return box.replaceChildren(h('h2', {}, 'Isaac’s visit'), h('div', { class: 'row between' }, h('div', {}, h('div', { class: 'tz-num' }, l[0]), h('p', {}, l[1]), h('p', { class: 'muted small' }, new Date(d + 'T12:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))), h('button', { class: 'btn', onclick: () => draw(true) }, 'Change')));
    const i = h('input', { class: 'inp', type: 'date', min: J.today(), value: l ? d : '' });
    box.replaceChildren(h('h2', {}, 'Days until Isaac visits'), h('p', { class: 'muted' }, d && !l ? 'That date has passed. When is the next visit?' : 'Pick the day he gets there and the countdown starts.'), h('label', { class: 'f' }, 'Visit date', i), h('div', { class: 'row' }, h('button', { class: 'btn pri', onclick: () => { if (!i.value) { J.toast('Pick a date first'); return i.focus(); } if (i.value < J.today()) return J.toast('Pick today or a later day'); J.set('tz-visit', i.value); draw(); } }, l ? 'Save' : 'Start the countdown'), l && h('button', { class: 'btn', onclick: () => { J.set('tz-visit', ''); draw(); } }, 'Clear it') || ''));
  }; draw(); return box;
}
function beachPage(el, J) {
  const { h } = J, now = wall(new Date()), day0 = text(now).slice(0, 10), day1 = text(now + 1440).slice(0, 10), clk = m => J.clock(text(m).slice(11)).replace(' ', '\u00a0'), name = m => { const k = text(m).slice(0, 10); return k === day0 ? 'Today' : k === day1 ? 'Tomorrow' : new Date(k + 'T12:00').toLocaleDateString('en-US', { weekday: 'long' }); };
  const tide = h('div', { class: 'stack', 'aria-live': 'polite' }), s0 = sunFor(J, day0), s1 = sunFor(J, day1), link = (t, cls) => h('a', { class: cls, href: TIDE_LINK, target: '_blank', rel: 'noopener' }, t);
  const show = async () => {
    tide.replaceChildren(h('section', { class: 'card' }, h('p', { class: 'muted' }, 'Getting the tides from NOAA')));
    let raw; try { raw = await getTides(J, day0); } catch {
      return tide.replaceChildren(h('section', { class: 'card' }, h('h2', {}, 'The tides did not load'), h('p', {}, navigator.onLine === false ? 'Your phone is offline. Connect to the internet, then try again.' : 'NOAA, the government tide service, did not answer. Try again in a minute, or look at their page.'), h('div', { class: 'row' }, h('button', { class: 'btn pri', onclick: show }, 'Try again'), link('Open NOAA tides', 'btn'))));
    }
    const T = raw.map(x => ({ ...x, m: mins(x.t) })), next = T.filter(x => x.m >= now && x.m <= now + 2880), a = walkWindow(T, s0.up, s0.down, now), b = walkWindow(T, s1.up, s1.down, 0);
    const best = a && b && b.v < a.v - .7 ? b : a || b, other = best === a ? b : a, ft = v => (Math.abs(v) < .05 ? '0.0' : v.toFixed(1)) + '\u00a0ft', span = w => `${clk(w.s)} to ${clk(w.e)}`;
    tide.replaceChildren(...[best && h('section', { class: 'card hero' }, h('p', {}, 'Best low-tide walk in daylight'), h('h2', {}, `${name(best.m)}, ${span(best)}`), h('p', {}, `The water is lowest around ${clk(best.m)}, at ${ft(best.v)}.`), other && h('p', {}, `${name(other.m)}: ${span(other)}, down to ${ft(other.v)}.`)),
      h('section', { class: 'card' }, h('h2', {}, 'Next tides'), h('ul', { class: 'list' }, next.map(x => h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, x.type === 'L' ? 'Low tide' : 'High tide'), h('small', {}, `${name(x.m)}, ${clk(x.m)}`)), h('b', {}, ft(x.v))))), h('p', { class: 'muted small' }, 'NOAA predictions for La Jolla, down the coast from Carlsbad, so treat times as close, not exact. Big surf pushes the water higher.'), h('div', {}, link('See it at NOAA', 'btn')))].filter(Boolean));
  };
  const wx = (l, s) => h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, l), h('small', {}, `Sunrise ${clk(s.up)}, sunset ${clk(s.down)}`)), s.d ? h('span', { style: 'text-align:end;flex:none' }, h('b', {}, `${s.d.hi}°`), h('small', {}, `${s.d.txt}, ${s.d.rain ?? 0}% rain`)) : null);
  el.append(h('div', { class: 'cols' }, h('div', { class: 'stack' }, tide, h('section', { class: 'card' }, h('h2', {}, 'Sun and weather in Carlsbad'), h('ul', { class: 'list' }, wx('Today', s0), wx('Tomorrow', s1)), !s0.d && !s1.d && h('p', { class: 'muted small' }, 'The forecast has not loaded yet. The sun times are worked out for Carlsbad.'))),
    h('div', { class: 'stack' }, visitCard(J), h('section', { class: 'card' }, h('h2', {}, 'Good spots for Tarzan'), h('p', {}, h('b', {}, 'Carlsbad’s own beaches don’t allow dogs, even on a leash.'), ' These places do.'), h('ul', { class: 'list' }, SPOTS.map(([n, w, r, u]) => h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, n), h('small', {}, w), h('span', { style: 'display:block;margin-top:3px' }, r), h('a', { href: u, target: '_blank', rel: 'noopener', 'aria-label': `Check rules before you go: ${n}`, style: 'display:inline-flex;align-items:center;min-height:44px;font-weight:600' }, 'Check rules before you go'))))), h('p', { class: 'muted small' }, 'From the official pages, checked in December 2026.')))));
  show();
}

const INFO = {
  'Tarzan is ready to run': 'A game where Tarzan runs and you tell him when to jump. Tap Play to start.',
  'Tarzan is ready': 'Tarzan’s own game and a page about the beach. Tap Play for the game, or Beach and tides for the water and dog spots.',
  'California': 'The first four levels of the game. Finish one and the next one opens.',
  'Bonus: Tarzan visits Ohio': 'Two extra levels. They open when you finish the California ones.',
  'Tarzan’s closet': 'Things for Tarzan to wear. Finish levels to win them, then tap one to put it on him.',
  'How to play': 'The rules of the game in a few lines. Tap the screen to jump, and that is most of it.',
  'The tides did not load': 'The page could not get the tide times. Check your internet, then tap Try again.',
  'Next tides': 'When the water is low and high over the next two days. Low tide leaves the most sand to walk on.',
  'Sun and weather in Carlsbad': 'Sunrise, sunset and the weather for today and tomorrow. It updates by itself.',
  'Isaac’s visit': 'Counts the days until Isaac comes to see you. Tap Change if the date moves.',
  'Days until Isaac visits': 'Counts the days until Isaac comes to see you. Pick the date, then tap Start the countdown.',
  'Good spots for Tarzan': 'Beaches, trails and parks near you that allow dogs. Tap Check rules before you go to see the official page.'
};
export default {
  title: 'Tarzan’s Adventure', short: 'Tarzan', icon: 'heart',
  about: 'Tarzan has his own game here, and a beach page with tides and places that allow dogs. Tap Play to start the game.',
  info: t => INFO[t] || (/^\d+ of \d+ stars/.test(t) ? 'The stars you have won in the game so far. Tap Keep playing for the next level.' : /^[A-Z][a-z]*day, .+[AP]M to |^Tomorrow, .+[AP]M to /.test(t) ? 'The best time for a beach walk, when the water is low and it is light out. There is nothing to tap here.' : undefined),
  mount(el, J) {
    addCss(); const { h } = J, box = h('div', { class: 'stack' }), chips = h('div', { class: 'row' }), pick = k => { quiet(J, () => J.set('tz-tab', k)); chips.replaceChildren(...[['game', 'Game'], ['beach', 'Beach']].map(([v, l]) => h('button', { class: 'chip' + (v === k ? ' on' : ''), style: 'min-height:44px', 'aria-pressed': String(v === k), onclick: () => pick(v) }, l))); box.replaceChildren(); (k === 'beach' ? beachPage : gamePage)(box, J); };
    el.append(chips, box); pick(J.get('tz-tab', 'game'));
  },
  home(el, J) {
    addCss(); const { h } = J, st = load(J), n = total(st), v = J.get('tz-visit', ''), l = v && visitLine(J, v), dog = h('canvas', { class: 'tz-dog', role: 'img', 'aria-label': 'Tarzan, a small tan dog' }), go = k => () => { quiet(J, () => J.set('tz-tab', k)); J.go('star'); };
    el.append(h('section', { class: 'card' }, h('h2', {}, 'Tarzan is ready'), h('div', { class: 'tz-top' }, dog, h('div', { class: 'stack', style: 'gap:6px' }, h('p', { class: 'muted' }, n ? `${n} of ${LEVELS.length * 3} stars so far` : 'He has his own game now.'), l && h('p', {}, h('b', {}, l[0]), ' ' + l[1]))), h('div', { class: 'row' }, h('button', { class: 'btn pri grow', onclick: go('game') }, 'Play'), h('button', { class: 'btn grow', onclick: go('beach') }, 'Beach and tides')))); portrait(dog, st.wear);
  }
};
