// =====================================================================
//  my-facts.js - the "My facts" chart
// =====================================================================
//  One colored square for every fact, so she can watch the chart turn
//  green as she learns them:
//    gray    not tried yet
//    red     tricky (missed it last time)
//    yellow  getting there
//    green   knows it (right 3 times in a row)
// =====================================================================

import * as progress from './progress.js';
import { OPS, OP_LIST, KNOWN_AFTER, chartCards, countKnown, statusOf, trickyKeys, buildTrickyDeck } from './facts.js';
import { h } from './ui.js';

const LABELS = { new: 'Not tried yet', tricky: 'Tricky', learning: 'Getting there', known: 'Know it!' };

export function showMyFacts(app, { op = 'mul', go, startRound }) {
  const player = progress.current();
  if (!player) return go('picker');
  let showing = op;

  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const body = h('div');
  app.replaceChildren(h('div', { class: 'screen my-facts' },
    h('header', { class: 'topbar' },
      h('button', { class: 'btn round light', 'aria-label': 'Back', onClick: () => go('home') }, '←'),
      h('h1', {}, '📊 My facts')),
    tabs,
    body));
  draw();

  function draw() {
    tabs.replaceChildren(...OP_LIST.map((kind) => h('button', {
      class: `tab op-${kind}`, role: 'tab', 'aria-selected': String(kind === showing),
      onClick: () => { showing = kind; draw(); },
    }, `${OPS[kind].sign} ${OPS[kind].name}`)));

    const cards = chartCards(showing);
    const known = countKnown(cards, player.facts);
    const tricky = trickyKeys(player.facts, showing);
    const info = h('p', { class: 'tile-info', 'aria-live': 'polite' }, 'Tap a square to see how you’re doing on it.');
    const columns = new Set(cards.map((card) => card.y)).size;

    body.replaceChildren(
      h('p', { class: 'facts-summary' },
        known ? `You know ${known} of ${cards.length} ${OPS[showing].name.toLowerCase()} facts!`
          : `${cards.length} ${OPS[showing].name.toLowerCase()} facts to learn. Let's start!`),
      h('div', { class: 'legend' }, Object.entries(LABELS).map(([status, label]) => h('span', { class: `key-${status}` }, label))),
      info,
      h('div', { class: 'grid-scroll' },
        h('div', { class: `fact-grid op-${showing}`, style: `--cols:${columns}` }, cards.map((card) => {
          const status = statusOf(player.facts[card.key]);
          return h('button', {
            class: `tile ${status}`, 'aria-label': `${card.question}: ${LABELS[status]}`,
            onClick: () => { info.textContent = describe(card, player.facts[card.key]); },
          }, card.question.replace(/ /g, ''));
        }))),
      tricky.length ? h('button', {
        class: 'btn orange',
        onClick: () => startRound('Tricky facts', () => buildTrickyDeck(progress.current().facts, progress.settings().length, showing)),
      }, `🎯 Practice my ${tricky.length} tricky one${tricky.length === 1 ? '' : 's'}`) : null);
  }
}

// What she sees when she taps a square
function describe(card, stat) {
  const status = statusOf(stat);
  if (status === 'new') return `${card.question}: you haven't tried this one yet.`;
  const fact = `${card.question} = ${card.answer}.`;
  if (status === 'known') return `${fact} ✅ You know this one! Right ${stat.streak} times in a row.`;
  if (status === 'tricky') return `${fact} 🔴 Tricky: you missed it last time. You'll get it!`;
  const more = KNOWN_AFTER - stat.streak;
  return `${fact} 🟡 Getting there! Get it right ${more} more time${more === 1 ? '' : 's'} in a row.`;
}
