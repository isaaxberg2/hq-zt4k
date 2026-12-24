// Tata's page: big words, one thing on each screen, English or Arabic. It owns the whole page.
import { loadRecipes, todayVerse, GAMES } from './_food.js';
const T = {
  en: {
    listen: 'Read it to me', morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', back: 'Back', cook: 'Something to cook', verse: 'Today’s verse', games: 'Games', help: 'Ask for help', call: 'Call my family', settings: 'Settings',
    high: 'High', low: 'low', loading: 'One moment', failed: 'This did not load. Check the internet, then try again.', again: 'Try again',
    need: 'What I need', how: 'How to make it', other: 'Another recipe', min: 'minutes', serves: 'Serves', step: 'Step', of: 'of', next: 'Next', prev: 'Step before', finish: 'Enjoy your meal', finished: 'Finished',
    pairs: 'Matching pairs', online: 'Word games in English. They open on another page.', turn: 'Turn over two cards. Find the ones that match.', found: 'Pairs found', won: 'Well done! You found them all.', newGame: 'Play again', hidden: 'Hidden card',
    ask: 'Ask a question', askSub: 'About anything', letter: 'Help me with a letter or photo', letterSub: 'Take a photo and it explains', phone: 'Help me with my phone', phoneSub: 'Slow, easy steps', helpNote: 'This opens Claude, a computer helper. It can make mistakes. For health or money, call the family too.',
    askTip: 'Press the big button. Then type your question and press send.', letterTip: 'Press the big button. In Claude, press + and add the photo. First cover any bank or Social Security numbers.', phoneTip: 'Press the big button. Then say what is not working and press send.',
    noFamily: 'No names here yet. Press Change to add someone.', change: 'Change', done: 'Done', add: 'Add a person', name: 'Name', number: 'Phone number', save: 'Save', remove: 'Remove', sure: 'Press again to remove', needName: 'Write a name first', badNumber: 'Check the phone number', saved: 'Saved', private: 'The names and numbers stay only on this phone.',
    colors: 'Colors', auto: 'Bright by day, dark at night', light: 'Bright', dark: 'Dark'
  },
  ar: {
    listen: 'اسمعي بالإنجليزية', morning: 'صباح الخير', afternoon: 'مساء الخير', evening: 'مساء الخير', back: 'رجوع', cook: 'طبخة اليوم', verse: 'آية اليوم', games: 'ألعاب', help: 'أريد مساعدة', call: 'اتصلي بالعائلة', settings: 'الإعدادات',
    high: 'العظمى', low: 'الصغرى', loading: 'لحظة من فضلك', failed: 'لم تفتح الصفحة. تأكدي من الإنترنت ثم حاولي مرة ثانية.', again: 'حاولي مرة ثانية',
    need: 'المكونات', how: 'طريقة التحضير', other: 'طبخة ثانية', min: 'دقيقة', serves: 'عدد الأشخاص:', step: 'الخطوة', of: 'من', next: 'التالي', prev: 'الخطوة السابقة', finish: 'صحتين وعافية', finished: 'انتهيت',
    pairs: 'لعبة الصور المتشابهة', online: 'ألعاب كلمات بالإنجليزية. تفتح في صفحة ثانية.', turn: 'اقلبي بطاقتين. ابحثي عن الصور المتشابهة.', found: 'الصور التي وجدتِها', won: 'أحسنتِ! وجدتِ كل الصور.', newGame: 'العبي مرة ثانية', hidden: 'بطاقة مقلوبة',
    ask: 'عندي سؤال', askSub: 'عن أي شيء', letter: 'ساعدني في رسالة أو صورة', letterSub: 'صوّري الورقة وهو يشرحها', phone: 'ساعدني في الهاتف', phoneSub: 'خطوات سهلة وبطيئة', helpNote: 'هذا يفتح Claude، وهو مساعد على الكمبيوتر. قد يخطئ أحياناً. في أمور الصحة أو المال، اسألي العائلة أيضاً.',
    askTip: 'اضغطي على الزر الكبير. ثم اكتبي سؤالك واضغطي إرسال.', letterTip: 'اضغطي على الزر الكبير. في Claude اضغطي على + وأضيفي الصورة. قبل ذلك غطّي أرقام البنك والأرقام الخاصة.', phoneTip: 'اضغطي على الزر الكبير. ثم اكتبي ما هي المشكلة واضغطي إرسال.',
    noFamily: 'لا توجد أسماء بعد. اضغطي على "تعديل" لإضافة شخص.', change: 'تعديل', done: 'تم', add: 'إضافة شخص', name: 'الاسم', number: 'رقم الهاتف', save: 'حفظ', remove: 'حذف', sure: 'اضغطي مرة ثانية للحذف', needName: 'اكتبي الاسم أولاً', badNumber: 'تأكدي من رقم الهاتف', saved: 'تم الحفظ', private: 'الأسماء والأرقام محفوظة على هذا الهاتف فقط.',
    colors: 'الألوان', auto: 'فاتح في النهار وداكن في الليل', light: 'فاتح', dark: 'داكن'
  }
};
const WX = { Sunny: 'مشمس', 'Partly cloudy': 'غائم جزئياً', Cloudy: 'غائم', Fog: 'ضباب', Drizzle: 'مطر خفيف', Rain: 'مطر', Snow: 'ثلج', 'Rain or snow': 'مطر أو ثلج', Showers: 'زخات مطر', 'Snow showers': 'زخات ثلج', Storms: 'عواصف رعدية' };
// The shared "open Claude" window is in English, so its few phrases are swapped here.
const CORE = { 'Copy and open Claude': 'انسخي وافتحي Claude', 'Check it, add anything you want, then press send. If the box is empty, paste.': 'اضغطي إرسال في Claude. إذا كان المربع فارغاً، اضغطي مطولاً ثم اختاري "لصق".', 'Copied. If the box in Claude is empty, paste it.': 'تم النسخ. إذا كان المربع فارغاً في Claude، الصقي النص.', 'Opening Claude': 'يتم فتح Claude' };
const PROMPT = {
  en: { base: 'Hi. I am an older person and I want simple help. Please answer in English. Use short sentences and easy words. Give me one step at a time in large, clear steps, and wait for me to say "done" before the next one. Do not use computer words without explaining them. Never ask me for passwords, bank numbers or my Social Security number. If something looks like a trick, or someone wants money or a code from me, tell me to stop and call my family first. For health questions, tell me when to call my doctor or 911.',
    ask: 'Ask me what my question is, then help me.', letter: 'I am adding a photo of a letter or a picture. First tell me in one sentence what it is. Then tell me what it wants from me, by what date, and if it costs money. If you cannot read part of it, say so. Do not guess. If it could be a scam, tell me clearly.', phone: 'I need help with my phone. Ask me what kind of phone it is and what I am trying to do. Then help me slowly.' },
  ar: { base: 'مرحباً. أنا سيدة كبيرة في السن وأريد مساعدة بسيطة. أجبني بالعربية فقط، بلغة سهلة وقريبة من لهجة بلاد الشام. استعمل جملاً قصيرة. أعطني خطوة واحدة كبيرة وواضحة في كل مرة، وانتظر حتى أقول "تم" قبل الخطوة التالية. لا تستعمل كلمات تقنية بدون شرح. لا تطلب مني أبداً كلمة سر أو رقم بنك أو رقم الضمان الاجتماعي. إذا كان الأمر يشبه الاحتيال، أو طلب أحد مني مالاً أو رمزاً، قل لي أن أتوقف وأتصل بعائلتي أولاً. في أسئلة الصحة، قل لي متى أتصل بالطبيب أو بالرقم 911.',
    ask: 'اسألني ما هو سؤالي، ثم ساعدني.', letter: 'سأضيف صورة رسالة أو صورة أخرى. أولاً قل لي في جملة واحدة ما هي. ثم قل لي ماذا تطلب مني، وما آخر موعد، وهل فيها دفع مال. إذا لم تستطع قراءة جزء منها، قل لي ذلك ولا تخمّن. إذا كانت قد تكون احتيالاً، قل لي بوضوح.', phone: 'أحتاج مساعدة في هاتفي. اسألني ما نوع الهاتف وماذا أريد أن أفعل. ثم ساعدني بهدوء.' }
};
const PICS = [['🍋', 'Lemon', 'ليمون'], ['🌹', 'Rose', 'وردة'], ['☕', 'Coffee', 'قهوة'], ['🍉', 'Watermelon', 'بطيخ'], ['🌙', 'Moon', 'قمر'], ['🐓', 'Rooster', 'ديك']];
const CSS = `body.tt main{max-width:640px;padding-bottom:calc(32px + env(safe-area-inset-bottom));font-size:22px;line-height:1.55}
.tt h1{font-size:clamp(32px,9vw,42px);line-height:1.25}.tt h2{font-size:27px;line-height:1.35}[dir=rtl] .tt h1,.tt[dir=rtl] h1{letter-spacing:0}
.tt .btn,.tt .inp{font-size:22px;min-height:64px;border-radius:22px}.tt .btn{padding:12px 20px}.tt label.f{font-size:20px}
.tt .btn:not(.pri){background:var(--solid)}.tt .inp{background:var(--solid)}
.tt-go{display:flex;align-items:center;gap:18px;width:100%;min-height:86px;padding:14px 20px;border-radius:26px;border:1px solid var(--line);background:var(--solid);color:var(--ink);font:700 25px/1.3 Body,Arabic,system-ui;text-align:start;cursor:pointer;text-decoration:none}
.tt-go i{flex:none;width:54px;height:54px;border-radius:17px;background:var(--acc);color:var(--on);display:grid;place-items:center}.tt-go svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.tt-go small{display:block;font-weight:500;font-size:20px;color:var(--mut)}
.tt-lang{display:flex;gap:6px;padding:6px;border-radius:26px;background:var(--solid);border:1px solid var(--line)}.tt-lang button{flex:1;min-height:58px;border:0;border-radius:20px;background:none;color:var(--ink);font:700 22px Body,Arabic,system-ui;cursor:pointer}.tt-lang button.on{background:var(--acc);color:var(--on)}
.tt .card{background:var(--solid);-webkit-backdrop-filter:none;backdrop-filter:none;gap:16px}.tt ul{margin:0;padding:0;list-style:none}.tt ul li{padding:13px 0;border-bottom:1px solid var(--line)}.tt ul li:last-child{border:0}
.tt-verse{font:600 29px/1.6 Display,Arabic,system-ui}[lang=ar] .tt-verse{font-family:Arabic,Display,system-ui;line-height:2}
.tt-step{font-size:27px;line-height:1.6;font-weight:600}
.tt-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.tt-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.tt-cards button{aspect-ratio:1;min-width:0;border-radius:22px;border:1px solid var(--line);background:var(--acc);color:var(--on);font-size:clamp(44px,14vw,70px);line-height:1;padding:0;cursor:pointer;display:grid;place-items:center}.tt-cards button.up{background:var(--solid)}.tt-cards button.hit{background:var(--solid);outline:4px solid var(--ok);outline-offset:-4px}
.tt-small{min-height:52px!important;font-size:20px!important;align-self:center}
.tt #toast{bottom:calc(28px + env(safe-area-inset-bottom));font-size:20px;width:max-content}
.tt .sheet{font-size:22px}.tt .sheet>details,.tt .sheet>.row:last-child{display:none}.tt .sheet .small,.tt .muted{font-size:20px}.tt .sheet .x{width:64px;height:64px;font-size:40px}`;
const cleanTel = s => { s = String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).trim(); const v = (/^[^\d]*\+/.test(s) ? '+' : '') + s.replace(/\D/g, ''); return v.replace('+', '').length >= 3 && v.length <= 16 ? v : ''; };
let stopOld;

