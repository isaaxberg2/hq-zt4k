// Reads Isaac's Gmail inboxes (read-only) for the Inbox and Money sections.
// Secret MAIL_ACCOUNTS: one account per line -> "you@gmail.com abcd efgh ijkl mnop" (Google app password).
// Never sends, deletes, moves or marks anything read: every mailbox is opened read-only.
// Logs print counts only (the repo is public).
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

const TZ = 'America/New_York';
const ymd = d => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const gdate = d => ymd(d).replace(/-/g, '/');

export function parseAccounts(raw) {
  return (raw || '').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => {
    const [email, ...rest] = l.split(/\s+/);
    const e = email.toLowerCase();
    const label = /activethreads/.test(e) ? 'Active Threads' : /bracketsmith/.test(e) ? 'Bracketsmith' : 'Personal';
    return { email: e, pass: rest.join(''), label };
  }).filter(a => a.email.includes('@') && a.pass);
}

/* ---------- money ---------- */
const PAY = [
  { src: 'Venmo', from: /venmo\.com/i, yes: /paid you|sent you/i, no: /you paid|you sent|request|charged|reminder/i },
  { src: 'Cash App', from: /square\.com|cash\.app/i, yes: /sent you|paid you/i, no: /you sent|you paid|request|declined|failed/i },
  { src: 'Etsy', from: /etsy\.com/i, yes: /made a sale|new order|you sold/i, no: /refund|cancel/i },
  { src: 'Gumroad', from: /gumroad\.com/i, yes: /sale|sold|new purchase|bought/i, no: /refund|payout|chargeback|you bought|your purchase/i },
];
export const payKind = (fromAddr, subject) => {
  const p = PAY.find(p => p.from.test(fromAddr || ''));
  if (!p) return null;
  return p.yes.test(subject || '') && !p.no.test(subject || '') ? p.src : 'skip';
};
const amt = s => { const m = (s || '').match(/\$\s?(\d{1,3}(?:,\d{3})*(?:\.\d{2})?|\d+(?:\.\d{2})?)/); return m ? +m[1].replace(/,/g, '') : null; };
export function payAmount(subject, text) {
  const a = amt(subject); if (a != null) return a;
  const t = text || '';
  const near = t.match(/(order total|total|amount|price|you (?:earned|received|made))[^$\n]{0,40}\$\s?([\d,]+(?:\.\d{2})?)/i);
  if (near) return +near[2].replace(/,/g, '');
  return amt(t);
}
const payWho = (src, subject) => {
  const m = (subject || '').match(/^(.{1,40}?) (?:paid|sent) you/i);
  return m ? m[1].trim() : src === 'Etsy' || src === 'Gumroad' ? 'sale' : '';
};

/* ---------- inbox sorting ---------- */
const ROBOT = /no-?reply|do-?not-?reply|notifications?@|alerts?@|mailer|news(letter)?@|info@|support@|hello@|team@|updates?@|marketing|bounce/i;
const SCHOOL = /watterson|schoology|collegeboard|commonapp|naviance|\.edu\b|ncaa|act\.org/i;
export function sortMail(m, acct, promoIds) {
  if (payKind(m.fromAddr, m.subject) && payKind(m.fromAddr, m.subject) !== 'skip') return 'money';
  if (PAY.some(p => p.from.test(m.fromAddr))) return 'money';
  const robot = ROBOT.test(m.fromAddr) || m.unsub;
  if (promoIds.has(m.uid) || (robot && !SCHOOL.test(m.fromAddr))) return acct.label === 'Active Threads' && !promoIds.has(m.uid) ? 'threads' : 'promos';
  if (SCHOOL.test(m.fromAddr) && robot) return 'school';
  if (!robot) return m.answered ? (SCHOOL.test(m.fromAddr) ? 'school' : acct.label === 'Active Threads' ? 'threads' : 'other') : 'reply';
  return 'other';
}

const gmailLink = (email, msgId) => `https://mail.google.com/mail/u/${encodeURIComponent(email)}/#search/${encodeURIComponent('rfc822msgid:' + (msgId || '').replace(/[<>]/g, ''))}`;

