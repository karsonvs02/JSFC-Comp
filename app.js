// Sign-in, saving data and drawing the screens.
import {config, start, WEEKS, BONUS, ITEMS, DEADLINE} from './config.js';
import {players, days, entries, votes, setData, ymd, weekOf, now, points, inWeek, tally, bonus,
  total, score, pairs, headToHead, streakTo, dayBadges} from './scoring.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
let me, put, dirty = false;
let week = Math.min(now(), WEEKS-1);

const avatar = p => { const src = p.photo || p.google;
  return src ? `<img class="av" alt="" referrerpolicy="no-referrer" src="${esc(src)}">` : ''; };
const votingOpen = () => new Date().getDay() === 0 && (new Date().getHours() >= DEADLINE ||
  (players.length > 0 && players.every(p => entries.some(e => e.week === now() && e.uid === p.id))));
const share = (x,y) => { const a = Math.max(0,x), b = Math.max(0,y); return a+b ? Math.round(100*a/(a+b)) : 50; };
const name = id => { const p = players.find(p => p.id === id);
  return p ? `${avatar(p) || `<span class="ph">${esc(p.name[0] ?? '?')}</span>`}<br>${esc(p.name)}<br><small>${esc(p.real ?? '')}</small>` : 'League average'; };
const step = () => $('games').clientWidth + 12;
const dot = () => { const i = Math.round($('games').scrollLeft / (step() || 1));
  [...$('dots').children].forEach((d,n) => d.classList.toggle('on', n === i)); };

