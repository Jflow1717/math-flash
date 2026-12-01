// sw.js - the "service worker". It lets Math Flash open with no internet.
//
// How it works: every time the app asks for a file, we try the internet first
// (so you always get the newest version) and save a copy. If there is no
// internet, we hand back the saved copy instead.
//
// If you add a new file to the app, add it to APP_FILES below.

const CACHE = 'math-flash';

// Saved the very first time the app opens, so it works offline right away
const APP_FILES = [
  './',
  'index.html',
  'manifest.json',
  'css/style.css',
  'js/main.js',
  'js/facts.js',
  'js/progress.js',
  'js/ui.js',
  'js/play.js',
  'js/my-facts.js',
  'js/parent.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/favicon-32.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  // For the app's own files, always ask "has this changed?" so updates show up right away
  const ownFile = new URL(request.url).origin === self.location.origin;
  const download = ownFile ? fetch(request.url, { cache: 'no-cache' }) : fetch(request);

  event.respondWith(
    download
      .then((response) => {
        // Save good answers (and the font from Google) for offline use
        if (response.ok || response.type === 'opaque') {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request, { ignoreSearch: true }).then((saved) => saved || Response.error())
      )
  );
});
