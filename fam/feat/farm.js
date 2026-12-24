// Farm map. Fields, pins and notes stay in this browser. Map pictures come from Esri, weather from Open-Meteo.
const TOWN = [40.393, -84.376]; // the town in general, not anyone's place
const CROPS = [['Corn', '#f4c430'], ['Soybeans', '#6fd15a'], ['Wheat', '#e8a55a'], ['Hay or alfalfa', '#35c9b4'], ['Pasture', '#a7e07a'], ['Woods', '#4fa3ff'], ['Cover crop', '#e58bd8'], ['Other', '#ffffff']];
const COLORS = [['Gold', '#f4c430'], ['Green', '#6fd15a'], ['Tan', '#e8a55a'], ['Teal', '#35c9b4'], ['Lime', '#a7e07a'], ['Blue', '#4fa3ff'], ['Pink', '#e58bd8'], ['Red', '#ff6b5e'], ['White', '#ffffff']];
const PINS = { stand: ['Tree stand', '<path d="M12 3v18M7 9h10M7 9v5M17 9v5M9 21h6"/>'], cam: ['Trail cam', '<rect x="4" y="7" width="16" height="12" rx="3"/><circle cx="12" cy="13" r="3.200"/><path d="M9 7l1-2h4l1 2"/>'], gate: ['Gate', '<path d="M4 5v15M20 5v15M4 8h16M4 16h16M4 16 20 8"/>'], shed: ['Shed', '<path d="M3 11 12 5l9 6M5 10v10h14V10M10 20v-6h4v6"/>'], water: ['Water', '<path d="M12 3.500c4 5 6 7.700 6 10.500a6 6 0 0 1-12 0c0-2.800 2-5.500 6-10.500z"/>'], other: ['Other', '<circle cx="12" cy="12" r="4"/>'] };
const RULE = 'https://codes.ohio.gov/ohio-administrative-code/rule-1501:31-15-11', REGS = 'https://ohiodnr.gov/static/documents/wildlife/laws-regs-licenses/Ohio%20Hunting%20and%20Trapping%20Regulations%20ENGLISH.pdf';

/* ---- Math, also used by the tests ---- */
const R = Math.PI / 180;
export function acres(pts) { // shoelace on a local WGS84 plane, well inside 0.01% at farm size
  if (pts.length < 3) return 0;
  const la0 = pts.reduce((s, p) => s + p[0], 0) / pts.length, lo0 = pts[0][1], a = 6378137, e2 = 0.00669437999014, s = Math.sin(la0 * R), w = 1 - e2 * s * s;
  const N = a / Math.sqrt(w), M = N * (1 - e2) / w, xy = pts.map(p => [(p[1] - lo0) * R * N * Math.cos(la0 * R), (p[0] - la0) * R * M]);
  let t = 0; xy.forEach((p, i) => { const q = xy[(i + 1) % xy.length]; t += p[0] * q[1] - q[0] * p[1]; });
  return Math.abs(t) / 2 / 4046.8564224;
}
export function crosses(pts) {
  const o = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])), n = pts.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (!i && j === n - 1) continue; const a = pts[i], b = pts[i + 1], c = pts[j], d = pts[(j + 1) % n]; if (o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b)) return true; }
  return false;
}
const days = d => +d / 864e5 + 2440587.5 - 2451545;
export function sun(date, lat, lon) { // sunrise and sunset, about a minute of accuracy
  const noon = new Date(date); noon.setHours(12, 0, 0, 0);
  const ev = up => { let t = +noon; for (let k = 0; k < 4; k++) {
    const d = days(t), g = (357.529 + .98560028 * d) * R, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = 23.439 * R;
    const dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / R, eq = ((q - ra + 540) % 360 + 360) % 360 - 180;
    const c = (Math.sin(-.833 * R) - Math.sin(lat * R) * Math.sin(dec)) / (Math.cos(lat * R) * Math.cos(dec)); if (Math.abs(c) > 1) return null;
    const ut = 12 - (lon + eq) / 15 + (up ? -1 : 1) * Math.acos(c) / R / 15, base = Date.UTC(noon.getFullYear(), noon.getMonth(), noon.getDate()); t = base + ut * 36e5; }
    return new Date(t); };
  return { up: ev(true), down: ev(false) };
}
export function moon(date) { // short Meeus series
  const T = days(date) / 36525, D = (297.8502 + 445267.1115 * T) * R, M = (357.5291 + 35999.0503 * T) * R, m = (134.9634 + 477198.8676 * T) * R;
  const el = ((D / R + 6.289 * Math.sin(m) - 2.1 * Math.sin(M) + 1.274 * Math.sin(2 * D - m) + .658 * Math.sin(2 * D) + .214 * Math.sin(2 * m) + .11 * Math.sin(D)) % 360 + 360) % 360;
  const near = x => Math.abs((el - x + 540) % 360 - 180) < 7;
  return { el, lit: Math.round((1 - Math.cos(el * R)) * 50), name: near(0) ? 'New moon' : near(90) ? 'First quarter' : near(180) ? 'Full moon' : near(270) ? 'Last quarter' : el < 90 ? 'Waxing crescent' : el < 180 ? 'Waxing gibbous' : el < 270 ? 'Waning gibbous' : 'Waning crescent' };
}
export function hours(date, lat, lon) { const s = sun(date, lat, lon); if (!s.up || !s.down) return null; return { ...s, from: new Date(Math.ceil((s.up - 18e5) / 6e4) * 6e4), to: new Date(Math.floor((+s.down + 18e5) / 6e4) * 6e4) }; }
export function spray(j, now = Date.now()) { // Open-Meteo gust and rain values cover the hour before their stamp
  const H = j.hourly, i0 = H.time.findIndex(t => t * 1000 > now - 36e5), rows = [];
  for (let i = i0; i0 >= 0 && i < H.time.length && rows.length < 24; i++) { const n = Math.min(i + 1, H.time.length - 1), r = { t: new Date(H.time[i] * 1000), wind: H.wind_speed_10m[i], gust: H.wind_gusts_10m[n], rain: H.precipitation_probability[n], temp: H.temperature_2m[i] }; if (r.wind == null) break; r.ok = Math.round(r.wind) >= 3 && Math.round(r.wind) <= 10 && r.rain != null && r.rain <= 20; rows.push(r); }
  const past = H.time.map((t, i) => [t * 1000, H.precipitation[i]]).filter(([t, v]) => t > now - 7 * 864e5 && t <= now && v != null), off = j.utc_offset_seconds || 0;
  const key = t => new Date((t + off) * 1000).toISOString().slice(0, 10), today = key(now / 1000), k = j.daily.time.findIndex((t, i) => key(t) >= today && j.daily.temperature_2m_min[i] != null && j.daily.temperature_2m_min[i] <= 36);
  return { rows, rain7: past.reduce((s, x) => s + x[1], 0), got: past.length, frost: k < 0 ? null : { day: key(j.daily.time[k]), low: Math.round(j.daily.temperature_2m_min[k]) }, through: j.daily.time.length ? key(j.daily.time.at(-1)) : '' };
}
export function runs(rows) { const out = []; for (const r of rows) { const l = out.at(-1), end = new Date(+r.t + 36e5); if (!r.ok) continue; if (l && +l[1] === +r.t) l[1] = end; else out.push([r.t, end]); } return out; }

