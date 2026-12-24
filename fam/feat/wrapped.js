// Photo recap: reads photos on the phone, groups faces, draws story cards and records a short video.
// Everything lives in `S` (memory only). No photo, face or name is ever written to storage or sent anywhere.
const MAX = 150, LONG = 1600, W = 1080, H = 1920, SAME = 0.48;
const S = { step: 'start', photos: [], faces: [], groups: [], me: null, skipped: 0, capped: 0, undo: null, cards: null, run: 0, reel: { who: 'all', style: 'film', music: 'none', title: '' } };
let J, h, root, urls = [];

/* ---- small helpers ---- */
const wait = ms => new Promise(r => setTimeout(r, ms));
const url = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };
const drop = u => { if (u) { URL.revokeObjectURL(u); urls = urls.filter(x => x !== u); } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3;
const mk = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };
const free = c => { c.width = c.height = 0; }; // Safari holds canvas memory until the size is zero
const toBlob = (c, q = .88) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error('blob')), 'image/jpeg', q));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const mkey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const years = () => new Set(months().map(x => x[0].slice(0, 4))).size > 1;
const mname = (k, all) => { const [y, m] = k.split('-'); return MON[m - 1] + (all && years() ? ' ' + y : ''); };
function colors() {
  const s = getComputedStyle(document.documentElement), g = n => s.getPropertyValue(n).trim(), c = { acc: g('--acc'), acc2: g('--acc2'), on: g('--on') || '#fff', s1: g('--s1'), s2: g('--s2'), s3: g('--s3') };
  const x = mk(1, 1).getContext('2d'); x.fillStyle = c.acc; x.fillRect(0, 0, 1, 1); const p = x.getImageData(0, 0, 1, 1).data; c.deep = `rgb(${[0, 1, 2].map(i => Math.round(p[i] * .3 + 8))})`; return c;
}
function loadImg(blob) { // <img> applies the photo's rotation on every browser; give up on files that hang
  return new Promise((ok, no) => { const u = URL.createObjectURL(blob), i = new Image(), t = setTimeout(() => end(Error('slow')), 25000);
    const end = e => { clearTimeout(t); URL.revokeObjectURL(u); e || !i.naturalWidth ? no(e || Error('empty')) : ok(i); }; i.onload = () => end(); i.onerror = () => end(Error('decode')); i.src = u; });
}
const bitmap = p => window.createImageBitmap ? createImageBitmap(p.blob).catch(() => loadImg(p.blob)) : loadImg(p.blob);
const shut = b => b?.close?.();

/* ---- photo date, from the EXIF block when there is one ---- */
export function exifDate(buf) {
  const u = new Uint8Array(buf), v = new DataView(buf);
  for (let i = 0; i < u.length - 14; i++) {
    if (u[i] !== 0x45 || u[i + 1] !== 0x78 || u[i + 2] !== 0x69 || u[i + 3] !== 0x66 || u[i + 4] || u[i + 5]) continue; // "Exif\0\0"
    try {
      const t = i + 6, le = v.getUint16(t) === 0x4949; if (!le && v.getUint16(t) !== 0x4d4d) continue;
      const u16 = o => v.getUint16(t + o, le), u32 = o => v.getUint32(t + o, le);
      const find = (dir, tag) => { for (let k = 0, n = u16(dir); k < n; k++) if (u16(dir + 2 + k * 12) === tag) return dir + 2 + k * 12; return 0; };
      const text = e => { if (!e) return null; let s = ''; for (let k = 0, o = u32(e + 8); k < 19; k++) s += String.fromCharCode(v.getUint8(t + o + k)); const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(s); if (!m) return null; const d = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]); return +m[1] > 1980 && +m[2] && !isNaN(d) ? d : null; };
      const ptr = find(u32(4), 0x8769), sub = ptr ? u32(ptr + 8) : 0, d = sub && (text(find(sub, 0x9003)) || text(find(sub, 0x9004))); if (d) return d;
    } catch { /* cut-off or damaged block */ }
  }
  return null;
}

/* ---- step 1: read photos one at a time ---- */
async function readPhotos(files, openedAt) {
  const run = ++S.run, list = files.slice(0, MAX), c = mk(1, 1); S.capped = files.length - list.length; S.step = 'reading'; S.prog = [0, list.length]; view();
  for (const f of list) {
    try {
      const date = exifDate(await f.slice(0, 262144).arrayBuffer()), im = await loadImg(f); if (run !== S.run) return free(c);
      const k = Math.min(1, LONG / Math.max(im.naturalWidth, im.naturalHeight)); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); im.src = '';
      // iPhones hand photos over as fresh copies, so a file date from after the picker opened says nothing about the photo
      const fd = !date && f.lastModified && f.lastModified < openedAt ? new Date(f.lastModified) : null;
      S.photos.push({ id: S.photos.length, blob: await toBlob(c, .86), w: c.width, h: c.height, date: date || fd, file: !!fd, faces: [] });
    } catch { S.skipped++; }
    if (run !== S.run) return free(c);
    S.prog[0]++; tickProg(); await wait(0);
  }
  free(c); S.photos.sort((a, b) => (a.date || 9e15) - (b.date || 9e15)); S.photos.forEach((p, i) => p.id = i);
  S.step = S.photos.length ? 'choose' : 'start'; if (!S.photos.length) S.none = true; view();
}

/* ---- step 2: faces ---- */
let FA = null;
async function loadFaces() {
  if (FA) return FA;
  const dir = J.base + 'lib/face/', fa = await import(dir + 'face-api.esm.js'), tf = fa.tf, N = fa.nets, opt = new fa.TinyFaceDetectorOptions({ inputSize: 608, scoreThreshold: .45 });
  tf.setWasmPaths(dir); let up = false, last;
  // WebAssembly first: same numbers on every phone and no long warm-up. WebGL and plain CPU are backups.
  for (const be of ['wasm', 'webgl', 'cpu']) {
    try {
      if (!await tf.setBackend(be)) throw Error(be); await tf.ready();
      if (be === 'webgl') tf.env().set('WEBGL_DELETE_TEXTURE_THRESHOLD', 0);
      if (!up) { await Promise.all([N.tinyFaceDetector, N.faceLandmark68Net, N.faceRecognitionNet].map(n => n.loadFromUri(dir))); up = true; }
      const t = mk(150, 150), x = t.getContext('2d'); x.fillStyle = '#c96'; x.fillRect(0, 0, 150, 150); x.fillStyle = '#421'; x.fillRect(40, 50, 20, 12); x.fillRect(90, 50, 20, 12);
      await fa.detectAllFaces(t, opt); const d = await fa.computeFaceDescriptor(t); free(t);
      const n = Math.hypot(...d); if (!(n > .3 && n < 5)) throw Error('bad numbers on ' + be); // some phone GPUs return junk
      return FA = { fa, opt, be };
    } catch (e) { last = e; if (!up && !(e instanceof WebAssembly.RuntimeError) && be !== 'wasm') break; }
  }
  throw last;
}
async function scan() {
  const run = ++S.run; S.step = 'scan'; S.prog = [0, S.photos.length]; S.faceErr = false; S.stop = false; S.loading = true; S.faces = []; S.photos.forEach(p => p.faces = []); view();
  let m; try { m = await loadFaces(); } catch (e) { console.warn('faces', e); if (run === S.run) { S.faceErr = true; S.step = 'choose'; view(); } return; }
  if (run !== S.run) return;
  S.loading = false; S.t0 = Date.now(); tickProg(); const c = mk(1, 1); await wait(30);
  for (const p of S.photos) {
    if (S.stop) break;
    try {
      const b = await bitmap(p); c.width = p.w; c.height = p.h; c.getContext('2d').drawImage(b, 0, 0); shut(b);
      const got = await m.fa.detectAllFaces(c, m.opt).withFaceLandmarks().withFaceDescriptors(); if (run !== S.run) return free(c);
      got.filter(f => f.detection.box.width > 44 && f.descriptor.every(Number.isFinite)).sort((a, b) => b.detection.box.area - a.detection.box.area).slice(0, 14).forEach(f => {
        const { x, y, width: w, height: hh } = f.detection.box, o = { p, x: x + w / 2, y: y + hh / 2, r: Math.max(w, hh) / 2, q: f.detection.score * Math.min(1, w / 160), d: f.descriptor }; p.faces.push(o); S.faces.push(o); });
    } catch (e) { console.warn('photo', e); }
    S.prog[0]++; tickProg(); await wait(12); if (run !== S.run) return free(c);
  }
  free(c); S.groups = cluster(S.faces); S.me = null; S.undo = null;
  for (const g of S.groups) await faceCrop(g); if (run !== S.run) return;
  S.step = 'people'; view();
}
const dist = (a, b) => { let s = 0; for (let i = 0; i < 128; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); };
// Average-linkage grouping: keep joining the two closest groups until they stop looking like one person.
// Two faces in the same photo are never joined, which keeps sisters and friends in group shots apart.
export function cluster(F) {
  const n = F.length, D = Array.from({ length: n }, () => new Float32Array(n)), live = F.map((_, i) => i), G = F.map(f => [f]), P = F.map(f => new Set([f.p])), nn = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) D[i][j] = D[j][i] = F[i].p === F[j].p ? 9 : dist(F[i].d, F[j].d);
  const near = i => { let b = -1, v = 8; for (const j of live) if (j !== i && D[i][j] < v) { v = D[i][j]; b = j; } nn[i] = [b, v]; };
  live.slice().forEach(near);
  for (;;) {
    let a = -1, v = SAME; for (const i of live) if (nn[i][1] < v) { v = nn[i][1]; a = i; } if (a < 0) break;
    const b = nn[a][0], na = G[a].length, nb = G[b].length; live.splice(live.indexOf(b), 1);
    for (const p of P[b]) P[a].add(p); G[a].push(...G[b]);
    for (const j of live) if (j !== a) D[a][j] = D[j][a] = D[a][j] > 5 || D[b][j] > 5 ? 9 : (D[a][j] * na + D[b][j] * nb) / (na + nb);
    near(a); for (const j of live) if (j !== a && (nn[j][0] === b || nn[j][0] === a)) near(j); else if (j !== a && D[j][a] < nn[j][1]) nn[j] = [a, D[j][a]];
  }
  return live.map(i => G[i]).sort((a, b) => b.length - a.length).map((faces, i) => ({ id: i + 1, faces, name: '', hide: false, skip: false }));
}
const inG = g => new Set(g.faces.map(f => f.p));
const gd = (a, b) => { let s = 0; for (const x of a.faces) for (const y of b.faces) s += dist(x.d, y.d); return s / a.faces.length / b.faces.length; };
const label = g => g.name || (S.me === g.id ? 'Me' : 'Person ' + g.id);
async function faceCrop(g) {
  const f = g.best = g.faces.reduce((a, b) => b.q > a.q ? b : a); drop(g.url); const c = mk(360, 360);
  try { const b = await bitmap(f.p), r = f.r * 1.55; const x = c.getContext('2d'); x.fillStyle = '#888'; x.fillRect(0, 0, 360, 360); x.drawImage(b, f.x - r, f.y - r * 1.05, r * 2, r * 2, 0, 0, 360, 360); shut(b); g.crop = await toBlob(c); g.url = url(g.crop); } catch { g.url = ''; } free(c);
}

