// Reminder settings: email on/off, and phone notifications for this device.
// Saved in notify/{your id}, which only you (and the reminder script) can read.
const $ = id => document.getElementById(id);
const help = text => $('pushhelp').firstElementChild.textContent = text;
const store = (key, value) => { try {
  if (value === undefined) return localStorage.getItem(key);
  value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value);
} catch {} return null; };

export async function setupReminders({app, db, F, user, v, vapid}) {
  const ref = F.doc(db, 'notify', user.uid);
  const save = data => F.setDoc(ref, {uid: user.uid, email: user.email || '', ...data}, {merge: true});
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  try {
    const old = (await F.getDoc(ref)).data();
    $('emailon').checked = old?.emailOn !== false;
    await save({});
  } catch { help('Reminders need the new Firestore rule.'); return; }

  $('emailon').onchange = async () => {
    try { await save({emailOn: $('emailon').checked}); } catch { help('Could not save. Check your connection.'); }
  };

  // Registers this phone with Firebase and stores its address
  async function register() {
    const M = await import(v + 'messaging.js');
    const worker = await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    const token = await M.getToken(M.getMessaging(app), {vapidKey: vapid, serviceWorkerRegistration: worker});
    const before = store('pushToken');
    if (before && before !== token) await save({tokens: F.arrayRemove(before)});
    await save({tokens: F.arrayUnion(token)});
    store('pushToken', token);
  }

  $('pushon').checked = supported && Notification.permission === 'granted' && !!store('pushToken');
  if (ios && !installed) help('On iPhone: open this page in Safari, tap Share, then Add to Home Screen. Open Tally from that icon and turn this on.');
  else if (!supported) help('This browser cannot show notifications.');
  else if (!vapid) help('Phone notifications are not set up yet.');
  $('pushon').disabled = (ios && !installed) || !supported || !vapid;
  if ($('pushon').checked && vapid) register().catch(() => {});

  $('pushon').onchange = async () => {
    const on = $('pushon').checked;
    $('pushon').disabled = true; help(on ? 'Turning on…' : 'Turning off…');
    try {
      if (on) {
        // must be the first thing after the tap, or iPhones ignore it
        if (await Notification.requestPermission() !== 'granted') throw new Error('blocked');
        await register();
        help('Notifications are on for this phone.');
      } else {
        const token = store('pushToken');
        if (token) await save({tokens: F.arrayRemove(token)});
        store('pushToken', null);
        help('Notifications are off for this phone.');
      }
    } catch (e) {
      $('pushon').checked = !on;
      help(e.message === 'blocked' ? 'Notifications are blocked. Allow them in your phone settings.' : 'Could not turn that on. Try again.');
    }
    $('pushon').disabled = false;
  };
}
