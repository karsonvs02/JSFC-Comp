// Points, matchups, standings and badges. Nothing here touches the page or Firebase.
import {start, WEEKS, BONUS, ITEMS} from './config.js';

export let players = [], days = [], entries = [], votes = [];
export function setData(kind, rows) {
  if (kind === 'players') players = rows;
  if (kind === 'days') days = rows;
  if (kind === 'entries') entries = rows;
  if (kind === 'votes') votes = rows;
}

export const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const weekOf = s => { const [y,m,d] = s.split('-').map(Number);
  return Math.floor(Math.round((new Date(y,m-1,d) - start) / 864e5) / 7); };
export const now = () => weekOf(ymd(new Date()));
// The poll runs on Eastern time, whatever zone a phone is in
export function etNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', hourCycle:'h23',
    year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'}).formatToParts(new Date()).map(x => [x.type, x.value]));
  return new Date(+p.year, p.month - 1, +p.day, +p.hour, +p.minute);
}
export const pollWeek = () => weekOf(ymd(etNow()));
export const points = w => ITEMS.reduce((t,[id,,p]) => t + (w.counts?.[id] === 1 ? p : 0), 0);
export const inWeek = (id,k) => days.filter(w => w.uid === id && weekOf(w.date) === k);
export const tally = (uid,k) => votes.filter(v => v.week === k && v.choice === uid).length;
export function bonus(uid,k) { // counts once the week is over; ties share the higher prize
  const n = tally(uid,k);
  if (k >= pollWeek() || !n || !entries.some(e => e.week === k && e.uid === uid)) return 0;
  return BONUS[entries.filter(e => e.week === k && tally(e.uid,k) > n).length] ?? 0;
}
export const total = (id,k) => inWeek(id,k).reduce((t,w) => t + points(w), bonus(id,k));
// With an odd number of players, one plays the average of the others (id null).
export const score = (id,k,other) => id ? total(id,k)
  : Math.round(10 * players.filter(p => p.id !== other).reduce((t,p) => t + total(p.id,k), 0) / Math.max(1, players.length-1)) / 10;
export function pairs(k) {
  const ids = players.map(p => p.id).sort();
  if (ids.length % 2) ids.push(null);
  if (ids.length < 2) return [];
  const [first, ...rest] = ids, r = ((k % rest.length) + rest.length) % rest.length;
  const o = [first, ...rest.slice(r), ...rest.slice(0, r)];
  return Array.from({length: o.length/2}, (_, i) => [o[i], o[o.length-1-i]]).map(([a,b]) => a ? [a,b] : [b,a]);
}

// Kept for the season recap, not shown on the site yet.
export function headToHead(uid) {
  const vs = {};
  for (let k = 0; k < Math.min(now(), WEEKS); k++) for (const [a,b] of pairs(k)) {
    if (!b || (a !== uid && b !== uid)) continue;
    const opp = a === uid ? b : a, x = total(uid,k), y = total(opp,k);
    const h = vs[opp] ??= {w:0,l:0,t:0,pf:0,pa:0};
    h[x > y ? 'w' : x < y ? 'l' : 't']++; h.pf += x; h.pa += y;
  }
  return vs;
}

export const streakTo = (uid,date) => { const have = new Set(days.filter(d => d.uid === uid).map(d => d.date));
  const [y,m,n] = date.split('-').map(Number), d = new Date(y,m-1,n); let run = 0;
  while (have.has(ymd(d))) { run++; d.setDate(d.getDate()-1); } return run; };
export function dayBadges(uid, keep) { // badges that come from check-ins alone
  const mine = days.filter(d => d.uid === uid && weekOf(d.date) >= 0 && weekOf(d.date) < WEEKS && keep(d.date));
  const count = id => mine.filter(d => d.counts?.[id] === 1).length;
  return [mine.length && 'First step', mine.some(d => streakTo(uid,d.date) >= 7) && 'On fire',
    mine.some(d => points(d) === 5) && 'Perfect day', count('gym') >= 10 && 'Gym rat',
    count('cardio') >= 10 && 'Road runner', count('reading') >= 10 && 'Bookworm'].filter(Boolean);
}
