// =====================================================================
//  play.js - the flashcards, and the "round finished" screen
// =====================================================================
//  How a card works:
//    1. She types her answer (number pad on screen, or the keyboard)
//       and presses ✓ (or Enter).
//    2. Right: a star, a happy sound, and the next card slides in.
//    3. Wrong the first time: "Not quite. Try again!"
//    4. Wrong again, or she presses "Show me": the card flips over to show
//       the answer, a tip, and a dot picture. She presses Next when ready.
//  A card she missed comes back a few cards later for another try.
//
//  Only her FIRST answer to a card counts for her progress chart.
// =====================================================================

import * as progress from './progress.js';
import { OPS, tipFor, pictureFor, isRight, shuffle } from './facts.js';
import { h, onLeave, sound, confetti } from './ui.js';

const PRAISE = ['Great!', 'Nice one!', 'You got it!', 'Awesome!', 'Yes!', 'Super!', 'Way to go!', 'Perfect!', 'Nailed it!'];
const MAX_DIGITS = 4;
const RETRY_AFTER = 3;   // a missed card comes back this many cards later

const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

export function showPlay(app, { title, makeDeck, go }) {
  const deck = makeDeck();
  if (!deck.length) return showNothingToDo(app, go);

  // The cards still to show, in order. A missed card is slipped back in
  // a few cards later, marked retry: true.
  const queue = deck.map((card) => ({ card, retry: false }));
  const total = deck.length;
  let pos = 0;          // which card in the queue is showing
  let finished = 0;     // how many of the round's cards are done (retries don't count)
  let stars = 0;
  let streak = 0;
  let bestStreak = 0;
  const results = [];   // { card, right }: her first try at each card
  const learned = [];   // cards that became "known" during this round

  // The card on screen right now
  let typed = '';
  let tries = 0;
  let shownAt = 0;
  let locked = false;   // true while the "right!" message shows
  let flipped = false;  // true when the answer side is showing
  let moving = false;   // true once we've started moving to the next card
  let clearOnType = false;
  let justLearned = false;   // true when this answer made the fact "known"
  let timer = null;
  let cardEl, front, back, answerBox, feedback, saidLine, nextButton;

  // ---------- Build the screen ----------
  const counter = h('span', { class: 'counter' });
  const fill = h('span', { class: 'progress-fill' });
  const starPill = h('span', { class: 'pill' });
  const cardWrap = h('div', { class: 'card-wrap' });
  const digitKeys = [...'1234567890'].map((d) => key(d, () => press(d)));
  const backKey = key('⌫', backspace, 'key-back', 'Delete');
  const checkKey = key('✓', check, 'key-check', 'Check my answer');
  const keypad = h('div', { class: 'keypad', role: 'group', 'aria-label': 'Number pad' },
    digitKeys.slice(0, 9), backKey, digitKeys[9], checkKey);
  const showMeButton = h('button', { class: 'show-me', onClick: showMe }, '🤔 Show me the answer');

  app.replaceChildren(h('div', { class: 'screen play' },
    h('header', { class: 'topbar' },
      h('button', { class: 'btn round light', 'aria-label': 'Stop and go home', onClick: quit }, '✕'),
      h('div', { class: 'progress', 'aria-hidden': 'true' }, fill),
      counter,
      starPill),
    h('div', { class: 'play-area' },
      cardWrap,
      h('div', { class: 'pad-column' }, keypad, showMeButton)),
  ));

  document.addEventListener('keydown', onKey);
  onLeave(() => {
    document.removeEventListener('keydown', onKey);
    clearTimeout(timer);
  });
  drawTop();
  showCard();

  function key(label, action, extraClass = '', name = null) {
    return h('button', {
      class: `key ${extraClass}`, 'aria-label': name || label, onClick: action,
      onPointerdown: (event) => event.preventDefault(),   // keep the keyboard focus where it is
    }, label);
  }

  // ---------- One card ----------
  function showCard() {
    const { card, retry } = queue[pos];
    typed = '';
    tries = 0;
    locked = false;
    flipped = false;
    moving = false;
    clearOnType = false;
    justLearned = false;

    answerBox = h('span', { class: 'answer-box empty' }, '?');
    feedback = h('div', { class: 'feedback', 'aria-live': 'polite' });
    front = h('div', { class: 'face front' },
      h('div', { class: 'card-tag' }, retry ? '🔁 Try this one again' : `${OPS[card.op].sign}  ${OPS[card.op].name}`),
      h('div', { class: 'question', 'aria-label': `${card.question} equals` }, card.question),
      h('div', { class: 'answer-line' }, h('span', { 'aria-hidden': 'true' }, '='), answerBox),
      feedback);

    // The back of the card is made now (hidden), so the card is the right
    // size before it flips.
    saidLine = h('p', { class: 'said' });
    nextButton = h('button', { class: 'btn next', onClick: next }, 'Next ➜');
    const picture = pictureFor(card);
    back = h('div', { class: 'face back', 'aria-hidden': 'true' },
      h('div', { class: 'card-tag' }, "Here's how it works"),
      h('div', { class: 'solved' }, card.question, ' = ', h('b', {}, card.answer)),
      saidLine,
      h('ul', { class: 'tips' }, tipFor(card).map((line) => h('li', {}, line))),
      picture ? drawPicture(picture) : null,
      nextButton);
    back.inert = true;

    cardEl = h('div', { class: `flashcard op-${card.op} enter` }, front, back);
    cardWrap.replaceChildren(cardEl);
    padOn(true);
    shownAt = performance.now();
  }

  function press(digit) {
    if (locked || flipped) return;
    if (clearOnType) { typed = ''; clearOnType = false; }
    if (typed.length >= MAX_DIGITS) return;
    typed = typed === '0' ? digit : typed + digit;
    feedback.textContent = '';
    feedback.className = 'feedback';
    drawTyped();
  }

  function backspace() {
    if (locked || flipped) return;
    if (clearOnType) { typed = ''; clearOnType = false; }
    typed = typed.slice(0, -1);
    drawTyped();
  }

  function drawTyped(wrong = false) {
    answerBox.textContent = typed || '?';
    answerBox.className = 'answer-box' + (typed ? '' : ' empty') + (wrong ? ' wrong' : '');
  }

  function check() {
    if (locked || flipped) return;
    if (!typed || clearOnType) {
      say('Type your answer first.', 'hint');
      return;
    }
    const item = queue[pos];
    const right = isRight(item.card, typed);
    tries += 1;
    if (tries === 1) firstTry(item, right);
    if (right) gotIt(item);
    else if (tries === 1) tryAgain();
    else flip(typed);
  }

  // Her first answer is the one saved to her progress
  function firstTry(item, right) {
    if (item.retry) return;   // a second look at a missed card doesn't change her chart
    const { nowKnown } = progress.recordAnswer(item.card, right, performance.now() - shownAt);
    if (nowKnown) {
      learned.push(item.card);
      justLearned = true;
    }
    results.push({ card: item.card, right });
    if (!right) {
      queue.splice(Math.min(pos + RETRY_AFTER, queue.length), 0, { card: item.card, retry: true });
    }
  }

  function gotIt(item) {
    stars += 1;
    const firstGo = tries === 1 && !item.retry;
    if (firstGo) {
      streak += 1;
      bestStreak = Math.max(bestStreak, streak);
    }
    let words = item.retry ? 'You remembered it! 🎉'
      : tries > 1 ? 'Yes! You got it on the second try.'
      : pickOne(PRAISE);
    if (justLearned) words = `✨ You know ${item.card.question} now!`;
    else if (firstGo && streak >= 3) words += `  🔥 ${streak} in a row!`;

    say(words, 'good');
    cardEl.classList.add('right');
    sound(justLearned ? 'known' : 'right');
    locked = true;
    padOn(false);
    drawTop();
    timer = setTimeout(next, justLearned ? 1500 : 950);
  }

  function tryAgain() {
    streak = 0;
    sound('wrong');
    say('Not quite. Try again!', 'oops');
    drawTyped(true);
    clearOnType = true;   // her wrong answer stays (crossed out) until she types again
    front.classList.remove('shake');
    void front.offsetWidth;   // restarts the shake animation
    front.classList.add('shake');
  }

  function showMe() {
    if (locked || flipped) return;
    const item = queue[pos];
    if (tries === 0) firstTry(item, false);   // "show me" before answering counts as a miss
    tries += 1;
    flip(null);
  }

  // Turn the card over to show the answer and a tip
  function flip(said) {
    flipped = true;
    streak = 0;
    saidLine.textContent = said ? `You said ${said}.` : '';
    cardEl.classList.add('flipped');
    front.setAttribute('aria-hidden', 'true');
    front.inert = true;
    back.removeAttribute('aria-hidden');
    back.inert = false;
    padOn(false);
    drawTop();
    timer = setTimeout(() => nextButton.focus({ preventScroll: true }), 400);
  }

  function next() {
    if (moving) return;
    moving = true;
    clearTimeout(timer);
    if (!queue[pos].retry) finished += 1;
    pos += 1;
    drawTop();
    if (pos >= queue.length) finish();
    else showCard();
  }

  function say(words, kind) {
    feedback.textContent = words;
    feedback.className = `feedback ${kind}`;
  }

  function padOn(on) {
    for (const button of [...digitKeys, backKey, checkKey, showMeButton]) button.disabled = !on;
    keypad.classList.toggle('off', !on);
  }

  function drawTop() {
    counter.textContent = `${finished} / ${total}`;
    fill.style.width = `${(finished / total) * 100}%`;
    starPill.textContent = `⭐ ${stars}`;
  }

  // Typing on a laptop keyboard
  function onKey(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (flipped) {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); next(); }
      return;
    }
    if (/^[0-9]$/.test(event.key)) { event.preventDefault(); press(event.key); }
    else if (event.key === 'Backspace') { event.preventDefault(); backspace(); }
    else if (event.key === 'Enter') { event.preventDefault(); check(); }
  }

  function quit() {
    if (results.length && !window.confirm('Stop this round? The cards you already did are saved.')) return;
    go('home');
  }

  function finish() {
    progress.finishRound(stars);
    sound('done');
    showResults(app, { title, makeDeck, go, total, results, stars, bestStreak, learned });
  }
}

