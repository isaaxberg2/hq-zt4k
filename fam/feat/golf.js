// Golf swing analyzer. Everything runs on the phone: the video is never uploaded, only the numbers are kept.

/* ---- Math (no page needed, so it can be tested alone) ---- */
// A frame is { t, p } where p is 33 body points [x, y, seen]. x and y share one scale: the video height is 1.
const P = { nose: 0, earL: 7, earR: 8, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28, heL: 29, heR: 30, toL: 31, toR: 32 };
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.min(a[2], b[2])];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const blend = pts => { let w = 0, x = 0, y = 0, m = 0; for (const q of pts) { const k = q[2] ** 2 + 1e-4; w += k; x += q[0] * k; y += q[1] * k; m = Math.max(m, q[2]); } return [x / w, y / w, m]; };
const med = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : NaN; };
const headOf = p => blend([p[P.nose], p[P.earL], p[P.earR]]);
const handsOf = p => blend([p[P.wrL], p[P.wrR]]);
const shOf = p => mid(p[P.shL], p[P.shR]), hipOf = p => mid(p[P.hipL], p[P.hipR]);
const spineDeg = p => { const s = shOf(p), k = hipOf(p); return Math.atan2(s[0] - k[0], k[1] - s[1]) * 180 / Math.PI; };

export function smooth(frames, sig) {
  return frames.map((f, i) => {
    const out = f.p.map(() => [0, 0, 0]), W = f.p.map(() => 0); let ws = 0;
    for (const step of [-1, 1]) for (let j = step < 0 ? i : i + 1; j >= 0 && j < frames.length; j += step) {
      const d = (frames[j].t - f.t) / sig; if (Math.abs(d) > 2.5) break;
      const g = Math.exp(-d * d / 2); ws += g;
      frames[j].p.forEach((q, k) => { const w = g * (q[2] ** 2 + .003); W[k] += w; out[k][0] += q[0] * w; out[k][1] += q[1] * w; out[k][2] += q[2] * g; });
    }
    return { t: f.t, p: out.map((o, k) => [o[0] / W[k], o[1] / W[k], o[2] / ws]) };
  });
}

// Finds start, top, impact and finish from how the hands move. Returns null when there is no swing shape.
export function findMoments(fr, raw, sig) {
  const n = fr.length; if (n < 12) return null;
  const hd = fr.map(f => handsOf(f.p)), H = hd.map(q => -q[1]);
  const torso = med(fr.map(f => dist(shOf(f.p), hipOf(f.p)))); if (!(torso > .03)) return null;
  const v = fr.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); return dist(hd[b], hd[a]) / Math.max(1e-6, fr[b].t - fr[a].t); });
  const pre = [], post = []; let m = -9; for (let i = 0; i < n; i++) pre[i] = m = Math.max(m, H[i]); m = -9; for (let i = n - 1; i >= 0; i--) post[i] = m = Math.max(m, H[i]);
  // Impact: the low point with high hands both before it and after it
  let im = -1, best = 0; for (let i = 2; i < n - 2; i++) { if (H[i] > H[i - 1] || H[i] > H[i + 1]) continue; const s = Math.min(pre[i] - H[i], post[i] - H[i]) * (1 + .25 * v[i] / Math.max(...v)); if (s > best) { best = s; im = i; } }
  if (im < 0 || best < torso * .45) return null;
  let top = 0; for (let i = 0; i < im; i++) if (H[i] >= H[top]) top = i;
  const range = H[top] - H[im];
  // Start: walk back from the top to the last moment the hands were still
  let i = top; while (i > 0 && H[i] > H[im] + range * .3) i--;
  const vmax = Math.max(...v.slice(i, top + 1)); let st = i; for (let j = i; j >= 0; j--) { if (v[j] < v[st]) st = j; if (v[j] < vmax * .1) { st = j; break; } if (H[j] > H[im] + range * .45) break; }
  let hi = im; for (let j = im; j < n; j++) if (H[j] > H[hi]) hi = j;
  let fi = n - 1; const vp = Math.max(...v.slice(top, Math.min(n, hi + 1))); for (let j = im + 1; j < n; j++) if (H[j] > H[im] + range * .45 && v[j] < vp * .12) { fi = j; break; }
  if (st >= top || top >= im) return null;
  let tT = fr[top].t, tI = fr[im].t;
  if (raw) { // heavy smoothing pulls the turning points a frame or so, so look again with less of it
    const pickT = (k, c, sg) => { const l = smooth(raw.filter(f => Math.abs(f.t - c) < sig * 6), sig * k).filter(f => Math.abs(f.t - c) <= sig * 1.8); return l.length ? l.reduce((a, f) => sg * handsOf(f.p)[1] > sg * handsOf(a.p)[1] ? f : a).t : c; };
    tT = pickT(.7, tT, -1); tI = pickT(.35, tI, 1); if (tT >= tI) { tT = fr[top].t; tI = fr[im].t; }
  }
  return { address: fr[st].t, top: tT, impact: tI, finish: fr[Math.max(fi, im + 1)].t };
}

export const tempoOf = m => m && m.address != null && m.top > m.address && m.impact > m.top ? { back: m.top - m.address, down: m.impact - m.top, ratio: (m.top - m.address) / (m.impact - m.top) } : null;
export const nearest = (fr, t) => { let a = 0, b = fr.length - 1; while (b - a > 1) { const c = (a + b) >> 1; fr[c].t <= t ? a = c : b = c; } return Math.abs(fr[a].t - t) <= Math.abs(fr[b].t - t) ? a : b; };
function poseNear(fr, a, b) { // middle value of every point between two times
  let s = fr.filter(f => f.t >= a && f.t <= b); if (!s.length) s = [fr[nearest(fr, (a + b) / 2)]];
  return s[0].p.map((_, k) => [0, 1, 2].map(c => med(s.map(f => f.p[k][c]))));
}

// How well the camera saw the body, 0 to 1
export function quality(fr, tried) {
  if (!fr.length) return 0;
  const ok = fr.filter(({ p }) => Math.max(p[P.shL][2], p[P.shR][2]) > .6 && Math.max(p[P.hipL][2], p[P.hipR][2]) > .6 && Math.max(p[P.wrL][2], p[P.wrR][2]) > .35 && Math.max(p[P.anL][2], p[P.anR][2]) > .4).length;
  return ok / Math.max(tried || 0, fr.length);
}