/* ---- numbers ---- */
const pool = () => { const no = S.groups.filter(g => g.skip).map(inG); return S.photos.filter(p => !no.some(s => s.has(p))); };
const people = () => S.groups.filter(g => !g.hide && !g.skip);
const cnt = (g, P = new Set(pool())) => [...inG(g)].filter(p => P.has(p)).length;
const months = () => { const m = {}; for (const p of pool()) if (p.date) m[mkey(p.date)] = (m[mkey(p.date)] || 0) + 1; return Object.entries(m).sort(); };
function closest() { // with "me" picked: who she is with most. Otherwise: the pair seen together most.
  const g = people(), P = new Set(pool()); let best = null;
  for (let i = 0; i < g.length; i++) for (let j = 0; j < i; j++) { if (S.me && g.some(x => x.id === S.me) && g[i].id !== S.me && g[j].id !== S.me) continue; const b = inG(g[j]), n = [...inG(g[i])].filter(p => b.has(p) && P.has(p)).length; if (n > (best?.n || 1)) best = { n, a: g[j].id === S.me || g[i].id !== S.me ? g[j] : g[i], b: g[j].id === S.me || g[i].id !== S.me ? g[i] : g[j] }; }
  return best;
}
function pick(list, n) { // spread across time, skip near-copies, prefer photos with people in them
  if (list.length > n) { const slim = list.filter((p, i) => !i || !p.date || !list[i - 1].date || p.date - list[i - 1].date > 8000); if (slim.length >= n) list = slim; }
  if (list.length <= n) return list.slice();
  const val = p => (p.faces.length ? 1 + Math.min(3, p.faces.length) * .2 : 0) + p.w * p.h / 1e7;
  return Array.from({ length: n }, (_, i) => list.slice(Math.floor(i * list.length / n), Math.floor((i + 1) * list.length / n)).reduce((a, b) => val(b) > val(a) ? b : a));
}

/* ---- drawing ---- */
const faceOf = (p, g) => { const f = g && p.faces.find(x => g.faces.includes(x)); return f ? [f] : p.faces; };
function focus(p, g) { const F = faceOf(p, g); if (!F.length) return [.5, .45]; return [(Math.min(...F.map(f => f.x)) + Math.max(...F.map(f => f.x))) / 2 / p.w, (Math.min(...F.map(f => f.y)) + Math.max(...F.map(f => f.y))) / 2 / p.h]; }
function cover(x, im, sx, sy, w, hh, [fx, fy] = [.5, .5], z = 1) {
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = Math.max(w / iw, hh / ih) * z, cw = w / k, ch = hh / k;
  x.drawImage(im, clamp(fx * iw - cw / 2, 0, iw - cw), clamp(fy * ih - ch * .45, 0, ih - ch), cw, ch, sx, sy, w, hh);
}
function rr(x, a, b, w, hh, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + hh, r); x.arcTo(a + w, b + hh, a, b + hh, r); x.arcTo(a, b + hh, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function flower(x, cx, cy, r, n = 8, rot = 0) { x.beginPath(); for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2, q = r * (.86 + .14 * Math.abs(Math.sin(a * n / 2)) ** .7); x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a + rot) * q, cy + Math.sin(a + rot) * q); } x.closePath(); }
const petals = (x, col, spots) => { x.fillStyle = col; for (const [a, b, r, n, t] of spots) { flower(x, a, b, r, n || 8, t || 0); x.fill(); } };
const F1 = (s, w = 750) => `${w} ${s}px Display, system-ui, sans-serif`, F2 = (s, w = 600) => `${w} ${s}px Body, system-ui, sans-serif`;
function fit(x, str, maxW, size, lines = 3, font = F1) { // biggest size where the words fit
  const words = String(str).trim().split(/\s+/);
  for (; ; size *= .93) { x.font = font(size); const out = ['']; for (const w of words) { const t = (out.at(-1) + ' ' + w).trim(); if (x.measureText(t).width <= maxW || !out.at(-1)) out[out.length - 1] = t; else out.push(w); } if (size < 34 || out.length <= lines && out.every(l => x.measureText(l).width <= maxW)) return { size, out: out.slice(0, lines) }; }
}
function words(x, str, cx, top, maxW, size, lines, col) { const f = fit(x, str, maxW, size, lines); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; f.out.forEach((l, i) => x.fillText(l, cx, top + f.size * (.82 + i * 1.02))); return top + f.size * (f.out.length * 1.02); }
const fonts = () => Promise.race([Promise.all(['750 80px Display', '600 40px Body'].map(f => document.fonts?.load(f))), wait(2500)]).catch(() => { });
const GRID = n => n >= 9 ? [3, 5, [[0, 0, 2, 2], [2, 0], [2, 1], [0, 2], [1, 2, 2, 2], [0, 3], [0, 4], [1, 4], [2, 4]]] : n >= 6 ? [2, 3, [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]]] : n >= 4 ? [2, 2, [[0, 0], [1, 0], [0, 1], [1, 1]]] : [1, Math.max(1, n), Array.from({ length: Math.max(1, n) }, (_, i) => [0, i])];
async function grid(x, list, g, top, bot, gap, r = 0) {
  const [cols, rows, cells] = GRID(list.length), ps = pick(list, cells.length), cw = (W - gap * (cols + 1)) / cols, ch = (bot - top - gap * (rows - 1)) / rows;
  for (let i = 0; i < ps.length; i++) { const [a, b, w = 1, hh = 1] = cells[i]; let im; try { im = await bitmap(ps[i]); } catch { continue; } x.save(); rr(x, gap + a * (cw + gap), top + b * (ch + gap), cw * w + gap * (w - 1), ch * hh + gap * (hh - 1), r); x.clip(); cover(x, im, gap + a * (cw + gap), top + b * (ch + gap), cw * w + gap * (w - 1), ch * hh + gap * (hh - 1), focus(ps[i], g)); x.restore(); shut(im); }
}
async function collage(list, title, g) { await fonts(); const C = colors(), c = mk(W, H), x = c.getContext('2d'); x.fillStyle = C.s1; x.fillRect(0, 0, W, H); let top = 28; if (title) top = Math.round(words(x, title, W / 2, 96, W - 140, 130, 2, C.acc)) + 40; await grid(x, list, g, top, H - 28, 22, 34); const b = await toBlob(c, .92); free(c); return b; }

