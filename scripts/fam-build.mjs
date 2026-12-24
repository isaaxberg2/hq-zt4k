// Builds the static pages from fam-people.mjs. Run: node scripts/fam-build.mjs
import fs from 'node:fs'; import { PEOPLE } from './fam-people.mjs';
const V = Date.now().toString(36), esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
for (const { c, ...p } of PEOPLE) {
  const d = `fam/${p.id}`; fs.mkdirSync(d, { recursive: true });
  const [acc, acc2, s1, s2, s3] = c, css = `--acc:${acc};--acc2:${acc2};--s1:${s1};--s2:${s2};--s3:${s3}`;
  fs.writeFileSync(`${d}/index.html`, `<!DOCTYPE html>
<html lang="en" style="${css}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Jarvis</title><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<meta name="theme-color" content="${s1}"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Jarvis"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta property="og:title" content="A gift for ${esc(p.call && p.name.length < 5 ? p.name : p.name)}"><meta property="og:description" content="Tap to open. Merry Christmas from Isaac.">
<link rel="manifest" href="manifest.json"><link rel="apple-touch-icon" href="icon.png"><link rel="icon" href="icon.png">
<link rel="stylesheet" href="../core.css?v=${V}">
<script>window.ME=${JSON.stringify(p).replace(/</g, '\\u003c')}</script>
<script type="module" src="../core.js"></script>
</head>
<body${p.big ? ' class="big"' : ''}><noscript>Turn on JavaScript to open your gift.</noscript></body>
</html>
`);
  fs.writeFileSync(`${d}/manifest.json`, JSON.stringify({ name: 'Jarvis', short_name: 'Jarvis', start_url: './', scope: './', display: 'standalone', background_color: s2, theme_color: s1, icons: [{ src: 'icon.png', sizes: '512x512', type: 'image/png' }] }));
  for (const hr of [6, 7, 8, 9, 20]) { const H = String(hr).padStart(2, '0');
    fs.writeFileSync(`${d}/reminder-${hr}.ics`, ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Jarvis//EN', 'BEGIN:VEVENT', `UID:jarvis-${p.id}-${hr}@fam`, 'DTSTAMP:20261224T000000Z', `DTSTART:20261225T${H}0000`, `DTEND:20261225T${H}1000`, 'RRULE:FREQ=DAILY', 'SUMMARY:Open Jarvis and plan my day', `URL:https://isaaxberg2.github.io/hq-zt4k/fam/${p.id}/`, `DESCRIPTION:https://isaaxberg2.github.io/hq-zt4k/fam/${p.id}/`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Open Jarvis', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n')); }
}
console.log(PEOPLE.length + ' pages');
