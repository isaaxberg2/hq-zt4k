// Turns a Bergman Built database export into a small gym summary for Jarvis.
// Input: JSON array of {id, data} documents from data/users/<uid>. Output: summary JSON (stdout or file).
// Only counts, dates and today's plan leave this script; food logs, chat and photos never do.
import fs from 'node:fs';
const TZ = 'America/New_York';
const docs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const get = id => (docs.find(d => d.id === id) || {}).data || {};
const core = get('core'), body = (get('body').body) || {};
const workouts = docs.filter(d => d.id.startsWith('log-')).flatMap(d => (d.data.log?.workouts) || []);
const ymd = d => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const now = new Date(), today = ymd(now);
const dayN = s => Math.round((Date.parse(s + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) / 864e5);
const dow = s => new Date(s + 'T12:00:00Z').getUTCDay();
const planDays = (core.settings?.planDays || []).slice().sort();
const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// week = Mon..Sun containing today
const wd = dow(today), mon = new Date(Date.parse(today + 'T12:00:00Z') - ((wd + 6) % 7) * 864e5);
const weekStart = mon.toISOString().slice(0, 10);
const inWeek = (s, ws) => s >= ws && s <= new Date(Date.parse(ws + 'T12:00:00Z') + 6 * 864e5).toISOString().slice(0, 10);
const thisWeek = workouts.filter(w => inWeek(w.date, weekStart));
const weeks = [5, 4, 3, 2, 1, 0].map(k => { const ws = new Date(mon.getTime() - k * 7 * 864e5).toISOString().slice(0, 10); return workouts.filter(w => inWeek(w.date, ws)).length; });
const sorted = workouts.slice().sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')));
const last = sorted.at(-1);
const lastTxt = last ? (dayN(last.date) === 0 ? 'today' : dayN(last.date) === -1 ? 'yesterday' : `${-dayN(last.date)} days ago`) : 'none logged yet';
const trainedToday = workouts.some(w => w.date === today);
const isPlanDay = planDays.includes(wd);
let nextDay = null; for (let i = 1; i <= 7; i++) { const d = (wd + i) % 7; if (planDays.includes(d)) { nextDay = i === 1 ? 'tomorrow' : DN[d]; break; } }
const w = (body.weights || []).slice().sort((a, b) => a.d.localeCompare(b.d)).at(-1);
const out = {
  done: thisWeek.length, goal: planDays.length || 4, last: lastTxt,
  today: trainedToday ? `Done today: ${last?.name || 'workout logged'}` : isPlanDay ? 'Training day. Your plan is ready in Bergman Built.' : 'Rest day',
  next: nextDay || '', planToday: isPlanDay && !trainedToday,
  weeks, lastName: last?.name || '', prsThisWeek: thisWeek.reduce((a, x) => a + ((x.prs || []).length), 0),
  volumeThisWeek: Math.round(thisWeek.reduce((a, x) => a + (x.volume || 0), 0)),
  weight: w ? { lb: w.lb, bf: w.bf ?? null, d: w.d } : null, startDate: core.profile?.startDate || null, asOf: now.toISOString()
};
const s = JSON.stringify(out);
if (process.argv[3]) fs.writeFileSync(process.argv[3], s); else console.log(s);
