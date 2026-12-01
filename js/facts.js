// =====================================================================
//  facts.js - the math: which problems to ask, the right answers,
//  and the tips she sees when she misses one.
// =====================================================================
//  Nothing in this file draws on the screen, so it can be checked on
//  its own. To run the checks:   node tests/facts.test.mjs
//
//  Every flashcard is built from three things:
//
//    op    'add', 'sub', 'mul' or 'div'
//    x, y  two small numbers. What they mean depends on op:
//
//            add   x + y          answer: x + y
//            sub   (x + y) − x    answer: y
//            mul   x × y          answer: x × y
//            div   (x × y) ÷ x    answer: y
//
//  So every take-away card is the "other half" of an adding fact, and
//  every dividing card is the other half of a times fact. It also lets
//  the My Facts chart lay out all four kinds the same way: x picks the
//  row and y picks the column.
// =====================================================================

// The four kinds of cards
export const OPS = {
  add: { name: 'Adding', sign: '+' },
  sub: { name: 'Subtracting', sign: '−' },
  mul: { name: 'Multiplying', sign: '×' },
  div: { name: 'Dividing', sign: '÷' },
};
export const OP_LIST = ['add', 'sub', 'mul', 'div'];

// A fact counts as "known" once she gets it right this many times in a row
export const KNOWN_AFTER = 3;

// The rows and columns of the My Facts chart for each kind
export const CHART = {
  add: { rows: numbers(0, 10), cols: numbers(0, 10) },
  sub: { rows: numbers(0, 10), cols: numbers(0, 10) },
  mul: { rows: numbers(0, 12), cols: numbers(0, 12) },
  div: { rows: numbers(1, 12), cols: numbers(1, 12) },
};

// What a new player starts with. She can change these on the "get ready" screen.
export const DEFAULT_SETTINGS = {
  add: { level: '20' },     // '10' = up to 10, '20' = up to 20, 'big' = two-digit numbers
  sub: { level: '20' },
  mul: { tables: [2, 3, 4, 5, 6, 7, 8, 9, 10], upTo: 10 },  // which times tables, and up to × 10 or × 12
  div: { tables: [2, 3, 4, 5, 6, 7, 8, 9, 10], upTo: 10 },  // which numbers to divide by
  length: 10,               // how many cards in a round
};

// numbers(2, 5) gives [2, 3, 4, 5]
export function numbers(from, to) {
  const list = [];
  for (let n = from; n <= to; n++) list.push(n);
  return list;
}

// ---------------------------------------------------------------------
//  Cards
// ---------------------------------------------------------------------

// Makes one card. "key" is the name her progress is saved under, like
// "mul:7:8". Two-digit adding and subtracting cards aren't saved one by
// one (there are thousands), so they have no key.
export function makeCard(op, x, y, saved = true) {
  let question, answer;
  if (op === 'add') { question = `${x} + ${y}`; answer = x + y; }
  if (op === 'sub') { question = `${x + y} − ${x}`; answer = y; }
  if (op === 'mul') { question = `${x} × ${y}`; answer = x * y; }
  if (op === 'div') { question = `${x * y} ÷ ${x}`; answer = y; }
  return { op, x, y, question, answer, key: saved ? `${op}:${x}:${y}` : null };
}

// "mul:7:8" back into a card
export function cardFromKey(key) {
  const [op, x, y] = key.split(':');
  return makeCard(op, Number(x), Number(y));
}

// Is what she typed the right answer? (She can only type digits.)
export function isRight(card, typed) {
  return typed !== '' && Number(typed) === card.answer;
}

// Every card in the My Facts chart for one kind
export function chartCards(op) {
  return CHART[op].rows.flatMap((x) => CHART[op].cols.map((y) => makeCard(op, x, y)));
}

// All the cards that match her choices on the "get ready" screen.
// (Empty for "bigger numbers", which makes new problems every time instead.)
export function factSet(op, choice) {
  const cards = [];
  if (op === 'add' || op === 'sub') {
    if (choice.level === 'big') return cards;
    for (const x of numbers(0, 10)) {
      for (const y of numbers(0, 10)) {
        if (choice.level === '10' && x + y > 10) continue;   // "up to 10" / "from 10"
        cards.push(makeCard(op, x, y));
      }
    }
  }
  if (op === 'mul') {
    // The 7 times table means 7 × 0 ... 7 × 10, and also 0 × 7 ... 10 × 7
    const seen = new Set();
    for (const table of choice.tables) {
      for (const n of numbers(0, choice.upTo)) {
        for (const card of [makeCard('mul', table, n), makeCard('mul', n, table)]) {
          if (!seen.has(card.key)) { seen.add(card.key); cards.push(card); }
        }
      }
    }
  }
  if (op === 'div') {
    // Dividing by 7 means 7 ÷ 7, 14 ÷ 7, ... 70 ÷ 7
    for (const table of choice.tables) {
      if (table === 0) continue;   // you can't divide by 0
      for (const n of numbers(1, choice.upTo)) cards.push(makeCard('div', table, n));
    }
  }
  return cards;
}

