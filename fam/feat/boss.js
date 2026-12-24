// Screenshot to list (read on this device), joke of the day, and message helpers for the company.
const JOKES = [
  'I told my furnace a joke. It took a minute to warm up to it.', 'The air conditioner quit without notice. Honestly, that’s cold.', 'My thermostat and I don’t argue. We just have different settings.', 'I asked the old boiler how it was doing. It said it was under a lot of pressure.', 'The air filter called in sick. Said it was feeling clogged up.',
  'I named my toolbox "Patience" so I can say I lost it honestly.', 'My ductwork told me a secret. It got around the whole house.', 'I bought a smart thermostat. Now two things in the house ignore me.', 'The heat pump wanted a raise. I said, "You already work both seasons, pick a side."', 'A fan came up to me at work today. I said, "You blow me away."',
  'I fixed a freezer and it still gave me the cold shoulder.', 'The vent wanted to talk about its feelings. I said, "Go ahead, that’s your whole job."', 'My ladder and I had a falling out. We’re taking it one step at a time.', 'I told the customer the part was coming Tuesday. I did not say which Tuesday. I’m working on that.', 'The furnace filter and I have an agreement. I forget it, and it remembers me every bill.',
  'I like my coffee like my work orders: finished before 9.', 'My coffee was cold, so I put on a sweater to make it feel understood.', 'I only drink coffee on days that end in Y. I’m cutting back on the others.', 'I told myself just one cup. I didn’t say what size.', 'My coffee maker is the only employee that starts when I push the button.',
  'I tried decaf once. We don’t talk about that afternoon. Mostly because I slept through it.', 'The coffee said it felt mugged. I said, "Every single morning."', 'I don’t have a coffee problem. I have a coffee solution.', 'My uncle says he’s five minutes away. He is still looking for his shoes.', 'Uncles don’t get lost. They discover a longer way to the same gas station.',
  'My uncle told me to follow my dreams, so I went back to bed.', 'An uncle doesn’t say goodbye. He slaps his knees, says "well," and leaves an hour later.', 'I asked my uncle for a small loan. He gave me a long story.', 'My uncle can fix anything with two tools: tape and confidence.', 'Never race an uncle to the check. He trained for this.',
  'My uncle grills in the snow. The burgers are medium, but the man is well done.', 'The family group chat has 200 unread messages. Three of them are words.', 'I muted the group chat for one hour. I missed two birthdays and a fence for sale.', 'Someone sent "call me" in the group chat. Eleven people called. It was a pocket text.', 'I left the group chat by accident. They threw a welcome back party.',
  'Our group chat planned dinner in only four days. We’re getting faster.', 'I sent a thumbs up in the group chat. Now I’m hosting.', 'Every group chat has one person who answers yesterday’s question tomorrow.', 'My phone fell in the group chat. Now nobody can find it.', 'I told the kids dinner was at six. At six they asked what time dinner was.',
  'My kids said I never listen. At least I think that’s what they said.', 'I asked for quiet time. The kids got me a drum with a mute button.', 'I hid the good snacks behind the vegetables. Nobody has found them since spring.', 'I’m not asleep on the couch. I’m checking the inside of my eyelids for leaks.', 'I told my son to act his age. He asked for my wallet.',
  'My wife asked me to put the clock up. It took a while. I had to find the time.', 'I cleaned the garage. By that I mean I closed the door.', 'I bought a map of the backyard. Turns out I was standing on it.', 'The couch and I are very close. We’ve been through a lot of games.', 'I have a joke about a flat tire, but it falls a little flat.',
  'My belt retired. After all these years, it said it couldn’t hold it together.', 'I planted light bulbs in the garden. I heard it was a bright idea.', 'I told the elevator my problems. It really knows how to let you down.', 'My shadow wanted a day off. I said, "Take tomorrow, it’s supposed to be cloudy."', 'I wrote a book about parking. It’s a tight story with a lot of reversing.',
  'The bread asked for some time off. It kneaded a break and so did I.', 'I asked the calendar if it was busy. It said its days are numbered.', 'I lost my measuring tape. I can’t say how long it’s been gone.', 'I put my alarm clock across the room. Now I get my steps in and go back to bed.', 'My keys hide from me every morning. I respect the commitment.'
];
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const p2 = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const MONRE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const DAYRE = '(sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sunday|monday|tuesday|wednesday|thursday|friday|saturday)';
const FRAC = /^(1\/[2348]|3\/[48]|[57]\/8)$/;

