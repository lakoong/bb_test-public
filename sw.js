const prefix = 'oven-note:' + self.registration.scope + ':'
const cacheName = prefix + '2c7d1a4e3f63efb5'
const files = ["bread.webp","icon-192.png","icon-512.png","index.html","manifest.webmanifest","oven-mascot.webp","oven-note-qr.png","pastry.webp","pretendard-license.txt","sprout.svg","lab/b.webp","lab/extra.webp","lab/p.webp","lab/process.webp","lab/states.webp","assets/index-Do4CVGl5.css","assets/index-TtXm2Mo1.js","assets/PretendardVariable-CJuje-Rk.woff2"]
const scope = self.registration.scope
const basePath = new URL(scope).pathname
self.addEventListener('install', event => event.waitUntil(
  caches.open(cacheName).then(cache => cache.addAll(files.map(file => new Request(new URL(file, scope),{cache:'reload'}))))
))
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys()
  await Promise.all(names.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))
  await self.clients.claim()
})()))
self.addEventListener('message', event => {
  if (event.data === 'APPLY_UPDATE') event.waitUntil(self.skipWaiting())
  if (event.data !== 'CHECK_OFFLINE' || !event.ports[0]) return
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    const urls = new Set((await cache.keys()).map(request => request.url))
    return files.every(file => urls.has(new URL(file, scope).href))
  })().then(ready => event.ports[0].postMessage(ready), () => event.ports[0].postMessage(false)))
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || !url.href.startsWith(scope)) return
  // A quiz fragment is part of the app route, never the name of a cached file.
  const relative = url.pathname.slice(basePath.length) || 'index.html'
  if (!files.includes(relative)) return
  event.respondWith(caches.open(cacheName).then(cache => cache.match(new URL(relative, scope)))
    .catch(() => undefined).then(hit => hit || fetch(event.request)))
})
