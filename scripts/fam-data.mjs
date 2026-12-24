// Free daily refresh for the family pages: weather + scores. No keys, no personal data.
import fs from 'node:fs';
const J = async u => { for (let i = 0; ; i++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(r.status + ' ' + u); return await r.json(); } catch (e) { if (i > 1) throw e; await new Promise(r => setTimeout(r, 1500)); } };
const OUT = 'fam/data/daily.json'; let old = {}; try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch { }
const out = { updated: new Date().toISOString(), weather: { ...old.weather }, games: { ...old.games } };
const WMO = c => c === 0 ? 'Sunny' : c <= 2 ? 'Partly cloudy' : c === 3 ? 'Cloudy' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : c <= 86 ? 'Snow showers' : 'Storms';
// The daily code is the worst hour of the day, so calm it down when the chance is tiny or it is too warm for snow.
const sky = (c, p, hi) => c >= 51 && p < 20 ? 'Cloudy' : /Snow/.test(WMO(c)) && hi > 45 ? 'Rain or snow' : WMO(c);
const CITY = { columbus: [39.96, -83.0, 'America/New_York'], minster: [40.39, -84.38, 'America/New_York'], amherst: [41.4, -82.23, 'America/New_York'], carlsbad: [33.16, -117.35, 'America/Los_Angeles'] };
for (const [k, [la, lo, tz]] of Object.entries(CITY)) try {
  const { daily: d } = await J(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&temperature_unit=fahrenheit&timezone=${encodeURIComponent(tz)}&forecast_days=8`);
  out.weather[k] = { days: d.time.map((t, i) => ({ k: t, txt: sky(d.weather_code[i], d.precipitation_probability_max[i] ?? 100, d.temperature_2m_max[i]), hi: Math.round(d.temperature_2m_max[i]), lo: Math.round(d.temperature_2m_min[i]), rain: d.precipitation_probability_max[i], up: d.sunrise[i].slice(11), down: d.sunset[i].slice(11) })) };
} catch (e) { console.log('weather', k, e.message); }
const TEAMS = { osu: ['football/college-football', 194, 'Ohio State football'], osumbb: ['basketball/mens-college-basketball', 194, 'Ohio State basketball'], mich: ['football/college-football', 130, 'Michigan football'], michmbb: ['basketball/mens-college-basketball', 130, 'Michigan basketball'], uc: ['basketball/mens-college-basketball', 2132, 'Cincinnati basketball'], sf: ['football/nfl', 'sf', '49ers'], clev: ['football/nfl', 'cle', 'Browns'], pit: ['football/nfl', 'pit', 'Steelers'], cin: ['football/nfl', 'cin', 'Bengals'], cle: ['basketball/nba', 'cle', 'Cavs'] };
for (const [k, [path, id, name]] of Object.entries(TEAMS)) try {
  const base = `https://site.api.espn.com/apis/site/v2/sports/${path}/teams/${id}`;
  const reg = await J(base + '/schedule'); let ev = reg.events || [];
  for (const st of [2, 3]) try { ev = ev.concat((await J(base + '/schedule?seasontype=' + st)).events || []); } catch { }
  try { ev = ev.concat((await J(base)).team.nextEvent || []); } catch { }
  const tid = String(reg.team?.id || id), seen = {}, l = [];
  for (const e of ev) { if (seen[e.id]) continue; seen[e.id] = 1; const c = e.competitions[0], us = c.competitors.find(x => String(x.team?.id || x.id) === tid), them = c.competitors.find(x => x !== us); if (!us || !them) continue;
    const s = x => +(x.score?.value ?? x.score ?? 0), st = c.status?.type || {}; l.push({ id: e.id, at: new Date(e.date).toISOString(), done: !!st.completed, off: /POSTPONED|CANCEL/.test(st.name || ''), tbd: c.timeValid === false || e.timeValid === false, home: us.homeAway === 'home', opp: them.team.shortDisplayName || them.team.displayName, tv: c.broadcasts?.[0]?.media?.shortName || c.broadcasts?.[0]?.names?.[0] || '', a: s(us), b: s(them) }); }
  l.sort((x, y) => x.at.localeCompare(y.at));
  const last = l.filter(x => x.done).pop(), nx = l.find(x => !x.done && !x.off && +new Date(x.at) > Date.now() - 5 * 36e5);
  out.games[k] = { name, path, last: last && { opp: last.opp, score: `${last.a}-${last.b}`, won: last.a > last.b, tie: last.a === last.b || undefined, at: last.at }, next: nx && { id: nx.id, at: nx.at, tbd: nx.tbd || undefined, home: nx.home, opp: nx.opp, tv: nx.tv } };
} catch (e) { console.log('games', k, e.message); }
fs.mkdirSync('fam/data', { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out)); console.log('ok', Object.keys(out.weather).length, 'cities', Object.keys(out.games).length, 'teams');
