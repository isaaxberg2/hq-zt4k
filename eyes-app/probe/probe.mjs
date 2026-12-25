// Which Google model reads cards fastest and right? Runs only on GitHub, with the repo's own key.
import fs from 'node:fs';
const K = process.env.GEMINI_KEY; if (!K) { console.log('no key'); process.exit(0); }
const B = 'https://generativelanguage.googleapis.com/v1beta/';
const h = { 'x-goog-api-key': K, 'content-type': 'application/json' };
const l = await (await fetch(B + 'models?pageSize=200', { headers: h })).json();
console.log('PROBE models', (l.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.slice(7)).filter(n => /flash|hydrogen|helium/.test(n) && !/tts|live|image|audio/.test(n)).join(' '));
const hands = JSON.parse(fs.readFileSync('probe/hands.json', 'utf8'));
const W = { '♠': 'spades', '♥': 'hearts', '♦': 'diamonds', '♣': 'clubs' };
const ask = 'Read every playing card in this hand, left to right. Check each corner number and suit shape. Reply only as JSON: {"cards":["rank+suit symbol, like J♠"]}';
const tries = (process.env.TRIES || 'gemini-4-hydrogen:low,gemini-4-helium:low,gemini-4-helium:,gemini-3.5-flash-lite:,gemini-3.5-flash-lite:low,gemini-3.1-flash-lite:').split(',');
for (const t of tries) for (let i = 0; i < hands.length; i++) {
  const [m, lvl] = t.split(':'), t0 = Date.now(); let r, j;
  const gen = { responseMimeType: 'application/json', maxOutputTokens: 4096 }; if (lvl) gen.thinkingConfig = { thinkingLevel: lvl };
  try {
    r = await fetch(B + `models/${m}:generateContent`, { method: 'POST', headers: h, signal: AbortSignal.timeout(45000), body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/jpeg', data: fs.readFileSync(`probe/h${i}.jpg`).toString('base64') } }, { text: ask }] }], generationConfig: gen }) });
    j = await r.json();
  } catch (e) { console.log(`PROBE ${t} h${i} ${Date.now() - t0}ms ${e.name}`); continue; }
  if (!r.ok) { console.log(`PROBE ${t} h${i} ${Date.now() - t0}ms HTTP ${r.status} ${(j.error?.message || '').slice(0, 160).replace(/\n/g, ' ')}`); if (r.status === 404) break; continue; }
  const txt = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text).join('');
  let got = []; try { got = JSON.parse(txt).cards.map(c => c.replace(/\s/g, '').replace('T', '10')); } catch {}
  const ok = hands[i].filter(c => got.includes(c)).length, extra = got.filter(c => !hands[i].includes(c)).length;
  console.log(`PROBE ${t} h${i} ${Date.now() - t0}ms ${ok}/${hands[i].length} right, ${extra} wrong | ${got.join(' ')}`);
}

// Does it play well? Hands with one clearly best answer.
const sys = 'You are a euchre coach. Right bower = jack of trump, left bower = other jack of the same color, then A K Q 10 9. Follow suit if you can. Never trump your partner\'s winning card. Reply only as JSON {"seen":"cards in words","say":"best move first, short reason"}';
const qs = [[0, 'Spades are trump, I called it, and I lead first. What do I lead?', 'jack of spades (right bower)'], [1, 'Hearts are trump. My partner is winning this trick with the ace of clubs, and clubs were led. What do I play?', 'nine of clubs'], [2, 'Diamonds are trump. Spades were led and the king of spades is winning for the other team. What do I play?', 'nine of spades (cannot beat it... queen/nine only)']];
for (const t of ['gemini-4-hydrogen:low', 'gemini-4-helium:low', 'gemini-3.5-flash-lite:', 'gemini-3.5-flash-lite:low']) for (const [i, q, want] of qs) {
  const [m, lvl] = t.split(':'), t0 = Date.now(), gen = { responseMimeType: 'application/json' }; if (lvl) gen.thinkingConfig = { thinkingLevel: lvl };
  try { const r = await fetch(B + `models/${m}:generateContent`, { method: 'POST', headers: h, signal: AbortSignal.timeout(30000), body: JSON.stringify({ system_instruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/jpeg', data: fs.readFileSync(`probe/h${i}.jpg`).toString('base64') } }, { text: q }] }], generationConfig: gen }) }); const j = await r.json();
    console.log(`PROBE play ${t} q${i} ${Date.now() - t0}ms want: ${want} | got: ${r.ok ? (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text).join('').replace(/\s+/g, ' ').slice(0, 260) : 'HTTP ' + r.status}`);
  } catch (e) { console.log(`PROBE play ${t} q${i} ${Date.now() - t0}ms ${e.name}`); } }