export function measure(fr, m, { view, hand }) {
  const tempo = tempoOf(m); if (!tempo) return null;
  const g = Math.min(.12, tempo.back * .15), A = poseNear(fr, m.address - g * 1.5, m.address), T = poseNear(fr, m.top - g / 4, m.top + g / 4), I = poseNear(fr, m.impact - g / 6, m.impact + g / 6);
  const torso = dist(shOf(A), hipOf(A)), shW = Math.abs(A[P.shL][0] - A[P.shR][0]), hipW = Math.abs(A[P.hipL][0] - A[P.hipR][0]);
  const out = { tempo, torso, shW, wide: shW / torso };
  const ha = headOf(A), swing = fr.filter(f => f.t >= m.address && f.t <= m.impact), face = view === 'face';
  // Plus means toward the target (face-on) or toward the ball (down the line). Read from the body, so a mirrored video still works.
  const lead = hand === 'left' ? -1 : 1, feet = A[P.toL][0] + A[P.toR][0] - A[P.heL][0] - A[P.heR][0];
  const dir = face ? Math.sign(A[P.shL][0] - A[P.shR][0]) * lead || 1 : Math.sign(feet) || 1;
  const unit = face ? Math.max(shW, torso * .5) : torso;
  const shift = q => ({ side: (headOf(q)[0] - ha[0]) * dir / unit, up: (ha[1] - headOf(q)[1]) / torso });
  out.headTop = shift(T); out.headImpact = shift(I); out.headMax = Math.max(0, ...swing.map(f => dist(headOf(f.p), ha))) / unit; out.dir = dir;
  const sg = face ? 1 : dir; out.spineA = spineDeg(A) * sg; out.spineT = spineDeg(T) * sg; out.spineI = spineDeg(I) * sg; out.spineChange = out.spineI - out.spineA;
  const seen = (q, a, b) => Math.min(q[a][2], q[b][2]) > .6;
  const turn = (a, b, w0) => { const w = Math.abs(T[a][0] - T[b][0]), flip = (T[a][0] - T[b][0]) * (A[a][0] - A[b][0]) < 0; return flip ? 90 : Math.round(Math.acos(Math.min(1, w / w0)) * 180 / Math.PI / 5) * 5; };
  if (face && out.wide > .45) { if (seen(A, P.shL, P.shR) && seen(T, P.shL, P.shR)) out.shTurn = turn(P.shL, P.shR, shW); if (seen(A, P.hipL, P.hipR) && seen(T, P.hipL, P.hipR)) out.hipTurn = turn(P.hipL, P.hipR, hipW); }
  out.viewOff = face ? out.wide < .3 : out.wide > .62;
  out.handOff = face && Math.abs(handsOf(T)[0] - hipOf(A)[0]) > torso * .25 && Math.sign(handsOf(T)[0] - hipOf(A)[0]) === dir;
  return out;
}

const DRILLS = {
  quick: ['Your downswing starts too soon after your backswing', 'Slow the way back so the club has time to get set at the top.', 'Say "one, two, three" on the way back and "one" on the way down. Make 10 swings without a ball, then hit 10 balls at 70 percent keeping the same count.'],
  slow: ['Your backswing takes very long compared to your downswing', 'A smoother, unbroken backswing is easier to repeat.', 'Feet together, half swings, back and through without stopping. Do 10, then take your normal stance and keep that flow.'],
  sway: ['Your head slides away from the target on the way back', 'Turn around your middle instead of moving sideways. It makes it easier to hit the ball first.', 'Stand with your trail hip an inch from a wall or golf bag. Make slow backswings where the hip turns and never pushes into it. Do 15.'],
  ahead: ['Your head gets ahead of the ball by impact', 'Keep your head back while your hips move toward the target.', 'Put a tee in the ground under your lead ear at address. Make half swings and keep your head behind the tee until the ball is gone. Do 15.'],
  stand: ['You stand up out of your posture before impact', 'When your chest lifts, the club has to find the ball a new way every time.', 'Set up with your backside just touching a wall or chair. Make slow swings and keep touching it through impact. Do 15 with no ball, then 10 easy shots.'],
  dive: ['You bend over more as you come down', 'Diving toward the ball makes fat shots more likely.', 'Hold a club across your chest, get in your posture and turn back and through in front of a mirror. Keep the same bend at your hips. Do 15.'],
  dip: ['Your head drops during the swing', 'A steadier height helps you hit the ground in the same place.', 'Swing in front of a mirror or window with a piece of tape at the top of your head. Do 15 slow swings and stay level with the tape.'],
  rise: ['Your head rises during the swing', 'A steadier height helps you hit the ball in the middle of the face.', 'Swing in front of a mirror or window with a piece of tape at the top of your head. Do 15 slow swings and stay level with the tape.'],
  turn: ['Your shoulders do not turn very far', 'A fuller turn gives you speed without swinging harder.', 'Hold a club across your shoulders in your golf posture. Turn until the club points at the ball side of your stance, hold two seconds, and repeat 15 times.'],
  early: ['Your head moves toward the target on the way back', 'Staying a little behind the ball at the top makes it easier to swing through it.', 'At address, feel a bit more weight on the inside of your trail foot. Make slow backswings and stop at the top with your chest over that foot. Do 15.'],
  hang: ['Your head falls back, away from the target, by impact', 'Hanging back can lead to fat and thin shots.', 'Make slow half swings and finish with your weight on your lead foot, your trail heel up and your chest facing the target. Hold two seconds. Do 15.'],
  some: ['No one big thing stands out', 'You did move some between the start and impact. Look at the numbers below and see if they shrink next time.', 'Film three more from the same spot and see if the numbers stay close. Doing the same thing every time is the goal.'],
  good: ['Nothing stands out in these numbers', 'Save this swing as the one to copy.', 'Film three more from the same spot and see if the numbers stay close. Doing the same thing every time is the goal.']
};
const CALM = k => k === 'good' || k === 'some';
export function advice(x, { view, slowmo }) {
  const c = [], add = (k, n) => n > 1 && c.push([k, n]), r = x.tempo.ratio;
  if (!slowmo && x.tempo.down < .5) { add('quick', r < 2.3 ? 2.3 / r : 0); add('slow', r > 4.2 ? r / 4.2 : 0); } // slow-motion clips can change speed partway
  if (view === 'face') { add('sway', -x.headTop.side / .3); add('early', x.headTop.side / .35); add('ahead', x.headImpact.side / .25); add('hang', -x.headImpact.side / .45); if (x.shTurn != null) add('turn', x.shTurn < 60 ? 1 + (60 - x.shTurn) / 60 : 0); }
  else { add('stand', -x.spineChange / 9); add('dive', x.spineChange / 10); }
  const big = [x.headTop, x.headImpact].sort((a, b) => Math.abs(b.up) - Math.abs(a.up))[0].up; add('dip', -big / .18); add('rise', big / .16);
  c.sort((a, b) => b[1] - a[1]); const steady = !(x.headMax >= .25) && Math.abs(x.spineChange) < 5, k = c.length ? c[0][0] : steady ? 'good' : 'some', d = DRILLS[k]; const skip = CALM(k) && (slowmo || x.tempo.down >= .5) && (r < 2.3 || r > 4.2); return { k, title: skip && steady ? 'Your posture and head look steady' : d[0], why: skip ? (steady ? '' : d[1] + ' ') + 'I left tempo out, because slow-motion clips can change speed partway. Film one at normal speed to check it.' : d[1], drill: d[2] };
}