const CSS = `.fm-wrap [hidden]{display:none!important}.fm-wrap{position:relative;height:clamp(330px,56dvh,560px);border-radius:var(--r);overflow:hidden;border:1px solid var(--line);background:var(--solid);isolation:isolate}
.fm-map{position:absolute;inset:0;background:#4b5a45;font:500 14px Body,system-ui}
.fm-wrap{scroll-margin:calc(70px + env(safe-area-inset-top)) 0 calc(100px + env(safe-area-inset-bottom))}
.fm-wrap.full{position:fixed;inset:0;z-index:15;height:auto;border:0;border-radius:0}
.fm-wrap.full .fm-map,.fm-wrap.full .fm-ui{bottom:calc(88px + env(safe-area-inset-bottom))}
@media(min-width:820px){.fm-wrap.full .fm-map,.fm-wrap.full .fm-ui{bottom:0}.fm-wrap.full .fm-ui{padding-left:116px}}
body:has(.fm-wrap.full){overflow:hidden}
.fm-ui{position:absolute;inset:0;z-index:1000;pointer-events:none;display:flex;flex-direction:column;justify-content:space-between;padding:10px 10px 34px}
.fm-wrap.full .fm-ui{padding-top:calc(10px + env(safe-area-inset-top))}
.fm-ui .btn{pointer-events:auto;background:var(--solid);box-shadow:0 2px 10px rgba(0,0,0,.35)}.fm-ui .btn.pri{background:var(--acc)}
.fm-ui .btn.sm{min-height:46px;padding:8px 13px}
.fm-bar{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.fm-top{display:flex;gap:8px;justify-content:flex-end;align-items:flex-start}
.fm-say{pointer-events:none;background:var(--solid);color:var(--ink);border-radius:16px;padding:10px 14px;font-weight:600;font-size:15px;line-height:1.3;box-shadow:0 2px 10px rgba(0,0,0,.35);margin-inline-end:auto}
.fm-say:empty{display:none}.fm-fail{pointer-events:auto;align-self:flex-start;max-width:min(320px,calc(100% - 62px));margin:auto 0}.fm-fail[hidden]{display:none}
.fm-wrap .leaflet-control-attribution{font-size:10.5px;max-width:100%;color:#222;background:rgba(255,255,255,.85)}.fm-wrap .leaflet-control-attribution a{color:#0b4f78}
.fm-wrap .fm-corner{display:grid;place-items:center}.fm-corner i{width:20px;height:20px;border-radius:50%;background:#fff;border:4px solid var(--acc);box-shadow:0 1px 5px rgba(0,0,0,.6)}
.fm-corner.on i{background:var(--acc2);width:26px;height:26px}.fm-corner.mid i{width:14px;height:14px;border-width:2px;opacity:.85}
.fm-wrap .fm-pin{display:grid;place-items:center}.fm-pin i,.fm-ic{width:36px;height:36px;border-radius:50% 50% 50% 8px;background:var(--acc);border:2px solid #fff;display:grid;place-items:center;box-shadow:0 2px 6px rgba(0,0,0,.5);color:#fff;flex:none}
.fm-pin svg,.fm-ic svg{width:20px;height:20px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.fm-me i{display:block;width:20px;height:20px;border-radius:50%;background:#1a73e8;border:3px solid #fff;box-shadow:0 0 0 5px rgba(26,115,232,.3)}
.leaflet-tooltip.fm-lab{background:rgba(15,18,12,.72);color:#fff;border:0;box-shadow:none;border-radius:9px;padding:3px 8px;font:650 13px/1.25 Body,system-ui;text-align:center;white-space:nowrap;max-width:none}.leaflet-tooltip.fm-lab::before{display:none}
.fm-far .fm-lab{display:none}.fm-busy .fm-pin,.fm-busy .fm-lab{opacity:.45!important;pointer-events:none!important}.fm-busy .leaflet-container{cursor:crosshair}
.fm-sw{width:30px;height:30px;border-radius:9px;border:2px solid var(--mut);flex:none}
.fm-row{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:9px 0;background:none;border:0;border-bottom:1px solid var(--line);color:inherit;font:inherit;text-align:start;cursor:pointer}.fm-row:last-child{border:0}.fm-row small{display:block;color:var(--mut)}.fm-row .grow{overflow-wrap:anywhere}
.fm-cols{display:flex;flex-wrap:wrap;gap:8px}.fm-cols button{width:46px;height:46px;border-radius:14px;border:2px solid var(--mut);cursor:pointer}.fm-cols button.on{outline:3px solid var(--ink);outline-offset:2px}
.fm-t{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}.fm-t th{font-weight:600;color:var(--mut);text-align:end;padding:6px 3px;position:sticky;top:-22px;background:var(--solid)}.fm-t td{text-align:end;padding:8px 3px;border-top:1px solid var(--line);white-space:nowrap}.fm-t th:first-child,.fm-t td:first-child{text-align:start}.fm-t tr.ok td{font-weight:650;color:var(--ok)}
.fm-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}.fm-facts div{background:var(--card2);border:1px solid var(--line);border-radius:16px;padding:11px 13px}.fm-facts span{display:block;color:var(--mut);font-size:14px}.fm-facts b{font:650 18px/1.3 Display}`;