/* ---- story cards ---- */
async function buildCards() {
  await fonts(); const C = colors(), P = pool(), out = [], ppl = people(), M = months();
  const card = async (alt, bg, fn) => { const c = mk(W, H), x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, W, H); await fn(x); const blob = await toBlob(c, .92); free(c); out.push({ alt, blob, url: url(blob) }); };
  const shape = async (x, src, p, g, cx, cy, r, n, rot) => { const im = src ? await loadImg(src) : await bitmap(p); x.save(); flower(x, cx, cy, r, n, rot); x.clip(); cover(x, im, cx - r, cy - r, r * 2, r * 2, src ? [.5, .5] : focus(p, g)); x.restore(); shut(im); };
  const dated = P.filter(p => p.date), round = p => { const [fx, fy] = focus(p), q = Math.min(p.w, p.h) * .36, cx = clamp(fx * p.w, Math.min(p.w, p.h) / 2, p.w - Math.min(p.w, p.h) / 2), cy = clamp(fy * p.h, Math.min(p.w, p.h) * .45, p.h - Math.min(p.w, p.h) * .55); return p.faces.reduce((s, o) => s + (Math.hypot(o.x - cx, o.y - cy) + o.r * .7 < q * 1.25 ? 1 : -1.5), 0); }, // how many faces a round crop keeps
    hero = P.reduce((a, b) => round(b) > round(a) ? b : a), D = d => MON[d.getMonth()].slice(0, 3) + ' ' + d.getDate() + (years() ? ', ' + d.getFullYear() : '');
  const range = dated.length ? (a => D(a[0]) === D(a.at(-1)) ? D(a[0]) : `${D(a[0])} to ${D(a.at(-1))}`)(dated.map(p => p.date)) : '';
  await card(`${plural(P.length, 'photo')}${range ? ', ' + range : ''}`, C.s1, async x => {
    petals(x, C.s2, [[80, 260, 230, 8], [1010, 1130, 270, 8, .3], [120, 1500, 150, 6]]); petals(x, C.acc2, [[955, 200, 110, 6]]);
    await shape(x, null, hero, null, W / 2, 660, 440, 10, .1);
    words(x, String(P.length), W / 2, 1160, 960, 430, 1, C.acc); x.fillStyle = C.deep; x.font = F1(96); x.fillText(P.length === 1 ? 'photo' : 'photos', W / 2, 1640); if (range) { x.font = F2(50); x.fillText(range, W / 2, 1725); }
  });
  const top = ppl.filter(g => g.id !== S.me).map(g => ({ g, n: cnt(g) })).filter(t => t.n).sort((a, b) => b.n - a.n).slice(0, 5), solo = top.length && top.every(t => t.n === 1);
  if (top.length && !solo) await card('Your top people: ' + top.map(t => `${label(t.g)}, ${plural(t.n, 'photo')}`).join('; '), C.acc, async x => {
    petals(x, 'rgba(255,255,255,.09)', [[950, 180, 330, 8], [60, 1780, 380, 10, .2]]);
    words(x, top.length > 1 ? `Your top ${top.length}` : 'Your number one', W / 2, 170, 900, 170, 1, C.on);
    if (top.length === 1) { const { g, n } = top[0]; if (g.crop) await shape(x, g.crop, null, null, W / 2, 860, 380, 10); const y = g.name ? words(x, g.name, W / 2, 1330, 900, 170, 2, C.on) + 20 : 1330; words(x, plural(n, 'photo'), W / 2, y, 900, g.name ? 90 : 150, 1, C.acc2); return; }
    const step = Math.min(290, 1400 / top.length), y0 = 420 + (1400 - step * top.length) / 2;
    for (let i = 0; i < top.length; i++) { const { g, n } = top[i], cy = y0 + step * (i + .5), r = Math.min(118, step * .43); if (g.crop) await shape(x, g.crop, null, null, 200, cy, r, 8, i); x.textAlign = 'left'; x.fillStyle = C.on; const nm = g.name || plural(n, 'photo'), f = fit(x, nm, 640, 78, 1); x.fillText(f.out[0], 360, cy - 14);
      x.fillStyle = 'rgba(255,255,255,.24)'; rr(x, 360, cy + 20, 520, 26, 13); x.fill(); x.fillStyle = C.acc2; rr(x, 360, cy + 20, Math.max(26, 520 * n / top[0].n), 26, 13); x.fill(); x.fillStyle = C.on; x.font = F1(56); if (g.name) x.fillText(String(n), 910, cy + 52); }
  });
  const pr = closest(); if (pr) { const mine = pr.a.id === S.me, who = mine ? pr.b.name : pr.a.name && pr.b.name ? `${pr.a.name} and ${pr.b.name}` : '';
    await card(`${mine ? 'Most photos with ' + label(pr.b) : `Most photos together: ${label(pr.a)} and ${label(pr.b)}`}, ${plural(pr.n, 'photo')}`, C.acc2, async x => {
      petals(x, 'rgba(255,255,255,.3)', [[540, 850, 520, 12]]); words(x, mine ? 'Most photos with' : 'Always together', W / 2, 190, 940, 116, 2, C.deep);
      if (pr.a.crop) await shape(x, pr.a.crop, null, null, 360, 740, 270, 8); x.strokeStyle = C.acc2; x.lineWidth = 26; if (pr.b.crop) { flower(x, 700, 960, 290, 8, .4); x.stroke(); await shape(x, pr.b.crop, null, null, 700, 960, 290, 8, .4); }
      let y = 1330; if (who) y = words(x, who, W / 2, y, 940, 170, 2, C.acc) + 20; words(x, `${pr.n} photos together`, W / 2, y, 900, who ? 76 : 120, 2, C.deep);
    }); }
  if (M.some(m => m[1] > 1)) { const b = M.reduce((a, m) => m[1] > a[1] ? m : a), span = M.slice(-12), mp = P.filter(p => p.date && mkey(p.date) === b[0]); if (!span.includes(b)) span.splice(0, 1, b);
    await card(`Busiest month: ${mname(b[0], 1)}, ${plural(b[1], 'photo')}`, C.deep, async x => {
      petals(x, C.acc, [[980, 420, 300, 8, .2], [80, 1250, 210, 8]]); x.textAlign = 'center'; x.fillStyle = C.acc2; x.font = F2(56); x.fillText('Your busiest month', W / 2, 210); words(x, mname(b[0], 1), W / 2, 240, 940, 220, 1, C.on);
      const p = pick(mp, 1)[0], im = await bitmap(p), w = 700, hh = clamp(w * p.h / p.w, 520, 800); x.save(); x.translate(W / 2, 910); x.rotate(-.045); x.fillStyle = C.s1; x.fillRect(-w / 2 - 28, -hh / 2 - 28, w + 56, hh + 56); cover(x, im, -w / 2, -hh / 2, w, hh, focus(p)); x.restore(); shut(im);
      words(x, plural(b[1], 'photo'), W / 2, 1375, 900, 110, 1, C.on); if (span.length > 1) { const bw = Math.min(130, 900 / span.length), x0 = W / 2 - bw * span.length / 2; span.forEach((m, i) => { const z = 150 * m[1] / b[1]; x.fillStyle = m === b ? C.acc2 : 'rgba(255,255,255,.32)'; rr(x, x0 + bw * i + 8, 1710 - Math.max(16, z), bw - 16, Math.max(16, z), 8); x.fill(); x.font = F2(32); x.fillStyle = C.on; x.fillText(MON[m[0].slice(5) - 1].slice(0, 3), x0 + bw * (i + .5), 1760); if (years() && (!i || span[i - 1][0].slice(0, 4) !== m[0].slice(0, 4))) x.fillText(m[0].slice(0, 4), x0 + bw * (i + .5), 1802); }); }
    }); }
  if (P.length > 1) { const b = await collage(P, 'The highlights'); out.push({ alt: 'A collage of your photos', blob: b, url: url(b) }); }
  return out;
}

