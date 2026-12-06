/*
 * Service Worker – speichert alle Dateien zwischen, damit die App offline startet.
 *
 * Strategie „Netz zuerst, sonst Zwischenspeicher“:
 * Mit Internet holt die App die aktuelle Version (und speichert sie neu ab).
 * Ohne Internet oder bei sehr langsamer Verbindung (> 3 Sekunden) startet sie
 * sofort aus dem Zwischenspeicher.
 *
 * Nach Änderungen an der Dateiliste CACHE_VERSION erhöhen (z. B. tasks-v2).
 */

const CACHE_VERSION = 'tasks-v1';
const NETWORK_TIMEOUT_MS = 3000;

const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icons/icon-180.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fetchWithTimeout(req, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(req).then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function fromCache(req) {
  const cache = await caches.open(CACHE_VERSION);
  let res = await cache.match(req, { ignoreSearch: true });
  if (!res && req.mode === 'navigate') {
    res = (await cache.match('./index.html')) || (await cache.match('./'));
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      try {
        const res = await fetchWithTimeout(req, NETWORK_TIMEOUT_MS);
        if (res.ok && res.type === 'basic' && !res.redirected) {
          const copy = res.clone();
          event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy)));
        }
        return res;
      } catch (err) {
        const cached = await fromCache(req);
        return (
          cached ||
          new Response('Offline – bitte die App einmal mit Internet öffnen.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        );
      }
    })()
  );
});
