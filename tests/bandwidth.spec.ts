import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { expect, test } from '@playwright/test'

const digest = (data:Buffer) => createHash('sha256').update(data).digest('base64')

test('첫 화면 파일은 한 번만 전송하고 업데이트에서는 변경된 파일만 교체한다', async ({page}, info) => {
  test.skip(info.project.name !== 'Galaxy', 'HTTP 캐시와 배포 전환은 Chromium에서 한 번 측정')
  // Count server hits, since intercepting requests in Playwright disables the HTTP cache.
  const root = '/bb_test-public/'
  const types: Record<string,string> = {
    '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2',
    '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.webmanifest':'application/manifest+json',
  }
  const files = new Map<string,Buffer>()
  for (const entry of readdirSync('dist',{recursive:true,withFileTypes:true})) {
    if (!entry.isFile()) continue
    const file = (entry.parentPath + '/' + entry.name).replaceAll('\\','/').slice('dist/'.length)
    files.set(file,readFileSync('dist/' + file))
  }
  const hits:string[] = []
  const server = createServer((req,res) => {
    const file = req.url?.slice(root.length) || 'index.html'
    const data = files.get(file)
    if (!req.url?.startsWith(root) || !data) return res.writeHead(404).end()
    hits.push(file)
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'text/plain',
      'Cache-Control': file === 'sw.js' ? 'no-store' : 'public, max-age=600',
    }).end(data)
  })
  await new Promise<void>(resolve => server.listen(0,'127.0.0.1',resolve))
  try {
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Missing test server port')
    await page.goto('http://127.0.0.1:' + address.port + root)
    await expect(page.getByText('오프라인 사용 가능')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const fonts = hits.filter(file => file.endsWith('.woff2'))
    expect(fonts).toHaveLength(1)
    expect(files.get(fonts[0])!.byteLength).toBeLessThan(300_000)
    const assets = hits.filter(file => file.startsWith('assets/') || file.endsWith('.webp'))
    expect(assets).toEqual([...new Set(assets)])

    // A new release at the same URL must defeat both stale HTTP and offline caches.
    const old = files.get('sprout.svg')!
    const fresh = Buffer.concat([old,Buffer.from('\n<!-- next -->')])
    const worker = files.get('sw.js')!.toString()
      .replace(digest(old),digest(fresh))
      .replace(/const cacheName = prefix \+ '[a-f0-9]+'/, "const cacheName = prefix + 'next'")
    files.set('sw.js',Buffer.from(worker))
    files.set('sprout.svg',fresh)
    hits.length = 0
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update() })
    const loaded = page.waitForEvent('load')
    await page.getByRole('button',{name:'업데이트',exact:true}).click()
    await loaded
    await expect(page.getByText('오프라인 사용 가능')).toBeVisible()
    await expect.poll(() => page.evaluate(async () => (await fetch('./sprout.svg')).text())).toBe(fresh.toString())
    expect(hits.filter(file => file !== 'sw.js')).toEqual(['sprout.svg'])
  } finally {
    server.closeAllConnections()
    server.close()
  }
})