/* ---- music: two short tunes written for this page, made from plain oscillators ---- */
const hz = m => 440 * 2 ** ((m - 69) / 12);
export const TRACKS = {
  skip: { name: 'Sunny skip', bpm: 120, chords: [[50, 66, 69, 73, 76], [55, 67, 71, 74, 78], [47, 66, 69, 74, 76], [52, 67, 71, 74, 81]] },
  glow: { name: 'Slow glow', bpm: 100, chords: [[51, 67, 70, 74, 77], [48, 67, 70, 75, 79], [53, 68, 72, 75, 79], [56, 67, 72, 75, 82]] }
};
export async function song(id, beats) {
  const T = TRACKS[id], b = 60 / T.bpm, len = beats * b, sr = 44100, ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, Math.ceil((len + .1) * sr), sr);
  const out = ctx.createGain(), cmp = ctx.createDynamicsCompressor(); out.gain.setValueAtTime(.62, 0); out.gain.setValueAtTime(.62, len - 1); out.gain.linearRampToValueAtTime(0, len); out.connect(cmp); cmp.connect(ctx.destination);
  const nz = ctx.createBuffer(1, sr * .3, sr), nd = nz.getChannelData(0); let seed = 7; for (let i = 0; i < nd.length; i++) nd[i] = ((seed = seed * 16807 % 2147483647) / 1073741823 - 1);
  const tone = (at, m, dur, type, vol, cut, att = .005, pan = 0) => { if (at >= len) return; const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = type; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.value = cut; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + att); g.gain.exponentialRampToValueAtTime(.0008, at + dur); o.connect(f); f.connect(g); if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out); o.start(at); o.stop(at + dur + .02); };
  const hit = (at, dur, freq, vol, q = 1) => { if (at >= len) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nz; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + dur); s.connect(f); f.connect(g); g.connect(out); s.start(at); s.stop(at + dur); };
  const kick = (at, vol) => { if (at >= len) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(128, at); o.frequency.exponentialRampToValueAtTime(46, at + .1); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + .24); o.connect(g); g.connect(out); o.start(at); o.stop(at + .26); };
  const end = beats - 4, skip = id === 'skip', riff = [[1, 3, 2, 4, 3, 1, 4, 2], [2, 1, 3, 4, 2, 4, 1, 3]], lead = [[0, 85], [1.5, 83], [2, 78], [4.5, 81], [6, 79], [8, 78], [9, 81], [10.5, 83], [13, 81], [14, 76]], soft = [[0, 79], [1.5, 82], [3, 77], [5, 75], [6.5, 79], [9, 80], [10, 84], [11.5, 82], [14, 79], [15, 77]];
  for (let q = 0; q < beats; q++) {
    const at = q * b, bar = Math.floor(q / 4), c = T.chords[bar % 4], drums = q >= 4 && q < end;
    if (q >= end) { if (q === end) { T.chords[0].forEach((m, i) => tone(at + i * .035, m, b * 3.8, 'triangle', i ? .16 : .3, 2600, .005, (i - 2) * .2)); kick(at, .7); } continue; }
    if (skip) {
      for (const e of [0, 1]) { const m = c[riff[bar % 2][(q % 4) * 2 + e]]; tone(at + e * b / 2, m, .42, 'triangle', .2, 3400, .003, e ? .35 : -.35); tone(at + e * b / 2, m + 12, .2, 'sine', .09, 6000, .002, e ? .35 : -.35); }
      if (q % 4 === 0) tone(at, c[0], b * 1.3, 'triangle', .36, 500); if (q % 4 === 2) { tone(at + b / 2, c[0], b * .5, 'triangle', .3, 500); tone(at + b, c[0] + 7, b * .7, 'triangle', .28, 500); }
      if (drums) { if (q % 2 === 0) kick(at, .75); else hit(at, .13, 1700, .5, .8); hit(at + b / 2, .05, 7500, .2); }
    } else {
      if (q % 4 === 0) { c.slice(1).forEach((m, i) => { tone(at, m, b * 4.1, 'sawtooth', .045, 850, .35, (i - 1.5) * .3); tone(at, m, b * 1.6, 'sine', .11, 3000, .008); }); tone(at, c[0], b * 2.2, 'sine', .4, 600, .01); }
      if (q % 4 === 2) { c.slice(1).forEach(m => tone(at + b / 2, m, b * 1.1, 'sine', .08, 3000, .008)); tone(at + b / 2, c[0], b * 1.2, 'sine', .32, 600, .01); }
      if (drums) { if (q % 4 === 0) kick(at, .6); if (q % 4 === 2) hit(at, .1, 2100, .3, 2); hit(at + (q % 2 ? b / 2 : 0), .04, 8500, .11); }
    }
    if (q >= 4) for (const [w, m] of skip ? lead : soft) if (Math.floor(w) === q % 16) tone(at + (w % 1) * b, m, skip ? .55 : 1.1, 'sine', skip ? .15 : .13, 5000, skip ? .006 : .03, .1);
  }
  return new Promise((ok, no) => { ctx.oncomplete = e => ok(e.renderedBuffer); const p = ctx.startRendering(); p?.then?.(ok, no); });
}