/* ---- Body tracker: loaded only after he taps Analyze ---- */
const FILES = { wasm: ['vision_wasm_internal.wasm', 13793926, 'application/wasm'], model: ['pose_full.task', 9397134, 'application/octet-stream'] };
let tracker, clockMs = 1;
async function grab(url, size, type, on) {
  let box = null; try { box = await caches.open('fam-pose-1'); const hit = await box.match(url); if (hit) { const b = await hit.blob(); if (b.size === size) { on(size); return new Blob([b], { type }); } } } catch { }
  const r = await fetch(url); if (!r.ok) throw new Error('missing ' + r.status);
  let blob; if (r.body?.getReader) { const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; on(n); } blob = new Blob(parts, { type }); } else blob = new Blob([await r.arrayBuffer()], { type });
  if (blob.size !== size) throw new Error('cut off');
  try { await box?.put(url, new Response(blob)); } catch { }
  return blob;
}
async function loadTracker(base, on) {
  if (tracker) return tracker;
  const lib = base + 'lib/pose/', got = [0, 0], total = FILES.wasm[1] + FILES.model[1], tell = () => on(Math.min(1, (got[0] + got[1]) / total));
  const [wasm, model, mod] = await Promise.all([grab(lib + FILES.wasm[0], FILES.wasm[1], FILES.wasm[2], n => { got[0] = n; tell(); }), grab(lib + FILES.model[0], FILES.model[1], FILES.model[2], n => { got[1] = n; tell(); }), import(lib + 'vision_bundle.mjs')]);
  const u = URL.createObjectURL(wasm);
  try { tracker = await mod.PoseLandmarker.createFromOptions({ wasmLoaderPath: lib + 'vision_wasm_internal.js', wasmBinaryPath: u }, { baseOptions: { modelAssetBuffer: new Uint8Array(await model.arrayBuffer()), delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1 }); } finally { URL.revokeObjectURL(u); }
  return tracker;
}

/* ---- Video helpers ---- */
const wait = ms => new Promise(r => setTimeout(r, ms));
function seek(v, t, limit = 2500) { // resolves with the time of the picture shown, or null if the phone never got there
  return new Promise(res => {
    let over = false, shown = null, ready = false; const end = x => { if (over) return; over = true; clearTimeout(tm); v.removeEventListener('seeked', on); res(x); };
    const tm = setTimeout(() => end(null), limit), on = () => { ready = true; if (shown != null || !v.requestVideoFrameCallback) return setTimeout(() => end(shown ?? v.currentTime), 12); setTimeout(() => end(shown ?? v.currentTime), 90); };
    v.addEventListener('seeked', on); v.requestVideoFrameCallback?.((_, d) => { shown = d.mediaTime; if (ready) end(shown); });
    v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - .01));
  });
}
async function openVideo(v, file) {
  const url = URL.createObjectURL(file);
  try {
    await new Promise((ok, no) => { const tm = setTimeout(() => no(new Error('slow')), 20000); v.onloadeddata = () => { clearTimeout(tm); ok(); }; v.onerror = () => { clearTimeout(tm); no(new Error('type')); }; v.src = url; v.load(); v.play().then(() => v.pause()).catch(() => { }); });
    v.pause(); if (!v.videoWidth) throw new Error('type');
    if (!isFinite(v.duration)) { v.currentTime = 1e7; for (let i = 0; i < 40 && !isFinite(v.duration); i++) await wait(50); if (!isFinite(v.duration)) throw new Error('type'); }
    return url;
  } catch (e) { URL.revokeObjectURL(url); v.removeAttribute('src'); throw e; }
}

