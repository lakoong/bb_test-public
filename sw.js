const prefix = 'oven-note:' + self.registration.scope + ':'
const cacheName = prefix + '68ec8538435727d3'
const files = ["bread.webp","icon-192.png","icon-512.png","index.html","manifest.webmanifest","oven-mascot.webp","pastry.webp","pretendard-license.txt","sprout.svg","lab/b.webp","lab/extra.webp","lab/p.webp","lab/process.webp","lab/states.webp","assets/index-0bjC56n0.js","assets/index-CyqlF66P.css","assets/PretendardVariable-CJuje-Rk.woff2"]
const scope = self.registration.scope
self.addEventListener('install', event => event.waitUntil(
  caches.open(cacheName).then(cache => cache.addAll(files.map(file => new Request(new URL(file, scope),{cache:'reload'}))))
))
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys()
  await Promise.all(names.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))
  await self.clients.claim()
})()))
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || !url.href.startsWith(scope)) return
  const relative = url.href.slice(scope.length).split('?')[0] || 'index.html'
  if (!files.includes(relative)) return
  event.respondWith(caches.open(cacheName).then(cache => cache.match(new URL(relative, scope))).then(hit => hit || fetch(event.request)))
})
