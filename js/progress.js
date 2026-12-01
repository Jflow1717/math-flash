// =====================================================================
//  progress.js - remembers the players and how each one is doing
// =====================================================================
//  Everything is saved inside this web browser, on this device (the
//  browser's "localStorage"). Nothing is sent anywhere.
//
//  This is the only file that reads or writes saved data. If progress
//  should one day follow her between the tablet and the laptop, this is
//  the file that would change.
//
//  What's saved for each player:
//    name, avatar   her name and picture
//    stars          stars earned in all
//    rounds         rounds finished
//    settings       what she picked on the "get ready" screens
//    facts          for each fact, like "mul:7:8" (7 × 8):
//                     right, wrong   times right / wrong on the first try
//                     streak         right this many times in a row
//                     last, missed   the day she last saw it / last missed it
//    days           for each day she practiced: cards, right, ms (time spent)
//    ops            the same totals for adding, subtracting, multiplying, dividing
// =====================================================================

import { DEFAULT_SETTINGS, OP_LIST, KNOWN_AFTER } from './facts.js';

const KEY = 'math-flash';
let data = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && saved.version === 1) return saved;
  } catch (error) {
    console.warn('Could not read saved progress', error);
  }
  return { version: 1, sound: true, current: null, order: [], players: {} };
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (error) {
    console.warn('Could not save progress', error);
  }
}

const copy = (thing) => JSON.parse(JSON.stringify(thing));

// ---------- Players ----------

export function players() {
  return data.order.map((id) => data.players[id]).filter(Boolean);
}

export function getPlayer(id) {
  return data.players[id] || null;
}

// The player who is signed on right now (or null)
export function current() {
  return data.players[data.current] || null;
}

export function signIn(id) {
  data.current = id;
  save();
}

export function signOut() {
  data.current = null;
  save();
}

export function addPlayer(name, avatar) {
  const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  data.players[id] = { id, name, avatar, created: today(), settings: copy(DEFAULT_SETTINGS), ...emptyProgress() };
  data.order.push(id);
  save();
  return id;
}

function emptyProgress() {
  return { stars: 0, rounds: 0, facts: {}, days: {}, ops: {} };
}

export function updatePlayer(id, changes) {
  Object.assign(data.players[id], changes);
  save();
}

// Wipes stars and progress, keeps the name, picture and settings
export function resetPlayer(id) {
  Object.assign(data.players[id], emptyProgress());
  save();
}

export function removePlayer(id) {
  delete data.players[id];
  data.order = data.order.filter((other) => other !== id);
  if (data.current === id) data.current = null;
  save();
}

// ---------- Her choices on the "get ready" screens ----------

export function settings() {
  const saved = current()?.settings || {};
  const result = copy(DEFAULT_SETTINGS);
  for (const op of OP_LIST) Object.assign(result[op], saved[op]);
  if (saved.length) result.length = saved.length;
  return result;
}

export function saveSettings(newSettings) {
  current().settings = copy(newSettings);
  save();
}

// ---------- Answers and stars ----------

// Saves her first answer to a card. Returns { nowKnown: true } when this
// answer is the one that made the fact "known" (right 3 times in a row).
export function recordAnswer(card, right, ms) {
  const player = current();
  const day = today();
  const time = Math.min(ms, 60000);   // don't count it if she walked away for a while

  for (const total of [player.days[day] ||= blankTotal(), player.ops[card.op] ||= blankTotal()]) {
    total.cards += 1;
    if (right) total.right += 1;
    total.ms += time;
  }

  let nowKnown = false;
  if (card.key) {
    const stat = (player.facts[card.key] ||= { right: 0, wrong: 0, streak: 0 });
    if (right) {
      stat.right += 1;
      stat.streak += 1;
      nowKnown = stat.streak === KNOWN_AFTER;
    } else {
      stat.wrong += 1;
      stat.streak = 0;
      stat.missed = day;
    }
    stat.last = day;
  }
  save();
  return { nowKnown };
}

function blankTotal() {
  return { cards: 0, right: 0, ms: 0 };
}

export function finishRound(stars) {
  const player = current();
  player.stars += stars;
  player.rounds += 1;
  save();
}

// ---------- Sound on or off (for this device) ----------

export function soundOn() {
  return data.sound !== false;
}

export function setSound(on) {
  data.sound = on;
  save();
}

// ---------- Days ----------

// Today's date like "2026-12-01", in local time
export function today() {
  return dateKey(new Date());
}

function dateKey(date) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function cardsToday(player) {
  return player.days[today()]?.cards || 0;
}

// The last few days, oldest first: { date, label: 'Mon', cards, right, ms }
export function lastDays(player, count = 7) {
  const list = [];
  for (let back = count - 1; back >= 0; back--) {
    const date = new Date();
    date.setDate(date.getDate() - back);
    const day = player.days[dateKey(date)] || blankTotal();
    list.push({ date: dateKey(date), label: date.toLocaleDateString(undefined, { weekday: 'short' }), ...day });
  }
  return list;
}

// How many days in a row she has practiced. If she hasn't practiced yet
// today, the streak still counts from yesterday.
export function dayStreak(player) {
  const date = new Date();
  if (!player.days[dateKey(date)]?.cards) date.setDate(date.getDate() - 1);
  let count = 0;
  while (player.days[dateKey(date)]?.cards) {
    count += 1;
    date.setDate(date.getDate() - 1);
  }
  return count;
}

export function lastPracticed(player) {
  const days = Object.keys(player.days).sort();
  return days[days.length - 1] || null;
}
