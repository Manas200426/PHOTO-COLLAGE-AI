/*
 * Keeps the whole app on the device, so it opens and works without a connection.
 * The build fills in the file list. Only this app's own files are touched.
 */
const CACHE = 'collage-__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  // ignoreSearch: the detector loader is asked for with a different query each time.
  // ignoreVary: some hosts vary on the Origin header, which would hide the stored copy.
  const cached = () => caches.match(request, { ignoreSearch: true, ignoreVary: true });

  event.respondWith(
    request.mode === 'navigate'
      ? // Newest page when online, the stored one when not.
        fetch(request).catch(async () => (await cached()) ?? caches.match('/index.html'))
      : cached().then((found) => found ?? fetch(request)),
  );
});
