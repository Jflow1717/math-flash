// =====================================================================
//  ui.js - small helpers every screen uses
// =====================================================================

import { soundOn } from './progress.js';

// h() makes a piece of the page.
//   h('button', { class: 'btn', onClick: start }, 'Start')
// makes  <button class="btn">Start</button>  that runs start() when tapped.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (name.startsWith('on')) el.addEventListener(name.slice(2).toLowerCase(), value);
    else if (name === 'class') el.className = value;
    else if (name === 'style') el.style.cssText = value;
    else el.setAttribute(name, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : String(child));
  }
  return el;
}

// ---------- Leaving a screen ----------
// A screen can ask to be told when it's closed (to stop listening to the
// keyboard, stop timers...). main.js calls leaveScreen() before every change.
let whenLeaving = null;

export function onLeave(fn) {
  whenLeaving = fn;
}

export function leaveScreen() {
  const fn = whenLeaving;
  whenLeaving = null;
  if (fn) fn();
}

// ---------- The grown-ups button ----------
// Opens only if held down for 1.5 seconds, so little fingers don't open it by accident.
export function holdButton(onOpen) {
  const button = h('button', { class: 'parent-hold', 'aria-label': 'Grown-ups: press and hold', title: 'Grown-ups: press and hold' }, '⚙️');
  let timer = null;
  const cancel = () => {
    clearTimeout(timer);
    button.classList.remove('holding');
  };
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.classList.add('holding');
    timer = setTimeout(() => { cancel(); onOpen(); }, 1500);
  });
  for (const name of ['pointerup', 'pointerleave', 'pointercancel']) button.addEventListener(name, cancel);
  button.addEventListener('contextmenu', (event) => event.preventDefault());
  return button;
}

// ---------- Sounds ----------
// Little beeps made by the browser itself, so there are no sound files.
// Each note: [pitch, when it starts (seconds), how long it lasts]
const TUNES = {
  right: [[660, 0, 0.12], [990, 0.09, 0.2]],
  wrong: [[300, 0, 0.16], [225, 0.13, 0.24]],
  known: [[784, 0, 0.12], [1047, 0.1, 0.12], [1319, 0.2, 0.3]],
  done: [[523, 0, 0.16], [659, 0.13, 0.16], [784, 0.26, 0.16], [1047, 0.39, 0.4]],
};
let audio = null;

export function sound(name) {
  if (!soundOn()) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const start = audio.currentTime + 0.02;
    for (const [pitch, at, length] of TUNES[name]) {
      const note = audio.createOscillator();
      const volume = audio.createGain();
      note.type = name === 'wrong' ? 'triangle' : 'sine';
      note.frequency.value = pitch;
      volume.gain.setValueAtTime(0.0001, start + at);
      volume.gain.exponentialRampToValueAtTime(0.22, start + at + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + at + length);
      note.connect(volume).connect(audio.destination);
      note.start(start + at);
      note.stop(start + at + length + 0.05);
    }
  } catch {
    // No sound on this device. That's fine.
  }
}

// ---------- Confetti ----------
export function confetti(pieces = 80) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#facc15'];
  const layer = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < pieces; i++) {
    layer.append(h('i', {
      style: `left:${Math.random() * 100}%; background:${colors[i % colors.length]};` +
        `animation-delay:${(Math.random() * 0.7).toFixed(2)}s; animation-duration:${(2.2 + Math.random() * 1.6).toFixed(2)}s;` +
        `--drift:${Math.round(Math.random() * 160 - 80)}px; --spin:${Math.round(Math.random() * 900 - 450)}deg`,
    }));
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 5000);
}
