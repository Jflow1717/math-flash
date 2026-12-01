// =====================================================================
//  main.js - starts Math Flash and draws the main screens
// =====================================================================
//  Screens in this file:
//    picker      "Who's practicing?"  (this is how she signs on)
//    playerForm  make a new player, or change a name or picture
//    home        pick adding, subtracting, multiplying or dividing
//    setup       "get ready": which numbers, how many cards
//
//  Screens in other files:
//    play.js      the flashcards and the "round finished" screen
//    my-facts.js  the colored chart of every fact
//    parent.js    the grown-ups screen (hold the ⚙️ for 1.5 seconds)
// =====================================================================

import * as progress from './progress.js';
import { OPS, OP_LIST, numbers, factSet, countKnown, buildDeck, buildMixDeck, buildTrickyDeck, trickyKeys } from './facts.js';
import { h, holdButton, leaveScreen } from './ui.js';
import { showPlay } from './play.js';
import { showMyFacts } from './my-facts.js';
import { showParent } from './parent.js';

const app = document.getElementById('app');

// Pictures a player can choose from
const AVATARS = ['🦄', '🐱', '🐶', '🦊', '🐼', '🐸', '🐙', '🦋', '🐢', '🦖', '🐬', '🦁', '🚀', '🌈', '⚽', '🎨'];

// ---------- Switching screens ----------
// go('home'), go('setup', 'mul') ... every screen change goes through here.
const screens = {
  picker: showPicker,
  playerForm: showPlayerForm,
  home: showHome,
  setup: showSetup,
  play: (round) => showPlay(app, { ...round, go }),
  facts: (op) => showMyFacts(app, { op, go, startRound }),
  parent: () => showParent(app, { go, installOffer: () => installOffer }),
};

function go(name, ...args) {
  leaveScreen();   // let the old screen tidy up first
  window.scrollTo(0, 0);
  screens[name](...args);
}

// Starts a round of cards. makeDeck() picks the cards; "Play again" calls it again.
function startRound(title, makeDeck) {
  go('play', { title, makeDeck });
}

// ---------- Who's practicing? ----------
function showPicker() {
  const list = progress.players();
  if (!list.length) return go('playerForm');

  app.replaceChildren(h('div', { class: 'screen picker' },
    h('div', { class: 'brand' }, h('span', { class: 'bolt' }, '⚡'), 'Math Flash'),
    h('h1', {}, "Who's practicing?"),
    h('div', { class: 'player-grid' },
      list.map((player) => h('button', {
        class: 'player-card',
        onClick: () => { progress.signIn(player.id); go('home'); },
      },
        h('span', { class: 'avatar' }, player.avatar),
        h('span', { class: 'player-name' }, player.name),
        h('span', { class: 'player-stars' }, `⭐ ${player.stars}`))),
      h('button', { class: 'player-card add', onClick: () => go('playerForm') },
        h('span', { class: 'avatar' }, '+'),
        h('span', { class: 'player-name' }, 'New player'))),
    h('footer', { class: 'corner' }, holdButton(() => go('parent'))),
  ));
}

// ---------- New player, or change a player ----------
// backTo: the screen to go back to when done (only used when changing a player)
function showPlayerForm(id = null, backTo = 'picker') {
  const editing = id ? progress.getPlayer(id) : null;
  const first = progress.players().length === 0;
  let avatar = editing ? editing.avatar : AVATARS[Math.floor(Math.random() * AVATARS.length)];

  const nameBox = h('input', {
    id: 'player-name', class: 'name-input', type: 'text', maxlength: 20,
    autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false',
    placeholder: 'Type your name', value: editing ? editing.name : '',
  });
  const error = h('p', { class: 'form-error', role: 'alert' });
  const pictures = h('div', { class: 'avatar-grid' });
  drawPictures();

  function drawPictures() {
    pictures.replaceChildren(...AVATARS.map((pic) => h('button', {
      type: 'button', class: 'avatar-choice', 'aria-label': `Picture ${pic}`, 'aria-pressed': String(pic === avatar),
      onClick: () => { avatar = pic; drawPictures(); },
    }, pic)));
  }

  function save(event) {
    event.preventDefault();
    const name = nameBox.value.trim();
    if (!name) {
      error.textContent = 'Type a name first.';
      nameBox.focus();
      return;
    }
    if (editing) {
      progress.updatePlayer(id, { name, avatar });
      go(backTo);
      return;
    }
    progress.signIn(progress.addPlayer(name, avatar));
    go('home');
  }

  app.replaceChildren(h('div', { class: 'screen player-form' },
    first ? h('div', { class: 'brand' }, h('span', { class: 'bolt' }, '⚡'), 'Math Flash') : null,
    h('form', { class: 'form-card', onSubmit: save },
      h('h1', {}, editing ? 'Change player' : first ? "Welcome! Let's make your player." : 'New player'),
      h('label', { class: 'field-label', for: 'player-name' }, 'Name'),
      nameBox,
      error,
      h('p', { class: 'field-label' }, 'Pick a picture'),
      pictures,
      h('div', { class: 'form-buttons' },
        first ? null : h('button', { type: 'button', class: 'btn light', onClick: () => go(editing ? backTo : 'picker') }, 'Cancel'),
        h('button', { type: 'submit', class: 'btn' }, editing ? 'Save' : "Let's go! ⚡")))));
}