function render() {
  const cur = now();
  $('week').textContent = week < 0 ? 'Preseason (test)' : `Week ${week+1} of ${WEEKS}`;
  $('sub').textContent = `Beta · ${$('week').textContent}`;
  const all = [...ITEMS.map(([id,label,p]) => [label, w => w.counts?.[id] === 1 ? p : 0]), ['Poll bonus']];
  const cell = (id,other,[,f]) => {
    const one = u => f ? inWeek(u,week).reduce((t,w) => t + f(w), 0) : bonus(u,week);
    if (id) return one(id);
    const rest = players.filter(p => p.id !== other);
    return Math.round(10 * rest.reduce((t,p) => t + one(p.id), 0) / Math.max(1, rest.length)) / 10;
  };
  const left = $('games').scrollLeft;
  const games = pairs(week).sort((x,y) => y.includes(me) - x.includes(me));
  $('games').innerHTML = games.map(([a,b],i) => `<div class="slide"><div class="count">Matchup ${i+1} of ${games.length}</div>
    <div class="head"><div>${name(a)}<div class="score">${score(a,week,b)}</div></div><strong>vs</strong><div>${name(b)}<div class="score">${score(b,week,a)}</div></div></div>
    <div class="lead">${status(a,b)}</div>
    <div class="bar" role="img" aria-label="Share of points"><i style="width:${share(score(a,week,b), score(b,week,a))}%"></i></div>
    <table class="box">${all.map(c => `<tr><td class="${cell(a,b,c) > cell(b,a,c) ? 'up' : ''}">${cell(a,b,c)}</td><td><span>${c[0].split(' (')[0].replace('Over 3 hours of screen time','Screen time').replace('More than 3 alcoholic drinks','Drinks')}</span></td><td class="${cell(b,a,c) > cell(a,b,c) ? 'up' : ''}">${cell(b,a,c)}</td></tr>`).join('')}
    <tr><td>${score(a,week,b)}</td><td><span>Total</span></td><td>${score(b,week,a)}</td></tr></table></div>`).join('');
  $('games').scrollLeft = left;
  $('dots').innerHTML = games.map(([a,b],i) => `<button data-i="${i}">${short(a)} <b>${score(a,week,b)}</b><br>${short(b)} <b>${score(b,week,a)}</b></button>`).join('');
  renderWeek(); renderChat(); renderFeed();
  dot();

  const rec = players.map(p => ({id:p.id, w:0, l:0, t:0, pts:0}));
  for (let k = 0; k < Math.min(cur, WEEKS); k++) for (const [a,b] of pairs(k)) {
    const sa = score(a,k,b), sb = score(b,k,a);
    for (const [id,x,y] of [[a,sa,sb],[b,sb,sa]]) {
      const r = rec.find(r => r.id === id);
      if (r) r[x > y ? 'w' : x < y ? 'l' : 't']++;
    }
  }
  for (const r of rec) for (let k = 0; k < WEEKS; k++) r.pts += total(r.id,k);
  rec.sort((x,y) => (y.w + y.t/2) - (x.w + x.t/2) || y.pts - x.pts);
  const me_ = players.find(p => p.id === me), r = rec.find(r => r.id === me);
  if (me_ && r) {
    $('profile').innerHTML = `${name(me)}<br><small>${esc(auth.currentUser.email)}</small>`;
    if (document.activeElement !== $('nick')) $('nick').value = me_.name;
    const mine = days.filter(d => d.uid === me), logged = new Set(mine.map(d => d.date));
    const d = new Date(); if (!logged.has(ymd(d))) d.setDate(d.getDate()-1);
    let streak = 0; while (logged.has(ymd(d))) { streak++; d.setDate(d.getDate()-1); }
    const season = mine.filter(x => weekOf(x.date) >= 0 && weekOf(x.date) < WEEKS);
    $('stats').innerHTML = [['Rank', rec.indexOf(r)+1], ['Matchup record', `${r.w}-${r.l}-${r.t}`], ['Total points', r.pts], ['Achievement points', Array.from({length: WEEKS}, (_,k) => bonus(me,k)).reduce((a,b) => a+b, 0)], ['Check-in streak', `${streak} days`],
      ...ITEMS.filter(([id]) => id !== 'gym' && id !== 'cardio').map(([id,label]) => [label, `${season.filter(x => x.counts?.[id] === 1).length} days`])]
      .map(([a,b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
  }
  if (me_ && r) renderExtras();
  $('champ').textContent = cur >= WEEKS && rec.length ? `Season champion: ${players.find(p => p.id === rec[0].id).name} 🏆` : '';
  $('table').innerHTML = '<tr><th>Team</th><th>W-L-T</th><th>Points</th></tr>' +
    rec.map((r,i) => `<tr><td>${i+1}. ${name(r.id)}</td><td>${r.w}-${r.l}-${r.t}</td><td>${r.pts}</td></tr>`).join('');

  const sunday = new Date().getDay() === 0 && cur < WEEKS;
  const voting = sunday && votingOpen();
  $('pollform').hidden = !sunday || voting;
  const mine = entries.find(e => e.week === cur && e.uid === me);
  if (mine && document.activeElement !== $('ach') && !$('ach').value) $('ach').value = mine.text;
  $('pollnote').textContent = sunday ? (voting ? 'Entries are locked. Vote before midnight: 1st +5, 2nd +3, 3rd +1.' : 'Submit by 3 pm. Voting opens then, or as soon as everyone has submitted.') : 'Opens Sunday. Last week’s results are below.';
  const shown = sunday ? cur : Math.min(cur-1, WEEKS-1);
  const vote = votes.find(v => v.week === shown && v.uid === me)?.choice;
  $('ballot').innerHTML = entries.filter(e => e.week === shown)
    .sort((a,b) => sunday ? 0 : tally(b.uid,shown) - tally(a.uid,shown))
    .map(e => `<div class="card"><b>${name(e.uid)}</b><p>${esc(e.text)}</p>${
      !sunday ? `${tally(e.uid,shown)} votes, +${bonus(e.uid,shown)}`
      : e.uid === me ? '<small>Your entry</small>'
      : !voting ? '<small>Voting not open yet</small>'
      : `<button data-vote="${esc(e.uid)}" class="${vote === e.uid ? 'primary' : ''}">${vote === e.uid ? 'Voted ✓' : 'Vote'}</button>`}</div>`).join('');
}

function renderExtras() {
  const done = Math.min(now(), WEEKS);
  const mine = days.filter(d => d.uid === me && weekOf(d.date) >= 0 && weekOf(d.date) < WEEKS);
  const count = id => mine.filter(d => d.counts?.[id] === 1).length;
  let best = 0, run = 0, prev = 0;
  for (const date of mine.map(d => d.date).sort()) {
    const t = Date.parse(date);
    run = t - prev === 864e5 ? run+1 : 1; prev = t; best = Math.max(best, run);
  }
  const weeks = Array.from({length: Math.max(0, done)}, (_,k) => k);
  const list = [
    ['First step', 'Log one day', mine.length >= 1],
    ['On fire', '7-day check-in streak', best >= 7, [best,7]],
    ['Perfect day', 'All five activities, no penalties', mine.some(d => points(d) === 5)],
    ['Gym rat', '10 gym days', count('gym') >= 10, [count('gym'),10]],
    ['Road runner', '10 cardio days', count('cardio') >= 10, [count('cardio'),10]],
    ['Bookworm', '10 reading days', count('reading') >= 10, [count('reading'),10]],
    ['Clean week', '7 days logged, no penalties', weeks.some(k => { const w = inWeek(me,k);
      return w.length === 7 && w.every(d => !d.counts?.screen && !d.counts?.drinks); })],
    ['Crowd favorite', 'Win a weekly poll', weeks.some(k => bonus(me,k) === BONUS[0])],
    ['First win', 'Win a matchup', Object.values(headToHead(me)).some(h => h.w) ||
      weeks.some(k => pairs(k).some(([a,b]) => a === me && !b && total(me,k) > score(b,k,a)))]
  ];
  $('badges').innerHTML = list.map(([t,d,got,p],i) => `<div class="badge ${got?'got':''}">${medal(i)}<b>${t}</b><br><small>${d}</small>${p && !got ? `<br><progress value="${p[0]}" max="${p[1]}"></progress><small>${p[0]} of ${p[1]}</small>` : ''}</div>`).join('');
}

// Hexagon medal with a line icon for each badge (24x24 paths).
const ICONS = [
  'M5 21V4M5 4h13l-3 4 3 4H5', // first step: flag
  'M12 2c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 1-5 3-7 0 2 1 4 3 4 2-2 1-7 1-10zM12 22c-4 0-3-4 0-7 3 3 4 7 0 7z', // streak: flame
  'M6 3h12l4 6-10 12L2 9zM2 9h20M9 9l3 12 3-12', // perfect day: gem
  'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12', // gym: barbell
  'M3 12h4l2-6 4 12 2-6h6', // cardio: heartbeat
  'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1v14', // reading: book
  'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8 12l3 3 5-6', // clean week: shield
  'M3 7l4 4 5-7 5 7 4-4-2 12H5z', // poll: crown
  'M7 3h10v5a5 5 0 0 1-10 0zM7 5H3c0 4 2 5 4 5M17 5h4c0 4-2 5-4 5M12 13v5M8 21h8' // win: trophy
];
const medal = i => `<svg class="medal" viewBox="0 0 40 44" aria-hidden="true">
  <path d="M20 1 39 12v20L20 43 1 32V12z" fill="#13315c" stroke="#4b9cd3" stroke-width="2"/>
  <path d="${ICONS[i]}" transform="translate(8 10)" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const short = id => esc(players.find(p => p.id === id)?.name.split(' ')[0] ?? 'Average');
function status(a,b) {
  const x = score(a,week,b), y = score(b,week,a), live = week === now();
  const gap = Math.round(10*Math.abs(x-y))/10, who = x > y ? a : b;
  const lead = !gap ? 'Tied' : `${short(who)} ${live ? 'leads' : 'won'} by ${gap}`;
  const left = 7 - (new Date().getDay()+6) % 7;
  return live ? `${lead} · ${left > 1 ? left + ' days left' : 'final day'}` : lead;
}
function renderWeek() {
  const monday = new Date(); monday.setDate(monday.getDate() - (monday.getDay()+6) % 7);
  const today = ymd(new Date());
  $('myweek').innerHTML = [...'MTWTFSS'].map((letter,i) => {
    const d = new Date(monday); d.setDate(d.getDate()+i);
    const key = ymd(d), log = days.find(x => x.uid === me && x.date === key);
    return `<div>${letter}<button data-date="${key}" class="${log ? 'done' : ''} ${key === today ? 'today' : ''}" ${key > today ? 'disabled' : ''}>${log ? points(log) : '–'}</button></div>`;
  }).join('');
}
let messages = [], lastMsg;
function renderChat() {
  $('msgs').innerHTML = messages.map(m => `<div class="msg ${m.uid === me ? 'me' : ''}"><small>${short(m.uid)} · ${esc(new Date(m.at).toLocaleString([], {weekday:'short', hour:'numeric', minute:'2-digit'}))}</small>${esc(m.text)}</div>`).join('') || '<p>No messages yet. Start the trash talk.</p>';
  const newest = messages.at(-1)?.id;
  if (newest !== lastMsg) { lastMsg = newest; $('msgs').scrollTop = $('msgs').scrollHeight; }
}

function renderFeed() {
  const who = (id,when) => { const p = players.find(p => p.id === id);
    return `<div class="who">${p ? avatar(p) : ''}<div><b>${short(id)}</b><br><small>${esc(when)}</small></div></div>`; };
  const nice = date => { const [y,m,d] = date.split('-').map(Number);
    return new Date(y,m-1,d).toLocaleDateString([], {weekday:'long', month:'short', day:'numeric'}); };
  const items = days.map(w => ({date:w.date, id:`${w.uid}_${w.date}`, body: () => {
    const had = dayBadges(w.uid, d => d < w.date);
    const got = dayBadges(w.uid, d => d <= w.date).filter(b => !had.includes(b));
    const done = ITEMS.filter(([id,,p]) => p > 0 && w.counts?.[id] === 1);
    return `${who(w.uid, nice(w.date))}<div class="stats"><div><small>Points</small><b>${points(w)}</b></div><div><small>Activities</small><b>${done.length}</b></div><div><small>Streak</small><b>${streakTo(w.uid,w.date)}</b></div></div>
      ${done.map(([,label]) => `<span class="chip">${label.split(' (')[0]}</span>`).join('')}${got.map(b => `<div><b>New badge: ${b}</b></div>`).join('')}`; }}));
  for (let k = 0; k < Math.min(now(), WEEKS); k++) {
    const end = new Date(start); end.setDate(end.getDate() + 7*(k+1));
    const date = ymd(end);
    for (const e of entries.filter(e => e.week === k)) items.push({date, id:`e_${k}_${e.uid}`, body: () =>
      `${who(e.uid, `Week ${k+1} achievement`)}<p>${esc(e.text)}</p>${bonus(e.uid,k) ? `<span class="chip">Poll bonus +${bonus(e.uid,k)}</span>` : ''}`});
    for (const [a,b] of pairs(k)) items.push({date, id:`m_${k}_${a}`, body: () =>
      `<small>Week ${k+1} final</small><div class="head"><div>${short(a)}<div class="score">${score(a,k,b)}</div></div><span>vs</span><div>${short(b)}<div class="score">${score(b,k,a)}</div></div></div>`});
  }
  $('feed').innerHTML = items.sort((a,b) => b.date.localeCompare(a.date)).slice(0,25).map(i => {
    return `<div class="card">${i.body()}</div>`;
  }).join('') || '<div class="card">No activity yet. Check in to start the feed.</div>';
}

const dayKey = () => { const d = new Date(); d.setDate(d.getDate() - +$('day').value); return ymd(d); };
const formCounts = () => Object.fromEntries(ITEMS.map(([id]) => [id, $(id).checked ? 1 : 0]));
const preview = () => $('preview').textContent = `This day: ${points({counts: formCounts()})} points`;
function fill() {
  const w = days.find(x => x.uid === me && x.date === dayKey());
  for (const [id] of ITEMS) $(id).checked = w?.counts?.[id] === 1;
  dirty = false; preview();
}
const theme = dark => { document.documentElement.dataset.theme = dark ? 'dark' : ''; $('dark').checked = dark; };
try { theme(localStorage.getItem('dark') === '1'); } catch {}
$('dark').onchange = () => { theme($('dark').checked); try { localStorage.setItem('dark', $('dark').checked ? '1' : '0'); } catch {} };
$('fields').innerHTML = ITEMS.map(([id,label,p]) => `<label class="check"><input type="checkbox" id="${id}">${label}<b>${p > 0 ? '+' : ''}${p}</b></label>`).join('');
$('fields').onchange = () => { dirty = true; preview(); };
$('day').onchange = fill;
document.querySelector('nav').onclick = e => {
  if (!e.target.dataset.tab) return;
  for (const b of document.querySelectorAll('nav button')) {
    b.classList.toggle('on', b === e.target); $(b.dataset.tab).hidden = b !== e.target;
  }
  $('status').textContent = '';
};
$('games').onscroll = dot;
$('dots').onclick = e => { const t = e.target.closest('button'); if (t) $('games').scrollTo({left: t.dataset.i * step(), behavior: 'smooth'}); };
$('prev').onclick = () => { $('games').scrollLeft = 0; week = Math.max(Math.min(now(), 0), week-1); render(); };
$('next').onclick = () => { $('games').scrollLeft = 0; week = Math.min(WEEKS-1, week+1); render(); };
const attempt = async (fn, ok) => {
  try { await fn(); $('status').textContent = ok; }
  catch { $('status').textContent = 'Not saved. Check your connection and Firestore rules.'; }
};
$('save').onclick = () => attempt(async () => { await put('workouts', `${me}_${dayKey()}`, {uid: me, date: dayKey(), counts: formCounts()}); dirty = false; }, 'Day saved.');
$('submit').onclick = () => { const text = $('ach').value.trim();
  if (text && new Date().getDay() === 0 && !votingOpen()) attempt(() => put('entries', `${now()}_${me}`, {uid: me, week: now(), text}), 'Submitted.'); };
$('ballot').onclick = e => { const choice = e.target.dataset.vote;
  if (choice && votingOpen()) attempt(() => put('votes', `${now()}_${me}`, {uid: me, week: now(), choice}), 'Vote saved.'); };
$('rename').onclick = () => { const n = $('nick').value.trim(); if (n) attempt(() => put('players', me, {name: n}), 'Name saved.'); };
const refresh = () => { render(); if (!dirty) fill(); };
setInterval(() => { if (me) render(); }, 30000); // opens voting on time

const v = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
const [A, U, F] = await Promise.all(['app','auth','firestore'].map(x => import(v + x + '.js')));
const app = A.initializeApp(config), auth = U.getAuth(app), db = F.getFirestore(app);
const fail = () => $('status').textContent = 'Could not load the league. Check your email list and Firestore rules.';
$('signin').onclick = () => U.signInWithPopup(auth, new U.GoogleAuthProvider()).catch(fail);
put = (c,id,data) => F.setDoc(F.doc(db,c,id), data, {merge: c === 'players'});
$('sendfb').onclick = () => { const text = $('fb').value.trim();
  if (text) attempt(async () => {
    await F.addDoc(F.collection(db,'feedback'), {uid: me, name: auth.currentUser.displayName || '', text, sent: new Date().toLocaleString()});
    $('fb').value = '';
  }, 'Feedback sent. Thanks!'); };
$('myweek').onclick = e => {
  const date = e.target.dataset.date; if (!date) return;
  const y = new Date(); y.setDate(y.getDate()-1);
  if (date !== ymd(new Date()) && date !== ymd(y)) { $('status').textContent = 'You can only edit today or yesterday.'; return; }
  $('day').value = date === ymd(y) ? '1' : '0'; fill(); document.querySelector('[data-tab=log]').click();
};
const send = async () => {
  const text = $('msg').value.trim(); if (!text) return;
  $('msg').value = '';
  try { await F.addDoc(F.collection(db,'messages'), {uid: me, text, at: Date.now()}); }
  catch { $('msg').value = text; $('status').textContent = 'Message not sent. Check the Firestore rules.'; }
};
$('send').onclick = send;
const chatBox = open => {
  $('chat').classList.toggle('open', open); $('chat').inert = !open;
  $('chatopen').setAttribute('aria-expanded', open);
  if (open) $('msgs').scrollTop = $('msgs').scrollHeight;
};
$('chatopen').onclick = () => chatBox(true);
$('chatclose').onclick = () => chatBox(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape') chatBox(false); });
$('msg').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) send(); };
document.querySelector('.seg').onclick = e => {
  if (!e.target.dataset.view) return;
  for (const b of document.querySelectorAll('.seg button')) {
    b.classList.toggle('on', b === e.target); $(b.dataset.view).hidden = b !== e.target;
  }
};
$('signout').onclick = async () => { await U.signOut(auth); location.reload(); };
let img, ox = 0, oy = 0, last;
function draw() {
  const scale = 240 / Math.min(img.width, img.height) * +$('zoom').value;
  const w = img.width * scale, h = img.height * scale;
  ox = Math.min(0, Math.max(240 - w, ox)); oy = Math.min(0, Math.max(240 - h, oy)); // keep the circle filled
  const g = $('crop').getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 240, 240);
  g.drawImage(img, ox, oy, w, h);
}
async function openPhoto(file) {
  if (!file) return;
  try { img = await createImageBitmap(file); }
  catch { $('status').textContent = 'That file could not be opened. Try a JPG or PNG.'; return; }
  const scale = 240 / Math.min(img.width, img.height);
  $('zoom').value = 1; ox = (240 - img.width*scale)/2; oy = (240 - img.height*scale)/2;
  zoomed = 1; $('editor').hidden = false; $('status').textContent = ''; draw();
}
const closeEditor = () => { $('editor').hidden = true; $('photo').value = ''; };
$('photo').onchange = () => openPhoto($('photo').files[0]);
$('drop').ondragover = e => { e.preventDefault(); $('drop').classList.add('over'); };
$('drop').ondragleave = () => $('drop').classList.remove('over');
$('drop').ondrop = e => { e.preventDefault(); $('drop').classList.remove('over'); openPhoto(e.dataTransfer.files[0]); };
$('crop').onpointerdown = e => { last = [e.clientX, e.clientY]; $('crop').setPointerCapture(e.pointerId); };
$('crop').onpointermove = e => { if (!last) return; ox += e.clientX - last[0]; oy += e.clientY - last[1]; last = [e.clientX, e.clientY]; draw(); };
$('crop').onpointerup = $('crop').onpointercancel = () => last = null;
let zoomed = 1; // zoom around the centre of the circle
$('zoom').onpointerdown = $('zoom').onfocus = () => zoomed = +$('zoom').value;
$('zoom').oninput = () => { const k = +$('zoom').value / zoomed; ox = 120 - (120 - ox)*k; oy = 120 - (120 - oy)*k; zoomed = +$('zoom').value; draw(); };
$('cancelphoto').onclick = closeEditor;
$('savephoto').onclick = () => attempt(async () => {
  const c = document.createElement('canvas'); c.width = c.height = 192;
  c.getContext('2d').drawImage($('crop'), 0, 0, 192, 192);
  await put('players', me, {photo: c.toDataURL('image/jpeg', .85)});
  closeEditor();
}, 'Photo saved.');
const watch = (c, set) => F.onSnapshot(F.collection(db,c), s => { set(s.docs.map(d => ({id:d.id, ...d.data()}))); refresh(); }, fail);
U.onAuthStateChanged(auth, async user => {
  if (!user) { $('status').textContent = 'Sign in to join the league.'; $('signin').hidden = false; return; }
  me = user.uid;
  try {
    const old = (await F.getDoc(F.doc(db,'players',me))).data();
    await put('players', me, {name: old?.name || user.displayName || 'Player', real: user.displayName || '', google: user.photoURL || ''});
    watch('players', d => setData('players', d)); watch('workouts', d => setData('days', d));
    F.onSnapshot(F.query(F.collection(db,'messages'), F.orderBy('at','desc'), F.limit(100)),
      s => { messages = s.docs.map(d => ({id:d.id, ...d.data()})).reverse(); renderChat(); },
      () => $('status').textContent = 'Chat needs the new Firestore rules.');
    watch('entries', d => setData('entries', d)); watch('votes', d => setData('votes', d));
    $('app').hidden = false; document.querySelector('nav').hidden = false; $('welcome').hidden = true; $('chatopen').hidden = false; $('signin').hidden = true; $('status').textContent = ''; refresh();
  } catch { fail(); }
});
