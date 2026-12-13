// Emails Village deliveries to Isaac's own Gmail (isaacbergman8), once each: the Mayor's morning brief
// (bridge-mayor.enc.json, key "mayor") and School Loop answers (bridge-school.enc.json, key "school").
// Each bridge is opened with BRIDGE_PRIVATE_KEY; sent FROM Isaac's Gmail TO the same Gmail (never anyone else).
// <key>-mailed.txt only stores the timestamp of the last one mailed. Logs print no content (repo is public).
import fs from 'node:fs';
import nodemailer from 'nodemailer';
import { decryptBridge } from './bridge.mjs';
import { parseAccounts } from './mail.mjs';

const JOBS = [{ file: 'bridge-mayor.enc.json', key: 'mayor', sent: 'mayor-mailed.txt', from: 'Village Mayor', foot: '(Also on your Jarvis home page.)' },
              { file: 'bridge-school.enc.json', key: 'school', sent: 'school-mailed.txt', from: 'Village School Loop', foot: '(School Loop: check every answer is right before you turn it in.)' }];
if (!process.env.BRIDGE_PRIVATE_KEY) { console.log('Village mail: bridge key not set'); process.exit(0); }
const accts = parseAccounts(process.env.MAIL_ACCOUNTS);
const me = accts.find(a => /isaacbergman8@/.test(a.email)) || accts.find(a => a.label === 'Personal');
if (!me) { console.log('Village mail: personal Gmail not in MAIL_ACCOUNTS'); process.exit(0); }
let t = null;
for (const j of JOBS) {
  try {
    if (!fs.existsSync(j.file)) continue;
    const b = decryptBridge(JSON.parse(fs.readFileSync(j.file, 'utf8')), process.env.BRIDGE_PRIVATE_KEY.replace(/\\n/g, '\n'));
    const m = b[j.key];
    if (!m || !m.text || !m.at) continue;
    const last = fs.existsSync(j.sent) ? fs.readFileSync(j.sent, 'utf8').trim() : '';
    if (last === m.at) { console.log(`${j.key}: already sent`); continue; }
    if (Date.now() - Date.parse(m.at) > 18 * 3600e3) { fs.writeFileSync(j.sent, m.at + '\n'); console.log(`${j.key}: too old, skipped`); continue; }
    t = t || nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: me.email, pass: me.pass } });
    await t.sendMail({ from: `${j.from} <${me.email}>`, to: me.email, subject: m.subject || `${j.from} · ${m.date || ''}`.trim(), text: m.text + '\n\n' + j.foot });
    fs.writeFileSync(j.sent, m.at + '\n');
    console.log(`${j.key}: sent 1`);
  } catch (e) { console.log(`${j.key}: failed (${e.code || 'error'})`); }
}