// A made-up two-digit problem for "bigger numbers"
export function bigCard(op, rand = Math.random) {
  const pick = (low, high) => low + Math.floor(rand() * (high - low + 1));
  if (op === 'add') {
    let a, b;
    if (rand() < 0.5) { a = pick(11, 89); b = pick(3, 9); }        // like 47 + 8
    else { a = pick(11, 79); b = pick(11, 100 - a); }               // like 36 + 25 (answer up to 100)
    return { ...makeCard('add', a, b, false), big: true };
  }
  let top, takeAway;
  if (rand() < 0.5) { top = pick(12, 99); takeAway = pick(3, 9); }  // like 52 − 7
  else { top = pick(25, 99); takeAway = pick(11, top - 5); }        // like 83 − 26
  return { ...makeCard('sub', takeAway, top - takeAway, false), big: true };
}

// ---------------------------------------------------------------------
//  How well she knows a fact
// ---------------------------------------------------------------------
//  stat is what progress.js saved for the fact: { right, wrong, streak }
//    'new'       never tried
//    'tricky'    she missed it the last time she saw it
//    'learning'  right lately, but not KNOWN_AFTER times in a row yet
//    'known'     right KNOWN_AFTER times in a row
export function statusOf(stat) {
  if (!stat || stat.right + stat.wrong === 0) return 'new';
  if (stat.streak >= KNOWN_AFTER) return 'known';
  if (stat.streak === 0) return 'tricky';
  return 'learning';
}

export function countKnown(cards, stats) {
  return cards.filter((card) => statusOf(stats[card.key]) === 'known').length;
}

// The facts she missed last time, newest misses first. op is optional.
export function trickyKeys(stats, op = null) {
  return Object.keys(stats)
    .filter((key) => statusOf(stats[key]) === 'tricky' && (!op || key.startsWith(op + ':')))
    .sort((a, b) => (stats[b].missed || '').localeCompare(stats[a].missed || '') || stats[b].wrong - stats[a].wrong);
}

// ---------------------------------------------------------------------
//  Building a round of cards
// ---------------------------------------------------------------------

// How often each kind of fact is picked. Tricky facts come up most,
// known facts still show up now and then so they stay fresh (and so she
// gets some easy wins).
const WEIGHT = { new: 3, tricky: 6, learning: 4, known: 1 };

export function buildDeck(op, choice, stats, count, rand = Math.random) {
  if ((op === 'add' || op === 'sub') && choice.level === 'big') {
    return numbers(1, count).map(() => bigCard(op, rand));
  }
  const pool = factSet(op, choice);
  if (!pool.length) return [];
  const deck = [];
  let left = [];
  while (deck.length < count) {
    if (!left.length) left = pool.slice();   // used every card once: start over
    const weights = left.map((card) => WEIGHT[statusOf(stats[card.key])]);
    let spin = rand() * weights.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < left.length - 1 && spin >= weights[i]) { spin -= weights[i]; i++; }
    // Never the same card twice in a row
    const last = deck[deck.length - 1];
    if (last && left[i].key === last.key && left.length > 1) i = (i + 1) % left.length;
    deck.push({ ...left.splice(i, 1)[0] });   // a copy, so a card shown twice is two separate cards
  }
  return deck;
}

// Some of each kind, using her choices for each one
export function buildMixDeck(settings, stats, count, rand = Math.random) {
  const each = Math.ceil(count / OP_LIST.length);
  const all = OP_LIST.flatMap((op) => buildDeck(op, settings[op], stats, each, rand));
  return shuffle(all, rand).slice(0, count);
}

// Just the facts she missed last time (op is optional)
export function buildTrickyDeck(stats, count, op = null, rand = Math.random) {
  return shuffle(trickyKeys(stats, op).slice(0, count).map(cardFromKey), rand);
}

// A mixed-up copy of a list
export function shuffle(list, rand = Math.random) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ---------------------------------------------------------------------
//  Tips: shown on the back of the card when she misses one
// ---------------------------------------------------------------------
//  Each tip is a list of short lines. Every "a + b = c" written in a
//  tip is checked by tests/facts.test.mjs, so a typo here can't teach
//  her something wrong.

