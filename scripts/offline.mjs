import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

for (const size of [192,512]) {
  const length = Math.floor(size * .76)
  const logo = await sharp('public/sprout.svg', {density:1000}).resize(length, length).png().toBuffer()
  await sharp({create:{width:size,height:size,channels:3,background:'#ffeac9'}})
    .composite([{input:logo}]).png().toFile('dist/icon-' + size + '.png')
}
const digests = {}
// Keep the original artwork in public without downloading it for offline study.
const excluded = new Set(['sw.js', 'hero.webp', 'toast.svg'])
for (const path of await readdir('dist', {recursive:true, withFileTypes:true})) {
  if (!path.isFile() || excluded.has(path.name)) continue
  const name = (path.parentPath + '/' + path.name).replaceAll('\\','/')
  digests[name.slice(5)] = createHash('sha256').update(await readFile(name)).digest('base64')
}
const files = Object.keys(digests).sort()
const worker = `const prefix = 'oven-note:' + self.registration.scope + ':'
const cacheName = prefix + '__VERSION__'
const digests = ${JSON.stringify(digests, files, 2)}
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
`
const version = createHash('sha256').update(worker).digest('hex').slice(0,16)
await writeFile('dist/sw.js', worker.replace('__VERSION__', version))
console.log('Offline bundle', version, files.length, 'files')