async function readAccount(acct, sinceMoney) {
  const client = new ImapFlow({ host: 'imap.gmail.com', port: 993, secure: true, auth: { user: acct.email, pass: acct.pass }, logger: false, socketTimeout: 60000 });
  await client.connect();
  const out = { mail: [], pays: [], unread: 0 };
  try {
    // ---- recent inbox (3 days) ----
    let lock = await client.getMailboxLock('INBOX', { readOnly: true });
    try {
      const recent = (await client.search({ gmraw: 'newer_than:3d' }, { uid: true })) || [];
      const promo = new Set((await client.search({ gmraw: 'newer_than:3d (category:promotions OR category:social OR category:forums)' }, { uid: true })) || []);
      out.unread = ((await client.search({ seen: false }, { uid: true })) || []).length;
      const uids = recent.slice(-60);
      if (uids.length) {
        for await (const msg of client.fetch(uids, { uid: true, envelope: true, flags: true, internalDate: true, headers: ['list-unsubscribe'] }, { uid: true })) {
          const f = msg.envelope?.from?.[0] || {};
          const fromAddr = (f.address || '').toLowerCase();
          if (fromAddr === acct.email) continue;
          const m = {
            uid: msg.uid, fromAddr, fromName: f.name || fromAddr, subject: msg.envelope?.subject || '(no subject)',
            at: (msg.internalDate || msg.envelope?.date || new Date()).toISOString(),
            unread: !msg.flags?.has('\\Seen'), answered: !!msg.flags?.has('\\Answered'),
            unsub: !!(msg.headers && /list-unsubscribe/i.test(msg.headers.toString())), msgId: msg.envelope?.messageId || '',
          };
          m.group = sortMail(m, acct, promo);
          out.mail.push(m);
        }
        // short preview text for messages that might need a reply (bodies are never logged)
        const want = out.mail.filter(m => m.group === 'reply' || m.group === 'threads').slice(-15);
        for (const m of want) {
          try {
            const r = await client.fetchOne(m.uid, { source: { maxLength: 60000 } }, { uid: true });
            const p = await simpleParser(r.source);
            m.snip = (p.text || '').replace(/\r/g, '').split(/\n(?:>|On .{5,80}wrote:)/)[0].replace(/\s+/g, ' ').trim().slice(0, 600);
          } catch { m.snip = ''; }
        }
      }
    } finally { lock.release(); }

    // ---- money (this month + last 7 days), searched in All Mail so archived receipts still count ----
    const boxes = await client.list();
    const all = boxes.find(b => b.specialUse === '\\All')?.path || 'INBOX';
    lock = await client.getMailboxLock(all, { readOnly: true });
    try {
      const q = `from:(venmo.com OR square.com OR cash.app OR etsy.com OR gumroad.com) after:${gdate(sinceMoney)}`;
      const ids = ((await client.search({ gmraw: q }, { uid: true })) || []).slice(-200);
      if (ids.length) {
        const cand = [];
        for await (const msg of client.fetch(ids, { uid: true, envelope: true, internalDate: true }, { uid: true })) {
          const fromAddr = (msg.envelope?.from?.[0]?.address || '').toLowerCase();
          const subject = msg.envelope?.subject || '';
          const src = payKind(fromAddr, subject);
          if (src && src !== 'skip') cand.push({ uid: msg.uid, src, subject, at: (msg.internalDate || new Date()).toISOString(), msgId: msg.envelope?.messageId || '' });
        }
        for (const c of cand) {
          let a = amt(c.subject);
          if (a == null) {
            try { const r = await client.fetchOne(c.uid, { source: { maxLength: 120000 } }, { uid: true }); const p = await simpleParser(r.source); a = payAmount(c.subject, p.text || ''); } catch {}
          }
          if (a != null && a > 0 && a < 5000) out.pays.push({ src: c.src, amt: a, who: payWho(c.src, c.subject), at: c.at, id: c.msgId || acct.email + c.uid, acct: acct.label });
        }
      }
    } finally { lock.release(); }
  } finally { await client.logout().catch(() => {}); }
  return out;
}

export async function mail(raw, now = new Date()) {
  const accts = parseAccounts(raw);
  if (!accts.length) throw new Error('no accounts in MAIL_ACCOUNTS');
  const today = ymd(now), monthStart = today.slice(0, 8) + '01';
  const sinceMoney = new Date(Math.min(Date.parse(monthStart + 'T05:00:00Z'), now.getTime() - 8 * 864e5));
  const status = [], mailAll = [], payAll = [];
  for (const a of accts) {
    try {
      const r = await readAccount(a, sinceMoney);
      status.push({ label: a.label, email: a.email, ok: true, unread: r.unread });
      r.mail.forEach(m => mailAll.push({ ...m, acct: a.label, email: a.email }));
      payAll.push(...r.pays);
      console.log(`Mail ${a.label}: ${r.mail.length} recent, ${r.pays.length} payments`);
    } catch (e) {
      const why = /auth|credential|invalid/i.test(e.message + (e.responseText || '')) ? 'sign-in failed (check the app password)' : 'could not connect';
      status.push({ label: a.label, email: a.email, ok: false, why });
      console.log(`Mail ${a.label}: ${why}`);
    }
  }
  // inbox
  const seen = new Set();
  const items = mailAll.filter(m => { const k = m.msgId || m.email + m.uid; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => b.at.localeCompare(a.at))
    .map(m => ({ id: 'e' + Buffer.from(m.msgId || m.email + m.uid).toString('base64url').slice(-16), from: m.fromName, addr: m.fromAddr, s: m.subject, at: m.at, acct: m.acct, unread: m.unread, group: m.group, snip: m.snip || '', link: gmailLink(m.email, m.msgId) }));
  const groups = {}; for (const g of ['reply', 'money', 'school', 'threads', 'promos', 'other']) groups[g] = items.filter(i => i.group === g);
  // money
  const pseen = new Set();
  const pays = payAll.filter(p => !pseen.has(p.id) && pseen.add(p.id)).sort((a, b) => a.at.localeCompare(b.at));
  const mon = pays.filter(p => ymd(new Date(p.at)) >= monthStart);
  const dim = +today.slice(8, 10);
  const daily = []; let run = 0;
  for (let d = 1; d <= dim; d++) { const k = today.slice(0, 8) + String(d).padStart(2, '0'); run += mon.filter(p => ymd(new Date(p.at)) === k).reduce((s, p) => s + p.amt, 0); daily.push(Math.round(run * 100) / 100); }
  const weekAgo = ymd(new Date(now.getTime() - 6 * 864e5));
  const sum = arr => Math.round(arr.reduce((s, p) => s + p.amt, 0) * 100) / 100;
  const money = {
    month: sum(mon), week: sum(pays.filter(p => ymd(new Date(p.at)) >= weekAgo)), today: sum(pays.filter(p => ymd(new Date(p.at)) === today)),
    daily, parts: ['Etsy', 'Gumroad', 'Venmo', 'Cash App'].map(s => [s, sum(mon.filter(p => p.src === s))]),
    recent: pays.slice(-8).reverse().map(p => [p.src, p.amt, p.who, p.at]), count: mon.length,
  };
  return { status, groups, money };
}