export function tipFor(card) {
  const { op, x, y } = card;
  if (op === 'add') return card.big ? bigAddTip(x, y) : addTip(x, y);
  if (op === 'sub') return card.big ? bigSubTip(x, y) : subTip(x, y);
  if (op === 'mul') return mulTip(x, y);
  return divTip(x, y);
}

const list = (nums) => nums.join(', ');
const skipCount = (step, times) => numbers(1, times).map((n) => n * step);

function addTip(x, y) {
  const sum = x + y;
  const big = Math.max(x, y);
  const small = Math.min(x, y);
  if (small === 0) return [`Adding 0 doesn't change a number: ${x} + ${y} = ${sum}.`];
  if (x === y) return [`Doubles! ${x} + ${y} = ${sum}.`];
  if (small === 1) return [`Plus 1 is just the next number after ${big}: ${sum}.`];
  if (big - small === 1) return [`Near doubles: ${small} + ${small} = ${small * 2}.`, `${x} + ${y} is one more: ${sum}.`];
  if (sum === 10) return [`Friends of 10: ${x} and ${y} always make 10.`];
  if (big === 10) return [`10 plus a number is easy: 10 + ${small} = ${sum}.`];
  if (big === 9) return [`Plus 9 trick: ${small} + 10 = ${small + 10}.`, `9 is one less than 10, so take 1 away: ${sum}.`];
  if (sum > 10) {
    const need = 10 - big;      // what gets the bigger number to 10
    const rest = small - need;  // what's left over after that
    return [`Make a 10: ${big} + ${need} = 10.`, `Then add the ${rest} left over: 10 + ${rest} = ${sum}.`];
  }
  return [`Start at ${big} and count up ${small}: ${list(numbers(big + 1, sum))}.`];
}

function bigAddTip(x, y) {
  const sum = x + y;
  if (y < 10) {
    const ones = x % 10;
    if (ones + y < 10) return [`Just add the ones: ${ones} + ${y} = ${ones + y}.`, `So ${x} + ${y} = ${sum}.`];
    const need = 10 - ones;
    if (need === y) return [`${x} + ${y} lands right on a ten: ${sum}.`];
    return [`Jump to the next ten: ${x} + ${need} = ${x + need}.`, `Then add the ${y - need} left over: ${x + need} + ${y - need} = ${sum}.`];
  }
  const tens = y - (y % 10);
  const ones = y % 10;
  const lines = [`Add the tens first: ${x} + ${tens} = ${x + tens}.`];
  if (ones) lines.push(`Then add the ones: ${x + tens} + ${ones} = ${sum}.`);
  return lines;
}

function subTip(x, y) {
  const top = x + y;   // the question is  top − x, and the answer is y
  const check = `Check: ${x} + ${y} = ${top}.`;
  if (x === 0) return [`Taking away 0 leaves the same number: ${top} − 0 = ${top}.`];
  if (y === 0) return [`A number take away itself leaves nothing: ${top} − ${x} = 0.`];
  if (x === 1) return [`Minus 1 is the number just before ${top}: ${y}.`, check];
  if (x === y) return [`Doubles! ${x} + ${x} = ${top}, so ${top} − ${x} = ${y}.`];
  if (y <= 3) return [`Count up from ${x} to ${top}: ${list(numbers(x + 1, top))}.`, `That's ${y} jumps, so the answer is ${y}.`];
  if (x === 10) return [`Take away the 10 and ${y} is left: ${top} − 10 = ${y}.`];
  if (x === 9) return [`Minus 9 trick: take away 10, then add 1 back.`, `${top} − 10 = ${top - 10}, and ${top - 10} + 1 = ${y}.`];
  if (top > 10 && x > top - 10) {
    const first = top - 10;     // takes the top number down to 10
    const rest = x - first;     // what's still left to take away
    return [`Take away ${first} to get to 10: ${top} − ${first} = 10.`, `Then take away ${rest} more: 10 − ${rest} = ${y}.`, check];
  }
  return [`Think adding: ${x} + what = ${top}?`, `${x} + ${y} = ${top}, so ${top} − ${x} = ${y}.`];
}

function bigSubTip(x, y) {
  const top = x + y;   // the question is  top − x, and the answer is y
  const check = `Check: ${y} + ${x} = ${top}.`;
  if (x < 10) {
    const ones = top % 10;
    if (ones >= x) return [`Just take away from the ones: ${ones} − ${x} = ${ones - x}.`, `So ${top} − ${x} = ${y}.`, check];
    if (ones === 0) return [`Take ${x} away from one of the tens: 10 − ${x} = ${10 - x}.`, `${top - 10} + ${10 - x} = ${y}.`, check];
    return [`Jump back to a ten: ${top} − ${ones} = ${top - ones}.`, `Then take away the ${x - ones} left: ${top - ones} − ${x - ones} = ${y}.`, check];
  }
  const tens = x - (x % 10);
  const ones = x % 10;
  const lines = [`Take away the tens first: ${top} − ${tens} = ${top - tens}.`];
  if (ones) lines.push(`Then take away the ones: ${top - tens} − ${ones} = ${y}.`);
  lines.push(check);
  return lines;
}

