// Quick notes and checklists. Text sits in J.get('notes'), pictures in J.photos. All on this device.
const rid = () => Math.random().toString(36).slice(2, 9);
const COL = [['', 'None', 'transparent'], ['red', 'Red', '#d64545'], ['orange', 'Orange', '#e08a1e'], ['green', 'Green', '#2f9e5b'], ['blue', 'Blue', '#3b7dd8'], ['purple', 'Purple', '#8a5bd1']], hex = c => COL.find(x => x[0] === c)?.[2] || 'transparent';
const str = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replace(/\r\n?/g, '\n').slice(0, n);
const bare = l => l.replace(/^\s*(?:[-*•–]\s+|\d{1,2}[.)]\s+|\[[ xX]?\]\s*|[☐☑✓]\s*)+/, '').trim(); // "- milk" or "1. milk" becomes "milk"
const load = J => J.get('notes', []).filter(n => n && typeof n === 'object' && n.id).map(n => ({ ...n, t: str(n.t, 120), body: str(n.body, 20000), list: Array.isArray(n.list) ? n.list.filter(i => i && typeof i.t === 'string') : [] }));
const save = (J, l) => J.set('notes', l);
const name = n => n.t || n.body.trim().split('\n')[0].slice(0, 60) || n.list[0]?.t.slice(0, 60) || 'Photo note';
const words = n => [n.t, n.body.trim(), n.list.map(i => `${i.on ? '✓' : '-'} ${i.t}`).join('\n')].filter(Boolean).join('\n\n');
const order = l => l.slice().sort((a, b) => (!!b.pin - !!a.pin) || (b.up || 0) - (a.up || 0));
let quick = '', find = '', hue = '', shown = 30; const wide = new Set(), adds = {};
const css = h => document.getElementById('nt-css') || document.head.append(h('style', { id: 'nt-css' }, `.nt-err{color:var(--warn);font-weight:600}.nt-err:empty{display:none}.nt{border:1px solid var(--line);border-inline-start:6px solid var(--nt,var(--line));border-radius:18px;background:var(--card2);padding:14px;display:flex;flex-direction:column;gap:10px;min-width:0}.nt-b{white-space:pre-wrap;overflow-wrap:anywhere}.nt-cut{display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}.nt-p{border:0;padding:0;background:none;cursor:zoom-in;display:block;width:100%}.nt-p img{display:block;width:100%;max-height:220px;object-fit:cover;border-radius:12px}.nt-dot{width:14px;height:14px;border-radius:50%;flex:none;display:inline-block;border:1px solid var(--line)}.nt .chip,.nt-c .chip{display:inline-flex;align-items:center;gap:8px}.nt .item{padding:7px 0}.nt h3{overflow-wrap:anywhere}`));

function pic(J, key, big) {
  const { h } = J, img = h('img', { alt: 'Photo in this note' });
  const box = big ? img : h('button', { class: 'nt-p', 'aria-label': 'See the photo bigger', onclick: () => J.sheet('Photo', pic(J, key, true)) }, img);
  Promise.resolve(J.photos.get(key)).then(b => { if (!b) throw 0; const u = URL.createObjectURL(b); img.onload = img.onerror = () => URL.revokeObjectURL(u); img.src = u; }).catch(() => box.replaceWith(h('p', { class: 'muted small' }, 'The photo is not on this device. It may have been cleared, or you moved here from another phone.')));
  return box;
}
// Pictures no note uses any more are removed after a day, so Undo still works until then.
function sweep(J) {
  const reg = J.get('notes.pics', {}), keys = Object.keys(reg); if (!keys.length) return;
  const used = new Set([...J.get('notes', []), ...Object.values(J.get('notes.draft', {}))].map(n => n?.photo).filter(Boolean)), now = Date.now(); let ch = false;
  for (const k of keys) { if (used.has(k)) { if (reg[k]) { reg[k] = 0; ch = true; } } else if (!reg[k]) { reg[k] = now; ch = true; } else if (now - reg[k] > 864e5) { delete reg[k]; ch = true; Promise.resolve(J.photos.del(k)).catch(() => { }); } }
  if (ch) J.quiet(() => J.set('notes.pics', reg));
}
const put = (J, n) => { const l = load(J), i = l.findIndex(x => x.id === n.id); if (i < 0) l.unshift(n); else l[i] = n; save(J, l); };
const patch = (J, id, o) => { const n = load(J).find(x => x.id === id); if (n) { put(J, { ...n, ...o }); J.redraw(); } };
const drop = (J, n) => { const l = load(J), at = l.findIndex(x => x.id === n.id); if (at < 0) return; const [gone] = l.splice(at, 1); save(J, l); J.redraw(); J.toast('Deleted', () => { const l = load(J); if (!l.some(x => x.id === gone.id)) { l.splice(at, 0, gone); save(J, l); J.redraw(); } }); };