// ---------- The dot picture on the back of a card ----------
function drawPicture(picture) {
  const dot = (kind) => h('i', { class: kind });
  let dots;
  if (picture.kind === 'rows') {
    // Times and dividing: rows of dots
    const small = Math.max(picture.rows, picture.cols) > 7;
    dots = h('div', { class: `dots rows${small ? ' small' : ''}`, style: `--cols:${picture.cols}` },
      Array.from({ length: picture.rows * picture.cols }, () => dot('one')));
  } else {
    // Adding and subtracting: up to 10 dots in a row, split 5 and 5 so tens are easy to see
    const kinds = picture.kind === 'add'
      ? [...Array(picture.first).fill('one'), ...Array(picture.second).fill('two')]
      : [...Array(picture.keep).fill('one'), ...Array(picture.gone).fill('gone')];
    const rows = [];
    for (let start = 0; start < kinds.length; start += 10) {
      const row = kinds.slice(start, start + 10);
      rows.push(h('div', { class: 'ten' },
        h('span', { class: 'five' }, row.slice(0, 5).map(dot)),
        row.length > 5 ? h('span', { class: 'five' }, row.slice(5).map(dot)) : null));
    }
    dots = h('div', { class: 'dots tens' }, rows);
  }
  dots.setAttribute('aria-hidden', 'true');
  return h('figure', { class: 'picture' }, dots, h('figcaption', {}, picture.caption));
}

