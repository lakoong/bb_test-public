const prefix = 'oven-note:' + self.registration.scope + ':'
const cacheName = prefix + '611a9a29be02383f'
const digests = {
  "assets/OvenNoteSans-PJOWmjcz.woff2": "9XaGaJRp/j3QjdJwBMNfKOjwIGEGZLhcSzgUwoBfR84=",
  "assets/index-C0JkMZRn.js": "nV/ZCCd/ZO5lLVLZcGXKWRaiLZtKQleZ3wg19mgKgvY=",
  "assets/index-REzXhQKD.css": "HygsLbf+eBKVhAZQ2fQAdhAC4vc7M7zWSgHZ9j3rAeo=",
  "bread.webp": "ftyBmQwuNqvXbvD9A0aB3SG73mX+6mJdRLHppIoe4I4=",
  "icon-192.png": "lWILzE8LBCwyN6wE/ZqYMocmA/jpDP9ZBmHej0pXqMA=",
  "icon-512.png": "5+9ulQCUQI1smldbJ9OYeI6Qcf06DqoVK9kigTDcoE0=",
  "index.html": "OAU2cQPsogR5dqj9ZpNsPYCG38009seE2mIh+P804Yc=",
  "lab/b.webp": "Sjv3SSifX/u2q0srXLsaHq90d7Vrs+p99yQE4RhvdkI=",
  "lab/extra.webp": "ioU1oy1afOb4CLY3q5RMtd7W2OpocA7JcYqacQHi8cE=",
  "lab/p.webp": "X7MEgJM7zb8kADq4c7KA6p7P5c7osIH9GaI3TjMHn1E=",
  "lab/process.webp": "6agyvejfu7ByxSwpJyONzZwXm+5M7wYevQevC8dhRjU=",
  "lab/states.webp": "F68zb7GxIbijzmqjcORZa44hvXiVnru85L5a592Io4k=",
  "manifest.webmanifest": "kGMB9xk8fZ0hlxObPI4GtDWZyiAdb/+Bv/NvVXXVm0U=",
  "oven-mascot.webp": "yXdHrygjhoqvxwGDEE1IpvLu1Xz4TuXEpMlKW0X/AlY=",
  "oven-note-qr.png": "JIndvv+IIOXeXA2i+n29yHXmuRqISm6pzJ+KpVKGWGs=",
  "pastry.webp": "ISoTlW3EuVAhpTFU0McP8mMPppNr0V0mibKcMB0uCrY=",
  "pretendard-license.txt": "gunIpLIDJh8Q3boSlkItZJFP89S3vYoSiW0D8PCI1wo=",
  "sprout.svg": "F5yfAyEylwbCiezuMJtg+o+0fGyYEkWlz5L67YisOEM="
}
const files = Object.keys(digests)
const scope = self.registration.scope
const basePath = new URL(scope).pathname

async function matches(response, file) {
  if (!response || response.status !== 200 || response.redirected) return false
  const bytes = await response.clone().arrayBuffer()
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return btoa(String.fromCharCode(...new Uint8Array(hash))) === digests[file]
}

async function prepare(file, previous) {
  const url = new URL(file, scope).href
  // Unversioned URLs can change between builds. Reuse only verified bytes.
  for (const cache of previous) {
    const saved = await cache.match(url)
    if (await matches(saved, file)) return [url, saved]
  }
  // Reuse first-paint resources from the browser's HTTP cache, even if expired.
  let response = await fetch(url, {cache:'force-cache'})
  if (await matches(response, file)) return [url, response]
  response = await fetch(url, {cache:'reload'})
  if (!await matches(response, file)) throw new Error('Offline file mismatch: ' + file)
  return [url, response]
}

self.addEventListener('install', event => event.waitUntil((async () => {
  const names = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName)
  const previous = await Promise.all(names.map(key => caches.open(key)))
  const entries = await Promise.all(files.map(file => prepare(file, previous)))
  const cache = await caches.open(cacheName)
  await Promise.all(entries.map(([url, response]) => cache.put(url, response)))
})()))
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