function full(main, J) {
  const { h } = J, root = document.documentElement; stopOld?.();
  let L = J.get('lang', 'en') === 'ar' ? 'ar' : 'en', screen = 'home', timer; const t = k => T[L][k], ar = () => L === 'ar';
  if (!document.getElementById('tt-css')) document.head.append(h('style', { id: 'tt-css' }, CSS));
  document.body.classList.add('tt');
  const colors = () => { const m = J.cfg().mode, hr = new Date().getHours(); root.dataset.mode = m === 'auto' ? (hr < 7 || hr >= 19 ? 'dark' : 'light') : m; };
  const go = s => { screen = s; clearTimeout(timer); J.hush(); root.lang = L; root.dir = ar() ? 'rtl' : 'ltr'; main.replaceChildren(h('div', { class: 'stack' }, S[s]())); scrollTo(0, 0); };
  const top = (title, to = 'home') => [h('button', { class: 'btn pri full tt-back', onclick: () => go(to) }, (ar() ? '→ ' : '← ') + t('back')), title && h('h1', {}, title)];
  const big = (ic, label, fn, sub) => h('button', { class: 'tt-go', onclick: fn }, h('i', { html: J.icon(ic) }), h('span', { class: 'grow' }, label, sub && h('small', {}, sub)));

  /* Recipe: name, then what you need, then one step at a time */
  let list, r, n = 0, editing = false, wait;
  const need = () => { if (r) return true; if (!wait) { wait = loadRecipes(J).then(l => { list = l.filter(x => x.ingAr && x.stepsAr); r = list[J.dayNo() % list.length]; }).catch(() => { wait = 'bad'; }).then(() => { if (screen === 'cook') go('cook'); }); } return false; };
  const ask = k => {
    J.ask(PROMPT[L].base + '\n\n' + PROMPT[L][k], { title: t(k), tip: t(k + 'Tip'), raw: true });
    if (!ar()) return; const d = [...document.querySelectorAll('dialog')].pop(); if (!d) return;
    d.querySelectorAll('a,p,button').forEach(e => { const x = CORE[e.textContent.trim()]; if (x) e.textContent = x; }); d.querySelector('.x')?.setAttribute('aria-label', 'إغلاق');
  };
  /* Matching pairs */
  let deck, open = [], hits = [];
  const deal = () => { deck = PICS.flatMap((_, i) => [i, i]); for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } open = []; hits = []; };

  const S = {
    home() {
      const now = new Date(), hr = now.getHours(), d = J.data.weather?.[J.cfg().city || J.me.city]?.days?.find(x => x.k === J.today());
      return [h('div', { class: 'tt-lang', role: 'group', 'aria-label': 'Language, اللغة' }, [['en', 'English'], ['ar', 'العربية']].map(([k, l]) => h('button', { class: L === k ? 'on' : '', lang: k, 'aria-pressed': String(L === k), onclick: () => { L = k; J.set('lang', k); go('home'); } }, l))),
        h('div', {}, h('h1', {}, `${t(hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening')}${ar() ? ' يا تاتا' : ', ' + J.me.name}`), h('p', {}, now.toLocaleDateString(ar() ? 'ar-JO-u-nu-latn' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' })), d && h('p', {}, ar() ? `${WX[d.txt] || ''}${WX[d.txt] ? '، ' : ''}${t('high')} \u2066${d.hi}°\u2069، ${t('low')} \u2066${d.lo}°\u2069` : `${d.txt}. High ${d.hi}°, low ${d.lo}°`)),
        h('button', { class: 'btn pri full', onclick: e => J.say([`hi-tata-${hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'}`, `day-${now.getDay()}`, ...(d ? [`hi-t${d.hi}`, 'wx-' + d.txt.toLowerCase().replace(/ /g, '-')] : []), ...(todayVerse(J) ? ['verse', J.vkey(todayVerse(J).r)] : []), 'bye-tata'], e.currentTarget) }, t('listen')),
        big('food', t('cook'), () => go('cook')), big('sun', t('verse'), () => go('verse')), big('star', t('games'), () => go('games')), big('help', t('help'), () => go('help')), big('heart', t('call'), () => go('call')),
        h('button', { class: 'btn tt-small', onclick: () => go('settings') }, t('settings'))];
    },
    cook() {
      if (!need()) return [top(t('cook')), wait === 'bad' ? [h('p', { role: 'alert' }, t('failed')), h('button', { class: 'btn full', onclick: () => { wait = null; go('cook'); } }, t('again'))] : h('p', {}, t('loading'))];
      return [top(), h('section', { class: 'card' }, h('h1', {}, ar() ? r.ar : r.name), h('p', {}, ar() ? `${r.mins} ${t('min')}. ${t('serves')} ${r.serves}` : `${r.mins} minutes. Serves ${r.serves}.`)), big('cart', t('need'), () => go('need')), big('food', t('how'), () => { n = 0; go('step'); }), h('button', { class: 'btn full', onclick: () => { r = list[(list.indexOf(r) + 1) % list.length]; go('cook'); } }, t('other'))];
    },
    need: () => [top(t('need'), 'cook'), h('section', { class: 'card' }, h('ul', {}, (ar() ? r.ingAr : r.ing).map(x => h('li', {}, x)))), h('button', { class: 'btn pri full', onclick: () => { n = 0; go('step'); } }, t('how'))],
    step() {
      const s = ar() ? r.stepsAr : r.steps, end = n === s.length - 1;
      return [top(null, 'cook'), h('section', { class: 'card' }, h('h2', {}, `${t('step')} ${n + 1} ${t('of')} ${s.length}`), h('p', { class: 'tt-step' }, s[n])), h('button', { class: 'btn pri full', onclick: () => { if (end) { J.toast(t('finish')); go('cook'); } else { n++; go('step'); } } }, end ? t('finished') : t('next')), n > 0 && h('button', { class: 'btn full', onclick: () => { n--; go('step'); } }, t('prev'))];
    },
    verse() { const v = todayVerse(J); return [top(t('verse')), h('section', { class: 'card' }, v ? [h('p', { class: 'tt-verse' }, ar() ? v.ar : v.t), h('p', { class: 'muted' }, ar() ? v.arr : v.r), h('button', { class: 'btn pri full', onclick: e => J.say([J.vkey(v.r)], e.currentTarget) }, t('listen'))] : h('p', {}, t('failed')))]; },
    games: () => [top(t('games')), big('heart', t('pairs'), () => { deal(); go('pairs'); }), h('p', {}, t('online')), GAMES.map(([g, u]) => h('a', { class: 'btn full', href: u, target: '_blank', rel: 'noopener', lang: 'en', dir: 'ltr' }, g))],
    pairs() {
      if (!deck) deal(); const won = h('p', { role: 'status', style: 'font-weight:700' }), grid = h('div', { class: 'tt-cards' });
      const paint = () => { [...grid.children].forEach((b, i) => { const up = open.includes(i) || hits.includes(deck[i]), p = PICS[deck[i]]; b.className = hits.includes(deck[i]) ? 'hit' : up ? 'up' : ''; b.textContent = up ? p[0] : ''; b.setAttribute('aria-label', up ? p[ar() ? 2 : 1] : `${t('hidden')} ${i + 1}`); }); won.textContent = hits.length === PICS.length ? t('won') : `${t('found')}: ${hits.length} ${t('of')} ${PICS.length}`; };
      const tap = i => { if (open.includes(i) || hits.includes(deck[i])) return; if (open.length === 2) { clearTimeout(timer); open = []; } open.push(i); if (open.length === 2) { if (deck[open[0]] === deck[open[1]]) { hits.push(deck[i]); open = []; } else timer = setTimeout(() => { open = []; paint(); }, 1800); } paint(); };
      open = []; deck.forEach((_, i) => grid.append(h('button', { onclick: () => tap(i) }))); paint();
      return [top(null, 'games'), h('p', {}, t('turn')), won, grid, h('button', { class: 'btn full', onclick: () => { deal(); go('pairs'); } }, t('newGame'))];
    },
    help: () => [top(t('help')), big('help', t('ask'), () => ask('ask'), t('askSub')), big('mail', t('letter'), () => ask('letter'), t('letterSub')), big('shot', t('phone'), () => ask('phone'), t('phoneSub')), h('p', {}, t('helpNote'))],
    call() {
      const l = J.get('family', []);
      return [top(t('call')), l.length ? l.map(p => editing ? h('section', { class: 'card' }, h('h2', { dir: 'auto' }, p.n), h('p', { dir: 'ltr', style: 'text-align:start' }, p.p), h('button', { class: 'btn full', onclick: e => { const b = e.currentTarget; if (b.dataset.sure) { J.set('family', J.get('family', []).filter(x => x.id !== p.id)); go('call'); } else { b.dataset.sure = 1; b.textContent = t('sure'); } } }, t('remove'))) : h('a', { class: 'tt-go', href: 'tel:' + cleanTel(p.p) }, h('i', { html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.500 4.500 5c0 8 6.500 14.500 14.500 14.500l1.500-2.500-4-3-2 1.500c-2.500-1-4-2.500-5-5L11 8.500z"/></svg>' }), h('span', { class: 'grow', dir: 'auto' }, p.n))) : h('p', {}, t('noFamily')),
        editing && h('button', { class: 'btn pri full', onclick: () => go('person') }, t('add')), editing && h('p', { class: 'muted' }, t('private')),
        h('button', { class: 'btn tt-small', onclick: () => { editing = !editing; go('call'); } }, editing ? t('done') : t('change'))];
    },
    person() {
      const nm = h('input', { class: 'inp', dir: 'auto', autocomplete: 'off' }), ph = h('input', { class: 'inp', type: 'tel', dir: 'ltr', autocomplete: 'off' }), err = h('p', { role: 'alert', style: 'color:var(--warn);font-weight:700' });
      return [top(t('add'), 'call'), h('form', { class: 'stack', novalidate: true, onsubmit: e => { e.preventDefault(); const p = cleanTel(ph.value); if (!nm.value.trim()) { err.textContent = t('needName'); return nm.focus(); } if (!p) { err.textContent = t('badNumber'); return ph.focus(); } J.set('family', [...J.get('family', []), { id: Math.random().toString(36).slice(2, 9), n: nm.value.trim(), p }]); editing = false; go('call'); J.toast(t('saved')); } }, h('label', { class: 'f' }, t('name'), nm), h('label', { class: 'f' }, t('number'), ph), err, h('button', { class: 'btn pri full' }, t('save')))];
    },
    settings: () => [top(t('settings')), h('h2', {}, t('colors')), ['light', 'dark', 'auto'].map(m => { const on = J.cfg().mode === m; return h('button', { class: 'btn full' + (on ? ' pri' : ''), 'aria-pressed': String(on), onclick: () => { J.set('cfg', { ...J.get('cfg', {}), mode: m }); colors(); go('settings'); } }, (on ? '✓ ' : '') + t(m)); })]
  };

  // Leaving "Call my family" always closes editing, so names cannot be removed by accident.
  const home = S.home; S.home = () => { editing = false; return home(); };
  const toastEl = document.getElementById('toast'), mo = new MutationObserver(() => { const x = ar() && CORE[toastEl.textContent]; if (x) toastEl.textContent = x; }); if (toastEl) mo.observe(toastEl, { childList: true });
  // A new day brings a new greeting, weather and recipe, but never while she is in the middle of something.
  let day = J.today(); const wake = () => { if (document.hidden) return; if (day !== J.today()) { day = J.today(); if (list) r = list[J.dayNo() % list.length]; } if (screen === 'home' && !document.querySelector('dialog[open],.gift')) setTimeout(() => screen === 'home' && go('home'), 1200); };
  document.addEventListener('visibilitychange', wake);
  stopOld = () => { document.removeEventListener('visibilitychange', wake); mo.disconnect(); clearTimeout(timer); };
  go('home');
}
export default { title: 'Tata', short: 'Home', icon: 'today', full };