// ---------- Home ----------
function showHome() {
  const player = progress.current();
  if (!player) return go('picker');
  const choices = progress.settings();
  const todayCards = progress.cardsToday(player);
  const streak = progress.dayStreak(player);
  const tricky = trickyKeys(player.facts);

  const soundButton = h('button', { class: 'btn round light', onClick: () => { progress.setSound(!progress.soundOn()); drawSound(); } });
  drawSound();
  function drawSound() {
    const on = progress.soundOn();
    soundButton.textContent = on ? '🔊' : '🔇';
    soundButton.setAttribute('aria-label', on ? 'Sound is on. Tap to turn it off.' : 'Sound is off. Tap to turn it on.');
  }

  app.replaceChildren(h('div', { class: 'screen home' },
    h('header', { class: 'topbar' },
      h('button', {
        class: 'who', 'aria-label': `${player.name} is signed on. Tap to switch player.`,
        onClick: () => { progress.signOut(); go('picker'); },
      }, h('span', { class: 'avatar' }, player.avatar), h('span', {}, player.name), h('span', { class: 'switch' }, 'Switch')),
      h('div', { class: 'spacer' }),
      streak ? h('span', { class: 'pill', title: 'Days in a row' }, `🔥 ${streak}`) : null,
      h('span', { class: 'pill', title: 'Stars' }, `⭐ ${player.stars}`),
      soundButton),
    h('div', { class: 'greeting' },
      h('h1', {}, `Hi, ${player.name}!`),
      h('p', {}, todayCards
        ? `You've done ${todayCards} card${todayCards === 1 ? '' : 's'} today. Keep it up!`
        : streak ? `You're on a ${streak}-day streak! What do you want to practice?` : 'What do you want to practice today?')),
    h('div', { class: 'op-grid' }, OP_LIST.map((op) => opCard(op, choices, player))),
    h('div', { class: 'extra-grid' },
      extraButton('🔀', 'Mix it up', 'All four kinds',
        () => startRound('Mix it up', () => buildMixDeck(progress.settings(), progress.current().facts, progress.settings().length))),
      extraButton('🎯', 'Tricky facts', tricky.length ? `${tricky.length} to practice` : 'None right now 🎉',
        () => startRound('Tricky facts', () => buildTrickyDeck(progress.current().facts, progress.settings().length)),
        !tricky.length),
      extraButton('📊', 'My facts', 'See what you know', () => go('facts', 'mul'))),
    h('footer', { class: 'corner' }, holdButton(() => go('parent'))),
  ));
}

// One of the four big colored buttons
function opCard(op, choices, player) {
  const big = (op === 'add' || op === 'sub') && choices[op].level === 'big';
  const set = big ? [] : factSet(op, choices[op]);
  const known = countKnown(set, player.facts);
  const percent = set.length ? Math.round((known / set.length) * 100) : 0;
  return h('button', { class: `op-card op-${op}`, onClick: () => go('setup', op) },
    h('span', { class: 'op-sign', 'aria-hidden': 'true' }, OPS[op].sign),
    h('span', { class: 'op-name' }, OPS[op].name),
    h('span', { class: 'op-bottom' },
      big ? null : h('span', { class: 'meter', 'aria-hidden': 'true' }, h('span', { style: `width:${percent}%` })),
      h('span', { class: 'op-note' }, big ? 'Two-digit numbers' : `You know ${known} of ${set.length}`)));
}

function extraButton(icon, title, note, onClick, disabled = false) {
  return h('button', { class: 'extra', onClick, disabled },
    h('span', { class: 'icon', 'aria-hidden': 'true' }, icon),
    h('span', {}, h('b', {}, title), h('span', { class: 'note' }, note)));
}