function editor(J, note, start = {}) {
  const { h } = J, id = note?.id || 'new', drafts = J.get('notes.draft', {}), kept = drafts[id], base = { t: '', body: '', list: [], pin: false, col: '', photo: '', ...note, ...start }, n = { ...base, ...(kept || {}) }, was = { list: base.list, pin: !!base.pin }; delete n.was;
  // Text typed in the quick box joins an older draft instead of losing to it.
  if (kept && start.body && !n.body.includes(start.body.trim())) n.body = [n.body.trimEnd(), start.body].filter(Boolean).join('\n');
  // The list or pin changed on the card after this draft began: keep the newer one, plus any lines added in the draft.
  if (note && kept?.was) { if (JSON.stringify(kept.was.list) !== JSON.stringify(base.list)) { const seen = new Set([...kept.was.list, ...base.list].map(i => i.t)); n.list = [...base.list, ...n.list.filter(i => !seen.has(i.t))]; } if (kept.was.pin !== was.pin) n.pin = was.pin; }
  // Half-typed notes are kept as you type, so closing by accident loses nothing.
  let tm; const keep = () => { clearTimeout(tm); tm = 0; read(); J.quiet(() => J.set('notes.draft', { ...J.get('notes.draft', {}), [id]: { t: n.t, body: n.body, list: n.list, pin: n.pin, col: n.col, photo: n.photo, was } })); };
  const soon = () => { clearTimeout(tm); tm = setTimeout(keep, 250); }, forget = () => { clearTimeout(tm); const d = J.get('notes.draft', {}); delete d[id]; J.quiet(() => J.set('notes.draft', d)); };
  const t = h('input', { class: 'inp', dir: 'auto', value: n.t, maxlength: 120, placeholder: 'Groceries', oninput: soon }), body = h('textarea', { class: 'inp', dir: 'auto', maxlength: 20000, oninput: soon }), list = h('textarea', { class: 'inp', dir: 'auto', placeholder: 'milk\neggs', oninput: soon });
  body.value = n.body; list.value = n.list.map(i => i.t).join('\n');
  // Checked items stay checked when their words didn't change.
  const read = () => { n.t = t.value.trim(); n.body = body.value; const old = n.list.concat(base.list).map(i => ({ ...i })); n.list = list.value.split('\n').map(bare).filter(Boolean).slice(0, 300).map(x => { const o = old.find(i => !i.hit && i.t === x); if (o) o.hit = 1; return o?.on ? { t: x, on: 1 } : { t: x }; }); };
  const cols = h('div', { class: 'row nt-c', role: 'group', 'aria-label': 'Color' }, COL.map(([v, l, c]) => h('button', { type: 'button', class: 'chip', 'data-v': v, onclick: () => { n.col = v; paint(); keep(); } }, v && h('span', { class: 'nt-dot', style: 'background:' + c }), l)));
  const pin = h('button', { type: 'button', class: 'chip', onclick: () => { n.pin = !n.pin; paint(); keep(); } });
  const paint = () => { cols.querySelectorAll('.chip').forEach(c => { const on = c.dataset.v === n.col; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); pin.classList.toggle('on', !!n.pin); pin.setAttribute('aria-pressed', String(!!n.pin)); pin.textContent = n.pin ? 'Pinned to the top' : 'Pin to the top'; };
  paint();
  const err = h('p', { class: 'nt-err', role: 'alert' }), pbox = h('div', { class: 'stack' }); let working = false;
  const file = h('input', { type: 'file', accept: 'image/*', class: 'inp', onchange: async () => {
    const f = file.files[0]; if (!f || working) return; working = true; err.textContent = 'Getting the photo ready.';
    try { const b = await J.shrink(f, 1400), k = 'note-' + rid() + rid(); await J.photos.put(k, b); J.quiet(() => J.set('notes.pics', { ...J.get('notes.pics', {}), [k]: 0 })); n.photo = k; err.textContent = ''; keep(); drawPic(); } catch { err.textContent = 'That photo could not be opened. Try a different one, or take a screenshot of it and add that.'; file.value = ''; }
    working = false;
  } });
  const drawPic = () => { file.value = ''; pbox.replaceChildren(...(n.photo ? [pic(J, n.photo), h('button', { type: 'button', class: 'btn sm', onclick: () => { n.photo = ''; keep(); drawPic(); } }, 'Remove the photo')] : [h('label', { class: 'f' }, 'Photo, if you want one', file)])); };
  drawPic();
  let gone = false; const done = () => { gone = true; forget(); close(); };
  const close = J.sheet(note ? 'Edit note' : 'New note', kept && h('div', { class: 'row between' }, h('span', { class: 'muted small grow' }, 'This is what you were typing last time.'), h('button', { class: 'btn sm', onclick: () => { done(); editor(J, note, start); } }, 'Start over')),
    h('form', { class: 'stack', onsubmit: e => { e.preventDefault(); if (gone) return; if (working) return; read(); if (!n.t && !n.body.trim() && !n.list.length && !n.photo) { err.textContent = 'Write something or add a photo first.'; return body.focus(); }
      put(J, { id: note?.id || rid(), t: n.t, body: n.body.trim(), list: n.list, pin: !!n.pin, col: n.col, photo: n.photo, up: Date.now() }); if (start.quick) quick = ''; done(); J.redraw(); J.toast('Saved'); } },
      h('label', { class: 'f' }, 'Title', t), h('label', { class: 'f' }, 'Note', body), h('label', { class: 'f' }, 'Checklist, one thing per line', list), h('h3', {}, 'Color'), cols, h('div', { class: 'row' }, pin), pbox, err, h('button', { class: 'btn pri full' }, 'Save')));
}
function toTodos(J, n) {
  const { h } = J, lines = [...new Set([...n.list.filter(i => !i.on).map(i => i.t), ...n.body.split('\n').map(bare)].filter(Boolean).map(x => x.slice(0, 200)))].slice(0, 60); if (!lines.length) return J.toast('There are no open lines in this note to turn into to-dos.');
  const on = new Set(lines), d = h('input', { class: 'inp', type: 'date', value: J.today() }), b = h('button', { class: 'btn pri full', onclick: () => { const l = lines.filter(x => on.has(x)); close(); for (const x of l) J.addTodo(x, d.value); J.redraw(); J.toast(`Added ${l.length} to your to-do list`); } }), lab = () => { b.textContent = on.size ? `Add ${on.size} to my list` : 'Pick at least one'; b.disabled = !on.size; }; lab();
  const close = J.sheet('Turn into to-dos', h('p', { class: 'muted' }, 'Tap the ones you don’t want.'), h('ul', { class: 'list' }, lines.map(x => { const k = h('button', { class: 'tick on', 'aria-label': x, 'aria-pressed': 'true', onclick: () => { on.has(x) ? on.delete(x) : on.add(x); k.classList.toggle('on', on.has(x)); k.setAttribute('aria-pressed', String(on.has(x))); lab(); } }); return h('li', { class: 'item' }, k, h('span', { class: 'grow', dir: 'auto' }, x)); })), h('label', { class: 'f' }, 'Day', d), b);
}
const share = async (J, n) => { const text = words(n) || name(n); if (navigator.share) try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } J.toast(await J.copy(text) ? 'Copied. Paste it in a text or email.' : 'Could not copy. Open the note and select the words.'); };
function menu(J, n) {
  const { h } = J, b = (l, f) => h('button', { class: 'btn full', onclick: () => { close(); f(); } }, l);
  const close = J.sheet(name(n), b(n.pin ? 'Unpin' : 'Pin to the top', () => patch(J, n.id, { pin: !n.pin })), (n.body.trim() || n.list.length) && b('Turn into to-dos', () => toTodos(J, n)), n.list.some(i => i.on) && b('Uncheck everything', () => patch(J, n.id, { list: n.list.map(i => ({ t: i.t })) })),
    navigator.share && b('Share', () => share(J, n)), b('Copy', async () => J.toast(await J.copy(words(n) || name(n)) ? 'Copied' : 'Could not copy on this phone')), n.photo && h('p', { class: 'muted small' }, 'Sharing and copying send the words, not the photo.'), b('Delete', () => drop(J, n)));
}
function view(J, n) {
  const { h } = J, long = n.body.length > 260 || n.body.split('\n').length > 5, open = wide.has(n.id), many = n.list.length > 8 && !open, left = n.list.filter(i => !i.on).length;
  const items = n.list.map((i, k) => ({ ...i, k })).sort((a, b) => (!!a.on - !!b.on) || a.k - b.k), shut = many ? items.slice(0, 8) : items;
  const flip = i => { const c = load(J).find(x => x.id === n.id); if (!c?.list[i.k]) return; c.list[i.k] = i.on ? { t: i.t } : { t: i.t, on: 1 }; put(J, c); J.redraw(); };
  const a = n.list.length > 0 && h('input', { class: 'inp grow', style: 'width:auto', dir: 'auto', maxlength: 200, value: adds[n.id] || '', placeholder: 'Add to this list', 'aria-label': 'Add to ' + name(n), enterkeyhint: 'done', id: 'nt-a-' + n.id, oninput: () => { adds[n.id] = a.value; } });
  return h('article', { class: 'nt', style: n.col ? `--nt:${hex(n.col)}` : '', 'aria-label': name(n) }, h('div', { class: 'row', style: 'flex-wrap:nowrap;align-items:flex-start' }, h('div', { class: 'grow' }, h('h3', { dir: 'auto' }, name(n)), h('span', { class: 'muted small' }, [n.pin && 'Pinned', n.list.length > 0 && (left ? `${left} left` : 'All done'), n.up && J.nice(J.ymd(new Date(n.up)))].filter(Boolean).join(', ')))),
    n.photo && pic(J, n.photo), n.body.trim() && (n.t || n.body.trim() !== name(n)) && h('div', { class: 'nt-b' + (long && !open ? ' nt-cut' : ''), dir: 'auto' }, n.body.trim()),
    shut.length > 0 && h('ul', { class: 'list' }, shut.map(i => h('li', { class: 'item' }, h('button', { class: 'tick' + (i.on ? ' on' : ''), 'aria-label': `${i.on ? 'Uncheck' : 'Check'} ${i.t}`, 'aria-pressed': String(!!i.on), onclick: () => flip(i) }), h('span', { class: 'grow' + (i.on ? ' done' : ''), dir: 'auto' }, i.t)))),
    (long || n.list.length > 8) && h('button', { class: 'btn sm', onclick: () => { open ? wide.delete(n.id) : wide.add(n.id); J.redraw(); } }, open ? 'Show less' : 'Show all of it'),
    a && h('form', { class: 'row', style: 'flex-wrap:nowrap', onsubmit: e => { e.preventDefault(); const v = bare(a.value), c = load(J).find(x => x.id === n.id); if (!v || !c) return a.focus(); delete adds[n.id]; put(J, { ...c, list: [...c.list, { t: v }], up: Date.now() }); J.redraw(); document.getElementById('nt-a-' + n.id)?.focus({ preventScroll: true }); } }, a, h('button', { class: 'btn sm' }, 'Add')),
    h('div', { class: 'row' }, h('button', { class: 'btn sm', 'aria-label': 'Edit ' + name(n), onclick: () => editor(J, n) }, 'Edit'), h('button', { class: 'btn sm', 'aria-label': 'More for ' + name(n), onclick: () => menu(J, n) }, 'More')));
}
function quickBox(J, small) {
  const { h } = J, ta = h('textarea', { class: 'inp', dir: 'auto', id: 'nt-q', style: small ? 'min-height:64px' : '', maxlength: 20000, placeholder: 'Type or paste anything', 'aria-label': 'New note', oninput: () => { quick = ta.value; } }); ta.value = quick;
  const add = list => { const v = ta.value.trim(); if (!v) { J.toast('Type something first'); return ta.focus(); } const l = v.split('\n').map(x => x.trim()); put(J, list ? { id: rid(), t: 'Checklist', body: '', list: l.map(bare).filter(Boolean).map(t => ({ t })), pin: false, col: '', photo: '', up: Date.now() } : { id: rid(), t: l.length > 1 && l[0].length <= 60 ? l[0] : '', body: l.length > 1 && l[0].length <= 60 ? v.slice(v.indexOf('\n') + 1).trim() : v, list: [], pin: false, col: '', photo: '', up: Date.now() }); quick = ''; J.redraw(); J.toast('Saved'); };
  return [ta, h('div', { class: 'row' }, h('button', { class: 'btn sm pri', onclick: () => add(false) }, 'Save note'), h('button', { class: 'btn sm', onclick: () => add(true) }, 'Save as checklist'), !small && h('button', { class: 'btn sm', onclick: () => editor(J, null, ta.value.trim() ? { body: ta.value, quick: true } : {}) }, 'Add title, color or photo'), small && h('button', { class: 'btn sm', onclick: () => J.open('notes') }, 'Open notes'))];
}