// For times facts, find the easier number to build from: the first one
// of these that's in the problem.
const EASIEST_FIRST = [0, 1, 10, 2, 5, 11, 9, 4, 3, 6, 8, 12, 7];

function mulTip(x, y) {
  const answer = x * y;
  const f = EASIEST_FIRST.find((n) => n === x || n === y);   // the easy number
  const g = f === x ? y : x;                                // the other number
  const lines = [];
  switch (f) {
    case 0: lines.push('Anything times 0 is 0. Zero groups of something is nothing!'); break;
    case 1: lines.push(`Anything times 1 is itself: 1 group of ${g} is ${g}.`); break;
    case 10: lines.push(`Times 10: put a 0 on the end of ${g}. That makes ${answer}.`); break;
    case 2: lines.push(`Times 2 is a double: ${g} + ${g} = ${answer}.`); break;
    case 5: lines.push(`Count by 5s, ${g} times: ${list(skipCount(5, g))}.`); break;
    case 11:
      if (g <= 9) lines.push(`Times 11 (up to 9): write the ${g} twice. That makes ${answer}.`);
      else lines.push(`10 × ${g} = ${10 * g}. Add one more ${g}: ${10 * g} + ${g} = ${answer}.`);
      break;
    case 9: lines.push(`10 × ${g} = ${10 * g}. Take away one ${g}: ${10 * g} − ${g} = ${answer}.`); break;
    case 4: lines.push(`Double, then double again: ${g} → ${2 * g} → ${answer}.`); break;
    case 3: lines.push(`Double ${g}, then add one more ${g}: ${2 * g} + ${g} = ${answer}.`); break;
    case 6: lines.push(`5 × ${g} = ${5 * g}. Add one more ${g}: ${5 * g} + ${g} = ${answer}.`); break;
    case 8: lines.push(`Double three times: ${g} → ${2 * g} → ${4 * g} → ${answer}.`); break;
    case 12: lines.push(`10 × ${g} = ${10 * g} and 2 × ${g} = ${2 * g}.`, `Put them together: ${10 * g} + ${2 * g} = ${answer}.`); break;
    case 7: lines.push(`5 × ${g} = ${5 * g} and 2 × ${g} = ${2 * g}.`, `Put them together: ${5 * g} + ${2 * g} = ${answer}.`); break;
  }
  if (answer === 56 && (x === 7 || x === 8)) lines.push('Remember it like counting: 5, 6, 7, 8 → 56 is 7 × 8.');
  return lines;
}

function divTip(x, y) {
  const top = x * y;   // the question is  top ÷ x, and the answer is y
  const think = `Think times: ${x} × ${y} = ${top}.`;
  if (x === 1) return [`Dividing by 1 leaves the number the same: ${top} ÷ 1 = ${top}.`];
  if (y === 1) return [`A number divided by itself is 1: ${top} ÷ ${x} = 1.`];
  if (x === 2) return [`Dividing by 2 means finding half. Half of ${top} is ${y}.`, think];
  if (x === 10) return [`Dividing by 10: take the 0 off the end of ${top}. That makes ${y}.`, think];
  return [`Count by ${x}s until you reach ${top}: ${list(skipCount(x, y))}.`, `That's ${y} jumps, so ${top} ÷ ${x} = ${y}.`];
}

// ---------------------------------------------------------------------
//  Pictures: dots drawn on the back of the card
// ---------------------------------------------------------------------
//    add    x dots and y dots in another color, 10 to a row
//    sub    x + y dots, with x of them crossed out
//    mul    x rows of y dots
//    div    the same rows, read the other way
//  Two-digit problems get no picture (too many dots to help).
export function pictureFor(card) {
  if (card.big) return null;
  const { op, x, y } = card;
  if (op === 'add' && x + y > 0) return { kind: 'add', first: x, second: y, caption: `${x} and ${y} more` };
  if (op === 'sub' && x + y > 0) return { kind: 'sub', keep: y, gone: x, caption: `${x + y} take away ${x}` };
  if ((op === 'mul' || op === 'div') && x > 0 && y > 0) {
    return {
      kind: 'rows', rows: x, cols: y,
      caption: op === 'mul' ? `${x} rows of ${y}` : `${x * y} dots in ${x} equal rows: ${y} in each row`,
    };
  }
  return null;
}