// ---------- Get ready ----------
const LEVELS = {
  add: [
    ['10', 'Up to 10', 'like 4 + 5'],
    ['20', 'Up to 20', 'like 8 + 7'],
    ['big', 'Bigger numbers', 'like 47 + 8 and 36 + 25'],
  ],
  sub: [
    ['10', 'From 10', 'like 9 − 4'],
    ['20', 'From 20', 'like 15 − 7'],
    ['big', 'Bigger numbers', 'like 52 − 7 and 83 − 26'],
  ],
};

function showSetup(op) {
  const player = progress.current();
  if (!player) return go('picker');
  const all = progress.settings();
  const mine = all[op];   // changed as she taps, saved when she presses Start
  const body = h('div');
  const info = h('p', { class: 'setup-info' });
  const start = h('button', { class: 'btn big start', onClick: begin }, 'Start ▶');

  app.replaceChildren(h('div', { class: `screen setup op-${op}` },
    h('header', { class: 'topbar' },
      h('button', { class: 'btn round light', 'aria-label': 'Back', onClick: () => go('home') }, '←'),
      h('span', { class: 'op-badge', 'aria-hidden': 'true' }, OPS[op].sign),
      h('h1', {}, OPS[op].name)),
    body,
    h('div', { class: 'start-row' }, info, start)));
  draw();

  function draw() {
    body.replaceChildren(op === 'add' || op === 'sub' ? levelPanel() : tablesPanel(), lengthPanel());
    const set = mine.level === 'big' ? null : factSet(op, mine);
    start.disabled = Boolean(set && set.length === 0);
    info.textContent = !set ? 'New problems every time!'
      : !set.length ? 'Pick at least one number first.'
      : `${set.length} facts here. You know ${countKnown(set, player.facts)} of them.`;
  }

  function levelPanel() {
    return h('section', { class: 'panel' },
      h('h2', {}, 'How big?'),
      h('div', { class: 'choices' }, LEVELS[op].map(([level, name, example]) => h('button', {
        class: 'choice', 'aria-pressed': String(mine.level === level),
        onClick: () => { mine.level = level; draw(); },
      }, h('b', {}, name), h('span', {}, example)))));
  }

  function tablesPanel() {
    const options = op === 'mul' ? numbers(0, 12) : numbers(1, 12);
    const toggle = (n) => {
      mine.tables = mine.tables.includes(n) ? mine.tables.filter((t) => t !== n) : [...mine.tables, n].sort((a, b) => a - b);
      draw();
    };
    return h('section', { class: 'panel' },
      h('h2', {}, op === 'mul' ? 'Which times tables?' : 'Divide by which numbers?'),
      h('div', { class: 'chips' },
        options.map((n) => h('button', { class: 'chip', 'aria-pressed': String(mine.tables.includes(n)), onClick: () => toggle(n) }, n))),
      h('div', { class: 'quick' },
        h('button', { class: 'link-button', onClick: () => { mine.tables = options.slice(); draw(); } }, 'Pick all'),
        h('button', { class: 'link-button', onClick: () => { mine.tables = []; draw(); } }, 'Clear')),
      h('h2', { class: 'second' }, 'How far?'),
      h('div', { class: 'chips' }, [10, 12].map((n) => h('button', {
        class: 'chip text', 'aria-pressed': String(mine.upTo === n),
        onClick: () => { mine.upTo = n; draw(); },
      }, op === 'mul' ? `Up to × ${n}` : `Answers up to ${n}`))));
  }

  function lengthPanel() {
    return h('section', { class: 'panel' },
      h('h2', {}, 'How many cards?'),
      h('div', { class: 'chips' }, [10, 20, 30].map((n) => h('button', {
        class: 'chip text', 'aria-pressed': String(all.length === n),
        onClick: () => { all.length = n; draw(); },
      }, `${n} cards`))));
  }

  function begin() {
    progress.saveSettings(all);
    startRound(OPS[op].name, () => buildDeck(op, progress.settings()[op], progress.current().facts, progress.settings().length));
  }
}

// ---------- Start the app ----------

// Chrome offers "install this app" with an event. Keep it for the grown-ups screen.
let installOffer = null;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installOffer = event;
});

// Lets the app open with no internet (see sw.js)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
// Asks the browser not to clear saved progress when the device runs low on space
navigator.storage?.persist?.().catch(() => {});

go(progress.current() ? 'home' : 'picker');