/* ---- recap video ---- */
const STYLES = { film: ['Full screen', 'One photo per beat, with a slow zoom'], stack: ['Scrapbook', 'Prints land on a pink page'], split: ['Split screen', 'Two and three photos at a time'] };
const MIME = snd => { if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return []; const a = snd ? ',mp4a.40.2' : '', o = snd ? ',opus' : ''; return ['video/mp4;codecs=avc1.640028' + a, 'video/mp4;codecs=avc1.42E028' + a, 'video/mp4;codecs=avc1.42E01E' + a, ...(snd ? ['video/mp4;codecs=avc1.42E028,opus'] : []), 'video/mp4', 'video/webm;codecs=vp9' + o, 'video/webm;codecs=vp8' + o, 'video/webm'].filter(m => MediaRecorder.isTypeSupported(m)); };
export function plan(n, style, intro, beat) { // beats per shot, for 12 to 25 seconds in total
  const max = Math.floor(24.4 / beat) - intro - 4, min = Math.ceil(12.6 / beat) - intro - 4, out = []; let used = 0, left = n, i = 0;
  while (true) {
    if (!left) { if (used >= min) break; left = n; }
    const k = style === 'split' && n > 2 ? Math.min(left, [2, 3, 1][i % 3]) : 1, d = style === 'split' ? (n >= 14 ? (k === 3 ? 4 : 2) : 4) : n >= 18 ? (i % 3 ? 1 : 2) : n >= 11 ? 2 : n >= 7 ? 3 : 4;
    if (used + d > max) break; out.push({ k, s: used + intro, d }); used += d; left -= k; i++;
  }
  return { shots: out, beats: used + intro + 4 };
}
const sel = () => { const w = S.reel.who, P = pool(); if (w[0] === 'g') { const g = S.groups.find(x => 'g' + x.id === w), s = g && inG(g); if (g) return { list: P.filter(p => s.has(p)), g }; } if (w[0] === 'm') return { list: P.filter(p => p.date && mkey(p.date) === w.slice(1)) }; return { list: P }; };
const tilt = [-.07, .05, -.03, .08, -.05, .03];
async function makeReel(cv, onP) {
  const { list, g } = sel(), { style, music } = S.reel, title = S.reel.title.trim(), intro = title ? style === 'stack' ? 2 : 4 : 0, beat = 60 / (TRACKS[music]?.bpm || 120), pl = plan(list.length, style, intro, beat), secs = pl.beats * beat, run = ++S.run, C = colors();
  let ac; if (music !== 'none') { ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' }); ac.resume?.(); } // must happen inside the tap
  let types = MIME(!!ac), K = S.small || !isIOS ? 2 / 3 : 1, noSound = false; cv.width = W * K; cv.height = H * K; const x = cv.getContext('2d', { alpha: false });
  const need = Math.min(list.length, pl.shots.reduce((a, s) => a + s.k, 0)), ps = pick(list, need); let at = 0; for (const s of pl.shots) { s.ps = []; for (let i = 0; i < s.k; i++) s.ps.push(ps[at++ % ps.length]); }
  const bm = new Map(), stopAll = []; let lock, dead = null, busy = false;
  const bail = m => { dead ||= Error(m); }, vis = () => document.hidden && bail('hidden'); document.addEventListener('visibilitychange', vis); stopAll.push(() => document.removeEventListener('visibilitychange', vis));
  const loadAhead = async i => { if (busy) return; busy = true; try { for (let j = Math.max(0, i); j < Math.min(pl.shots.length, i + 4); j++) for (let k = 0; k < pl.shots[j].k; k++) { const key = j + '.' + k; if (!bm.has(key)) { const b = await bitmap(pl.shots[j].ps[k]).catch(() => null); dead ? shut(b) : bm.set(key, b); } } for (const [k, b] of bm) if (parseInt(k) < i - 1) { shut(b); bm.delete(k); } } finally { busy = false; } };
  try {
    x.setTransform(K, 0, 0, K, 0, 0); x.fillStyle = C.s1; x.fillRect(0, 0, W, H); navigator.wakeLock?.request('screen').then(l => dead ? l.release() : lock = l).catch(() => { });
    await fonts(); const last = mk(W * K, H * K), lx = last.getContext('2d'); lx.scale(K, K); lx.fillStyle = C.s1; lx.fillRect(0, 0, W, H); await grid(lx, ps.length < 4 ? ps.slice(0, 1) : ps, g, 0, H, 0); stopAll.push(() => free(last));
    const page = mk(W * K, H * K), px = page.getContext('2d'); px.scale(K, K); stopAll.push(() => free(page)); px.fillStyle = C.s1; px.fillRect(0, 0, W, H); petals(px, C.s2, [[90, 1650, 330, 8], [1000, 320, 300, 8, .3], [960, 1400, 140, 6], [130, 640, 120, 6, .2]]); if (title && style === 'stack') words(px, title, W / 2, 190, 900, 130, 2, C.acc);
    let buf; if (ac) { try { buf = await song(music, pl.beats); await Promise.race([ac.resume(), wait(1500)]); if (ac.state !== 'running') throw 0; } catch { noSound = true; ac.close?.(); ac = null; types = MIME(false); } }
    await loadAhead(0);
    const multi = years(), tiny = mk(18, 32), tx = tiny.getContext('2d'), soft = mk(90, 160), sx = soft.getContext('2d'); let baked = -1, tinyFor = null;
    const print = (c, s, i, b, e) => { const p = s.ps[0], w = p.w > p.h * 1.1 ? 860 : 700, hh = clamp(w * p.h / p.w, w * .62, w * 1.3); c.save(); c.translate(W / 2 + [-60, 70, 20, -90, 40, 90, -20][i % 7], (title ? 1080 : 980) + [40, -110, 130, -30, 90, -140][i % 6]); c.rotate(tilt[i % 6] * (2 - e)); const z = 1 + (1 - e) * .28; c.scale(z, z); c.globalAlpha = Math.min(1, e * 2.2); c.fillStyle = 'rgba(40,10,25,.16)'; c.fillRect(-w / 2 - 22, -hh / 2 - 10, w + 60, hh + 140); c.fillStyle = '#fff'; c.fillRect(-w / 2 - 30, -hh / 2 - 30, w + 60, hh + 140); if (b) cover(c, b, -w / 2, -hh / 2, w, hh, focus(p, g)); if (p.date) { c.fillStyle = C.deep; c.font = F2(46); c.textAlign = 'center'; c.fillText(MON[p.date.getMonth()].slice(0, 3) + ' ' + p.date.getDate() + (multi ? ', ' + p.date.getFullYear() : ''), 0, hh / 2 + 72); } c.restore(); };
    const full = (i, z) => { const s = pl.shots[i], p = s.ps[0], b = bm.get(i + '.0'); if (!b) return false; const F = faceOf(p, g), sp = F.length ? Math.max(...F.map(f => f.x + f.r * 1.1)) - Math.min(...F.map(f => f.x - f.r * 1.1)) : p.w * .5; // tallest crop that keeps every face in frame
      const hh = p.w > p.h ? ([1920, 1350, 1080].find(v => Math.min(1, W / v * p.h / p.w) * p.w >= sp && (v < 1920 || F.length === 1)) || W * p.h / p.w) : p.h / p.w < 1.2 && F.length > 1 ? 1350 : H;
      if (hh < H - 1) { if (tinyFor !== i) { cover(tx, b, 0, 0, 18, 32); for (let k = 0; k < 24; k++) { sx.globalAlpha = 1 / (k + 1); const a = k * 2.4, o = Math.sqrt(k) * 2; sx.drawImage(tiny, Math.cos(a) * o - 12, Math.sin(a) * o - 14, 114, 188); } sx.globalAlpha = 1; tinyFor = i; } x.drawImage(soft, 0, 0, W, H); x.fillStyle = 'rgba(20,5,14,.25)'; x.fillRect(0, 0, W, H); const w = W * (.95 + z * .05), q = hh * (.95 + z * .05); x.save(); rr(x, (W - w) / 2, (H - q) / 2, w, q, 26); x.clip(); cover(x, b, (W - w) / 2, (H - q) / 2, w, q, focus(p, g), 1 + (z - 1) * .5); x.restore(); } else cover(x, b, 0, 0, W, H, focus(p, g), z); return true; };
    const frame = t => {
      const q = t / beat;
      if (q >= pl.beats - 4) { const e = (q - pl.beats + 4) / 4, z = 1.1 - ease(e * 1.4) * .1; x.drawImage(last, W / 2 - W / 2 * z, H / 2 - H / 2 * z, W * z, H * z); return; }
      if (q < intro && style !== 'stack') { full(0, 1.12 - q * .015); x.globalAlpha = .62; x.fillStyle = C.acc; x.fillRect(0, 0, W, H); x.globalAlpha = 1; const f = fit(x, title, 900, 210, 4), y = H / 2 - f.out.length * f.size * .51; x.fillStyle = C.on; x.textAlign = 'center'; f.out.forEach((l, i) => { const e = ease((q - i * .5) * 1.6); x.globalAlpha = e; x.fillText(l, W / 2, y + f.size * (.82 + i * 1.02) + (1 - e) * 60); }); x.globalAlpha = 1; return; }
      let i = pl.shots.findIndex(s => q < s.s + s.d); if (i < 0) i = pl.shots.length - 1; const s = pl.shots[i], u = Math.max(0, q - s.s); loadAhead(i);
      if (style === 'film') { const z = 1.02 + u / s.d * .06 + (1 - ease(u * 3.2)) * .07; if (!full(i, z)) S.miss = (S.miss || 0) + 1; }
      else if (style === 'stack') { while (baked < i - 1) { baked++; print(px, pl.shots[baked], baked, bm.get(baked + '.0'), 1); } x.drawImage(page, 0, 0, W, H); if (q >= intro) print(x, s, i, bm.get(i + '.0'), ease(u * 2.4)); }
      else { if (baked !== i) { px.drawImage(cv, 0, 0, W, H); baked = i; } x.drawImage(page, 0, 0, W, H); const G = 14, B = s.k === 1 ? [[0, 0, W, H]] : s.k === 2 ? [[0, 0, W, H / 2 - G / 2], [0, H / 2 + G / 2, W, H / 2 - G / 2]] : i % 2 ? [[0, 0, W, H * .52 - G / 2], [0, H * .52 + G / 2, W / 2 - G / 2, H * .48 - G / 2], [W / 2 + G / 2, H * .52 + G / 2, W / 2 - G / 2, H * .48 - G / 2]] : [0, 1, 2].map(k => [0, k * (H + G) / 3, W, (H + G) / 3 - G]);
        B.forEach(([a, b, w, hh], k) => { const e = ease((u - (i ? k * (s.d > 2 ? 1 : .5) : 0)) * 2.6 + (i ? 0 : 1)), im = bm.get(i + '.' + k); if (e <= 0 || !im) return; const dx = (k % 2 ? 1 : -1) * (1 - e) * W; x.fillStyle = C.s1; x.fillRect(a + dx - G, b - G, w + G * 2, hh + G * 2); x.save(); x.beginPath(); x.rect(a + dx, b, w, hh); x.clip(); cover(x, im, a + dx, b, w, hh, focus(s.ps[k], g), 1.02 + u / s.d * .05); x.restore(); }); }
    };
    if (run !== S.run || !cv.isConnected) throw Error('left'); if (dead) throw dead;
    frame(0); const stream = cv.captureStream(30); let src; if (ac) { const d = ac.createMediaStreamDestination(); src = ac.createBufferSource(); src.buffer = buf; src.connect(d); d.stream.getAudioTracks().forEach(t => stream.addTrack(t)); } stopAll.push(() => stream.getTracks().forEach(t => t.stop()));
    let rec; const chunks = []; for (const mimeType of types) { try { rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: K === 1 ? 9e6 : 6e6, audioBitsPerSecond: 160000 }); rec.ondataavailable = e => e.data.size && chunks.push(e.data); await new Promise((ok, no) => { rec.onstart = ok; rec.onerror = e => no(e.error || Error('rec')); rec.start(); setTimeout(ok, 1200); }); if (rec.state !== 'recording') throw Error('rec'); break; } catch (e) { console.warn(mimeType, e); rec = null; chunks.length = 0; } }
    if (!rec) throw Error('norec'); rec.onerror = () => bail('rec');
    const t0 = performance.now(), a0 = ac ? ac.currentTime + .05 : 0; src?.start(a0); let n = 0, prev = 0;
    await new Promise(ok => { const go = now => { const wall = (now - t0) / 1000, t = ac ? ac.currentTime - a0 : wall; if (wall - t > 8) bail('rec'); /* cuts follow the music's own clock */ if (!cv.isConnected || run !== S.run) bail('left'); if (dead || t >= secs) return ok(); if (t - prev > 1 / 34 || !n) { prev = t; frame(Math.max(0, t)); n++; onP(t / secs, Math.ceil(secs - t)); } requestAnimationFrame(go); }; const iv = setInterval(() => { if (dead) { clearInterval(iv); ok(); } }, 300); stopAll.push(() => clearInterval(iv)); requestAnimationFrame(go); });
    await new Promise(ok => { rec.onstop = ok; setTimeout(ok, 6000); try { rec.stop(); } catch { ok(); } }); if (dead) throw dead;
    const type = (rec.mimeType || types[0]).split(';')[0], blob = new Blob(chunks, { type }); if (blob.size < 20000) throw Error('empty');
    return { blob, type, ext: type.includes('mp4') ? 'mp4' : 'webm', secs, fps: n / secs, noSound, big: K === 1 };
  } finally { dead ||= Error('done'); stopAll.forEach(f => f()); for (const b of bm.values()) shut(b); ac?.close?.(); lock?.release?.().catch(() => { }); }
}

