const cacheName = 'minbar-v5';
const files = [
  './','./index.html','./manifest.webmanifest','./style.css','./app.js',
  './session.js','./speech.js','./pace.js','./pauses.js','./microphone.js','./storage.js','./pair.js','./assets/scanner.js',
  './assets/dm-sans.woff2','./assets/newsreader.woff2','./assets/dawn.webp',
  './assets/lake.webp','./assets/mark.svg','./assets/icon-192.png',
  './assets/icon-512.png','./assets/apple.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(files.map(path => new Request(path, {cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(k => k.startsWith('minbar-v') && k !== cacheName)
    .map(k => caches.delete(k)))));
});
const urls = new Set(files.map(path => new URL(path, self.location.href).href));
self.addEventListener('fetch', event => {
  if (event.request.method === 'GET' && urls.has(event.request.url)) {
    event.respondWith(caches.open(cacheName).then(async cache =>
      (await cache.match(event.request)) || fetch(event.request)));
  }
});