function findDate(s, now) { // -> { d, rest } ; rest is the text without the date
  const day0 = new Date(now); day0.setHours(12, 0, 0, 0); let m;
  const cut = (i, n) => (s.slice(0, i) + ' ' + s.slice(i + n)), mk = (mo, da, yr) => { const y = yr ? (yr < 100 ? 2000 + yr : yr) : day0.getFullYear(), d = new Date(y, mo, da, 12); if (d.getMonth() !== mo) return null; if (!yr && (day0 - d) / 864e5 > 90) d.setFullYear(y + 1); return d; };
  const wd = `(?:\\b${DAYRE}\\b[.,]?\\s*)?`, yr = '(?:,?\\s+(20\\d\\d))?';
  if ((m = new RegExp(`${wd}\\b${MONRE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)${yr}`, 'i').exec(s))) { const d = mk(MON.indexOf(m[2].slice(0, 3).toLowerCase()), +m[3], +m[4] || 0); if (d) return { d: ymd(d), rest: cut(m.index, m[0].length) }; }
  if ((m = new RegExp(`${wd}\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONRE}\\b${yr}`, 'i').exec(s))) { const d = mk(MON.indexOf(m[3].slice(0, 3).toLowerCase()), +m[2], +m[4] || 0); if (d) return { d: ymd(d), rest: cut(m.index, m[0].length) }; }
  if ((m = new RegExp(`${wd}(?<![\\d/])(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?(?![\\d/])`, 'i').exec(s))) {
    const pipe = FRAC.test(`${m[2]}/${m[3]}`) && !m[4] && !m[1] && m.index > 0 || /^\s*("|inch|in\b|hp\b|ton)/i.test(s.slice(m.index + m[0].length)); // 3/4 copper is not a date
    const d = !pipe && +m[2] >= 1 && +m[2] <= 12 && mk(+m[2] - 1, +m[3], +m[4] || 0); if (d) return { d: ymd(d), rest: cut(m.index, m[0].length) }; }
  if ((m = /\b(today|tonight|tomorrow)\b/i.exec(s))) { const d = new Date(day0); if (/tomorrow/i.test(m[0])) d.setDate(d.getDate() + 1); return { d: ymd(d), rest: cut(m.index, m[0].length) }; }
  if (/^\W*(sat|sun) (in|on|with|down)\b/i.test(s)) return { d: '', rest: s }; // "sat in the attic"
  if ((m = new RegExp(`^\\W*${DAYRE}\\b[.,:]?(?:\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*(?::|/|-|–|am\\b|pm\\b|a\\b|p\\b)))?`, 'i').exec(s)) || (m = new RegExp(`\\b(${DAYS.join('|')})\\b()`, 'i').exec(s))) {
    const w = DAYS.findIndex(x => x.startsWith(m[1].slice(0, 3).toLowerCase())), n = +m[2] || 0;
    if (n) for (let i = -7; i < 60; i++) { const d = new Date(day0); d.setDate(d.getDate() + i); if (d.getDay() === w && d.getDate() === n) return { d: ymd(d), rest: cut(m.index, m[0].length) }; }
    const d = new Date(day0); d.setDate(d.getDate() + (w - d.getDay() + 7) % 7); const len = n ? m[0].replace(/\s+\d{1,2}(st|nd|rd|th)?$/i, '').length : m[0].length; return { d: ymd(d), rest: cut(m.index, len) };
  }
  return { d: '', rest: s };
}
function findTime(s) { // start time only; an end time is dropped from the text
  const AP = '(a\\.?m\\.?|p\\.?m\\.?|a|p)', T = `(\\d{1,2})(?::([0-5]\\d))?\\s?${AP}?`, h24 = (h, ap) => ap === 'a' ? h % 12 : ap === 'p' ? h % 12 + 12 : h >= 1 && h <= 6 ? h + 12 : h; // no am or pm: 7 to 11 is morning, 12 to 6 is afternoon
  const out = (i, n, h, mi) => ({ at: `${p2(h)}:${mi || '00'}`, rest: s.slice(0, i) + ' ' + s.slice(i + n) }), ok = h => h >= 0 && h <= 23; let m;
  const r = new RegExp(`(?<![\\d#/$.-])\\b${T}\\s*(?:-|–|—|to|until)\\s*${T}(?![\\d/\\w-])`, 'ig');
  while ((m = r.exec(s))) { const [, h1, m1, a1, h2, m2, a2] = m; if (!(a2 || (m1 && m2) || (a1 && m2)) || !ok(+h1) || !ok(+h2)) continue;
    let ap = a1?.[0].toLowerCase(); if (!ap && a2) { const e = a2[0].toLowerCase(); ap = +h1 % 12 > +h2 % 12 ? (e === 'p' ? 'a' : 'p') : e; }
    return out(m.index, m[0].length, +h1 > 12 ? +h1 : h24(+h1, ap), m1); }
  if ((m = new RegExp(`(?<!(?:apt|unit|suite|ste|#)\\.?\\s?)(?<![\\d#/$.:-])\\b(\\d{1,2})(?::([0-5]\\d))?(?:\\s?(a\\.?m\\b\\.?|p\\.?m\\b\\.?)|(a|p)\\b)`, 'i').exec(s)) && +m[1] >= 1 && +m[1] <= 12) return out(m.index, m[0].length, h24(+m[1], (m[3] || m[4])[0].toLowerCase()), m[2]);
  if ((m = /(^|[^\d#/$.:-])(\d{1,2}):([0-5]\d)(?![\d:])/.exec(s)) && (m = Object.assign([m[0].slice(m[1].length), m[2], m[3]], { index: m.index + m[1].length })) && ok(+m[1])) return out(m.index, m[0].length, +m[1] > 12 || m[1][0] === '0' ? +m[1] : h24(+m[1]), m[2]);
  if ((m = /\b(?:at\s+)?(noon|midday)\b/i.exec(s))) return out(m.index, m[0].length, 12);
  return { at: '', rest: s };
}
const tidy = s => s.replace(/\b(at|on|from|by)\s*(?=$|[?!.,])/i, '').replace(/[|\\_~=«»©®]+/g, ' ').replace(/\s+/g, ' ').replace(/\s+([,.;:?!])/g, '$1').replace(/^[\s\-–—•·*,.;:)\]>]+|[\s\-–—•·*,;:(\[<]+$/g, '').replace(/^[oeO]\s+(?=[A-Z])/, '').trim();
const HOUR = /^\s*\d{1,2}\s?[ap]\.?m\.?\s*$/i, ADDR = /^\d{1,6}\s+(?:[nsew]\.?\s+)?[\p{L}\d'. ]*\b(?:st|street|ave|avenue|rd|road|dr|drive|ln|lane|ct|court|blvd|way|pl|place|cir|circle|pkwy|hwy|ter|trl|trail)\b/iu;
function clean(lines) {
  if (lines.filter(l => HOUR.test(l)).length >= 3) lines = lines.filter(l => !HOUR.test(l)).map(l => l.replace(/^\s*\d{1,2}\s?[ap]\.?m\.?\s+(?=\d{1,2}[:\s])/i, '')); // the hours down the side of a calendar
  if (lines.filter(l => /^\p{Ll}/u.test(l)).length * 2 > lines.length) return lines;
  const out = []; for (const l of lines) { const p = out[out.length - 1]; if (p && /^\p{Ll}/u.test(l) && p.trim().split(/\s+/).length >= 4) out[out.length - 1] = p + ' ' + l; else out.push(l); } return out; // text messages wrap in the middle of a sentence
}
export function parse(lines, now = new Date()) { // text lines -> [{ t, d, at }]
  lines = clean(lines);
  const rows = lines.map(l => { const D = findDate(l, now), T = findTime(D.rest); return { d: D.d, at: T.at, t: tidy(T.rest) }; }).filter(r => r.d || r.at || (r.t.match(/[\p{L}\d]/gu) || []).length >= 3).filter(r => r.d || r.at || !/^(my |daily |weekly )?(schedule|calendar|jobs|agenda|day|week|work orders?)$/i.test(r.t) && !/^(?:(?:date|day|time|start|end|customer|client|name|job|task|address|location|notes?|status|tech|service|description|phone)\b\W*){2,}$/i.test(r.t));
  const word = r => (r.t.match(/\p{L}/gu) || []).length >= 2, out = []; let day = '', hold = null;
  const firstT = rows.findIndex(r => !word(r) && r.at), firstW = rows.findIndex(word), under = firstT > firstW && firstW >= 0; // is the time above the job, or under it?
  const own = rows.some((r, i) => i && r.at && ADDR.test(r.t) && ADDR.test(rows[i - 1].t)); // the addresses are the jobs
  for (const r of rows) {
    if (!word(r)) { if (r.d) { day = r.d; hold = null; } if (r.at) { const last = out[out.length - 1]; if (under && last && !last.at) { last.at = r.at; if (r.d) last.d = r.d; } else hold = r; } continue; }
    const pv = out[out.length - 1]; // an address under a job belongs to it, and the time beside it is when the job ends
    if (pv && !r.d && !hold && pv.d === day && ADDR.test(r.t) && !ADDR.test(pv.t) && !(own && r.at) && (!r.at || !pv.at || r.at > pv.at)) { pv.t += ', ' + r.t; continue; }
    const x = { t: r.t[0].toUpperCase() + r.t.slice(1), d: r.d || day, at: r.at }; if (!x.at && hold) { x.at = hold.at; } hold = null; out.push(x);
  }
  return out;
}

/* ---- Reading the picture, on this device ---- */
let worker = null, onProg = () => {};
const simd = () => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } };
const WORDS = { 'loading tesseract core': ['Getting the reader ready', 0, .35], 'loading language traineddata': ['Getting the reader ready', .35, .5], 'initializing tesseract': ['Getting the reader ready', .5, .55], 'initializing api': ['Getting the reader ready', .55, .6], 'recognizing text': ['Reading your picture', .6, 1] };
async function getWorker(base) {
  if (worker) return worker;
  const L = new URL('lib/ocr/', base).href, m = await import(L + 'tesseract.esm.min.js'), make = m.createWorker || m.default.createWorker;
  worker = await make('eng', 1, { workerPath: L + 'worker.min.js', corePath: L + (simd() ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js'), langPath: L.replace(/\/$/, ''), workerBlobURL: false, logger: e => { const w = WORDS[e.status]; if (w) onProg(w[0], w[1] + (w[2] - w[1]) * (e.progress || 0)); }, errorHandler: () => {} });
  return worker;
}
async function prep(file) { // right size, gray, dark text on light
  const url = URL.createObjectURL(file), im = new Image();
  try { await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('pic')); im.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 1e3); }
  let k = im.naturalWidth < 1000 ? 2 : 1; k = Math.min(k, 2200 / im.naturalWidth, Math.sqrt(9e6 / (im.naturalWidth * im.naturalHeight)));
  const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
  const px = x.getImageData(0, 0, c.width, c.height), a = px.data, n = a.length / 4, g = new Uint8Array(n); let sum = 0, mid = 0;
  for (let i = 0; i < n; i++) sum += g[i] = a[i * 4] * .3 + a[i * 4 + 1] * .59 + a[i * 4 + 2] * .11;
  const inv = sum / n < 110; if (inv) for (let i = 0; i < n; i++) g[i] = 255 - g[i];
  for (let i = 0; i < n; i++) if (g[i] > 35 && g[i] < 205) mid++;
  const wipe = () => { // spreadsheet lines confuse the reader, so paint over long thin ones
    const W = c.width, H = c.height, at = i => a[i * 4] < 215, kill = [];
    const scan = (n1, n2, idx, min) => { for (let u = 0; u < n1; u++) for (let v = 0, s = 0; v <= n2; v++) if (v === n2 || !at(idx(u, v))) { if (v - s >= min) { const mid = idx(u, (s + v) >> 1), st = idx(1, 0) - idx(0, 0); let t = 1; for (const d of [-1, 1]) for (let q = 1; q < 8 && u + d * q >= 0 && u + d * q < n1 && at(mid + d * q * st); q++) t++; if (t < 7) for (let q = s; q < v; q++) kill.push(idx(u, q)); } s = v + 1; } };
    scan(H, W, (y, x) => y * W + x, W * .12); scan(W, H, (x, y) => y * W + x, Math.max(60, H * .06));
    for (const i of kill) a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = 255; if (kill.length) x.putImageData(px, 0, 0); };
  const ink = f => { for (let i = 0; i < n; i++) a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = Math.max(0, Math.min(255, f(g[i]))); x.putImageData(px, 0, 0); };
  return { c, blocks: mid / n > .02, dark: () => { ink(v => mid / n > .02 ? (v - 50) * 1.82 : v); wipe(); }, light: () => ink(v => inv ? v * 5 : (250 - v) * 5) }; // dark: normal text. light: white text inside colored blocks
}
export async function read(file, base, prog = () => {}) {
  onProg = prog; const { c, blocks, dark, light } = await prep(file); prog('Getting the reader ready', .02);
  const w = await getWorker(base), phone = c.height / c.width > 1.5, scan = async () => ((await w.recognize(c, {}, { text: true, blocks: true })).data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines));
  dark(); let all = (await scan()).filter(l => l.confidence > 35);
  if (blocks) { // calendars often use white words on colored boxes, so read those too and keep the clearer copy of each line
    prog('Checking the colored boxes', .9); light();
    const hit = (p, q) => Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 0 && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > .4 * Math.min(p.y1 - p.y0, q.y1 - q.y0);
    for (const l of (await scan()).filter(l => l.confidence > 60)) { const same = all.filter(o => hit(o.bbox, l.bbox)); if (same.every(o => o.confidence < l.confidence)) all = [...all.filter(o => !same.includes(o)), l]; }
    all.sort((p, q) => p.bbox.y0 - q.bbox.y0);
  }
  return all.filter(l => !(phone && l.bbox.y1 < c.height * .05 && /^\W*\d{1,2}:\d\d\b/.test(l.text))).map(l => l.text.trim()).filter(Boolean);
}

const CLAUDE = `I'm adding a screenshot or photo of my schedule. Turn it into my to-do list. Pull out every job, time, date, customer name and address you can see. Show me a short list first and flag anything you couldn't read clearly instead of guessing.`;
const SHAPE = J => `\n\nWhen I say it's right, end with one code block I can copy, only valid JSON with straight quotes, 24-hour times, in this shape. Today is ${J.today()}. Use "" when there is no day or time:\n{"todos":[{"t":"short task","d":"YYYY-MM-DD","at":"HH:MM"}]}\nThen tell me to copy the box, go back to my page and paste it.`;
const BIZ = [
  ['reply', 'Reply to a customer', 'Screenshot the message, get an answer ready to send', 'In Claude, tap + and add the screenshot, or paste the message.', `I own a heating and cooling company. I'm adding a customer's message. Write my reply. Friendly, clear and short, like a real person who knows the job. If they ask about price, timing or a repair I haven't told you about, ask me instead of guessing. Never promise a date, price or warranty I didn't give you. If they mention a gas smell, a carbon monoxide alarm or smoke, put safety first: leave the house and call 911 or the gas company.`],
  ['heart', 'Handle an unhappy customer', 'Calm words that fix the problem', 'Paste or screenshot what they said, and add your side.', `I own a heating and cooling company and a customer is upset. Ask me what happened, what they want and what I'm willing to do. Then give me: 1) a calm reply I can send now, 2) what to say if they call, 3) two fair ways to make it right and what each costs me. Don't be defensive, don't grovel, and don't admit fault for something I haven't confirmed. If they mention a lawyer, an injury or property damage, tell me to call my insurance or attorney before I answer.`],
  ['money', 'Write an estimate message', 'Job, price and next step in plain words', 'Add the job, the price and how long it’s good for.', `I own a heating and cooling company. Help me write an estimate message to a customer. Ask me for the job, equipment, price, what's included, what's not, how soon we can start and how long the price is good for. Use only the numbers I give you. Write it as a clean text and as an email, in plain words, with a clear next step to say yes. Point out anything I forgot, like permits, warranty or haul-away.`],
  ['mail', 'Follow up on an unpaid invoice', 'Polite first, firmer if you need it', 'Add the customer, amount, and how late it is.', `I own a heating and cooling company and an invoice hasn't been paid. Ask me who it is, the amount, the due date, and whether I've reminded them already. Write 3 messages: a friendly reminder, a firmer one for a week later, and a last one that stays respectful. Include a place for the payment link. No threats and no made-up fees. If I ask about liens, collections or late fees, tell me to check my contract and state rules first.`],
  ['star', 'Write a hiring post', 'A post good techs will want to answer', 'Add the job, pay range and what makes your company good to work for.', `I own a heating and cooling company and I'm hiring. Ask me about the job, pay range, hours, area, experience or certifications needed, truck and tools, and why people like working here. Write a hiring post for Facebook and Indeed, plus a short version for texting around. Honest, no buzzwords. Focus on skills and the work, and keep it fair to everyone. Then give me 5 good questions for a first phone call.`],
  ['plan', 'Plan tomorrow’s jobs', 'Who goes where, in an order that makes sense', 'Add a screenshot of tomorrow’s schedule or type the jobs and who’s working.', '']
];
const CSS = `
.bo .btn.sm{min-height:44px}.bo-r{display:grid;grid-template-columns:auto minmax(0,1fr) 44px;gap:8px 12px;align-items:center;padding:14px 0;border-bottom:1px solid var(--line)}
.bo-r .w{grid-column:2/4;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.bo-r .w .inp{padding:10px 9px;font-size:16px}.bo-r .w .inp::-webkit-calendar-picker-indicator{margin:0;padding:0;width:16px}.bo-r .inp{min-width:0;padding:10px 12px}.bo-r input[type=date],.bo-r input[type=time]{-webkit-appearance:none;appearance:none;min-height:46px}
.bo-r textarea.inp{min-height:46px;resize:none;overflow:hidden;display:block;field-sizing:content}.bo-r.off .inp{opacity:.55}.bo-r .x{width:44px;height:44px}
.bo .card{scroll-margin-top:84px}.bo-j{font:600 1.3em/1.4 Display;text-wrap:balance}.bo-file{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.bo-pick{position:relative}.bo-file:focus-visible+span{outline:3px solid var(--acc2)}.bo .bar i{transition:width .3s}`;
let gone = 0, S = { step: 'idle' }, box = null, jump = null, run = 0; // kept while the page is open, so switching tabs doesn't lose the list
const wa = t => 'https://wa.me/?text=' + encodeURIComponent(t);
const INFO = {
  'Screenshot to list': 'Turns a picture of your schedule into a to-do list. Tap Pick a screenshot and choose the picture from your phone.',
  'Reading it now': 'It is reading the words in your picture. Wait for the bar to fill up, or tap Cancel to stop.',
  'Here’s what I found': 'The jobs it found in your picture. Fix anything that is wrong, uncheck what you do not need, then tap the Add button.',
  'That one didn’t work': 'The picture could not be read. Try a clearer picture, or let Claude read it.',
  'Let me write it': 'Claude writes messages for your business: replies, estimates, reminders and more. Tap one and check the words before you send them.',
  'Joke of the day': 'A new joke every day. Tap Another one for more, or Send on WhatsApp to share it.'
};
export default {
  title: 'Boss desk', short: 'Boss', icon: 'shot',
  about: 'Turns a picture of your schedule into a to-do list and helps you write to customers. Tap Pick a screenshot to start.',
  info: t => INFO[t] || (/^\d+ things? on your list/.test(t) ? 'The jobs from your picture are on your to-do list now. Tap See my plan to look at them.' : undefined),
  mount(el, J) {
    const { h } = J; if (!document.getElementById('bo-css')) document.head.append(h('style', { id: 'bo-css' }, CSS));
    const shot = h('section', { class: 'card' }); box = shot; el.append(h('div', { class: 'cols bo' }, h('div', { class: 'stack' }, shot, jokeCard(J)), h('section', { class: 'card' }, h('h2', {}, 'Let me write it'), h('p', { class: 'muted' }, 'Opens your free Claude with the words ready. You check it before anything goes out.'), BIZ.map(([i, t, s, tip, p]) => h('button', { class: 'job', onclick: () => J.ask(p || planJobs(J), { title: t, tip, code: !p }) }, h('i', { html: J.icon(i) }), h('span', { class: 'grow' }, h('b', {}, t), h('span', {}, s)))))));
    if (S.step === 'done' && S.was === JSON.stringify(J.get('todos', []))) S = { step: 'list', rows: S.rows }; // Undo took them off the list again, so show the lines to add
    const viaClaude = () => J.ask(CLAUDE + SHAPE(J), { title: 'Read it with Claude', code: true, tip: 'In Claude, tap + and add your screenshot or photo. This one can handle handwriting too.' });
    const back = () => h('button', { class: 'btn full', onclick: viaClaude }, 'Use Claude instead');
    const picker = (label, pri) => { const f = h('input', { type: 'file', accept: 'image/*', class: 'bo-file', onchange: () => f.files[0] && start(f.files[0]) }); return h('label', { class: 'btn full bo-pick' + (pri ? ' pri' : '') }, f, h('span', {}, label)); };
    async function start(file) {
      const me = ++run; S = { step: 'busy', msg: 'Opening your picture', p: .01 }; render();
      try {
        const lines = await read(file, J.base, (msg, p) => { if (me !== run) return; S.msg = msg; S.p = Math.max(S.p || 0, p); bar(); }); if (me !== run) return;
        const rows = parse(lines).map(x => ({ ...x, on: true })); S = rows.length ? { step: 'list', rows } : { step: 'err', msg: 'I couldn’t find any typed words in that picture. Try a clearer screenshot, or let Claude read it.' };
      } catch (e) { if (me !== run) return; console.warn(e); if (e?.message !== 'pic') { try { worker?.terminate(); } catch { } worker = null; }
        S = { step: 'err', msg: e?.message === 'pic' ? 'That file didn’t open as a picture. Take a screenshot of it and pick that.' : 'The reader didn’t load. Check your internet and try again, or let Claude read it.' }; }
      render();
    }
    const bar = () => { const b = box?.querySelector('.bar i'); if (b) { b.style.width = Math.round(S.p * 100) + '%'; b.parentNode.setAttribute('aria-valuenow', Math.round(S.p * 100)); box.querySelector('.bo-m').textContent = `${S.msg}, ${Math.round(S.p * 100)}%`; } };
    function render() {
      const c = box; if (!c?.isConnected && c !== shot) return; const title = t => h('h2', {}, t);
      if (S.step === 'busy') { c.replaceChildren(title('Reading it now'), h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Reading progress', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: 'width:1%' })), h('p', { class: 'bo-m' }, S.msg), h('p', { class: 'muted small' }, 'The first time takes longer because it downloads the reader, about 7 MB.'), h('button', { class: 'btn', onclick: () => { run++; S = { step: 'idle' }; render(); } }, 'Cancel')); return bar(); }
      if (S.step === 'err') return c.replaceChildren(title('That one didn’t work'), h('p', { role: 'alert' }, S.msg), picker('Try another picture', true), back());
      if (S.step === 'done') return c.replaceChildren(title(`${S.n} ${S.n === 1 ? 'thing' : 'things'} on your list`), h('p', {}, 'They’re on your Plan tab, sorted by day and time.'), h('button', { class: 'btn pri full', onclick: () => J.go('plan') }, 'See my plan'), picker('Do another screenshot'));
      if (S.step === 'list') {
        const btn = h('button', { class: 'btn pri full', onclick: () => { const l = S.rows.filter(r => r.on && r.t.trim()); if (!l.length) return J.toast('Check at least one line first'); const was = JSON.stringify(J.get('todos', [])); l.forEach(r => J.addTodo(r.t, r.d, r.at)); S = { step: 'done', n: l.length, rows: S.rows, was }; render(); box.scrollIntoView({ block: 'start' }); } }), count = () => { const n = S.rows.filter(r => r.on && r.t.trim()).length; btn.textContent = `Add ${n} to my list`; btn.disabled = !n; };
        const row = r => { const o = h('button', { class: 'tick', onclick: () => { r.on = !r.on; mark(); } }), t = h('textarea', { class: 'inp', rows: 1, 'aria-label': 'Task', oninput: () => { r.t = t.value.replace(/\n/g, ' '); size(); count(); } }); t.value = r.t; const size = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
          const d = h('input', { class: 'inp', style: 'padding-inline:8px;min-width:138px', type: 'date', value: r.d, 'aria-label': 'Day', onchange: () => { r.d = d.value; } }), a = h('input', { class: 'inp', type: 'time', value: r.at, 'aria-label': 'Time', onchange: () => { r.at = a.value; } }), e = h('div', { class: 'bo-r' }, o, t, h('button', { class: 'x', 'aria-label': 'Remove this line', onclick: () => { if (Date.now() - gone < 400) return; gone = Date.now(); S.rows = S.rows.filter(y => y !== r); if (S.rows.length) { e.remove(); count(); } else { S = { step: 'idle' }; render(); } } }, '×'), h('div', { class: 'w' }, d, a));
          const mark = () => { o.classList.toggle('on', r.on); e.classList.toggle('off', !r.on); o.setAttribute('aria-pressed', r.on); o.setAttribute('aria-label', (r.on ? 'Leave out ' : 'Include ') + r.t); count(); }; mark(); setTimeout(size); return e; };
        c.replaceChildren(title('Here’s what I found'), h('p', { class: 'muted' }, 'Check it against your picture, because it can miss lines. Fix anything that’s off, uncheck what you don’t need. Times without AM or PM are my best guess.'), h('div', {}, S.rows.map(row)), btn, picker('Try a different picture'), back()); return count();
      }
      c.replaceChildren(title('Screenshot to list'), h('p', {}, 'Pick a screenshot of your schedule. I’ll pull out the jobs, days and times, and you choose what goes on your list.'), picker('Pick a screenshot', true), h('p', { class: 'muted small' }, 'It’s read right here on your phone and never uploaded. It reads typed text, not handwriting. For handwriting or a messy photo, use Claude.'), back());
    }
    render();
  },
  home(el, J) { el.append(jokeCard(J, true)); }
};
const planJobs = J => { const d = new Date(); d.setDate(d.getDate() + 1); const k = J.ymd(d), l = J.get('todos', []).filter(x => !x.done && x.d === k).sort((a, b) => (a.at || '99').localeCompare(b.at || '99'));
  return `I own a heating and cooling company. Help me plan tomorrow's jobs (${k}).\n${l.length ? 'Already on my list for tomorrow:\n' + l.map(x => `- ${x.t}${x.at ? ' at ' + J.clock(x.at) : ''}`).join('\n') : 'I\'ll add a screenshot or type the jobs.'}\n\nAsk me who's working and anything missing: addresses, how long each job takes, parts to pick up. Then put them in an order that cuts down driving, no-heat calls first, with some room for an emergency. Give me a short message for each tech and a list of parts to load tonight. Don't guess drive times: look them up or tell me they're rough.` + SHAPE(J); };
function jokeCard(J, small) {
  const { h } = J, p = h('p', { class: 'bo-j', style: (small ? 'font:600 1.15em/1.4 Display;' : '') + 'min-height:5.6em' }), a = h('a', { class: 'btn pri', target: '_blank', rel: 'noopener' }, 'Send on WhatsApp'); if (jump == null || jump.day !== J.dayNo()) jump = { day: J.dayNo(), n: 0 };
  const paint = () => { const t = JOKES[(jump.day * 7 + jump.n) % JOKES.length]; p.textContent = t; a.href = wa(t); }; paint();
  return h('section', { class: 'card' }, h('h2', {}, 'Joke of the day'), p, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { jump.n++; paint(); } }, 'Another one'), a), !small && h('p', { class: 'muted small' }, 'WhatsApp asks who to send it to. Nothing goes out until you pick someone.'));
}