let LP; const leaflet = () => LP ||= Promise.all([import('../lib/leaflet/leaflet.js'), new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../lib/leaflet/leaflet.css', import.meta.url); l.onload = ok; l.onerror = no; document.head.append(l); })]).then(r => r[0].default || r[0]).catch(e => { LP = null; throw e; });
const guard = (n, hold) => n.addEventListener('click', e => { if (Date.now() < hold.t) { e.preventDefault(); e.stopPropagation(); } }, true); // a second quick tap must not hit whatever moved under the finger
const id = () => Math.random().toString(36).slice(2, 10), num = n => n < 10 ? n.toFixed(2) : n.toFixed(1);
const tm = d => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), hr = d => d.toLocaleTimeString('en-US', { hour: 'numeric' });
const okPt = p => Array.isArray(p) && Math.abs(+p[0]) <= 85 && Math.abs(+p[1]) <= 180, S = (v, n) => String(v ?? '').slice(0, n);
const cleanNotes = a => (Array.isArray(a) ? a : []).slice(0, 500).map(n => ({ d: /^\d{4}-\d\d-\d\d$/.test(n?.d) ? n.d : '', t: S(n?.t, 1000) })).filter(n => n.t);
const cleanF = f => f && Array.isArray(f.pts) && f.pts.length > 2 && f.pts.every(okPt) ? { id: S(f.id, 20) || id(), name: S(f.name, 60) || 'Field', crop: S(f.crop, 40), color: /^#[0-9a-f]{6}$/i.test(f.color) ? f.color : '#f4c430', pts: f.pts.slice(0, 500).map(p => [+p[0], +p[1]]), notes: cleanNotes(f.notes) } : null;
const cleanP = p => p && okPt(p.at) ? { id: S(p.id, 20) || id(), type: PINS[p.type] ? p.type : 'other', name: S(p.name, 60), note: S(p.note, 1000), at: [+p.at[0], +p.at[1]] } : null;

const quiet = (J, f) => (J.quiet || (g => g()))(f); // saves that happen by themselves don't count for the Undo button
const INFO = {
  'Farm': 'How many fields and acres you have marked, plus sunrise and sunset. Tap Open the farm map to see them.',
  'Fields': 'Every field you marked, with its acres. Tap one for notes and spray weather. To add a field, tap Draw a field on the map.',
  'Pins': 'Spots you marked, like a tree stand, a gate or a trail cam. Tap Add a pin on the map to make one, then tap it here to change it.',
  'Spray weather': 'Shows which hours have good wind and a low chance of rain for spraying. Pick a field, then tap Check the next 24 hours.',
  'Deer hunting hours': 'When you can start and stop each day, plus the moon. Check the ODNR rules before you go.',
  'Backup': 'Keeps your fields safe if you get a new phone. Tap Copy my farm and paste it into your Notes app.'
};
export default {
  title: 'Farm map', short: 'Farm', icon: 'trip',
  about: 'A satellite map where you mark your fields and it works out the acres. Tap Draw a field, then tap each corner.',
  info: t => INFO[t.replace(/\d.*$/, '').trim()],
  home(el, J) {
    const { h } = J, fs = J.get('farm:fields', []), v = J.get('farm:view'), x = hours(new Date(), ...(v ? v.c : TOWN));
    el.append(h('section', { class: 'card' }, h('h2', {}, 'Farm'), h('p', {}, fs.length ? `${fs.length} ${fs.length === 1 ? 'field' : 'fields'}, ${num(fs.reduce((s, f) => s + acres(f.pts), 0))} acres mapped.` : 'Mark your first field on the satellite map.'), x && h('p', { class: 'muted' }, `Sunrise ${tm(x.up)}, sunset ${tm(x.down)}. ${moon(new Date()).name}.`), h('button', { class: 'btn', onclick: () => J.go('star') }, 'Open the farm map')));
  },
  mount(el, J) {
    const { h, get, set, toast, sheet } = J;
    if (!document.getElementById('fm-css')) document.head.append(h('style', { id: 'fm-css' }, CSS));
    const fields = () => get('farm:fields', []), pins = () => get('farm:pins', []);
    let L, map, tiles, layer, edit, mode = null, full = false, meDot;
    const say = h('div', { class: 'fm-say', role: 'status' }), bar = h('div', { class: 'fm-bar' }), fail = h('div', { class: 'fm-say fm-fail', hidden: true }), bigBtn = h('button', { class: 'btn sm', onclick: () => setFull(!full) }, 'Full map');
    const box = h('div', { class: 'fm-map' }), wrap = h('div', { class: 'fm-wrap' }, box, h('div', { class: 'fm-ui' }, h('div', { class: 'fm-top' }, say, bigBtn), fail, bar)), lists = h('div', { class: 'stack' });
    el.append(wrap, lists); const hold = { t: 0 }, calm = () => { hold.t = Date.now() + 450; }; guard(el, hold);
    const center = () => { if (map) { const c = map.getCenter().wrap(); return [c.lat, c.lng]; } return get('farm:view')?.c || TOWN; };
    const touch = matchMedia('(pointer:coarse)').matches;
    const put = f => { const a = fields(), i = a.findIndex(x => x.id === f.id); if (i < 0) a.push(f); else a[i] = f; set('farm:fields', a); paint(); drawLists(); };
    const putPin = p => { const a = pins(), i = a.findIndex(x => x.id === p.id); if (i < 0) a.push(p); else a[i] = p; set('farm:pins', a); paint(); drawLists(); };
    const twice = (label, fn) => { let armed = 0, last = Date.now(); const b = h('button', { class: 'btn full', onclick: () => { const n = Date.now(), quick = n - last < 450; last = n; if (quick) return; if (armed) { calm(); return fn(); } armed = 1; b.textContent = 'Tap again to delete'; setTimeout(() => { armed = 0; b.textContent = label; }, 4000); } }, label); return b; };

    function setFull(on) {
      const was = full; full = on; wrap.classList.toggle('full', on); bigBtn.textContent = on ? 'Close map' : 'Full map'; bigBtn.hidden = !!mode;
      if (!map) return;
      map.invalidateSize({ animate: false }); map.dragging[on || !touch ? 'enable' : 'disable'](); map.scrollWheelZoom[on ? 'enable' : 'disable']();
      if (!on && was) wrap.scrollIntoView({ block: 'nearest' });
    }
    /* ---- Drawing and editing share one tool: a list of corners you can tap, drag and undo ---- */
    function begin(m) { mode = m; mode.wasFull = full; wrap.classList.add('fm-busy'); map.doubleClickZoom.disable(); setFull(true); tools(); }
    function end() { const w = mode?.wasFull; mode = null; stash(); edit.clearLayers(); wrap.classList.remove('fm-busy'); map.doubleClickZoom.enable(); setFull(w); paint(); tools(); }
    const draw = f => { begin({ kind: 'shape', f, pts: f ? f.pts.map(p => [...p]) : [], hist: [], sel: -1 }); shape(); };
    // Corners are saved as they go, so leaving the page (the phone's Back button too) doesn't lose the drawing.
    function stash() { const on = mode?.kind === 'shape' && mode.pts.length && (mode.hist.length || mode.back); if (on || get('farm:draft')) quiet(J, () => set('farm:draft', on ? { id: mode.f?.id || '', pts: mode.pts, hist: mode.hist.slice(-30) } : null)); }
    function pickUp() {
      const d = get('farm:draft'), f = d?.id && fields().find(x => x.id === d.id); if (!d) return;
      if (!Array.isArray(d.pts) || !d.pts.length || !d.pts.every(okPt) || (d.id && !f)) return stash();
      begin({ kind: 'shape', f: f || undefined, pts: d.pts.map(p => [...p]), hist: Array.isArray(d.hist) ? d.hist : [], sel: -1, back: true }); if (!map.getBounds().contains(d.pts)) map.fitBounds(d.pts, { padding: [70, 70], maxZoom: 18, animate: false }); paint(); shape(); toast('Your drawing is still here');
    }
    const keep = () => { mode.hist.push(mode.pts.map(p => [...p])); };
    function shape() {
      edit.clearLayers(); const p = mode.pts, st = { color: '#fff', weight: 3, dashArray: '7 6', fillColor: mode.f?.color || '#f4c430', fillOpacity: .3, interactive: false };
      const poly = (p.length > 2 ? L.polygon(p, st) : L.polyline(p, st)).addTo(edit);
      const mk = (at, cls, size) => L.marker(at, { draggable: true, autoPan: true, keyboard: false, icon: L.divIcon({ className: 'fm-corner ' + cls, html: '<i></i>', iconSize: [size, size] }) }).addTo(edit);
      p.forEach((q, i) => { const m = mk(q, i === mode.sel ? 'on' : '', 40); m.on('click', () => { mode.sel = mode.sel === i ? -1 : i; shape(); }); m.on('dragstart', keep); m.on('drag', () => { const c = m.getLatLng(); p[i] = [c.lat, c.lng]; poly.setLatLngs(p); told(); }); m.on('dragend', () => { mode.sel = i; shape(); }); });
      if (mode.f) p.forEach((q, i) => { const n = p[(i + 1) % p.length], m = mk([(q[0] + n[0]) / 2, (q[1] + n[1]) / 2], 'mid', 34); let at = -1; const add = () => { keep(); const c = m.getLatLng(); p.splice(at = i + 1, 0, [c.lat, c.lng]); }; m.on('click', () => { add(); mode.sel = at; shape(); }); m.on('dragstart', add); m.on('drag', () => { const c = m.getLatLng(); p[at] = [c.lat, c.lng]; poly.setLatLngs(p); told(); }); m.on('dragend', () => { mode.sel = at; shape(); }); });
      told(); tools(); stash();
    }
    function told() { const n = mode.pts.length; say.textContent = !n ? 'Tap each corner of the field' : n < 3 ? `${n} ${n === 1 ? 'corner' : 'corners'}. Tap ${3 - n} more` : `${num(acres(mode.pts))} acres` + (crosses(mode.pts) ? '. Lines cross, so drag a corner to fix it' : ''); }
    function tools() {
      const B = (t, fn, c = '', off) => h('button', { class: 'btn sm ' + c, onclick: fn, disabled: off }, t);
      if (!mode) { say.textContent = ''; bar.replaceChildren(B('Draw a field', () => draw(), 'pri', !map), B('Add a pin', () => pinMode(), '', !map), B('Find me', findMe, '', !map)); }
      else if (mode.kind === 'pin') { say.textContent = mode.p ? 'Tap the new spot' : 'Tap the spot for your pin'; bar.replaceChildren(B('Cancel', end), B('Use my spot', () => locate(at => placed(at)))); }
      else bar.replaceChildren(...[B('Cancel', end), B('Undo', () => { if (mode.hist.length) { mode.pts = mode.hist.pop(); mode.sel = -1; shape(); } }, '', !mode.hist.length), mode.sel >= 0 && mode.pts.length > (mode.f ? 3 : 0) && B('Remove corner', () => { keep(); mode.pts.splice(mode.sel, 1); mode.sel = -1; shape(); }), B(mode.f ? 'Save shape' : 'Finish', finish, 'pri', mode.pts.length < 3)].filter(Boolean));
    }
    function finish() { const { f, pts } = mode; if (pts.length < 3) return; if (f) { put({ ...f, pts }); end(); toast('Shape saved'); } else form({ pts }, true); }
    function form(f, fresh) {
      let color = f.color || CROPS[0][1], picked = !!f.color, saved = false;
      const name = h('input', { class: 'inp', value: f.name || '', maxlength: 60, placeholder: 'Like North 40' }), crop = h('select', { class: 'inp' }, h('option', { value: '' }, 'Pick one'), [...new Set([...CROPS.map(c => c[0]), f.crop].filter(Boolean))].map(c => h('option', { value: c, selected: c === f.crop }, c)));
      const sw = h('div', { class: 'fm-cols', role: 'group', 'aria-label': 'Color on the map' }), paintSw = () => sw.replaceChildren(...COLORS.map(([n, c]) => h('button', { type: 'button', class: c === color ? 'on' : '', style: 'background:' + c, 'aria-label': n, 'aria-pressed': String(c === color), onclick: () => { color = c; picked = true; paintSw(); } }))); paintSw();
      crop.addEventListener('change', () => { const c = CROPS.find(x => x[0] === crop.value); if (c && !picked) { color = c[1]; paintSw(); } });
      const close = sheet(fresh ? 'Save this field' : 'Edit field', h('p', {}, h('b', {}, num(acres(f.pts)) + ' acres'), crosses(f.pts) ? '. The lines cross each other, so this number may be off.' : ''), h('label', { class: 'f' }, 'Name', name), h('label', { class: 'f' }, 'Crop', crop), h('h3', {}, 'Color on the map'), sw,
        h('button', { class: 'btn pri full', onclick: () => { if (saved) return; saved = true; calm(); put({ notes: [], ...f, id: f.id || id(), name: name.value.trim() || `Field ${fields().length + 1}`, crop: crop.value, color }); close(); if (fresh) { end(); toast('Field saved'); } } }, 'Save field'));
    }
    function pinMode(p) { begin({ kind: 'pin', p }); }
    function placed(at) { const p = mode?.p; if (mode?.kind !== 'pin') return; end(); if (p) { putPin({ ...p, at }); toast('Pin moved'); } else pinForm({ at }); }
    function pinForm(p) {
      let type = p.type || 'stand'; const row = h('div', { class: 'row', role: 'group', 'aria-label': 'Kind of pin' }), pr = () => row.replaceChildren(...Object.entries(PINS).map(([k, [n]]) => h('button', { class: 'chip' + (k === type ? ' on' : ''), 'aria-pressed': String(k === type), onclick: () => { type = k; pr(); } }, n))); pr();
      const name = h('input', { class: 'inp', value: p.name || '', maxlength: 60 }), note = h('textarea', { class: 'inp', maxlength: 1000 }); note.value = p.note || '';
      const close = sheet(p.id ? 'Edit pin' : 'New pin', row, h('label', { class: 'f' }, 'Name', name), h('label', { class: 'f' }, 'Note', note), h('button', { class: 'btn pri full', onclick: () => { calm(); putPin({ ...p, id: p.id || id(), type, name: name.value.trim(), note: note.value.trim() }); close(); toast('Pin saved'); } }, 'Save pin'),
        p.id && map && h('button', { class: 'btn full', onclick: () => { close(); pinMode(pins().find(x => x.id === p.id)); } }, 'Move it'), p.id && h('a', { class: 'btn full', href: `https://www.google.com/maps/dir/?api=1&destination=${p.at.map(x => x.toFixed(6)).join(',')}`, target: '_blank', rel: 'noopener' }, 'Directions'), p.id && twice('Delete pin', () => { set('farm:pins', pins().filter(x => x.id !== p.id)); close(); paint(); drawLists(); }));
    }
    function locate(cb) {
      if (!navigator.geolocation) return toast('This browser cannot find your location. Move the map by hand.');
      toast('Finding you'); navigator.geolocation.getCurrentPosition(g => { J.tap?.(); if (el.isConnected) cb([g.coords.latitude, g.coords.longitude], g.coords.accuracy); }, e => toast(e.code === 1 ? 'Location is off for this page. Allow it in your phone’s browser settings, or move the map by hand.' : 'Could not find you. Step outside or try again in a minute.'), { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
    }
    const findMe = () => locate((at, acc) => { meDot?.remove(); meDot = L.layerGroup([L.circle(at, { radius: acc, color: '#1a73e8', weight: 1, fillOpacity: .12, interactive: false }), L.marker(at, { interactive: false, keyboard: false, icon: L.divIcon({ className: 'fm-me', html: '<i></i>', iconSize: [20, 20] }) })]).addTo(map); map.setView(at, Math.max(map.getZoom(), 16)); toast(`You are here, within about ${Math.round(acc * 3.281)} feet`); });

    function paint() {
      if (!map) return; layer.clearLayers();
      for (const f of fields()) { const hide = mode?.f?.id === f.id; if (hide) continue; const lab = h('span', { dir: 'auto' }, f.name, h('br'), num(acres(f.pts)) + ' ac'); L.polygon(f.pts, { color: f.color, weight: 3, fillColor: f.color, fillOpacity: .3 }).on('click', () => { if (!mode) open(f.id); }).bindTooltip(lab, { permanent: true, direction: 'center', className: 'fm-lab', interactive: false }).addTo(layer); }
      for (const p of pins()) L.marker(p.at, { title: p.name || PINS[p.type][0], alt: p.name || PINS[p.type][0], icon: L.divIcon({ className: 'fm-pin', html: `<i><svg viewBox="0 0 24 24">${PINS[p.type][1]}</svg></i>`, iconSize: [44, 44], iconAnchor: [10, 38] }) }).on('click', () => { if (!mode) pinForm(pins().find(x => x.id === p.id)); }).addTo(layer);
    }

    /* ---- One field: notes and weather ---- */
    function open(fid) {
      const get1 = () => fields().find(x => x.id === fid), f = get1(); if (!f) return;
      const nb = h('div', { class: 'stack' }), wx = h('div', { class: 'stack' }), t = h('input', { class: 'inp', placeholder: 'What happened out there?', maxlength: 1000 }), d = h('input', { class: 'inp', type: 'date', value: J.today() });
      const notes = () => { const x = get1(); nb.replaceChildren(x.notes?.length ? h('ul', { class: 'list' }, x.notes.map((n, i) => [n, i]).sort((a, b) => b[0].d.localeCompare(a[0].d) || b[1] - a[1]).map(([n, i]) => h('li', { class: 'item' }, h('span', { class: 'grow', dir: 'auto' }, n.t, n.d && h('small', {}, J.nice(n.d) + (n.d.slice(0, 4) !== J.today().slice(0, 4) ? ', ' + n.d.slice(0, 4) : ''))), h('button', { class: 'x', style: 'width:44px;height:44px', 'aria-label': 'Delete note ' + n.t, onclick: () => { if (Date.now() < hold.t) return; calm(); const y = get1(); put({ ...y, notes: y.notes.filter((_, k) => k !== i) }); notes(); } }, '×')))) : h('p', { class: 'muted' }, 'No notes yet. Add planting dates, spray records or wet spots.')); }; notes();
      const close = sheet(f.name, h('p', {}, h('b', {}, num(acres(f.pts)) + ' acres'), f.crop && ', ' + f.crop.toLowerCase()), h('div', { class: 'row' }, h('button', { class: 'btn sm', style: 'min-height:44px', onclick: () => { close(); form(get1()); } }, 'Edit details'), map && h('button', { class: 'btn sm', style: 'min-height:44px', onclick: () => { close(); map.fitBounds(f.pts, { padding: [70, 70], maxZoom: 18 }); draw(get1()); map.fitBounds(f.pts, { padding: [70, 70], maxZoom: 18, animate: false }); paint(); } }, 'Change shape')),
        h('h3', {}, 'Notes'), nb, h('form', { class: 'stack', onsubmit: e => { e.preventDefault(); if (!t.value.trim()) return t.focus(); const y = get1(); put({ ...y, notes: [...y.notes || [], { d: d.value, t: t.value.trim() }] }); t.value = ''; notes(); } }, h('label', { class: 'f' }, 'New note', t), h('label', { class: 'f' }, 'Date', d), h('button', { class: 'btn' }, 'Add note')), h('h3', {}, 'Spray check, next 24 hours'), wx, twice('Delete field', () => { set('farm:fields', fields().filter(x => x.id !== fid)); close(); paint(); drawLists(); }));
      weather(wx, [f.pts.reduce((s, p) => s + p[0], 0) / f.pts.length, f.pts.reduce((s, p) => s + p[1], 0) / f.pts.length]);
    }
    async function weather(out, at) {
      out.replaceChildren(h('p', { class: 'muted', role: 'status' }, 'Checking the weather'));
      try {
        const u = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({ latitude: at[0].toFixed(2), longitude: at[1].toFixed(2), hourly: 'temperature_2m,precipitation_probability,precipitation,wind_speed_10m,wind_gusts_10m', daily: 'temperature_2m_min', past_days: 7, forecast_days: 16, temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', precipitation_unit: 'inch', timeformat: 'unixtime', timezone: 'auto' });
        const r = await fetch(u, { signal: AbortSignal.timeout?.(15000) }); if (!r.ok) throw 0; const w = spray(await r.json()); if (!w.rows.length) throw 0;
        const good = runs(w.rows), n = (v, s = '') => v == null ? '-' : Math.round(v) + s;
        out.replaceChildren(h('p', {}, good.length ? [h('b', {}, 'Better hours: '), good.map(([a, b]) => `${hr(a)} to ${hr(b)}${J.ymd(a) === J.today() ? '' : ' tomorrow'}`).join(', ') + '.'] : h('b', {}, 'No hour in the next 24 has both 3 to 10 mph wind and a low rain chance.')), h('p', { class: 'muted small' }, 'Better means wind of 3 to 10 mph and a rain chance of 20% or less. Watch the gusts too, and always follow the product label.'),
          h('div', { class: 'fm-facts' }, h('div', {}, h('span', {}, 'Rain, last 7 days'), h('b', {}, w.got ? w.rain7.toFixed(2) + ' in' : 'Not available')), h('div', {}, h('span', {}, 'Next frost'), h('b', {}, w.frost ? `${J.nice(w.frost.day)}, low ${w.frost.low}°` : `None through ${J.nice(w.through)}`))),
          h('table', { class: 'fm-t' }, h('thead', {}, h('tr', {}, ['Hour', 'Wind', 'Gust', 'Rain', 'Temp', ''].map(x => h('th', { scope: 'col' }, x || h('span', { 'aria-hidden': 'true' }, ''))))), h('tbody', {}, w.rows.map((r, i) => h('tr', { class: r.ok ? 'ok' : '' }, h('td', {}, hr(r.t) + (i && !r.t.getHours() ? r.t.toLocaleDateString('en-US', { weekday: 'short' }).padStart(4) : '')), h('td', {}, n(r.wind)), h('td', {}, n(r.gust)), h('td', {}, n(r.rain, '%')), h('td', {}, n(r.temp, '°')), h('td', {}, r.ok ? 'Better' : ''))))),
          h('p', { class: 'muted small' }, 'Wind and gusts in mph. Frost counts any low of 36° or less. A forecast can miss, so check the wind at the field. Weather by ', h('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener' }, 'Open-Meteo'), '.'));
      } catch { out.replaceChildren(h('p', {}, 'The weather did not load. Check your signal, then try again.'), h('button', { class: 'btn', onclick: () => weather(out, at) }, 'Try again')); }
    }

    /* ---- Saved lists: these work with no map and no signal ---- */
    function drawLists() {
      const fs = fields(), ps = pins(), total = fs.reduce((s, f) => s + acres(f.pts), 0), sunBox = h('div', { class: 'stack' }), c = center();
      const show = at => { if (map) { wrap.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); at(); } };
      const spot = h('select', { class: 'inp' }, fs.map(f => h('option', { value: f.id }, f.name)), h('option', { value: '' }, 'Middle of the map')), wx = h('div', { class: 'stack' });
      const mid = f => [0, 1].map(i => f.pts.reduce((s, p) => s + p[i], 0) / f.pts.length);
      sunBox.append(h('table', { class: 'fm-t', style: 'font-size:14.5px' }, h('thead', {}, h('tr', {}, ['Day', 'Start', 'End', 'Moon'].map(x => h('th', { scope: 'col', style: 'background:none;position:static' }, x)))), h('tbody', {}, [0, 1, 2, 3, 4].map(i => { const d = new Date(); d.setHours(21, 0, 0, 0); d.setDate(d.getDate() + i); const x = hours(d, ...c), m = moon(d); return h('tr', {}, h('td', { style: 'white-space:normal' }, J.nice(J.ymd(d))), h('td', {}, x ? tm(x.from) : '-'), h('td', {}, x ? tm(x.to) : '-'), h('td', { style: 'white-space:normal' }, `${m.name}\u00a0${m.lit}%`)); }))));
      const x = hours(new Date(), ...c);
      lists.replaceChildren(h('div', { class: 'cols' }, h('div', { class: 'stack' },
        h('section', { class: 'card' }, h('h2', {}, 'Fields', fs.length > 0 && h('span', { class: 'muted', style: 'font:600 15px Body' }, num(total) + ' acres')), fs.length ? h('div', {}, fs.map(f => h('button', { class: 'fm-row', onclick: () => open(f.id) }, h('span', { class: 'fm-sw', style: 'background:' + f.color }), h('span', { class: 'grow', dir: 'auto' }, h('b', {}, f.name), h('small', {}, [f.crop, f.notes?.length && `${f.notes.length} ${f.notes.length === 1 ? 'note' : 'notes'}`].filter(Boolean).join(', ') || 'No crop picked')), h('span', {}, num(acres(f.pts)) + ' ac')))) : h('p', { class: 'muted' }, 'No fields yet. Zoom in on one, tap Draw a field, then tap each corner. The acres add up by themselves.')),
        h('section', { class: 'card' }, h('h2', {}, 'Pins'), ps.length ? h('div', {}, ps.map(p => h('button', { class: 'fm-row', onclick: () => { show(() => map.setView(p.at, Math.max(16, map.getZoom()))); pinForm(p); } }, h('span', { class: 'fm-ic', html: `<svg viewBox="0 0 24 24">${PINS[p.type][1]}</svg>` }), h('span', { class: 'grow', dir: 'auto' }, h('b', {}, p.name || PINS[p.type][0]), h('small', {}, [p.name && PINS[p.type][0], p.note].filter(Boolean).join('. ')))))) : h('p', { class: 'muted' }, 'Mark tree stands, trail cams, gates, sheds and water. Tap Add a pin on the map.'))),
        h('div', { class: 'stack' }, h('section', { class: 'card' }, h('h2', {}, 'Spray weather'), h('label', { class: 'f' }, 'Where', spot), wx, h('button', { class: 'btn', onclick: () => { const f = fields().find(y => y.id === spot.value); weather(wx, f ? mid(f) : center()); } }, 'Check the next 24 hours')),
        h('section', { class: 'card' }, h('h2', {}, 'Deer hunting hours'), x && h('p', {}, `Today the sun is up at ${tm(x.up)} and down at ${tm(x.down)}.`), sunBox, h('p', { class: 'muted small' }, 'Start is half an hour before sunrise and End is half an hour after sunset, the common Ohio deer hours. Times are worked out for the middle of your map and can be off by a minute or two. Check the ODNR rules for your season.'), h('div', { class: 'row' }, h('a', { class: 'btn sm', style: 'min-height:44px', href: REGS, target: '_blank', rel: 'noopener' }, 'ODNR rules'), h('a', { class: 'btn sm', style: 'min-height:44px', href: RULE, target: '_blank', rel: 'noopener' }, 'Ohio deer rule'))),
        h('section', { class: 'card' }, h('h2', {}, 'Backup'), h('p', { class: 'muted' }, 'Fields, pins and notes are saved only on this phone. Map pictures come from Esri and weather from Open-Meteo, so those two see the area you look up.'), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: async () => toast(await J.copy(JSON.stringify({ farm: 1, fields: fields(), pins: pins() })) ? 'Copied. Paste it into your Notes app.' : 'Could not copy on this phone') }, 'Copy my farm'), h('button', { class: 'btn', onclick: restore }, 'Restore'))))));
      spot.addEventListener('change', () => wx.replaceChildren());
    }
    function restore() {
      const ta = h('textarea', { class: 'inp' }), err = h('p', { role: 'alert', style: 'color:var(--warn);font-weight:600' });
      const close = sheet('Restore my farm', h('p', { class: 'muted' }, 'This adds the fields and pins from your copy. Anything with the same ID gets replaced by the copy.'), h('label', { class: 'f' }, 'Paste your copy here', ta), err, h('button', { class: 'btn pri full', onclick: () => {
        let j; try { const s = ta.value; j = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); } catch { } const f = (j?.farm && Array.isArray(j.fields) ? j.fields : []).map(cleanF).filter(Boolean), p = (j?.farm && Array.isArray(j.pins) ? j.pins : []).map(cleanP).filter(Boolean);
        if (!f.length && !p.length) { err.textContent = 'No fields or pins found in that. Copy the whole backup, from { to }, and paste it again.'; return; }
        const merge = (a, b) => [...a.filter(x => !b.some(y => y.id === x.id)), ...b]; set('farm:fields', merge(fields(), f)); set('farm:pins', merge(pins(), p)); close(); paint(); drawLists(); if (map && f.length) map.fitBounds(f.flatMap(x => x.pts), { padding: [40, 40], maxZoom: 17 }); toast('Farm restored'); } }, 'Restore'));
    }

    tools(); drawLists();
    async function start() {
      fail.hidden = true;
      try { L = await leaflet(); } catch { fail.replaceChildren('The map did not load. Your saved fields are still listed below.', h('div', { style: 'margin-top:8px' }, h('button', { class: 'btn sm', onclick: start }, 'Try again'))); fail.hidden = false; return; }
      if (!el.isConnected) return;
      const v = get('farm:view'), ok = v && okPt(v.c) && +v.z;
      map = L.map(box, { zoomControl: false, dragging: !touch, scrollWheelZoom: false, maxZoom: 20, minZoom: 3, tap: false, worldCopyJump: true }).setView(ok ? v.c : TOWN, ok ? v.z : 14);
      map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
      L.control.zoom({ position: 'topleft' }); // buttons live in our own bar, sized for thumbs
      const z = h('div', { style: 'position:absolute;right:10px;top:calc(50% - 60px);z-index:1001;display:grid;gap:8px' }, [['+', 'Zoom in', 1], ['−', 'Zoom out', -1]].map(([t, l, n]) => h('button', { class: 'btn', style: 'width:46px;padding:0;font-size:22px;background:var(--solid);box-shadow:0 2px 10px rgba(0,0,0,.35)', 'aria-label': l, onclick: () => map.zoomIn(n) }, t))); wrap.append(z);
      tiles = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 20, maxNativeZoom: 18, attribution: 'Powered by <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a>. Sources: Esri, Vantor, Earthstar Geographics, and the GIS User Community' }).addTo(map);
      let bad = 0; tiles.on('tileload', () => { bad = 0; fail.hidden = true; }).on('tileerror', () => { if (++bad === 3) { fail.replaceChildren('The satellite picture is not loading. Check your signal. Your fields still work.', h('div', { style: 'margin-top:8px' }, h('button', { class: 'btn sm', onclick: () => { bad = 0; fail.hidden = true; tiles.redraw(); } }, 'Try again'))); fail.hidden = false; } });
      layer = L.layerGroup().addTo(map); edit = L.layerGroup().addTo(map);
      const far = () => wrap.classList.toggle('fm-far', map.getZoom() < 14); far();
      map.on('zoomend', far).on('moveend', () => { const c = map.getCenter().wrap(); quiet(J, () => set('farm:view', { c: [+c.lat.toFixed(6), +c.lng.toFixed(6)], z: map.getZoom() })); });
      map.on('click', e => { if (mode?.kind === 'shape' && !mode.f) { keep(); mode.pts.push([e.latlng.lat, e.latlng.lng]); mode.sel = -1; shape(); } else if (mode?.kind === 'shape' && mode.sel >= 0) { mode.sel = -1; shape(); } else if (mode?.kind === 'pin') placed([e.latlng.lat, e.latlng.lng]); });
      let s0, hint; box.addEventListener('touchstart', e => { s0 = e.touches.length === 1 && [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
      box.addEventListener('touchmove', e => { if (full || !s0 || e.touches.length > 1) return; const dx = Math.abs(e.touches[0].clientX - s0[0]), dy = Math.abs(e.touches[0].clientY - s0[1]); if (dx > 7 && dx > dy * 1.5) { say.textContent = 'Use two fingers to move, or open the full map'; clearTimeout(hint); hint = setTimeout(() => { if (!mode) say.textContent = ''; }, 2500); } }, { passive: true });
      const ro = new ResizeObserver(() => { if (el.isConnected) map.invalidateSize({ animate: false }); else { ro.disconnect(); map.remove(); } }); ro.observe(box);
      setFull(false); paint(); tools(); drawLists(); pickUp();
    }
    start();
  }
};
