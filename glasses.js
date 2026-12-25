/* Jarvis glasses mode: live scores + open bets. No keys, no personal data in here.
   Loaded by index.html. Also runs in Node for tests (scripts/glasses.test.mjs). */
(function (root) {
  const API = 'https://site.api.espn.com/apis/site/v2/sports/';
  const HUB = 'https://isaaxberg2.github.io/board-q7m4x2/hub.json';
  const TZ = 'America/New_York';
  const TEAMS = [
    { key: 'browns', name: 'Browns', path: 'football/nfl', id: '5', re: /\bbrowns\b/ },
    { key: 'steelers', name: 'Steelers', path: 'football/nfl', id: '23', re: /\b(steelers|pittsburgh)\b/ },
    { key: 'cavs', name: 'Cavs', path: 'basketball/nba', id: '5', re: /\b(cavs|cavaliers)\b/ },
    { key: 'cbj', name: 'Blue Jackets', path: 'hockey/nhl', id: '29', re: /\b(blue jackets?|cbj)\b/ },
    { key: 'reds', name: 'Reds', path: 'baseball/mlb', id: '17', re: /\breds\b/ },
    { key: 'osufb', name: 'Ohio State football', path: 'football/college-football', id: '194', board: '?groups=80', osu: 'football' },
    { key: 'osumbb', name: "Ohio State men's basketball", path: 'basketball/mens-college-basketball', id: '194', board: '?groups=50&limit=400', osu: 'basketball' },
    { key: 'osuwbb', name: "Ohio State women's basketball", path: 'basketball/womens-college-basketball', id: '194', board: '?groups=50&limit=400', osu: 'women' },
    { key: 'osuhky', name: 'Ohio State hockey', path: 'hockey/mens-college-hockey', id: '194', board: '', osu: 'hockey' }
  ];
  const norm = s => (s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const isAdd = q => /^(add|put|remind me|note|capture)\b/.test(q);

  /* Which teams is he asking about? [] means this is not a score question. */
  function teamsFor(raw) {
    const q = norm(raw);
    if (!q || isAdd(q) || /\b(bets?|betting|parlays?|shoot|shooting|war rooms?)\b/.test(q)) return [];
    const hit = TEAMS.filter(t => t.re && t.re.test(q));
    if (/\b(ohio state|buckeyes|osu)\b/.test(q)) {
      const kind = /\bwomens?\b/.test(q) ? 'women' : /\bfootball\b/.test(q) ? 'football' : /\bhockey\b/.test(q) ? 'hockey' : /\b(basketball|hoops)\b/.test(q) ? 'basketball' : '';
      hit.push(...TEAMS.filter(t => kind ? t.osu === kind : t.osu === 'football' || t.osu === 'basketball'));
    }
    if (!hit.length && (/\bscores\b/.test(q) || /\bmy teams?\b/.test(q) || /^(whats the |the )?score$/.test(q))) return TEAMS.slice();
    return hit;
  }

  const score = c => { const s = c && c.score; const v = s && typeof s === 'object' ? s.displayValue : s; return v == null || v === '' ? null : String(v); };
  function shape(ev, team) {
    const comp = ev && ev.competitions && ev.competitions[0];
    if (!comp || !comp.competitors || comp.competitors.length < 2) return null;
    const us = comp.competitors.find(c => String(c.team && c.team.id || c.id) === team.id);
    if (!us) return null;
    const them = comp.competitors.find(c => c !== us), st = (comp.status || ev.status || {}).type || {};
    const b = comp.broadcasts && comp.broadcasts[0];
    return {
      id: String(ev.id), at: new Date(ev.date), state: st.state || 'pre', detail: st.shortDetail || st.detail || '',
      opp: them.team.shortDisplayName || them.team.displayName || them.team.location || 'their opponent',
      us: score(us), them: score(them), home: us.homeAway === 'home', neutral: !!comp.neutralSite,
      timeOk: !/TBD/i.test(st.shortDetail || '') && comp.timeValid !== false && ev.timeValid !== false,
      tv: b ? (b.names && b.names[0]) || (b.media && b.media.shortName) || '' : ''
    };
  }

  const dayKey = d => d.toLocaleDateString('en-CA', { timeZone: TZ });
  function dayWord(d, now) {
    const n = Math.round((Date.parse(dayKey(d)) - Date.parse(dayKey(now))) / 864e5);
    if (n === 0) return 'today'; if (n === 1) return 'tomorrow'; if (n === -1) return 'yesterday';
    if (Math.abs(n) < 7) return (n < 0 ? 'on ' : 'this ') + d.toLocaleDateString('en-US', { timeZone: TZ, weekday: 'long' });
    return (n < 0 ? 'on ' : '') + d.toLocaleDateString('en-US', { timeZone: TZ, month: 'long', day: 'numeric' });
  }
  const clock = d => d.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).replace(':00', '');
  const liveDetail = s => s.replace(/^([\d:.]+)\s*-\s*(.+)$/, '$1 left in the $2');

  function sayLive(t, g) {
    const a = +g.us, b = +g.them, tail = `${g.detail ? ', ' + liveDetail(g.detail) : ''}.`;
    if (g.us == null || g.them == null) return `${t.name} and ${g.opp} are playing now, but I don't have a score yet.`;
    if (a === b) return `Live: ${t.name} and ${g.opp} are tied at ${g.us}${tail}`;
    return `Live: ${t.name} ${a > b ? 'lead' : 'trail'} ${g.opp} ${g.us} to ${g.them}${tail}`;
  }
  function sayFinal(t, g, now) {
    const when = dayWord(g.at, now);
    if (/postponed|cancel|suspend/i.test(g.detail)) return `${t.name} against ${g.opp} ${when}: ${g.detail.toLowerCase()}.`;
    if (g.us == null || g.them == null) return `${t.name} played ${g.opp} ${when}, but I don't have the score.`;
    const a = +g.us, b = +g.them, ot = /OT|SO/.test(g.detail) ? ' in overtime' : '';
    return a === b ? `${t.name} tied ${g.opp} ${g.us} to ${g.them} ${when}.` : `${t.name} ${a > b ? 'beat' : 'lost to'} ${g.opp} ${a > b ? `${g.us} to ${g.them}` : `${g.them} to ${g.us}`}${ot} ${when}.`;
  }
  const sayNext = (t, g, now) => `${t ? t.name + ' play' : 'Next up:'} ${g.neutral ? 'against ' : g.home ? (t ? 'at home against ' : 'home against ') : 'at '}${g.opp} ${dayWord(g.at, now)}${g.timeOk ? ' at ' + clock(g.at) : ', time not set'}${g.tv ? ' on ' + g.tv : ''}.`;

  async function getJSON(url, f, ms) {
    const c = new AbortController(), tm = setTimeout(() => c.abort(), ms || 5000);
    try { const r = await f(url, { signal: c.signal, cache: 'no-store' }); if (!r.ok) throw new Error('http ' + r.status); return await r.json(); }
    finally { clearTimeout(tm); }
  }

  /* One team: today's scoreboard for live numbers, its schedule for last and next game. */
  async function loadTeam(t, f, now, boards) {
    const b = API + t.path + '/scoreboard' + (t.board || '');
    boards[b] = boards[b] || getJSON(b, f);
    const sched = async () => {
      const u = `${API}${t.path}/teams/${t.id}/schedule`; let j = await getJSON(u, f);
      if (!(j.events || []).length) j = await getJSON(u + '?seasontype=2', f);
      return j;
    };
    const [bo, sc] = await Promise.allSettled([boards[b], sched()]);
    if (bo.status === 'rejected' && sc.status === 'rejected') throw new Error('offline');
    const map = new Map();
    for (const ev of (sc.value && sc.value.events) || []) { const g = shape(ev, t); if (g) map.set(g.id, g); }
    for (const ev of (bo.value && bo.value.events) || []) { const g = shape(ev, t); if (g) map.set(g.id, g); }
    const all = [...map.values()].sort((x, y) => x.at - y.at);
    return {
      t, live: all.find(g => g.state === 'in') || null, last: all.filter(g => g.state === 'post').pop() || null,
      next: all.find(g => g.state === 'pre' && dayKey(g.at) >= dayKey(now)) || null
    };
  }

  function sayTeam(r, now, short) {
    const { t, live, last, next } = r;
    if (live) return sayLive(t, live);
    if (last && next) return short ? sayFinal(t, last, now) : `${sayFinal(t, last, now)} ${sayNext(null, next, now)}`;
    if (next) return sayNext(t, next, now);
    if (last) return `${sayFinal(t, last, now)} Nothing else is scheduled.`;
    return `I don't see any ${t.name} games on the schedule.`;
  }

  /* Returns a sentence, null if not a score question, or throws if ESPN can't be reached. */
  async function askScore(raw, o) {
    o = o || {};
    const teams = teamsFor(raw); if (!teams.length) return null;
    const f = o.fetch || root.fetch.bind(root), now = o.now || new Date(), boards = {};
    const got = (await Promise.allSettled(teams.map(t => loadTeam(t, f, now, boards)))).filter(x => x.status === 'fulfilled').map(x => x.value);
    if (!got.length) throw new Error('offline');
    const q = norm(raw), today = dayKey(now);
    if (/\b(next|when)\b/.test(q) && teams.length < TEAMS.length) {
      const n = got.filter(r => r.live || r.next).sort((a, b) => (a.live ? 0 : a.next.at) - (b.live ? 0 : b.next.at))[0];
      if (n) return n.live ? sayLive(n.t, n.live) : sayNext(n.t, n.next, now);
    }
    if (teams.length === TEAMS.length) {
      const out = got.filter(r => r.live).map(r => sayLive(r.t, r.live));
      got.filter(r => !r.live && r.last && dayKey(r.last.at) === today).forEach(r => out.push(sayFinal(r.t, r.last, now)));
      got.filter(r => !r.live && r.next && dayKey(r.next.at) === today).forEach(r => out.push(sayNext(r.t, r.next, now)));
      if (out.length) return out.slice(0, 4).join(' ');
      const n = got.filter(r => r.next).sort((a, b) => a.next.at - b.next.at)[0];
      return `None of your teams play today.${n ? ' Next: ' + sayNext(n.t, n.next, now) : ''}`;
    }
    const live = got.filter(r => r.live);
    if (live.length) return live.map(r => sayLive(r.t, r.live)).join(' ');
    /* "Ohio State" with no sport: use whichever team played most recently. */
    if (got.length > 1 && got.every(r => r.t.osu)) { got.sort((a, b) => (b.last ? +b.last.at : 0) - (a.last ? +a.last.at : 0)); return sayTeam(got[0], now); }
    return got.slice(0, 3).map(r => sayTeam(r, now, got.length > 1)).join(' ');
  }

  /* Open War Room bets from the public board (paper money). null if not a bets question. */
  const wantsBets = raw => { const q = norm(raw); return !isAdd(q) && /\b(bets?|parlays?)\b/.test(q); };
  async function askBets(raw, o) {
    if (!wantsBets(raw)) return null;
    o = o || {};
    const H = await getJSON((o.hub || HUB) + '?ts=' + Date.now(), o.fetch || root.fetch.bind(root)), now = o.now || new Date();
    const all = (H.open_bets || []).filter(b => b.mode !== 'test').sort((a, b) => (a.starts || '9').localeCompare(b.starts || '9'));
    if (!all.length) return 'No open bets right now.';
    const nowKey = `${dayKey(now)} ${now.toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })}`;
    const started = all.filter(b => b.starts && b.starts.slice(0, 16) <= nowKey), open = all.filter(b => !started.includes(b));
    const day = b => { const m = /^(\d{4}-\d\d-\d\d)/.exec(b.starts || ''); return m ? ' ' + dayWord(new Date(m[1] + 'T17:00:00Z'), now) : ''; };
    const say = x => String(x || '').replace(/\s@\s/g, ' at ').replace(/\byds\b/g, 'yards');
    const line = b => `${say(b.pick)}${b.game && !String(b.pick).includes(b.game) ? ` in ${say(b.game)}` : ''}${day(b)}`;
    const age = H.generated ? Math.round((now - Date.parse(H.generated)) / 36e5) : null;
    const head = `${all.length} open ${all.length === 1 ? 'bet' : 'bets'}${started.length ? `, ${started.length} already started or waiting on a grade` : ''}.`;
    return `${head}${open.length ? ` Coming up: ${open.slice(0, 3).map(line).join('. ')}.` : ''}${age >= 12 ? ` That board is ${age} hours old.` : ''} Paper money.`;
  }

  const api = { TEAMS, teamsFor, askScore, askBets, wantsBets, norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.JGL = api;
})(typeof window !== 'undefined' ? window : globalThis);
