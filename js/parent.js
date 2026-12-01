// =====================================================================
//  parent.js - the grown-ups screen
// =====================================================================
//  Open it by holding the ⚙️ button (bottom right corner) for 1.5 seconds.
//  For each player it shows:
//    - cards practiced each day this week
//    - how they're doing on each kind (right on the first try, time per card)
//    - the facts they miss most
//  and buttons to change a player's name or picture, start over, or remove them.
// =====================================================================

import * as progress from './progress.js';
import { OPS, OP_LIST, chartCards, countKnown, statusOf, cardFromKey } from './facts.js';
import { h } from './ui.js';

export function showParent(app, { go, installOffer }) {
  const again = () => showParent(app, { go, installOffer });
  const list = progress.players();

  app.replaceChildren(h('div', { class: 'screen parent' },
    h('header', { class: 'topbar' },
      h('button', { class: 'btn round light', 'aria-label': 'Back to the app', onClick: () => go('home') }, '🏠'),
      h('h1', {}, 'Grown-ups')),
    list.length ? list.map((player) => playerPanel(player, go, again)) : h('section', { class: 'panel' }, h('p', {}, 'No players yet.')),
    installPanel(installOffer()),
  ));
}

function playerPanel(player, go, again) {
  const days = progress.lastDays(player, 7);
  const most = Math.max(1, ...days.map((d) => d.cards));
  const practiced = days.filter((d) => d.cards).length;
  const last = progress.lastPracticed(player);
  const streak = progress.dayStreak(player);

  // Facts missed the most that aren't known yet
  const missed = Object.entries(player.facts)
    .filter(([, stat]) => stat.wrong > 0 && statusOf(stat) !== 'known')
    .sort((a, b) => b[1].wrong - a[1].wrong || (b[1].missed || '').localeCompare(a[1].missed || ''))
    .slice(0, 16);

  return h('section', { class: 'panel' },
    h('h2', {}, h('span', { class: 'avatar' }, player.avatar), player.name),
    h('p', { class: 'muted' },
      `⭐ ${player.stars} stars · ${player.rounds} round${player.rounds === 1 ? '' : 's'} · `,
      `practiced ${practiced} of the last 7 days`,
      streak > 1 ? ` · 🔥 ${streak} days in a row` : '',
      last ? ` · last time ${niceDate(last)}` : ''),

    h('h3', {}, 'Cards each day'),
    h('div', { class: 'week' }, days.map((d) => h('div', { class: 'day' },
      h('span', {}, d.cards || ''),
      h('span', { class: 'bar', style: `height:${(d.cards / most) * 100}px` }),
      h('span', {}, d.label),
      h('span', { class: 'pct' }, d.cards ? `${Math.round((d.right / d.cards) * 100)}% right` : '')))),

    h('h3', {}, 'By kind'),
    h('div', { class: 'table-scroll' }, h('table', { class: 'stats' },
      h('thead', {}, h('tr', {},
        h('th', {}, ''), h('th', {}, 'Cards'), h('th', {}, 'Right first try'), h('th', {}, 'Time per card'), h('th', {}, 'Facts known'))),
      h('tbody', {}, OP_LIST.map((op) => {
        const total = player.ops[op] || { cards: 0, right: 0, ms: 0 };
        const cards = chartCards(op);
        return h('tr', {},
          h('th', {}, `${OPS[op].sign} ${OPS[op].name}`),
          h('td', {}, total.cards),
          h('td', {}, total.cards ? `${Math.round((total.right / total.cards) * 100)}%` : '—'),
          h('td', {}, total.cards ? `${(total.ms / total.cards / 1000).toFixed(1)} s` : '—'),
          h('td', {}, `${countKnown(cards, player.facts)} of ${cards.length}`));
      })))),
    h('p', { class: 'muted small' }, 'A fact counts as known once it\'s right on the first try 3 times in a row. Two-digit adding and subtracting count in the totals but not in "facts known".'),

    h('h3', {}, 'Missed the most'),
    missed.length
      ? h('div', { class: 'fact-chips left' }, missed.map(([key, stat]) => {
        const card = cardFromKey(key);
        return h('span', { class: `fact-chip op-${card.op}` }, `${card.question} = ${card.answer}`, h('small', {}, ` missed ${stat.wrong}×`));
      }))
      : h('p', {}, 'Nothing yet.'),

    h('div', { class: 'row-buttons' },
      h('button', { class: 'btn light', onClick: () => go('playerForm', player.id, 'parent') }, '✏️ Change name or picture'),
      h('button', {
        class: 'btn danger',
        onClick: () => {
          if (!window.confirm(`Erase all of ${player.name}'s stars and progress? This can't be undone.`)) return;
          progress.resetPlayer(player.id);
          again();
        },
      }, '↺ Start over'),
      h('button', {
        class: 'btn danger',
        onClick: () => {
          if (!window.confirm(`Remove ${player.name} and all of their progress from this device? This can't be undone.`)) return;
          progress.removePlayer(player.id);
          again();
        },
      }, '🗑 Remove player')));
}

function installPanel(offer) {
  return h('section', { class: 'panel' },
    h('h2', {}, 'Put Math Flash on the home screen'),
    offer ? h('button', { class: 'btn', onClick: () => offer.prompt() }, '📲 Install on this device') : null,
    h('ul', { class: 'help' },
      h('li', {}, h('b', {}, 'Android tablet (Chrome): '), 'tap ⋮ at the top right, then "Add to Home screen" or "Install app".'),
      h('li', {}, h('b', {}, 'iPad (Safari): '), 'tap the Share button, then "Add to Home Screen".'),
      h('li', {}, h('b', {}, 'Laptop (Chrome or Edge): '), 'click the install icon at the right end of the address bar, or just bookmark the page.')),
    h('p', { class: 'muted' }, 'Progress is saved on each device by itself. If a player practices on both the tablet and the laptop, each one keeps its own stars and chart.'),
    h('p', { class: 'muted' }, 'Signing on is just tapping your name (no password). Players can be added from the "Who\'s practicing?" screen.'));
}

function niceDate(dateKey) {
  return new Date(dateKey + 'T12:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
