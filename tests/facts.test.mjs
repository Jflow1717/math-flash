// =====================================================================
//  Checks the math in js/facts.js.   Run:  node tests/facts.test.mjs
// =====================================================================
//  - every card's answer is right (worked out again from the question)
//  - every tip's math is right ("8 + 2 = 10", doubling chains, counting)
//  - every tip mentions the answer
//  - typed answers are checked fairly
//  - rounds have the right cards, with no card twice in a row
// =====================================================================

import * as F from '../js/facts.js';

let passed = 0;
let failed = 0;
function check(ok, what) {
  if (ok) passed++;
  else { failed++; if (failed <= 40) console.log('  ✗ ' + what); }
}

// A repeatable "random" so the checks give the same result every time
function seeded(seed) {
  return () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
}

// Work out a question like "56 ÷ 7" from scratch
function solve(question) {
  const [a, sign, b] = question.split(' ');
  const A = Number(a);
  const B = Number(b);
  if (sign === '+') return A + B;
  if (sign === '−') return A - B;
  if (sign === '×') return A * B;
  if (sign === '÷') return A / B;
  throw new Error('unknown sign in ' + question);
}

// Check the math written inside a tip
function checkTip(card) {
  const label = `${card.question} (answer ${card.answer})`;
  const lines = F.tipFor(card);
  check(Array.isArray(lines) && lines.length > 0 && lines.every((l) => typeof l === 'string' && l.trim()), `${label}: has a tip`);
  const text = lines.join(' ');

  // "a + b = c", "a − b = c", "a × b = c", "a ÷ b = c"
  for (const m of text.matchAll(/(\d+) ([+−×÷]) (\d+) = (\d+)/g)) {
    check(solve(`${m[1]} ${m[2]} ${m[3]}`) === Number(m[4]), `${label}: tip says "${m[0]}"`);
  }
  // doubling chains: "7 → 14 → 28"
  for (const m of text.matchAll(/\d+(?: → \d+)+/g)) {
    if (m[0].startsWith('8 → 56')) continue;   // the "5, 6, 7, 8 → 56" rhyme
    const nums = m[0].split(' → ').map(Number);
    check(nums.every((n, i) => i === 0 || n === nums[i - 1] * 2), `${label}: doubling "${m[0]}"`);
    check(nums[nums.length - 1] === card.answer, `${label}: doubling ends on the answer`);
  }
  // counting by a number: "Count by 7s ...: 7, 14, 21"
  for (const m of text.matchAll(/Count by (\d+)s[^:]*: ([\d, ]+\d)/g)) {
    const step = Number(m[1]);
    const nums = m[2].split(', ').map(Number);
    check(nums.every((n, i) => n === step * (i + 1)), `${label}: counting by ${step}s "${m[2]}"`);
  }
  // counting up: "Start at 5 and count up 3: 6, 7, 8"
  for (const m of text.matchAll(/(?:Start at|Count up from) (\d+)[^:]*: ([\d, ]+\d)/g)) {
    const nums = m[2].split(', ').map(Number);
    check(nums.every((n, i) => n === Number(m[1]) + i + 1), `${label}: counting up "${m[0]}"`);
  }
  // the answer itself shows up somewhere in the tip
  check(new RegExp(`(^|[^\\d])${card.answer}([^\\d]|$)`).test(text), `${label}: tip mentions the answer`);
}

// ---------- Every fact in every chart ----------
console.log('Every fact in the charts');
for (const op of F.OP_LIST) {
  for (const card of F.chartCards(op)) {
    check(Number.isInteger(card.answer) && card.answer >= 0, `${card.question}: answer is a whole number`);
    check(solve(card.question) === card.answer, `${card.question}: answer ${card.answer}`);
    check(F.cardFromKey(card.key).question === card.question, `${card.key}: key round trip`);
    checkTip(card);
    const pic = F.pictureFor(card);
    if (pic && pic.kind === 'rows') check(pic.rows * pic.cols === (op === 'mul' ? card.answer : card.x * card.y), `${card.question}: picture size`);
    if (pic && pic.kind === 'add') check(pic.first + pic.second === card.answer, `${card.question}: picture dots`);
    if (pic && pic.kind === 'sub') check(pic.keep === card.answer, `${card.question}: picture dots`);
  }
}

// ---------- Two-digit problems ----------
console.log('Two-digit problems');
const rand = seeded(42);
for (let i = 0; i < 3000; i++) {
  for (const op of ['add', 'sub']) {
    const card = F.bigCard(op, rand);
    check(card.big && card.key === null, `${card.question}: marked as a two-digit card`);
    check(solve(card.question) === card.answer, `${card.question}: answer ${card.answer}`);
    if (op === 'add') check(card.answer >= 14 && card.answer <= 100, `${card.question}: answer is 100 or less`);
    if (op === 'sub') check(card.answer >= 3 && card.answer <= 96, `${card.question}: answer is at least 3`);
    check(Number(card.question.split(' ')[0]) >= 10, `${card.question}: starts with a two-digit number`);
    checkTip(card);
    check(F.pictureFor(card) === null, `${card.question}: no picture`);
  }
}