export default {
  id: 'notes', title: 'Notes and lists', icon: 'pen', s: 'Quick notes, checklists and photos in one place', code: 'notes',
  card(root, J) {
    const { h } = J; css(h); const l = order(load(J)).slice(0, 3);
    root.append(h('section', { class: 'card' }, h('h2', {}, 'Notes'), l.length > 0 && h('ul', { class: 'list' }, l.map(n => h('li', { class: 'item' }, h('span', { class: 'nt-dot', style: 'background:' + hex(n.col) }), h('span', { class: 'grow', dir: 'auto' }, name(n), h('small', {}, [n.pin && 'Pinned', n.list.length > 0 && `${n.list.filter(i => !i.on).length} of ${n.list.length} left`].filter(Boolean).join(', '))), h('button', { class: 'btn sm', 'aria-label': 'Edit ' + name(n), onclick: () => editor(J, n) }, 'Edit')))), quickBox(J, true)));
  },
  page(root, J) {
    const { h } = J; css(h); sweep(J); const all = order(load(J)), used = COL.filter(c => c[0] && all.some(n => n.col === c[0])); if (hue && !used.some(c => c[0] === hue)) hue = '';
    root.append(h('section', { class: 'card' }, h('h2', {}, 'New note'), quickBox(J)));
    const box = h('div', { class: 'stack' }), q = h('input', { class: 'inp', type: 'search', dir: 'auto', value: find, placeholder: 'Search my notes', 'aria-label': 'Search my notes', oninput: () => { find = q.value; shown = 30; fill(); } });
    const chips = h('div', { class: 'row nt-c', role: 'group', 'aria-label': 'Show only one color' }, used.map(([v, l, c]) => h('button', { class: 'chip' + (hue === v ? ' on' : ''), 'aria-pressed': String(hue === v), onclick: () => { hue = hue === v ? '' : v; chips.querySelectorAll('.chip').forEach((b, i) => { const on = used[i][0] === hue; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); fill(); } }, h('span', { class: 'nt-dot', style: 'background:' + c }), l)));
    const fill = () => { const w = find.toLowerCase().split(/\s+/).filter(Boolean), l = all.filter(n => (!hue || n.col === hue) && w.every(x => words(n).toLowerCase().includes(x)));
      box.replaceChildren(...(l.length ? l.slice(0, shown).map(n => view(J, n)) : [h('p', { class: 'muted' }, all.length ? 'Nothing matches. Try fewer words, or clear the search.' : 'No notes yet. Type one above and tap Save note.')]), ...(l.length > shown ? [h('button', { class: 'btn full', onclick: () => { shown += 30; fill(); } }, 'Show more notes')] : [])); };
    fill(); root.append(h('section', { class: 'card' }, h('h2', {}, 'My notes'), all.length > 1 && q, used.length > 1 && chips, box));
    root.append(h('section', { class: 'card' }, h('h2', {}, 'Let Claude help'), h('button', { class: 'job', onclick: () => J.ask(`Turn the photo of my handwriting I'm adding into a clean note. First show me exactly what you read, line by line, and put [?] where you aren't sure. Don't guess names, numbers or dates. Ask me about the [?] spots and let me fix things. When I say it looks right, give me one code box and nothing after it, exactly in this shape: {"notes":[{"t":"Title","body":"text","list":["a","b"]}]}. Put sentences in "body" and to-do or shopping items in "list". Leave out whichever one is empty. Inside "body", write line breaks as \\n and don't use double quotes.`, { title: 'Turn my handwriting into a note', tip: 'In Claude, tap + and add a clear photo of the page, taken in good light.', code: true }) }, h('i', { html: J.icon('eye') }), h('span', { class: 'grow' }, h('b', {}, 'Turn a photo of my handwriting into a note'), h('span', {}, 'A list, a recipe card, class notes'))), h('button', { class: 'btn full', onclick: () => J.paste() }, 'Paste from Claude')));
  },
  paste(json, J) {
    const l = load(J), have = new Set(l.map(n => words(n).replace(/✓ /g, '- '))), out = []; let same = 0;
    for (let x of (Array.isArray(json?.notes) ? json.notes : [json?.notes]).slice(0, 50)) {
      if (typeof x === 'string') x = { body: x }; if (!x || typeof x !== 'object') continue;
      const list = (Array.isArray(x.list ?? x.items) ? x.list ?? x.items : str(x.list ?? x.items, 20000).split('\n')).slice(0, 300).map(i => bare(str(i && typeof i === 'object' ? i.t ?? i.text ?? i.name : i, 200))).filter(Boolean).map(t => ({ t }));
      const n = { id: rid(), t: str(x.t ?? x.title, 120).trim(), body: str(Array.isArray(x.body) ? x.body.filter(y => typeof y === 'string').join('\n') : x.body ?? x.text, 20000).trim(), list, pin: false, col: '', photo: '', up: Date.now() };
      if (!n.body && !n.list.length && !n.t) continue; const w = words(n); if (have.has(w)) { same++; continue; } have.add(w); out.push(n);
    }
    if (!out.length) { if (same) return 'That note is already in here'; throw Error('That note was empty. Ask Claude to make the box again, then copy all of it.'); }
    save(J, [...out, ...l]); return out.length === 1 ? `Added the note "${name(out[0])}"` : `Added ${out.length} notes`;
  },
  facts(J) { const p = load(J).filter(n => n.pin && n.list.some(i => !i.on)).slice(0, 3); return p.map(n => `Pinned list "${name(n)}", still open: ${n.list.filter(i => !i.on).slice(0, 6).map(i => i.t.slice(0, 60)).join(', ')}`); },
  info: {
    'Notes': 'Your newest and pinned notes. Type something and tap Save note to keep it.',
    'New note': 'Type or paste anything and save it. With Save as checklist, every line gets its own circle to check off.',
    'My notes': 'Everything you’ve saved, pinned ones first. Tap More to pin, share, copy, delete or turn a note into to-dos.',
    'Let Claude help': 'Opens your free Claude with the words ready. When it gives you a code box, copy it and tap Paste from Claude.'
  }
};