// ---------- Round finished ----------
function showResults(app, { title, makeDeck, go, total, results, stars, bestStreak, learned }) {
  const right = results.filter((r) => r.right).length;
  const missed = results.filter((r) => !r.right).map((r) => r.card);
  const share = total ? right / total : 0;
  const [emoji, headline] = share === 1 ? ['🏆', 'Perfect round!']
    : share >= 0.8 ? ['🌟', 'Great job!']
    : share >= 0.5 ? ['👍', 'Nice work!']
    : ['💪', 'Good practice!'];

  const chip = (card, withAnswer) => h('span', { class: `fact-chip op-${card.op}` },
    withAnswer ? `${card.question} = ${card.answer}` : card.question);

  app.replaceChildren(h('div', { class: 'screen results' },
    h('div', { class: 'big-emoji', 'aria-hidden': 'true' }, emoji),
    h('h1', {}, headline),
    h('p', { class: 'score' }, `You got ${right} of ${total} right on the first try.`),
    h('div', { class: 'result-pills' },
      h('span', { class: 'pill' }, `⭐ +${stars} star${stars === 1 ? '' : 's'}`),
      bestStreak >= 2 ? h('span', { class: 'pill' }, `🔥 Best streak: ${bestStreak}`) : null),
    learned.length ? h('section', { class: 'result-group' },
      h('h2', {}, '✨ New facts you know now'),
      h('div', { class: 'fact-chips' }, learned.map((card) => chip(card, true)))) : null,
    missed.length ? h('section', { class: 'result-group' },
      h('h2', {}, 'Keep practicing these'),
      h('div', { class: 'fact-chips' }, missed.map((card) => chip(card, true)))) : null,
    h('div', { class: 'result-buttons' },
      h('button', { class: 'btn big', onClick: () => go('play', { title, makeDeck }) }, '▶ Play again'),
      missed.length ? h('button', {
        class: 'btn big orange',
        onClick: () => go('play', { title: 'Practice my misses', makeDeck: () => shuffle(missed) }),
      }, '🎯 Practice the ones I missed') : null,
      h('button', { class: 'btn big light', onClick: () => go('home') }, '🏠 Home')),
  ));
  confetti(share >= 0.8 ? 140 : 50);
}

// When a round has no cards (for example, no tricky facts left)
function showNothingToDo(app, go) {
  app.replaceChildren(h('div', { class: 'screen results' },
    h('div', { class: 'big-emoji', 'aria-hidden': 'true' }, '🎉'),
    h('h1', {}, 'Nothing to practice here right now!'),
    h('p', { class: 'score' }, 'Pick something else to practice.'),
    h('div', { class: 'result-buttons' },
      h('button', { class: 'btn big', onClick: () => go('home') }, '🏠 Home'))));
}
