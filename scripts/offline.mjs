import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

for (const size of [192,512]) {
  const length = Math.floor(size * .76)
  const logo = await sharp('public/sprout.svg', {density:1000}).resize(length, length).png().toBuffer()
  await sharp({create:{width:size,height:size,channels:3,background:'#ffeac9'}})
    .composite([{input:logo}]).png().toFile('dist/icon-' + size + '.png')
}
const hash = createHash('sha256')
const files = []
// Keep the original artwork in public without downloading it for offline study.
const excluded = new Set(['sw.js', 'hero.webp', 'toast.svg'])
for (const path of await readdir('dist', {recursive:true, withFileTypes:true})) {
  if (!path.isFile() || excluded.has(path.name)) continue
  const name = (path.parentPath + '/' + path.name).replaceAll('\\','/')
  files.push(name.slice(5))
  hash.update(name).update(await readFile(name))
}
const worker = `const prefix = 'oven-note:' + self.registration.scope + ':'
const cacheName = prefix + '__VERSION__'
const files = ${JSON.stringify(files)}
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
`
const version = hash.update(worker).digest('hex').slice(0,16)
await writeFile('dist/sw.js', worker.replace('__VERSION__', version))
console.log('Offline bundle', version, files.length, 'files')
