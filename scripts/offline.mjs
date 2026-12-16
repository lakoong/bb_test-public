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
const version = hash.digest('hex').slice(0,16)
const worker = `const prefix = 'oven-note:' + self.registration.scope + ':'
const cacheName = prefix + '${version}'
const files = ${JSON.stringify(files)}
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
`
await writeFile('dist/sw.js', worker)
console.log('Offline bundle', version, files.length, 'files')