// ---------- Typed answers ----------
console.log('Checking typed answers');
const c78 = F.makeCard('mul', 7, 8);
check(F.isRight(c78, '56'), '56 is right for 7 × 8');
check(F.isRight(c78, '056'), '056 counts as 56');
check(!F.isRight(c78, '65'), '65 is wrong');
check(!F.isRight(c78, ''), 'nothing typed is not right');
check(F.isRight(F.makeCard('mul', 0, 9), '0'), '0 is right for 0 × 9');
check(F.isRight(F.makeCard('sub', 6, 0), '0'), '0 is right for 6 − 6');
check(F.makeCard('sub', 6, 0).question === '6 − 6', 'sub card 6, 0 is "6 − 6"');
check(F.makeCard('div', 7, 8).question === '56 ÷ 7', 'div card 7, 8 is "56 ÷ 7"');

// ---------- How well she knows a fact ----------
console.log('Fact status');
check(F.statusOf(undefined) === 'new', 'never tried is new');
check(F.statusOf({ right: 1, wrong: 0, streak: 1 }) === 'learning', 'right once is learning');
check(F.statusOf({ right: 3, wrong: 2, streak: 3 }) === 'known', 'right 3 in a row is known');
check(F.statusOf({ right: 5, wrong: 1, streak: 0 }) === 'tricky', 'missed last time is tricky');

// ---------- Sets of facts ----------
console.log('Choosing facts');
const sevens = F.factSet('mul', { tables: [7], upTo: 10 });
check(sevens.length === 21, `the 7 times table up to 10 has 21 cards (7 × 0-10 and 0-10 × 7), got ${sevens.length}`);
check(sevens.every((c) => c.x === 7 || c.y === 7), 'the 7 times table only has 7s');
check(F.factSet('mul', { tables: [], upTo: 10 }).length === 0, 'no tables picked: no cards');
const div7 = F.factSet('div', { tables: [7], upTo: 12 });
check(div7.length === 12 && div7.every((c) => c.x === 7 && c.answer >= 1 && c.answer <= 12), 'divide by 7, up to 12: 7 ÷ 7 ... 84 ÷ 7');
check(F.factSet('div', { tables: [0, 2], upTo: 10 }).every((c) => c.x !== 0), 'never divides by 0');
check(F.factSet('add', { level: '10' }).every((c) => c.answer <= 10), 'adding up to 10 stays at 10 or less');
check(F.factSet('add', { level: '20' }).length === 121, 'adding up to 20 has 121 facts');
check(F.factSet('sub', { level: '10' }).every((c) => c.x + c.y <= 10), 'subtracting from 10 starts at 10 or less');
check(F.factSet('sub', { level: 'big' }).length === 0, 'bigger numbers have no fixed set');
for (const op of F.OP_LIST) {
  const set = F.factSet(op, F.DEFAULT_SETTINGS[op]);
  check(set.every((c) => F.CHART[op].rows.includes(c.x) && F.CHART[op].cols.includes(c.y)), `${op}: every fact fits in the chart`);
}

// ---------- Building rounds ----------
console.log('Building rounds');
const r2 = seeded(7);
for (let i = 0; i < 300; i++) {
  const deck = F.buildDeck('mul', { tables: [7], upTo: 10 }, {}, 30, r2);
  check(deck.length === 30, 'a 30-card round has 30 cards');
  check(deck.every((c, j) => j === 0 || c.key !== deck[j - 1].key), 'no card twice in a row');
  const ten = F.buildDeck('mul', { tables: [6, 7], upTo: 10 }, {}, 10, r2);
  check(new Set(ten.map((c) => c.key)).size === 10, 'a short round has no repeats');
}
const tiny = F.buildDeck('mul', { tables: [0], upTo: 1 }, {}, 10, r2);   // only 0×0, 0×1, 1×0
check(tiny.length === 10 && tiny.every((c, j) => j === 0 || c.key !== tiny[j - 1].key), 'a very small set still never repeats back to back');
check(F.buildDeck('add', { level: 'big' }, {}, 20, r2).every((c) => c.big), 'bigger numbers round is all two-digit cards');

// Tricky facts come up more than known ones
const stats = {};
for (const c of F.factSet('mul', { tables: [3], upTo: 10 })) stats[c.key] = { right: 3, wrong: 0, streak: 3 };
stats['mul:3:7'] = { right: 1, wrong: 2, streak: 0, missed: '2026-12-01' };
let trickyCount = 0;
for (let i = 0; i < 400; i++) {
  trickyCount += F.buildDeck('mul', { tables: [3], upTo: 10 }, stats, 5, r2).filter((c) => c.key === 'mul:3:7').length;
}
check(trickyCount / 400 > 0.6, `a tricky fact shows up in most short rounds (${Math.round(trickyCount / 4)}%)`);

const mix = F.buildMixDeck(F.DEFAULT_SETTINGS, {}, 20, r2);
check(mix.length === 20 && new Set(mix.map((c) => c.op)).size === 4, 'mix it up has all four kinds');

stats['add:8:5'] = { right: 0, wrong: 1, streak: 0, missed: '2026-11-20' };
check(F.trickyKeys(stats).join() === 'mul:3:7,add:8:5', 'tricky facts list, newest miss first');
check(F.trickyKeys(stats, 'add').join() === 'add:8:5', 'tricky facts for one kind');
check(F.buildTrickyDeck(stats, 10).length === 2, 'tricky round has just the tricky facts');

// ---------- Result ----------
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
