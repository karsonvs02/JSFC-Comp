// League settings. Change the season dates and scoring here.
export const config = {
  apiKey: "AIzaSyCQUh9f0uEu5RDmAX2Zyn5Eavter5Zuw5c",
  authDomain: "jsfc-3e710.firebaseapp.com",
  projectId: "jsfc-3e710",
  storageBucket: "jsfc-3e710.firebasestorage.app",
  messagingSenderId: "1029556071781",
  appId: "1:1029556071781:web:dff04ba5609872378b458c",
  measurementId: "G-H1LPNP6NXW"
};
export const start = new Date(2027, 0, 4); // first Monday of the season
export const WEEKS = 12, BONUS = [3,2,1];
export const ITEMS = [ // [id, label, points]
  ['gym','Gym (30+ min)',1],['cardio','Cardio (30+ min)',1],['quiet','Quiet time (30+ min)',1],
  ['reading','Reading (30+ min)',1],['hobby','Hobby (15+ min)',1],
  ['screen','Over 3 hours of screen time',-1],['drinks','More than 3 alcoholic drinks',-1]
];

export const DEADLINE = 15; // Sunday, 24-hour clock: 15 = 3 pm

// Phone notifications: paste the "Web Push certificate" key from
// Firebase console > Project settings > Cloud Messaging. It is safe to be public.
export const VAPID = 'BJzDCE0o-VwYAaR9Fhru87d_eB-1HdKOQZplMcQIysUgaukKUy9_Sxtyppf6hQsV35KKU7o2WLe9LdOeFlMMn54';