const CSS = `.gf-stage{position:relative;align-self:center;width:100%;border-radius:18px;overflow:hidden;background:#000;line-height:0}.gf-stage video{position:absolute;inset:0;width:100%;height:100%}.gf-stage canvas{position:relative;width:100%;height:100%;display:block}.gf-stage.draw canvas{touch-action:none;cursor:crosshair}
.gf-r{width:100%;height:44px;margin:0;accent-color:var(--acc)}.gf-ctl{display:grid;grid-template-columns:1fr 1.5fr 1fr;gap:8px}.gf-ctl .btn{padding:10px 6px}.gf-m{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.gf-m .chip{padding:9px 2px;min-height:52px;border-radius:16px;line-height:1.25;font-size:14px}.gf-m .chip span{display:block;font-weight:500;font-size:14px}
.gf-n{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}.gf-n div{background:var(--card2);border:1px solid var(--line);border-radius:16px;padding:12px 14px;min-width:0}.gf-n b{display:block;font:700 25px/1.15 Display,system-ui}.gf-n span{display:block;font-size:14px;line-height:1.35}.gf-n span+b{margin-top:3px}.gf-n b+span{color:var(--mut);margin-top:3px}
.gf .chip,.gf .btn.sm{min-height:44px}.gf details{border-top:1px solid var(--line)}.gf summary{min-height:44px;display:flex;align-items:center;font-weight:600;cursor:pointer}.gf summary::after{content:"";width:9px;height:9px;margin:0 6px 4px auto;border:solid var(--mut);border-width:0 2px 2px 0;transform:rotate(45deg)}.gf details[open] summary::after{transform:rotate(225deg);margin-bottom:-4px}.gf .x{width:44px;height:44px}.gf label.btn:focus-within{outline:3px solid var(--acc2);outline-offset:2px}.gf label.btn input{position:absolute;opacity:0;width:1px;height:1px}`;
const NAMES = [['address', 'Start'], ['top', 'Top'], ['impact', 'Impact'], ['finish', 'Finish']];
const BONES = [[11, 12], [23, 24], [11, 23], [12, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];
const pct = n => Math.round(Math.abs(n) * 100) + '%', r1 = n => (Math.round(n * 10) / 10).toFixed(1), deg = n => Math.round(Math.abs(n)) + '°';
const FILM = 'film from the side at hip height, whole body in frame, good light';
const quiet = (J, f) => (J.quiet || (g => g()))(f); // saves that happen by themselves don't count for the Undo button
const INFO = {
  'Check a swing': 'Checks a video of your golf swing and tells you what to work on. Pick where the camera is, then tap Choose or record a video.',
  'Find the swing': 'Your video is longer than one swing. Slide the bar to just before you start, then tap Analyze this swing.',
  'Ready to check': 'Your video is ready. Tap Analyze this swing and wait a minute.',
  'About this video': 'Tell it how the video was filmed, so the numbers come out right. You can also pick a different video here.',
  'Checking your swing': 'It is looking at your video now. Keep this page open until the bar is full, or tap Stop.',
  'About the tracking': 'A note about what it could and could not see in your video. You can still mark the swing by hand below.',
  'Your swing': 'Watch your swing slowly with the lines drawn on it. Tap Play, or tap Start, Top, Impact or Finish to jump to that moment.',
  'The numbers': 'Your swing in numbers, like tempo and how much your head moved. Tap Ask Claude about this swing for a plan to practice.',
  'Your last swings': 'Your last 10 swings, so you can see if you are getting better. Tap the × to take one off the list.',
  'Swing check': 'Your latest swing and what to work on. Tap the button to check a new one.'
};
let tipNow = ''; // the headline of the advice on screen
let cur = null; // the open swing survives a switch to another tab

function build(J) {
  const { h, toast } = J, css = document.getElementById('gf-css') || document.head.appendChild(h('style', { id: 'gf-css' }, CSS));
  const opt = { view: 'face', hand: 'right', slowmo: false, ...J.get('golfopt', {}) };
  let v, url = null, stage, cv, cx, raw = [], fr = [], marks = {}, sel = 'address', phase = 'pick', win = [0, 0], run = 0, res = null, tip = null, note = '', conf = 0, lines = [], drawing = null, drawOn = false, rate = .25, id = null, playing = false, wanted = null, seeking = false, lastT = 0;
  const made = new Map(), dropped = new Set(); // swings checked and deleted since the page opened
  const keepSwings = l => quiet(J, () => J.set('swings', l.sort((a, b) => b.id - a.id).slice(0, 10)));
  let hold = 0; // stops a double tap on × from deleting two swings
  const show = { body: true, spine: true, head: true, path: true };
  const root = h('div', { class: 'stack gf' }), main = h('div', { class: 'stack' }), hist = h('div'); root.append(main, hist);
  const cap = () => opt.slowmo ? 20 : 6;

  /* drawing */
  function paint() {
    if (!cv || !v.videoWidth) return; const w = cv.width, H = cv.height; cx.drawImage(v, 0, 0, w, H);
    const css = getComputedStyle(document.documentElement), hot = css.getPropertyValue('--acc2').trim() || '#ff8a3c', k = Math.max(2, H / 260);
    const line = (pts, col, wd, dash) => { cx.lineCap = cx.lineJoin = 'round'; cx.setLineDash(dash || []); for (const [c, x] of [['rgba(0,0,0,.45)', wd + k * .9], [col, wd]]) { cx.strokeStyle = c; cx.lineWidth = x; cx.beginPath(); pts.forEach((q, i) => i ? cx.lineTo(q[0] * H, q[1] * H) : cx.moveTo(q[0] * H, q[1] * H)); cx.stroke(); } cx.setLineDash([]); };
    if (fr.length) {
      const f = fr[nearest(fr, lastT)], on = Math.abs(f.t - lastT) < (opt.slowmo ? .4 : .15), A = marks.address != null && fr[nearest(fr, marks.address)].p;
      const long = p => { const s = shOf(p), q = hipOf(p), dx = s[0] - q[0], dy = s[1] - q[1]; return [[q[0] - dx * .15, q[1] - dy * .15], [s[0] + dx * .55, s[1] + dy * .55]]; };
      if (show.path && marks.address != null) { const seg = (a, b, col) => { const q = fr.filter(x => x.t >= a && x.t <= b).map(x => handsOf(x.p)); if (q.length > 1) line(q, col, k); }; seg(marks.address, marks.top, '#fff'); seg(marks.top, marks.finish ?? win[1], hot); }
      if (show.head && A) { const q = headOf(A), r = dist(shOf(A), hipOf(A)) * .3; cx.lineWidth = k * 1.1; for (const [c, e] of [['rgba(0,0,0,.45)', k * .9], ['#fff', 0]]) { cx.strokeStyle = c; cx.lineWidth = k + e; cx.beginPath(); cx.arc(q[0] * H, q[1] * H, r * H, 0, 7); cx.stroke(); } }
      if (show.spine && A) line(long(A), '#fff', k * .9, [k * 3, k * 3]);
      if (on) { if (show.body) { for (const [a, b] of BONES) if (Math.min(f.p[a][2], f.p[b][2]) > .3) line([f.p[a], f.p[b]], '#8fe3ff', k * .9); for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) if (f.p[i][2] > .3) { cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(f.p[i][0] * H, f.p[i][1] * H, k * 1.3, 0, 7); cx.fill(); } } if (show.spine) line(long(f.p), hot, k * 1.2); }
    }
    for (const l of [...lines, drawing].filter(Boolean)) line(l, hot, k * 1.2);
  }
  const ui = {};
  const sync = () => { if (ui.range && document.activeElement !== ui.range || playing) ui.range.value = lastT; if (ui.range) { ui.range.setAttribute('aria-valuetext', r1(lastT - win[0]) + ' seconds'); ui.time.textContent = `${(lastT - win[0]).toFixed(2)} s`; } };
  async function to(t) { // latest request wins, so dragging stays smooth
    wanted = Math.min(win[1], Math.max(win[0], t)); lastT = wanted; sync(); if (seeking) return; seeking = true;
    while (wanted != null) { const x = wanted; wanted = null; await seek(v, x, 1200); if (wanted == null) lastT = x; paint(); } seeking = false; sync();
  }
  function stop() { playing = false; v?.pause(); if (ui.play) ui.play.textContent = 'Play'; }
  async function play() {
    if (playing) return stop(); if (lastT >= win[1] - .06) await to(win[0]);
    v.playbackRate = rate; try { await v.play(); } catch { return toast('Tap Play again to start the video'); }
    playing = true; ui.play.textContent = 'Pause'; v.playbackRate = rate;
    const tick = () => { if (!playing) return; if (!root.isConnected) return stop(); lastT = v.currentTime; if (lastT >= win[1] || v.ended) { stop(); lastT = Math.min(lastT, win[1]); } paint(); sync(); if (playing) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  }
  const step = d => { stop(); if (fr.length) { const i = nearest(fr, lastT); let j = i + d; while (fr[j] && Math.abs(fr[j].t - lastT) < .008) j += d; if (fr[j]) return to(fr[j].t + .001); } to(lastT + d / 30); };

  const mkStage = () => {
    const long = 960, s = Math.min(1, long / Math.max(v.videoWidth, v.videoHeight)); cv = h('canvas', { width: Math.round(v.videoWidth * s), height: Math.round(v.videoHeight * s), role: 'img', 'aria-label': 'Your swing video' }); cx = cv.getContext('2d');
    const at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.height, (e.clientY - b.top) / b.height]; };
    cv.addEventListener('pointerdown', e => { if (!drawOn) return; e.preventDefault(); cv.setPointerCapture?.(e.pointerId); const q = at(e); drawing = [q, q]; });
    cv.addEventListener('pointermove', e => { if (drawing) { drawing = [drawing[0], at(e)]; if (!playing) paint(); } });
    const up = () => { if (drawing && dist(...drawing) > .02) lines.push(drawing); drawing = null; paint(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { drawing = null; paint(); });
    stage = h('div', { class: 'gf-stage', style: `aspect-ratio:${v.videoWidth}/${v.videoHeight};max-width:calc(62vh*${(v.videoWidth / v.videoHeight).toFixed(4)})` }, v, cv);
  };
  const scrub = () => { ui.range = h('input', { class: 'gf-r', type: 'range', min: win[0], max: win[1], step: .005, 'aria-label': 'Move through the swing', oninput: e => { stop(); to(+e.target.value); } }); ui.range.value = lastT; ui.time = h('span', { class: 'muted small', style: 'flex:none;min-width:52px;text-align:end' }, ''); return h('div', { class: 'row', style: 'flex-wrap:nowrap' }, h('div', { class: 'grow' }, ui.range), ui.time); };

  /* steps */
  const chips = (label, key, list) => h('div', { class: 'stack', style: 'gap:6px', role: 'group', 'aria-label': label }, h('h3', {}, label), h('div', { class: 'row' }, list.map(([val, l]) => h('button', { class: 'chip' + (opt[key] === val ? ' on' : ''), 'aria-pressed': String(opt[key] === val), onclick: () => { opt[key] = val; quiet(J, () => J.set('golfopt', opt)); if (phase === 'trim') { setWin(win[0]); to(win[0]); } draw(); } }, l))));
  const picker = (l, cls) => { const i = h('input', { type: 'file', accept: 'video/*', onchange: () => { const f = i.files[0]; i.value = ''; if (f) pick(f); } }); return h('label', { class: 'btn ' + cls }, l, i); };
  const setWin = a => { const d = v.duration; a = Math.max(0, Math.min(a, d - Math.min(d, cap()))); win = [a, Math.min(d, a + cap())]; };
  function clear() { run++; stop(); if (url) { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); url = null; } raw = []; fr = []; marks = {}; lines = []; res = tip = null; note = ''; conf = 0; id = null; sel = 'address'; drawOn = false; phase = 'pick'; ui.range = ui.play = null; }
  async function pick(f) {
    clear(); const me = run; phase = 'open'; v = h('video', { playsinline: true, 'webkit-playsinline': true, preload: 'auto', 'aria-hidden': 'true', tabindex: '-1' }); v.muted = true; main.replaceChildren(h('section', { class: 'card' }, h('p', { role: 'status' }, 'Opening your video…')));
    v.style.cssText = 'position:fixed;width:2px;height:2px;opacity:.01;pointer-events:none'; root.append(v); // iPhones only decode video that is on the page
    let u; try { u = await openVideo(v, f); } catch (e) { v.remove(); if (me !== run) return; phase = 'pick'; draw(); return main.prepend(h('section', { class: 'card', role: 'alert' }, h('b', {}, 'That video did not open'), h('p', {}, e.message === 'slow' ? 'It took too long. If it is stored in the cloud, open it in your photos app first so it downloads, then try again.' : 'This browser cannot play that kind of file. Record a new one with your phone’s normal camera and try that.'))); }
    if (me !== run) { URL.revokeObjectURL(u); return; } url = u; v.style.cssText = ''; mkStage(); setWin(0); phase = 'trim'; draw(); to(win[0]);
  }
  async function analyze() {
    const me = ++run, live = () => { if (me !== run) throw new Error('stop'); }; stop(); phase = 'work'; const bar = h('i', { style: 'width:0%' }), txt = h('p', { role: 'status' }, 'Getting the body tracker ready…'), sub = h('p', { class: 'muted small' }, 'The first time downloads about 23 MB. After that it is saved on this phone.');
    const set = n => { bar.style.width = Math.round(n * 100) + '%'; };
    main.replaceChildren(h('section', { class: 'card' }, h('h2', {}, 'Checking your swing'), stage, txt, h('div', { class: 'bar' }, bar), sub, h('button', { class: 'btn full', onclick: () => { run++; phase = 'trim'; draw(); to(win[0]); } }, 'Stop')));
    const fail = m => { note = m; raw = []; fr = []; marks = {}; phase = 'done'; draw(); to(win[0]); };
    let tk; try { tk = await loadTracker(J.base, n => set(n * .3)); live(); } catch (e) { if (me !== run) return; console.warn('tracker', e); return fail('The body tracker did not load. Check your connection and try again. Until then you can mark the swing yourself below.'); }
    txt.textContent = 'Finding you in the video…'; sub.textContent = 'Keep this page open. It usually takes under a minute.';
    let tried = 0; const got = new Map(), asp = v.videoWidth / v.videoHeight, sc = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight)), work = h('canvas', { width: Math.round(v.videoWidth * sc), height: Math.round(v.videoHeight * sc) }), wx = work.getContext('2d', { willReadFrequently: true });
    const pass = async (a, b, n, p0, p1) => {
      let bad = 0, last = -1; for (let i = 0; i <= n; i++) {
        const t = await seek(v, a + (b - a) * i / n); live(); set(p0 + (p1 - p0) * i / n);
        if (t == null) { if (++bad > 4) throw new Error('seek'); continue; } bad = 0; const key = Math.round(t * 1000); if (key === last || got.has(key)) continue; last = key;
        wx.drawImage(v, 0, 0, work.width, work.height); const r = tk.detectForVideo(work, clockMs += 17); tried++; const p = r.landmarks?.[0]; r.close?.();
        got.set(key, p ? { t, p: p.map(q => [q.x * asp, q.y, q.visibility ?? 0]) } : null);
        if (i % 6 === 0) { lastT = t; fr = p ? [got.get(key)] : []; paint(); await wait(0); live(); }
      }
    };
    const list = () => [...got.values()].filter(Boolean).sort((a, b) => a.t - b.t), len = win[1] - win[0];
    try {
      marks = {}; await pass(win[0], win[1], Math.min(opt.slowmo ? 130 : 90, Math.ceil(len * 15)), .3, .6);
      const m = findMoments(smooth(list(), len / 100));
      if (m) { txt.textContent = 'Looking closer at the swing…'; const a = Math.max(win[0], m.address - .35), b = Math.min(win[1], m.impact + (opt.slowmo ? 1 : .45)); await pass(a, b, Math.min(170, Math.ceil((b - a) * (opt.slowmo ? 30 : 60))), .6, 1); }
    } catch (e) { if (me !== run) return; console.warn('swing', e); if (e.message !== 'seek') tracker = null; return fail('The tracker stopped partway through this video. Try a shorter clip, or mark the swing yourself below.'); }
    raw = list(); conf = quality(raw, tried); fr = raw.length ? smooth(raw, opt.slowmo ? .07 : .022) : [];
    const m = fr.length && findMoments(fr, raw, opt.slowmo ? .07 : .022); phase = 'done'; id = Date.now();
    if (conf < .6) note = `I couldn't see you well enough: ${FILM}. You can still mark the swing yourself below.`; else if (!m) note = 'I could see you, but not a full swing. Go back and pick the part of the video with the whole swing, or mark it yourself below.';
    if (m) { marks = m; sel = 'top'; } compute(); draw(); to(marks.top ?? win[0]);
  }
  function compute() {
    const t = tempoOf(marks); res = null; tip = null; if (!t) return;
    if (fr.length && conf >= .6) { res = measure(fr, marks, opt); tip = advice(res, opt); } else res = { tempo: t };
    id ||= Date.now(); const s = J.get('swings', []), x = { id, d: J.today(), view: opt.view, slow: opt.slowmo, r: +t.ratio.toFixed(2) }; if (!opt.slowmo) { x.b = +t.back.toFixed(2); x.dn = +t.down.toFixed(2); }
    if (res.headImpact) { x.head = Math.round(res.headMax * 100); x.sp = Math.round(res.spineChange); if (res.shTurn != null) x.sh = res.shTurn; x.w = tip.title; }
    made.set(id, x); dropped.delete(id); keepSwings([x, ...s.filter(y => y.id !== id)]);
  }

  /* pages */
  function tiles() {
    const x = res, t = x.tempo, out = [], add = (l, b, s) => out.push(h('div', {}, h('span', {}, l), h('b', {}, b), h('span', {}, s))), face = opt.view === 'face';
    add('Tempo', r1(t.ratio) + ' : 1', opt.slowmo ? 'Back compared to down. Tour players are often near 3 to 1.' : `${t.back.toFixed(2)} s back, ${t.down.toFixed(2)} s down. Tour players are often near 3 to 1.`);
    if (x.headImpact) {
      const way = n => Math.abs(n) < .03 ? 'level' : face ? (n > 0 ? 'toward the target' : 'away from the target') : (n > 0 ? 'toward the ball' : 'away from the ball');
      add('Most head movement', pct(x.headMax), `of your ${face ? 'shoulder width' : 'back length'}, start to impact`);
      add('Head at impact', pct(x.headImpact.side), Math.abs(x.headImpact.side) < .03 ? 'Right where it started' : way(x.headImpact.side));
      if (face) add('Side tilt change', deg(x.spineChange), 'start to impact'); else add('Spine angle change', deg(x.spineChange), Math.abs(x.spineChange) < 3 ? `Held steady from ${deg(x.spineA)}` : `${x.spineChange < 0 ? 'stood up' : 'bent over more'}, from ${deg(x.spineA)} to ${deg(x.spineI)}`);
      if (x.shTurn != null) add('Shoulder turn', x.shTurn >= 80 ? '80° or more' : `about ${x.shTurn}°`, 'at the top, rough guess'); if (x.hipTurn != null) add('Hip turn', x.hipTurn >= 80 ? '80° or more' : `about ${x.hipTurn}°`, 'at the top, rough guess');
    }
    return h('div', { class: 'gf-n' }, out);
  }
  function askClaude() {
    const x = res, t = x.tempo, face = opt.view === 'face', L = [`Camera: ${face ? 'face-on' : 'down the line'}, ${opt.hand}-handed golfer${opt.slowmo ? ', slow-motion clip, so only the ratio counts' : ''}.`, `Tempo: ${r1(t.ratio)} to 1${opt.slowmo ? '' : ` (${t.back.toFixed(2)} s backswing, ${t.down.toFixed(2)} s downswing)`}.`];
    if (x.headImpact) { const u = face ? 'shoulder width' : 'torso length', w = face ? ['toward the target', 'away from the target'] : ['toward the ball', 'away from the ball'], q = n => `${pct(n.side)} of ${u} ${w[n.side > 0 ? 0 : 1]}, ${pct(n.up)} of torso length ${n.up > 0 ? 'up' : 'down'}`; L.push(`Head at the top compared to the start: ${q(x.headTop)}.`, `Head at impact compared to the start: ${q(x.headImpact)}.`, `${face ? 'Side tilt' : 'Forward spine angle'}: ${Math.round(x.spineA)}° at the start, ${Math.round(x.spineI)}° at impact.`); if (x.shTurn != null) L.push(`Shoulder turn at the top: about ${x.shTurn}° (rough).`); if (x.hipTurn != null) L.push(`Hip turn at the top: about ${x.hipTurn}° (rough).`); if (!CALM(tip.k)) L.push(`My app says to work on: ${tip.title}.`); }
    const old = J.get('swings', []).filter(s => s.id !== id && s.view === opt.view).slice(0, 5); if (old.length) L.push('Earlier swings, newest first: ' + old.map(s => `${s.d} tempo ${r1(s.r)}${s.head != null ? `, head ${s.head}%, spine change ${s.sp}°` : ''}`).join('; ') + '.');
    J.ask(`Help me with my golf swing. ${x.headImpact ? 'These numbers come from a phone app that tracks my body from one camera, so treat them as rough 2D estimates.' : 'I marked the start, top and impact by hand in a phone video, so I only have tempo, and it can be off by a frame or two.'}\n\n${L.join('\n')}\n\nFirst ask me what club I hit, where the ball went and what my usual miss is. Then tell me the one thing that matters most, why, and a 15-minute practice plan. Say so if the numbers are not enough to tell.`, { title: 'Ask Claude about this swing', tip: 'You can also add a screenshot of your swing at the top or at impact.' });
  }
  function draw() {
    if (phase === 'pick') main.replaceChildren(h('section', { class: 'card' }, h('h2', {}, 'Check a swing'), chips('Where is the camera?', 'view', [['face', 'Facing me'], ['line', 'Behind me, down the line']]), chips('I swing', 'hand', [['right', 'Right-handed'], ['left', 'Left-handed']]), chips('The video is', 'slowmo', [[false, 'Normal speed'], [true, 'Slow motion']]), opt.slowmo && h('p', { class: 'muted small' }, 'Some phones speed up the start and end of slow-motion clips, which throws off tempo. Normal speed is best for that.'), picker('Choose or record a video', 'pri full'),
      h('details', {}, h('summary', {}, 'How to film it'), h('ol', { class: 'steps', style: 'padding-bottom:6px' }, ['Lean the phone on your bag at hip height, or have someone hold it still.', 'Facing you: straight out from your chest. Down the line: behind your hands, pointing at the target.', 'Get your whole body in the frame, with room above for the club. Stand in good light, with no one else close by.', 'Stay still for a second, swing, and hold your finish. 60 frames a second works better than 30 if your camera has it.'].map(t => h('li', {}, h('span', {}, t))))),
      h('p', { class: 'muted small' }, 'Your video stays on this phone. Only the numbers are saved.')));
    else if (phase === 'trim') { const long = v.duration > cap() + .05, all = h('input', { class: 'gf-r', type: 'range', min: 0, max: Math.max(.01, v.duration - cap()), step: .05, 'aria-label': 'Where the swing begins', oninput: e => { stop(); setWin(+e.target.value); lab.textContent = where(); lastT = win[0]; if (ui.range) { ui.range.min = win[0]; ui.range.max = win[1]; } to(win[0]); } }), where = () => `Using ${r1(win[0])} to ${r1(win[1])} of ${r1(v.duration)} seconds`, lab = h('p', { class: 'muted small', role: 'status' }, where()); all.value = win[0]; ui.play = h('button', { class: 'btn', onclick: play }, 'Play'); rate = 1;
      main.replaceChildren(h('section', { class: 'card' }, h('h2', {}, long ? 'Find the swing' : 'Ready to check'), stage, long && h('p', {}, `Slide to just before you start. I look at the next ${cap()} seconds.`), long && all, long && lab, long && h('h3', {}, 'Check that the whole swing is in it'), scrub(), ui.play, h('button', { class: 'btn pri full', onclick: analyze }, 'Analyze this swing'), h('button', { class: 'btn full', onclick: () => { run++; stop(); raw = []; fr = []; marks = {}; note = ''; phase = 'done'; draw(); to(win[0]); } }, 'Skip tracking and mark it myself')),
        h('section', { class: 'card' }, h('h2', {}, 'About this video'), chips('Camera', 'view', [['face', 'Facing me'], ['line', 'Down the line']]), chips('I swing', 'hand', [['right', 'Right-handed'], ['left', 'Left-handed']]), chips('The video is', 'slowmo', [[false, 'Normal speed'], [true, 'Slow motion']]), picker('Pick a different video', 'full'))); sync(); paint(); }
    else if (phase === 'done') {
      tipNow = tip?.title || '';
      ui.play = h('button', { class: 'btn pri', onclick: play }, playing ? 'Pause' : 'Play'); if (![1, .25, .125].includes(rate) || !playing) rate = rate === 1 ? .25 : rate;
      const speeds = h('div', { class: 'row', role: 'group', 'aria-label': 'Speed' }, [[1, 'Full'], [.25, 'Slow'], [.125, 'Slower']].map(([r, l]) => h('button', { class: 'chip' + (rate === r ? ' on' : ''), 'aria-pressed': String(rate === r), onclick: e => { rate = r; v.playbackRate = r; for (const b of e.target.parentNode.children) { b.classList.toggle('on', b === e.target); b.setAttribute('aria-pressed', String(b === e.target)); } } }, l)));
      const tog = (k, l) => h('button', { class: 'chip' + (show[k] ? ' on' : ''), 'aria-pressed': String(show[k]), onclick: e => { show[k] = !show[k]; e.target.classList.toggle('on', show[k]); e.target.setAttribute('aria-pressed', String(show[k])); paint(); } }, l);
      const pen = h('button', { class: 'chip' + (drawOn ? ' on' : ''), 'aria-pressed': String(drawOn), onclick: () => { drawOn = !drawOn; pen.classList.toggle('on', drawOn); pen.setAttribute('aria-pressed', String(drawOn)); stage.classList.toggle('draw', drawOn); if (drawOn) toast('Drag on the video to draw a line'); } }, 'Draw lines'); stage.classList.toggle('draw', drawOn);
      const nm = NAMES.find(x => x[0] === sel)[1], need = NAMES.slice(0, 3).filter(([k]) => marks[k] == null);
      const setMark = () => { stop(); const n = { ...marks, [sel]: lastT }, o = NAMES.map(x => n[x[0]]).filter(x => x != null); if (o.some((x, i) => i && x <= o[i - 1])) return toast('These have to go in order: start, top, impact, finish'); const first = marks[sel] == null; marks = n; if (first) { const nx = NAMES.find(([k]) => marks[k] == null); if (nx) sel = nx[0]; } compute(); keep(draw); history(); toast(`${nm} is set`); };
      const has = fr.length > 0, slowish = res && !opt.slowmo && res.tempo.down >= .5, warn = slowish ? 'That downswing is very long, so this looks like a slow-motion clip or a mark is off. If it is slow motion, switch it below.' : res?.viewOff ? `This looks like ${opt.view === 'face' ? 'a down-the-line' : 'a face-on'} video. If so, switch the camera view.` : res?.handOff ? 'Your hands go the other way. If you are ' + (opt.hand === 'right' ? 'left' : 'right') + '-handed, switch it below.' : '';
      const flip = (k, val) => { opt[k] = val; quiet(J, () => J.set('golfopt', opt)); compute(); keep(draw); history(); };
      main.replaceChildren(...[note && h('section', { class: 'card', role: 'status' }, h('h2', {}, 'About the tracking'), h('p', {}, note), !has && h('button', { class: 'btn', onclick: analyze }, 'Try tracking again')),
        tip && h('section', { class: 'card hero' }, h('p', {}, tip.k === 'good' ? 'Looking good' : tip.k === 'some' ? 'What I saw' : 'Work on this first'), h('h2', {}, tip.title), h('p', {}, tip.why)),
        tip && h('section', { class: 'card' }, h('h3', {}, CALM(tip.k) ? 'What to do next' : 'Drill'), h('p', {}, tip.drill)),
        h('section', { class: 'card' }, h('h2', {}, 'Your swing'), stage, scrub(), h('div', { class: 'gf-ctl' }, h('button', { class: 'btn', 'aria-label': 'Back one frame', onclick: () => step(-1) }, 'Back'), ui.play, h('button', { class: 'btn', 'aria-label': 'Forward one frame', onclick: () => step(1) }, 'Next')), speeds,
          h('div', { class: 'gf-m', role: 'group', 'aria-label': 'Key moments' }, NAMES.map(([k, l]) => h('button', { class: 'chip' + (sel === k ? ' on' : ''), 'aria-pressed': String(sel === k), onclick: () => { stop(); sel = k; if (marks[k] != null) to(marks[k]); keep(draw); } }, l, h('span', {}, marks[k] != null ? (marks[k] - win[0]).toFixed(2) + ' s' : 'Not set')))),
          h('button', { class: 'btn full', onclick: setMark }, `Set ${nm.toLowerCase()} to this frame`),
          need.length ? h('p', { class: 'muted small' }, `Move to the right frame, then set it. Still needed for tempo: ${need.map(x => x[1].toLowerCase()).join(', ')}. Start is the last still frame before you take it back.`) : has && h('p', { class: 'muted small' }, 'I picked these frames from your hands. If one is off, tap it, step to the right frame and set it.'),
          h('div', { class: 'row', role: 'group', 'aria-label': 'Lines' }, has && [tog('body', 'Body'), tog('spine', 'Spine'), tog('head', 'Head circle'), tog('path', 'Hand path')], pen, h('button', { class: 'chip', onclick: () => { lines.pop(); paint(); } }, 'Undo line'))),
        res && h('section', { class: 'card' }, h('h2', {}, 'The numbers'), tiles(), warn && h('div', { class: 'stack' }, h('p', { style: 'color:var(--warn);font-weight:600' }, warn), h('button', { class: 'btn', onclick: () => slowish ? flip('slowmo', true) : res.viewOff ? flip('view', opt.view === 'face' ? 'line' : 'face') : flip('hand', opt.hand === 'right' ? 'left' : 'right') }, slowish ? 'It is slow motion' : res.viewOff ? 'Switch the camera view' : 'Switch hands')), h('p', { class: 'muted small' }, res.headImpact ? 'These are 2D estimates from one camera. Use them to compare your own swings filmed from the same spot, not as exact measurements.' : 'Tempo comes from the frames you marked.'), h('button', { class: 'btn pri full', onclick: askClaude }, 'Ask Claude about this swing')),
        h('div', { class: 'row' }, picker('Check another swing', ''), h('button', { class: 'btn', onclick: () => { stop(); run++; note = ''; phase = 'trim'; id = null; raw = []; fr = []; marks = {}; res = tip = null; draw(); to(win[0]); } }, 'Change the clip'))].filter(Boolean)); sync(); paint();
    }
    history();
  }
  const keep = f => { const y = scrollY, top = stage.getBoundingClientRect().top; f(); scrollTo(0, y + stage.getBoundingClientRect().top - top); };
  function history() {
    const s = J.get('swings', []); if (!s.length) return hist.replaceChildren(h('section', { class: 'card' }, h('h2', {}, 'Your last swings'), h('p', { class: 'muted' }, 'Check a swing and its numbers show up here, so you can see if you’re getting better.')));
    const a = s.slice(0, 3), b = s.slice(3), avg = l => l.reduce((x, y) => x + y.r, 0) / l.length;
    hist.replaceChildren(h('section', { class: 'card' }, h('h2', {}, 'Your last swings'), b.length > 1 && h('p', {}, `Tempo in your last 3 averages ${r1(avg(a))} to 1. Before that it was ${r1(avg(b))} to 1.`),
      h('ul', { class: 'list' }, s.map(x => h('li', { class: 'item' }, h('span', { class: 'grow' }, h('b', {}, `${r1(x.r)} : 1 tempo`), h('small', {}, [J.nice(x.d), x.view === 'face' ? 'facing you' : 'down the line', x.head != null ? `head ${x.head}%` : 'marked by hand', x.sp != null && x.view === 'line' && `spine ${x.sp > 0 ? '+' : ''}${x.sp}°`, x.sh != null && `turn ${x.sh}°`].filter(Boolean).join(', '))), h('button', { class: 'x', 'aria-label': `Delete the swing from ${J.nice(x.d)}`, onclick: () => { if (Date.now() < hold) return; hold = Date.now() + 450; dropped.add(x.id); J.set('swings', J.get('swings', []).filter(y => y.id !== x.id)); history(); } }, '×')))), s.length > 1 && h('p', { class: 'muted small' }, 'Compare swings filmed from the same spot. Keeps the last 10.')));
  }
  draw(); return { root, back() { const s = J.get('swings', []), lost = [...made.values()].filter(x => !dropped.has(x.id) && !s.some(y => y.id === x.id)); if (lost.length) keepSwings([...s, ...lost]); /* undoing an older delete must not lose newer swings */ if (phase === 'done' || phase === 'trim') { paint(); to(lastT); } history(); } };
}

export default {
  title: 'Swing check', short: 'Swing', icon: 'ball',
  about: 'Film your golf swing and it shows you your tempo and one thing to work on. Tap Choose or record a video to start.',
  info: t => INFO[t] || (t && t === tipNow ? 'The one thing that matters most in this swing. Read why, then try the drill under it.' : undefined),
  mount(el, J) { if (cur) { el.append(cur.root); cur.back(); } else { cur = build(J); el.append(cur.root); } },
  home(el, J) {
    const s = J.get('swings', [])[0], { h } = J;
    el.append(h('section', { class: 'card' }, h('h2', {}, 'Swing check'), s ? [h('p', {}, h('b', {}, `${r1(s.r)} : 1 tempo`), ` ${J.nice(s.d) === 'Today' ? 'today' : 'on ' + J.nice(s.d)}`), s.w && h('p', { class: 'muted' }, s.w)] : h('p', { class: 'muted' }, 'Film a swing and get one thing to work on.'), h('button', { class: 'btn', onclick: () => J.go('star') }, s ? 'Check another swing' : 'Check a swing')));
  }
};