/* ---- saving ---- */
const fileOf = (blob, name) => new File([blob], name, { type: blob.type });
const canShare = f => { try { return !!navigator.canShare?.({ files: [f] }); } catch { return false; } };
function saveBtns(blob, name, u, what) { // share sheet when the phone has one ("Save Video" is in there), plain download otherwise
  const f = fileOf(blob, name), sh = canShare(f);
  return h('div', { class: 'row' }, sh && h('button', { class: 'btn pri grow', onclick: async () => { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') J.toast('Sharing did not open. Close other apps and try again.'); } } }, `Save or share ${what}`), (!sh || !isIOS) && h('a', { class: 'btn grow' + (sh ? '' : ' pri'), href: u, download: name, style: 'text-align:center' }, sh ? 'Download' : `Download ${what}`));
}

/* ---- screens ---- */
const css = `.wr-faces{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:14px 10px}.wr-f{border:0;background:none;color:var(--ink);font:600 15px/1.25 Body,Arabic,system-ui;padding:0;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0}.wr-f img,.wr-f .ph{width:84px;height:84px;border-radius:50%;object-fit:cover;border:3px solid var(--card);background:var(--line)}.wr-f.me img{border-color:var(--acc)}.wr-f span{max-width:100%;overflow-wrap:anywhere}.wr-f small{display:block;color:var(--mut);font-weight:500;font-size:14px}
.wr-st{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;border-radius:24px;overscroll-behavior-x:contain}.wr-st::-webkit-scrollbar{display:none}.wr-st img{flex:none;width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:24px;scroll-snap-align:center;scroll-snap-stop:always;display:block}.wr-wrap{width:min(100%,360px);margin:0 auto;display:flex;flex-direction:column;gap:12px}.wr-dots{display:flex;gap:5px}.wr-dots i{flex:1;height:5px;border-radius:5px;background:var(--line)}.wr-dots i.on{background:var(--acc)}
.wr-cv{width:min(100%,280px);aspect-ratio:9/16;margin:0 auto;display:block;border-radius:22px;background:var(--line)}.wr-op{flex:1 1 130px;text-align:start;border-radius:18px;line-height:1.3;padding:12px 15px;min-height:64px}.wr-pic{display:inline-flex;align-items:center;gap:8px;padding:5px 15px 5px 6px}.wr-pic img{width:34px;height:34px;border-radius:50%}.wr-op small{display:block;font-weight:500;font-size:14px;opacity:.85;margin-top:3px}.wr-ph{font-size:14px;color:var(--mut);display:flex;gap:9px;align-items:flex-start}.wr-ph svg{flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;margin-top:1px}`;
const card = (...k) => h('section', { class: 'card' }, ...k);
const priv = () => h('p', { class: 'wr-ph' }, h('span', { html: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.500" width="14" height="10" rx="3"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/></svg>', style: 'display:grid' }), 'Your photos and the faces in them never leave this phone, and nothing is saved. Close the page and it all goes away.');
const headFocus = () => { const e = root?.querySelector('h2'); if (e) { e.tabIndex = -1; e.style.outline = 'none'; e.focus({ preventScroll: true }); } scrollTo(0, 0); };
let shown = 0; // the second half of a double tap must not hit whatever button just appeared there
function view(keep) { if (!root?.isConnected) return; shown = Date.now(); const y = scrollY; root.replaceChildren(...SCREENS[S.step]().filter(Boolean)); keep ? scrollTo(0, y) : headFocus(); }
function reset() { S.run++; [...urls].forEach(drop); Object.assign(S, { step: 'start', photos: [], faces: [], groups: [], me: null, skipped: 0, capped: 0, undo: null, cards: null, none: false, faceErr: false, noFaces: false, video: null, vurl: null, all: false, reel: { who: 'all', style: 'film', music: 'none', title: '' } }); view(); }
const startOver = () => { const close = J.sheet('Start over?', h('p', {}, 'This clears the photos, names and video from this page. The photos on your phone are not touched. Save your video first if you want to keep it.'), h('button', { class: 'btn pri full', onclick: () => { close(); reset(); } }, 'Start over')); };
function picker(text) {
  let at = Date.now(); const inp = h('input', { type: 'file', accept: 'image/*', multiple: true, 'aria-label': 'Pick photos', style: 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none', tabindex: '-1', onchange: () => { const f = [...inp.files]; if (f.length) { S.none = false; S.skipped = 0; S.photos = []; readPhotos(f, at); } } });
  return h('div', { style: 'position:relative' }, inp, h('button', { class: 'btn pri full', onclick: () => { at = Date.now(); inp.value = ''; inp.click(); } }, text));
}
let progEl; const tickProg = () => { if (!progEl?.isConnected) return; const [a, b] = S.prog, t = S.step === 'scan' && a > 4 && (Date.now() - S.t0) / a * (b - a) / 1000; progEl.replaceChildren(h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Progress', 'aria-valuemin': 0, 'aria-valuemax': b, 'aria-valuenow': a }, h('i', { style: `width:${a / b * 100}%` })), h('p', { class: 'muted' }, S.step === 'scan' && S.loading ? 'Getting the face finder ready. The first time takes a little longer.' : `Photo ${Math.min(a + 1, b)} of ${b}${t > 8 ? `, about ${t > 75 ? Math.round(t / 60) + ' min' : Math.ceil(t / 5) * 5 + ' seconds'} left` : ''}`)); };
const notes = () => { const n = [], fd = S.photos.filter(p => p.file).length, no = S.photos.filter(p => !p.date).length; if (S.skipped) n.push(`${plural(S.skipped, 'file')} could not be opened and ${S.skipped === 1 ? 'was' : 'were'} skipped.`); if (S.capped) n.push(`This works with ${MAX} photos at a time, so the last ${S.capped} were left out.`); if (fd) n.push(`${plural(fd, 'photo')} had no date inside, so I used the file date.`); if (no) n.push(`${plural(no, 'photo')} had no date, so ${no === 1 ? 'it is' : 'they are'} not in the month count.`); return n.length ? h('p', { class: 'muted small' }, n.join(' ')) : null; };
const toCards = async () => { S.step = 'building'; view(); const run = ++S.run; try { S.cards?.forEach(c => drop(c.url)); const c = await buildCards(); if (run !== S.run) return; S.cards = c; S.step = 'recap'; } catch (e) { console.error(e); if (run !== S.run) return; S.step = S.noFaces ? 'choose' : 'people'; J.toast('The cards did not finish. Try again with fewer photos.'); } view(); };

function person(g) {
  const nm = h('input', { class: 'inp', value: g.name, maxlength: 24, autocomplete: 'off', placeholder: 'First name or nickname' });
  const keep = () => { g.name = nm.value.trim(); }, act = f => () => { keep(); f(); close(); view(true); }, on = [...S.groups].filter(o => o !== g).sort((a, b) => gd(g, a) - gd(g, b)).slice(0, 12);
  const merge = o => act(() => { S.undo = S.groups.map(x => ({ ...x, faces: x.faces.slice() })); S.undo.me = S.me; o.faces = [...o.faces, ...g.faces]; o.name ||= g.name; if (S.me === g.id) S.me = o.id; o.hide = o.hide && g.hide; o.skip = o.skip || g.skip; if (g.best.q > o.best.q) { o.best = g.best; o.crop = g.crop; o.url = g.url; } S.groups = S.groups.filter(x => x !== g); J.toast('Merged'); });
  const close = J.sheet(label(g), h('form', { class: 'stack', onsubmit: e => { e.preventDefault(); act(() => { })(); } }, h('div', { class: 'row' }, g.url && h('img', { src: g.url, alt: '', style: 'width:96px;height:96px;border-radius:50%' }), h('p', { class: 'grow' }, `In ${plural(inG(g).size, 'photo')}`)), h('label', { class: 'f' }, 'Name', nm), h('button', { class: 'btn pri full' }, 'Done')),
    h('button', { class: 'btn full', onclick: act(() => { S.me = S.me === g.id ? null : g.id; }) }, S.me === g.id ? 'This is not me' : 'This is me'),
    on.length ? h('div', { class: 'stack' }, h('h3', {}, 'Same person as someone else?'), h('p', { class: 'muted small' }, 'Tap them to put both together. The closest matches come first.'), h('div', { class: 'wr-faces' }, on.map(o => h('button', { class: 'wr-f', type: 'button', 'aria-label': 'Merge with ' + label(o), onclick: merge(o) }, o.url ? h('img', { src: o.url, alt: '' }) : h('i', { class: 'ph' }), h('span', {}, label(o)))))) : null,
    g.hide || g.skip ? h('button', { class: 'btn full', onclick: act(() => { g.hide = g.skip = false; }) }, 'Bring back') : h('div', { class: 'stack' }, h('button', { class: 'btn full', onclick: act(() => { g.hide = true; if (S.me === g.id) S.me = null; }) }, 'Hide from the list'), h('button', { class: 'btn full', onclick: act(() => { g.skip = true; if (S.me === g.id) S.me = null; }) }, 'Leave out every photo of them')));
}
const faceBtn = g => h('button', { class: 'wr-f' + (S.me === g.id ? ' me' : ''), onclick: () => person(g) }, g.url ? h('img', { src: g.url, alt: '' }) : h('i', { class: 'ph' }), h('span', {}, label(g), h('small', {}, S.me === g.id && g.name ? 'Me' : plural(inG(g).size, 'photo'))));

const SCREENS = {
  start: () => [card(h('h2', {}, 'Pick your photos'), S.none && h('p', { style: 'color:var(--warn)', role: 'alert' }, 'None of those files could be opened. Pick photos from your camera roll and try again.'), h('p', {}, `Choose up to ${MAX}. You get story cards with your numbers and your people, then a short video you can post.`), picker('Pick photos'), h('p', { class: 'muted small' }, 'With a lot of photos, your phone can take a minute to hand them over. Keep this page open.'), priv())],
  reading: () => [card(h('h2', {}, 'Opening your photos'), progEl = h('div', { class: 'stack' }), h('button', { class: 'btn', onclick: reset }, 'Cancel'), priv()), void setTimeout(tickProg)],
  choose: () => [card(h('h2', {}, `${plural(S.photos.length, 'photo')} ready`), S.faceErr && h('p', { style: 'color:var(--warn)', role: 'alert' }, 'The face finder did not load. Check your connection and try again, or keep going without it.'), h('p', {}, 'Want to see who is in them the most? Finding faces happens on this phone. It downloads about 9 MB the first time, so use Wi‑Fi if you can.'), h('button', { class: 'btn pri full', onclick: () => { S.noFaces = false; scan(); } }, S.faceErr ? 'Try again' : 'Find my people'), h('button', { class: 'btn full', onclick: () => { S.run++; S.noFaces = true; S.faces = []; S.groups = []; S.me = null; S.photos.forEach(p => p.faces = []); toCards(); } }, 'Skip faces'), notes(), priv()), h('button', { class: 'btn', onclick: startOver }, 'Start over')],
  scan: () => [card(h('h2', {}, 'Finding your people'), progEl = h('div', { class: 'stack' }), h('p', { class: 'muted small' }, 'Keep this page open. The screen may feel slow while it works.'), h('button', { class: 'btn', onclick: () => { if (S.loading) { S.run++; S.step = 'choose'; view(); } else { S.stop = true; J.toast('Stopping after this photo'); } } }, 'Stop here'), priv()), void setTimeout(tickProg)],
  people() {
    const seen = S.groups.filter(g => !g.hide && !g.skip), many = seen.filter(g => inG(g).size > 1), once = seen.filter(g => inG(g).size < 2), gone = S.groups.filter(g => g.hide || g.skip), all = S.all || many.length < 3;
    if (!S.groups.length) return [card(h('h2', {}, 'No faces found'), h('p', {}, 'That happens when faces are small, turned away or covered. You can still get your months, a collage and a video.'), h('button', { class: 'btn pri full', onclick: toCards }, 'See my recap')), h('button', { class: 'btn', onclick: startOver }, 'Start over')];
    return [card(h('h2', {}, 'Who is who?'), h('p', { class: 'muted' }, S.me ? 'Tap a face to name them, merge doubles or hide someone.' : 'Tap your own face first and choose “This is me”. Then name, merge or hide the others.'), h('div', { class: 'wr-faces' }, (all ? seen : many).map(faceBtn)), !all && once.length > 0 && h('button', { class: 'btn', onclick: () => { S.all = true; view(true); } }, `Show ${plural(once.length, 'face')} seen once`), S.undo && h('button', { class: 'btn', onclick: () => { S.me = S.undo.me; S.groups = [...S.undo]; S.undo = null; view(true); } }, 'Undo last merge'), h('button', { class: 'btn pri full', onclick: toCards }, 'See my recap'), notes(), priv()),
      gone.length > 0 && card(h('h2', {}, 'Hidden'), h('div', { class: 'wr-faces' }, gone.map(faceBtn))), h('button', { class: 'btn', onclick: startOver }, 'Start over')];
  },
  building: () => [card(h('h2', {}, 'Putting it together'), h('p', { class: 'muted' }, 'A few seconds.'))],
  recap() {
    const c = S.cards; let i = 0; const st = h('div', { class: 'wr-st', tabindex: 0, role: 'group', 'aria-label': 'Recap cards, swipe sideways' }, c.map(x => h('img', { src: x.url, alt: x.alt }))), dots = h('div', { class: 'wr-dots', 'aria-hidden': 'true' }, c.map((_, k) => h('i', { class: k ? '' : 'on' }))), save = h('div'), go = d => st.scrollTo({ left: clamp(i + d, 0, c.length - 1) * (st.clientWidth + 12), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    const prev = h('button', { class: 'btn grow', onclick: () => go(-1) }, 'Back'), next = h('button', { class: 'btn grow', onclick: () => go(1) }, 'Next'), show = () => { dots.childNodes.forEach((d, k) => d.classList.toggle('on', k <= i)); prev.disabled = !i; next.disabled = i === c.length - 1; save.replaceChildren(saveBtns(c[i].blob, `recap-${i + 1}.jpg`, c[i].url, 'this card')); };
    st.addEventListener('scroll', () => { const n = Math.round(st.scrollLeft / (st.clientWidth + 12)); if (n !== i && c[n]) { i = n; show(); } }, { passive: true }); show();
    return [card(h('h2', {}, 'Your recap'), h('div', { class: 'wr-wrap' }, dots, st, h('div', { class: 'row' }, prev, next), save)), reelCard(), h('div', { class: 'row' }, !S.noFaces && h('button', { class: 'btn grow', onclick: () => { S.step = 'people'; view(); } }, 'Back to people'), S.noFaces && h('button', { class: 'btn grow', onclick: () => { S.step = 'choose'; view(); } }, 'Find my people'), h('button', { class: 'btn grow', onclick: startOver }, 'Start over'))];
  }
};
let sample; const hush = () => { sample?.close?.(); sample = null; };
function reelCard() {
  const box = h('section', { class: 'card' }), R = S.reel, can = MIME(false).length > 0;
  const op = (k, v, t, s, im) => h('button', { class: 'chip' + (s ? ' wr-op' : im ? ' wr-pic' : ''), 'aria-pressed': 'false', 'data-k': k, 'data-v': v, onclick: () => { R[k] = v; paint(); } }, im && h('img', { src: im, alt: '' }), t, s && h('small', {}, s));
  const who = (q => [...q.filter(g => g.name || g.id === S.me), ...q.filter(g => !g.name && g.id !== S.me).slice(0, 5)])(people().filter(g => cnt(g) > 1)), M = months(); if (R.who !== 'all' && !who.some(g => 'g' + g.id === R.who) && !M.some(m => 'm' + m[0] === R.who)) R.who = 'all';
  const info = h('p', { class: 'muted small' }), stage = h('div', { class: 'stack' }), title = h('input', { class: 'inp', value: R.title, maxlength: 40, placeholder: 'Like: Best summer yet', oninput: () => { R.title = title.value; } });
  const paint = () => { box.querySelectorAll('[data-k]').forEach(b => { const on = R[b.dataset.k] === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); const n = sel().list.length; info.textContent = `${plural(n, 'photo')} to choose from.`; };
  const make = async () => {
    shown = Date.now(); hush(); const cv = h('canvas', { class: 'wr-cv', role: 'img', 'aria-label': 'Your video while it records' }), bar = h('i', { style: 'width:0' }), tx = h('p', { class: 'muted' }, 'Getting ready'); drop(S.vurl); S.video = S.vurl = null;
    stage.replaceChildren(cv, h('div', { class: 'bar' }, bar), tx, h('button', { class: 'btn', onclick: () => { S.run++; } }, 'Cancel')); form.style.display = 'none'; cv.scrollIntoView({ block: 'center' });
    try { S.video = await makeReel(cv, (p, s) => { bar.style.width = p * 100 + '%'; const m = `Recording. ${plural(s, 'second')} left. Keep this page open.`; if (tx.textContent !== m) tx.textContent = m; }); S.vurl = url(S.video.blob); done(); }
    catch (e) { form.style.display = ''; const m = { left: '', hidden: 'The recording stopped because the page was in the background. Keep it open and make the video again.' }[e.message] ?? 'The video did not record on this phone. Close other apps and try again, or save a collage instead.'; if (m) console.warn('reel', e); stage.replaceChildren(...(m ? [h('p', { style: 'color:var(--warn)', role: 'alert' }, m), e.message !== 'hidden' && still()].filter(Boolean) : [])); }
    finally { free(cv); }
  };
  const done = () => { shown = Date.now(); const v = S.video; form.style.display = 'none'; stage.replaceChildren(...[h('video', { class: 'wr-cv', src: S.vurl, controls: true, playsinline: true, preload: 'metadata' }), v.noSound && h('p', { class: 'muted small' }, 'The music did not start on this phone, so this one is silent.'), v.fps < 17 && v.big && h('p', { class: 'muted small' }, 'It may look a little choppy. A smaller size runs smoother.'), saveBtns(v.blob, 'recap.' + v.ext, S.vurl, 'video'), isIOS && canShare(fileOf(v.blob, 'recap.' + v.ext)) && h('p', { class: 'muted small' }, 'Tap Save or share, then choose “Save Video” to put it in your camera roll.'), v.ext === 'webm' && h('p', { class: 'muted small' }, 'This browser saves videos as WebM. If an app will not take it, open this page in the newest Chrome or Safari and make it again.'), h('button', { class: 'btn full', onclick: () => { if (v.fps < 17) S.small = true; drop(S.vurl); S.video = S.vurl = null; stage.replaceChildren(); form.style.display = ''; } }, v.fps < 17 && v.big ? 'Make it again, smaller' : 'Make another')].filter(Boolean)); };
  const still = () => { const w = h('div', { class: 'stack' }); w.append(h('button', { class: 'btn full', onclick: async e => { const b = e.currentTarget; b.disabled = true; try { const s = sel(), im = await collage(s.list, R.title.trim(), s.g), u = url(im); w.replaceChildren(h('img', { class: 'wr-cv', src: u, alt: 'Your collage' }), saveBtns(im, 'collage.jpg', u, 'collage')); } catch { b.disabled = false; J.toast('The collage did not finish. Try again.'); } } }, 'Make a collage to save')); return w; };
  const hear = h('button', { class: 'btn full', onclick: async () => { if (sample) { hush(); hear.textContent = 'Play a sample'; return; } const id = R.music === 'none' ? 'skip' : R.music, A = window.AudioContext || window.webkitAudioContext; try { const ac = sample = new A(); ac.resume(); hear.textContent = 'Stop'; const b = await song(id, 20); if (sample !== ac) return; const s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.onended = () => { if (sample === ac) { hush(); hear.textContent = 'Play a sample'; } }; s.start(); } catch { hush(); hear.textContent = 'Play a sample'; J.toast('Sound did not start. Check your volume and try again.'); } } }, 'Play a sample');
  const form = h('div', { class: 'stack' }, h('h3', {}, 'Who or when'), h('div', { class: 'row' }, op('who', 'all', 'Everyone'), who.map(g => op('who', 'g' + g.id, label(g), null, g.url)), M.length > 1 && M.slice(-12).map(m => op('who', 'm' + m[0], mname(m[0], 1)))), info,
    can && [h('h3', {}, 'Style'), h('div', { class: 'row', style: 'align-items:stretch' }, Object.entries(STYLES).map(([k, [t, s]]) => op('style', k, t, s)))], h('label', { class: 'f' }, 'Title, if you want one', title),
    can ? [h('h3', {}, 'Music'), h('div', { class: 'row' }, op('music', 'none', 'No music'), Object.entries(TRACKS).map(([k, t]) => op('music', k, t.name))), h('p', { class: 'muted small' }, 'Pick no music if you want to add a trending sound when you post.'), hear, h('button', { class: 'btn pri full', onclick: make }, 'Make my video'), h('p', { class: 'muted small' }, 'It records as it plays, so it takes about 15 to 25 seconds.')] : [h('p', {}, 'This browser cannot make videos. You can save a collage instead, or update your phone to get videos.'), still()]);
  box.append(h('h2', {}, can ? 'Make a video' : 'Make a collage'), form, stage); paint(); if (S.video) done(); return box;
}

const INFO = {
  'Photo recap': 'Turns photos from your phone into story cards and a short video. Tap the button to start.',
  'Pick your photos': 'The first step. Tap Pick photos and choose the ones you want from your phone.',
  'Opening your photos': 'It is getting your photos ready. Wait for the bar to fill up, or tap Cancel to stop.',
  'Finding your people': 'It is looking for faces in your photos, only on this phone. Keep the page open, or tap Stop here.',
  'No faces found': 'It could not see any faces in these photos. Tap See my recap to go on without them.',
  'Who is who?': 'The people in your photos. Tap your own face first, then tap others to give them a name.',
  'Hidden': 'People you left out. Tap a face to bring them back.',
  'Putting it together': 'Your cards are being made. This only takes a few seconds.',
  'Your recap': 'Your story cards are ready. Swipe sideways to see them all, and tap the button under a card to save it.',
  'Make a video': 'Makes a short video from your photos. Pick a style and music, then tap Make my video.',
  'Make a collage': 'Puts your photos together in one picture. Tap Make a collage to save.'
};
export default {
  title: 'Photo recap', short: 'Recap', icon: 'heart',
  about: 'Turns your photos into story cards and a short video to share. Tap Pick photos to start. Nothing leaves your phone.',
  info: t => INFO[t] || (/^\d+ photos? ready/.test(t) ? 'Your photos are in. Tap Find my people to see who shows up most, or Skip faces to go straight to the cards.' : undefined),
  mount(el, j) { J = j; h = j.h; hush(); root = h('div', { class: 'stack' }); root.addEventListener('click', e => { if (Date.now() - shown < 450) { e.stopPropagation(); e.preventDefault(); } }, true); el.append(h('style', {}, css), root); view(); },
  home(el, j) { const n = S.photos.length; el.append(j.h('section', { class: 'card' }, j.h('h2', {}, 'Photo recap'), j.h('p', { class: 'muted' }, n ? `${plural(n, 'photo')} still open. Pick up where you left off.` : 'Turn your camera roll into story cards and a video of you and your favorite people.'), j.h('button', { class: 'btn', onclick: () => j.go('star') }, n ? 'Keep going' : 'Make my recap'))); }
};
