// Jarvis data builder. Runs in GitHub Actions every 15 minutes.
// Pulls Schoology (iCal), sports (ESPN public scoreboards) and weather (Open-Meteo),
// shapes them for the dashboard, then encrypts everything with JARVIS_PASS.
// Only the encrypted file (data.enc.json) is ever committed.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { decryptBridge } from './bridge.mjs';

const TZ = 'America/New_York';
const PASS = (process.env.JARVIS_PASS || '').trim();
const ICAL = (process.env.SCHOOLOGY_ICAL || '').trim().replace(/^webcal:\/\//i, 'https://');
const OUT = process.env.OUT_FILE || 'data.enc.json';
const errors = [];
const live = [];

if (!PASS) { console.error('Missing JARVIS_PASS secret. Add it in Settings > Secrets and variables > Actions.'); process.exit(1); }

/* ---------- time helpers (all in Columbus time) ---------- */
const now = new Date();
const fmt = (d, o) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o }).format(d);
const ymd = d => fmt(d, { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/(\d+)\/(\d+)\/(\d+)/, '$3$1$2');
const dayKey = d => ymd(d);
const addDays = (d, n) => new Date(d.getTime() + n * 864e5);
const todayKey = dayKey(now);
const time = d => fmt(d, { hour: 'numeric', minute: '2-digit' });
const wkday = d => fmt(d, { weekday: 'short' });
const daysBetween = (a, b) => Math.round((Date.parse(ymdIso(dayKey(b))) - Date.parse(ymdIso(dayKey(a)))) / 864e5);
const ymdIso = k => `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}T12:00:00Z`;

async function getJSON(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'jarvis-dashboard' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

/* ---------- Schoology (iCal) ---------- */
function parseICS(text) {
  const lines = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const evs = []; let e = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') e = {};
    else if (line === 'END:VEVENT') { if (e) evs.push(e); e = null; }
    else if (e) {
      const i = line.indexOf(':'); if (i < 0) continue;
      const [name, ...params] = line.slice(0, i).split(';');
      e[name] = { v: line.slice(i + 1).replace(/\\n/g, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';'), p: params.join(';') };
    }
  }
  return evs;
}
function icsDate(f) {
  if (!f) return null;
  const v = f.v;
  if (/^\d{8}$/.test(v)) return { date: new Date(`${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}T12:00:00-05:00`), allDay: true };
  const m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!m) return null;
  if (m[7] === 'Z') return { date: new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`), allDay: false };
  // floating / TZID time: treat as Columbus local (EST/EDT offset from Intl)
  const guess = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`);
  const off = (new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' })) - new Date(guess.toLocaleString('en-US', { timeZone: TZ }))) ;
  return { date: new Date(guess.getTime() + off), allDay: false };
}
const estimate = t => /progress check|mcq/i.test(t) ? 30 : /reading check|vocab quiz/i.test(t) ? 20 : /exam|test|final|midterm/i.test(t) ? 60 : /project|paper|essay|lab report/i.test(t) ? 45 : /quiz/i.test(t) ? 25 : 30;
async function school() {
  if (!ICAL) { errors.push('school: no SCHOOLOGY_ICAL secret yet'); return null; }
  const r = await fetch(ICAL, { headers: { 'user-agent': 'jarvis-dashboard' } });
  if (!r.ok) throw new Error('schoology ' + r.status);
  const evs = parseICS(await r.text());
  const to = addDays(now, 21);
  const items = evs.map(e => {
    const d = icsDate(e.DTSTART) || icsDate(e.DUE);
    if (!d) return null;
    const title = (e.SUMMARY?.v || 'Untitled').trim();
    const desc = (e.DESCRIPTION?.v || '');
    const cls = (e.LOCATION?.v || (desc.match(/Course:\s*(.+)/i) || [])[1] || e.CATEGORIES?.v || '').trim() || '';
    return { id: 's' + crypto.createHash('sha1').update(e.UID?.v || title + d.date.toISOString()).digest('hex').slice(0, 10), t: title, cls, at: d.date.toISOString(), allDay: d.allDay, est: estimate(title), url: (e.URL?.v || '').replace(/^http:/, 'https:'), kind: /\/event\//.test(e.URL?.v || '') && !/\bdue\b/i.test(title) ? 'event' : 'task', note: desc.replace(/-\s*Link:\s*\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, 160) };
  }).filter(x => x && dayKey(new Date(x.at)) >= todayKey && new Date(x.at) <= to).sort((a, b) => a.at.localeCompare(b.at));
  school.peek = evs.slice(0, 4).map(e => Object.fromEntries(Object.entries(e).map(([k, v]) => [k + (v.p ? ';' + v.p : ''), String(v.v).slice(0, 140)])));
  live.push('school');
  const fields=[...new Set(evs.flatMap(e=>Object.keys(e)))].join(',');
  console.log(`Schoology: ${evs.length} events in feed, ${items.length} in the next 3 weeks. Fields: ${fields}`);
  return items;
}

/* ---------- Sports (ESPN public scoreboards) ---------- */
const LEAGUES = [
  ['football/college-football', 'CFB', '&groups=80'],
  ['basketball/mens-college-basketball', 'CBB', '&groups=50&limit=400'],
  ['hockey/mens-college-hockey', 'CHKY', ''],
  ['basketball/nba', 'NBA', ''],
  ['football/nfl', 'NFL', ''],
  ['hockey/nhl', 'NHL', ''],
  ['baseball/mlb', 'MLB', '']
];
const FOLLOW = { NBA: ['CLE'], NFL: ['CLE', 'PIT'], NHL: ['CBJ'], MLB: ['CIN'] };
const isOSU = c => /^Ohio State$/i.test(c?.team?.location || '') || /^Ohio State/i.test(c?.team?.displayName || '');
function shape(ev, lg) {
  const comp = ev.competitions?.[0]; if (!comp) return null;
  const [a, b] = comp.competitors || [];
  const home = comp.competitors.find(c => c.homeAway === 'home') || a, away = comp.competitors.find(c => c.homeAway === 'away') || b;
  const st = ev.status?.type || comp.status?.type || {};
  const rank = c => { const r = c?.curatedRank?.current; return r && r <= 25 ? r : null; };
  return {
    lg, when: new Date(ev.date), state: st.state, detail: st.shortDetail || st.detail || '', home, away,
    tv: comp.broadcasts?.[0]?.names?.[0] || comp.geoBroadcasts?.[0]?.media?.shortName || '',
    name: `${away.team.shortDisplayName || away.team.displayName} at ${home.team.shortDisplayName || home.team.displayName}`,
    rankedBoth: !!(rank(home) && rank(away)), osu: isOSU(home) || isOSU(away),
    follow: (FOLLOW[lg] || []).some(x => x === home.team.abbreviation || x === away.team.abbreviation),
    close: st.state === 'in' && Math.abs((+home.score || 0) - (+away.score || 0)) <= 5,
    homeWin: comp.situation?.lastPlay?.probability?.homeWinPercentage
  };
}
async function sports() {
  const start = ymd(now), end = ymd(addDays(now, 6));
  const all = [];
  let ok = 0;
  for (const [path, lg, extra] of LEAGUES) {
    const base = `https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard`;
    let j = null;
    try { j = await getJSON(`${base}?dates=${start}-${end}${extra}`); }
    catch (e) { try { j = await getJSON(`${base}?dates=${start}${extra}`); } catch (e2) { errors.push(`sports ${lg}: ${e2.message.split(' ')[0]}`); } }
    if (!j) continue;
    ok++;
    for (const ev of j.events || []) { const g = shape(ev, lg); if (g) all.push(g); }
  }
  if (!ok) throw new Error('no scoreboards reachable');
  const mine = all.filter(g => g.osu || g.follow);
  const today = all.filter(g => dayKey(g.when) === todayKey);
  // Ohio State: live game first, else today's, else next upcoming
  const osu = all.filter(g => g.osu).sort((x, y) => x.when - y.when);
  const og = osu.find(g => g.state === 'in') || osu.find(g => dayKey(g.when) === todayKey) || osu.find(g => g.state === 'pre');
  let liveCard = { team: 'Ohio State', opp: 'No game today', us: '–', them: '–', clock: 'Nothing scheduled this week', win: 0, tv: '', state: 'none' };
  if (og) {
    const us = isOSU(og.home) ? og.home : og.away, them = us === og.home ? og.away : og.home;
    const usWin = og.homeWin == null ? null : Math.round((us === og.home ? og.homeWin : 1 - og.homeWin) * 100);
    liveCard = {
      team: `Ohio State ${og.lg === 'CFB' ? 'football' : og.lg === 'CBB' ? 'basketball' : og.lg === 'CHKY' ? 'hockey' : ''}`.trim(),
      opp: them.team.displayName, us: og.state === 'pre' ? '–' : us.score, them: og.state === 'pre' ? '–' : them.score,
      clock: og.state === 'pre' ? `${wkday(og.when)} ${time(og.when)}` : og.detail, win: usWin ?? 0, tv: og.tv, state: og.state
    };
  }
  const tag = g => g.osu ? 'Ohio State' : g.follow ? 'your team' : g.close ? 'close late' : g.rankedBoth ? 'big matchup' : '';
  const tonight = today.filter(g => g.state !== 'post' && (g.osu || g.follow || g.rankedBoth || g.close))
    .sort((x, y) => (y.osu - x.osu) || (y.close - x.close) || (x.when - y.when)).slice(0, 6)
    .map(g => [g.state === 'in' ? 'LIVE' : time(g.when), g.name, g.tv || g.lg, tag(g)]);
  live.push('sports');
  return { live: liveCard, tonight, week: mine.filter(g => g.state !== 'post').map(g => ({ k: dayKey(g.when), t: g.name, s: `${time(g.when)}${g.tv ? ' · ' + g.tv : ''}` })) };
}

/* ---------- Weather (Open-Meteo, no key) ---------- */
const WMO = c => c === 0 ? 'Clear' : c <= 2 ? 'Partly cloudy' : c === 3 ? 'Cloudy' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : c <= 86 ? 'Snow showers' : 'Storms';
async function weather() {
  const j = await getJSON('https://api.open-meteo.com/v1/forecast?latitude=39.96&longitude=-83.0&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunset&temperature_unit=fahrenheit&timezone=America%2FNew_York&forecast_days=7');
  live.push('weather');
  const d = j.daily;
  return {
    t: Math.round(j.current.temperature_2m), txt: WMO(j.current.weather_code),
    days: d.time.map((t, i) => ({ k: t.replace(/-/g, ''), hi: Math.round(d.temperature_2m_max[i]), lo: Math.round(d.temperature_2m_min[i]), txt: WMO(d.weather_code[i]), rain: d.precipitation_probability_max?.[i] ?? null, sunset: d.sunset[i].slice(11, 16) }))
  };
}

/* ---------- War Rooms (public Command Center board) ---------- */
async function war() {
  const H = await getJSON('https://isaaxberg2.github.io/board-q7m4x2/hub.json');
  const iso = d => dayKey(d).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
  const yday = iso(addDays(now, -1)), today = iso(now);
  const real = b => b.mode !== 'test';
  const yb = (H.recent_bets || []).filter(b => b.graded === yday && real(b));
  const cnt = r => yb.filter(b => b.result === r).length;
  const hist = H.history || [];
  const dayPL = k => Math.round(hist.filter(h => h.date === k).reduce((a, h) => a + (h.profit_usd || 0), 0) * 100) / 100;
  const trend = [6, 5, 4, 3, 2, 1, 0].map(i => dayPL(iso(addDays(now, -i))));
  const open = (H.open_bets || []).filter(real);
  const todayBets = open.filter(b => (b.starts || '').startsWith(today)).sort((a, b) => (b.ev_pct || 0) - (a.ev_pct || 0));
  const rooms = (H.rooms || []).map(r => ({ sport: r.sport, status: r.status, pl: Math.round((r.bankroll - r.start_bankroll) * 100) / 100, bankroll: r.bankroll, rec: `${r.wins}-${r.losses}${r.pushes ? '-' + r.pushes : ''}`, open: r.open_bets, updated: r.updated, gate: r.gate }));
  live.push('war');
  console.log(`War Rooms: ${rooms.length} rooms, ${open.length} open bets`);
  return {
    open: open.length, openToday: todayBets.length,
    yday: `${cnt('W')}–${cnt('L')}${cnt('P') ? '–' + cnt('P') : ''}`, ydayPL: dayPL(yday), todayPL: dayPL(today), trend,
    season: rooms.map(r => [r.sport, r.pl]).sort((a, b) => b[1] - a[1]), rooms,
    total: Math.round(rooms.reduce((a, r) => a + r.pl, 0) * 100) / 100,
    best: todayBets.slice(0, 6).map(b => ({ sport: b.sport, game: b.game, pick: b.pick, price: b.price, stake: b.stake_usd, ev: b.ev_pct, starts: (b.starts || '').slice(11), mode: b.mode })),
    fantasy: (H.fantasy || []).map(f => ({ sport: f.sport, league: f.league, record: f.record, standing: f.standing })),
    asOf: H.generated,
  };
}

/* ---------- assemble ---------- */
const safe = async (name, fn) => { try { return await fn(); } catch (e) { errors.push(`${name}: ${e.message}`); return null; } };
const MAIL = (process.env.MAIL_ACCOUNTS || '').trim();
const readMail = async () => { if (!MAIL) { errors.push('mail: no MAIL_ACCOUNTS secret yet'); return null; } const { mail } = await import('./mail.mjs'); return mail(MAIL, now); };
const [S0, SP, W, ML, WR] = await Promise.all([safe('school', school), safe('sports', sports), safe('weather', weather), safe('mail', readMail), safe('war', war)]);
const S = S0 ? S0.filter(x => x.kind !== 'event') : null;
const EV = S0 ? S0.filter(x => x.kind === 'event') : [];

const out = { generatedAt: now.toISOString(), live, errors };
if (WR) out.war = WR;
if (ML && ML.status.some(a => a.ok)) {
  out.mail = { status: ML.status.map(a => ({ label: a.label, ok: a.ok, unread: a.unread ?? null, why: a.why || '' })), groups: ML.groups };
  out.inbox = ML.groups.reply.map(m => ({ id: m.id, from: `${m.from} \u00b7 ${m.acct}`, s: m.s, draft: '', snip: m.snip, link: m.link, at: m.at, unread: m.unread }));
  out.money = Object.assign({ goal: 10000, owed: [], paper: null }, ML.money);
  live.push('inbox', 'money');
} else if (ML) errors.push('mail: no account could sign in');
/* ---------- bridges from the Claude brain runs (gym 3x/day, game scout 2x/week) ---------- */
const BR = {};
if (!process.env.BRIDGE_PRIVATE_KEY) errors.push('bridge: not set up yet');
else for (const f of fs.readdirSync('.').filter(f => /^bridge.*\.enc\.json$/.test(f))) {
  try {
    const b = decryptBridge(JSON.parse(fs.readFileSync(f, 'utf8')), process.env.BRIDGE_PRIVATE_KEY.replace(/\\n/g, '\n'));
    for (const k of Object.keys(b)) if (k !== 'at') BR[k] = b[k];
    console.log(`Bridge ${f}: ${Object.keys(b).filter(k => k !== 'at').join(', ')} from ${b.at || 'unknown time'}`);
  } catch (e) { errors.push(`bridge ${f}: ${e.message}`); }
}
if (BR.gym) { out.gym = BR.gym; live.push('gym'); }
if (BR.mayor && BR.mayor.text) { out.mayor = { at: BR.mayor.at, date: BR.mayor.date || '', text: BR.mayor.text }; live.push('mayor'); }
if (BR.scout && Array.isArray(BR.scout.games)) {
  const g = BR.scout.games.filter(x => !x.date || x.date >= todayKey.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3'));
  out.threads = { games: g.slice(0, 9).map(x => [x.when, x.title, [x.why, x.where].filter(Boolean).join(' · '), x.tag || 'Good', x.sport || '', x.link || '', x.date || '']), scoutAt: BR.scout.at || null, note: BR.scout.note || '' };
  live.push('threads');
}
if (W) out.weather = W;
if (SP) out.sports = { live: SP.live, tonight: SP.tonight };
if (S) {
  const dueTxt = x => { const d = new Date(x.at), n = daysBetween(now, d); return (n < 0 ? 'Overdue' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n <= 6 ? wkday(d) : fmt(d, { weekday: 'short', month: 'short', day: 'numeric' })) + (x.allDay ? '' : ' ' + time(d)); };
  out.school = S.map(x => ({ id: x.id, cls: x.cls, t: x.t, due: dueTxt(x), days: daysBetween(now, new Date(x.at)), at: x.at, est: x.est, st: 'To do', url: x.url, note: x.note }));
  out.feedPeek = school.peek || [];
  const upcoming = S.filter(x => daysBetween(now, new Date(x.at)) >= 0);
  const big = upcoming.find(x => /exam|test|final|midterm|project|paper|essay/i.test(x.t)) || upcoming[0];
  if (big) {
    const d = new Date(big.at), n = Math.max(0, daysBetween(now, d));
    const thisWeek = upcoming.filter(x => daysBetween(now, new Date(x.at)) <= 6);
    out.hero = { id: big.id, when: `${fmt(d, { weekday: 'short', month: 'short', day: 'numeric' })}${big.allDay ? '' : ' · ' + time(d)}`, pre: 'Next up:', title: big.t,
      desc: `${n === 0 ? 'It’s today.' : n === 1 ? 'It’s tomorrow.' : `${n} days to prep; plan about ${big.est} minutes of work.`}`,
      days: n, done: Math.max(0, 7 - Math.min(7, n)), of: 7,
      stats: [[String(thisWeek.length), 'due in the next 7 days'], [String(upcoming.filter(x => /exam|test|quiz/i.test(x.t)).length), 'tests + quizzes in 3 weeks'], [String(upcoming.filter(x => daysBetween(now, new Date(x.at)) <= 1).length), 'due today or tomorrow']] };
  }
  out.top = upcoming.slice(0, 6).map(x => ({ id: x.id, t: x.t, d: `~${x.est} min`, due: dueTxt(x), days: daysBetween(now, new Date(x.at)), cat: 'school' }));
}
if (out.gym && out.gym.planToday) {
  out.top = [{ id: 'gym-' + todayKey, t: 'Gym today', d: `${out.gym.done}/${out.gym.goal} lifts this week · last one ${out.gym.last}`, due: 'Today', days: 0, cat: 'gym' }].concat(out.top || []);
}
{ // rule-based suggestions until the AI brain writes its own
  const sg = [];
  if (out.hero) sg.push([out.hero.days <= 1 ? `${out.hero.title} is ${out.hero.days === 0 ? 'today' : 'tomorrow'}. Review tonight before anything else.` : `${out.hero.title} is in ${out.hero.days} days. Do a short review tonight so it isn’t a cram.`, 'S']);
  const tm = (out.school || []).filter(x => x.days === 1).length;
  if (tm) sg.push([`${tm} thing${tm > 1 ? 's' : ''} due tomorrow. Knock out the quickest one first.`, '!']);
  if (out.gym) sg.push([out.gym.planToday ? `Training day. Lift right after school and you’re done before dinner.` : out.gym.done >= out.gym.goal ? `You hit ${out.gym.done}/${out.gym.goal} lifts this week. Recover well.` : `Rest day. ${out.gym.next ? 'Next lift ' + out.gym.next + '.' : ''}`, 'G']);
  if (out.sports && out.sports.live && out.sports.live.state === 'pre' && /^Today|^\w{3} /.test(out.sports.live.clock)) sg.push([`${out.sports.live.team} vs ${out.sports.live.opp}: ${out.sports.live.clock}${out.sports.live.tv ? ' on ' + out.sports.live.tv : ''}.`, 'OS']);
  if (out.inbox && out.inbox.length) sg.push([`${out.inbox.length} email${out.inbox.length > 1 ? 's' : ''} waiting on a reply. Tap Draft and Claude writes it; you send.`, '@']);
  if (out.money) sg.push([out.money.week ? `You made $${out.money.week.toFixed(2)} this week (${out.money.count} payment${out.money.count === 1 ? '' : 's'} this month).` : `No sales yet this week. A new listing or post could change that.`, '$']);
  if (out.war) sg.push([`War Rooms ${out.war.ydayPL >= 0 ? 'up' : 'down'} $${Math.abs(out.war.ydayPL).toFixed(2)} yesterday (${out.war.yday}). ${out.war.openToday} bets ride today${out.war.best[0] ? ', best edge: ' + out.war.best[0].pick : ''}.`, 'W']);
  if (sg.length) out.sugg = sg;
}
// appointments found in email (haircut, doctor, reservations) go on the board
const APPT = [];
if (ML) {
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const seenA = new Set();
  for (const m of Object.values(ML.groups).flat()) {
    if (!/appointment|reservation|booking|booked|scheduled|confirm|reminder|see you/i.test(m.s) || /sale|% off|deal/i.test(m.s)) continue;
    const x = m.s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?(?:,? (?:at|@))? (\d{1,2}(?::\d\d)? ?[ap]\.?m\.?)/i);
    if (!x) continue;
    const yr = x[3] ? +x[3] : now.getFullYear(), mo = MON[x[1].toLowerCase()], dd = +x[2];
    const at = new Date(`${yr}-${String(mo).padStart(2, '0')}-${String(dd).padStart(2, '0')}T12:00:00-05:00`);
    const who = (m.from || '').replace(/ on .*$/, '').trim() || 'Appointment', key = who + at.toISOString().slice(0, 10);
    if (seenA.has(key)) continue; seenA.add(key);
    APPT.push({ t: who, at, tm: x[4].toUpperCase().replace(/\./g, '').replace(/(\d)(AM|PM)/, '$1 $2') });
  }
  if (APPT.length) console.log(`Appointments from email: ${APPT.length}`);
}
// 7-day board and today list from school + your teams' games
const week = [];
for (let i = 0; i < 7; i++) {
  const d = addDays(now, i), k = dayKey(d), ev = [];
  (S || []).filter(x => dayKey(new Date(x.at)) === k).forEach(x => ev.push(['school', x.t, x.allDay ? 'due' : time(new Date(x.at))]));
  EV.filter(x => dayKey(new Date(x.at)) === k).forEach(x => ev.push(['life', x.t, x.allDay ? 'school event' : time(new Date(x.at))]));
  (SP?.week || []).filter(g => g.k === k).forEach(g => ev.push(['game', g.t, g.s]));
  APPT.filter(a => dayKey(a.at) === k).forEach(a => ev.push(['life', a.t, a.tm]));
  { const iso = k.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3'); (out.threads?.games || []).filter(x => x[6] === iso && /top|must|good/i.test(x[3])).slice(0, 2).forEach(x => ev.push(['shoot', x[1], (x[0].match(/\d{1,2}(:\d\d)? ?[AP]M/i) || [''])[0]])); }
  week.push({ d: i === 0 ? 'Today' : wkday(d), ev });
}
if (S || SP) { out.week = week; out.today = week[0].ev.map(e => [/\d:\d\d/.test(e[2]) ? e[2].split(' \u00b7 ')[0] : (e[0] === 'life' ? 'All day' : 'Due'), e[1], e[0] === 'game' ? (e[2].split(' \u00b7 ')[1] || 'game') : e[2]]); }

/* ---------- encrypt ---------- */
const salt = Buffer.from(fs.readFileSync('salt.txt', 'utf8').trim(), 'base64');
const key = crypto.pbkdf2Sync(PASS, salt, 210000, 32, 'sha256');
const iv = crypto.randomBytes(12);
const c = crypto.createCipheriv('aes-256-gcm', key, iv);
const ct = Buffer.concat([c.update(JSON.stringify(out), 'utf8'), c.final(), c.getAuthTag()]);
fs.writeFileSync(OUT, JSON.stringify({ v: 1, at: out.generatedAt, iv: iv.toString('base64'), ct: ct.toString('base64') }));
console.log(`Wrote ${OUT}. Live: ${live.join(', ') || 'none'}. Problems: ${errors.length ? errors.join(' | ') : 'none'}`);
