const CACHE_PREFIX = 'framelab-shell-';
const CACHE_NAME = CACHE_PREFIX + 'v4';
const shell = new URL('./index.html', self.registration.scope).href;
const assets = [
  shell, './styles.css?v=4', './app.js?v=4', './visuals.js?v=4', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/cizen-logo.png',
].map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => {
    return cache.addAll(assets.map(url => new Request(url, { cache: 'reload' })));
  }));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names
    .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
    .map(name => caches.delete(name)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isAppPage = request.mode === 'navigate' && [shell, self.registration.scope].includes(
    url.origin + url.pathname,
  );
  if (!isAppPage && !assets.includes(request.url)) return;
  event.respondWith(caches.open(CACHE_NAME).then(async cache => {
    return await cache.match(isAppPage ? shell : request) || fetch(request);
  }));
});
