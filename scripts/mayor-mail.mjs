// Emails the Village Mayor's morning brief to Isaac's own Gmail (isaacbergman8), once per brief.
// The Mayor run pushes bridge-mayor.enc.json; this step opens it with BRIDGE_PRIVATE_KEY and, if that
// brief hasn't been mailed yet, sends it FROM Isaac's Gmail TO the same Gmail (never anyone else).
// mayor-mailed.txt only stores the timestamp of the last brief mailed. Logs print no content (repo is public).
import fs from 'node:fs';
import nodemailer from 'nodemailer';
import { decryptBridge } from './bridge.mjs';
import { parseAccounts } from './mail.mjs';

const F = 'bridge-mayor.enc.json', SENT = 'mayor-mailed.txt';
if (!fs.existsSync(F)) { console.log('Mayor mail: no brief file yet'); process.exit(0); }
if (!process.env.BRIDGE_PRIVATE_KEY) { console.log('Mayor mail: bridge key not set'); process.exit(0); }
const b = decryptBridge(JSON.parse(fs.readFileSync(F, 'utf8')), process.env.BRIDGE_PRIVATE_KEY.replace(/\\n/g, '\n'));
const m = b.mayor;
if (!m || !m.text || !m.at) { console.log('Mayor mail: brief empty'); process.exit(0); }
const last = fs.existsSync(SENT) ? fs.readFileSync(SENT, 'utf8').trim() : '';
if (last === m.at) { console.log('Mayor mail: already sent'); process.exit(0); }
if (Date.now() - Date.parse(m.at) > 18 * 3600e3) { console.log('Mayor mail: brief too old, skipped'); fs.writeFileSync(SENT, m.at + '\n'); process.exit(0); }
const accts = parseAccounts(process.env.MAIL_ACCOUNTS);
const me = accts.find(a => /isaacbergman8@/.test(a.email)) || accts.find(a => a.label === 'Personal');
if (!me) { console.log('Mayor mail: personal Gmail not in MAIL_ACCOUNTS'); process.exit(0); }
const t = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: me.email, pass: me.pass } });
await t.sendMail({ from: `Village Mayor <${me.email}>`, to: me.email, subject: m.subject || `Mayor's brief · ${m.date || ''}`.trim(), text: m.text + '\n\n(Also on your Jarvis home page.)' });
fs.writeFileSync(SENT, m.at + '\n');
console.log('Mayor mail: sent 1 brief');
