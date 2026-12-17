import { spawn } from 'node:child_process'
import { readdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import QRCode from 'qrcode'

const args = process.argv.slice(2)
const preview = args.includes('--preview')
const tunnel = args.includes('--tunnel') || preview
const localPort = preview ? 4194 : 4174
const host = process.env.HOST ?? (tunnel ? '127.0.0.1' : '0.0.0.0')
const port = Number(process.env.PORT ?? (tunnel ? localPort : 4173))
if (args.length > 1 || args.some(arg => !['--open', '--tunnel', '--preview'].includes(arg))
  || (tunnel && (host !== '127.0.0.1' || port !== localPort))
  || (!tunnel && (!host.trim() || port === 4174))) {
  console.error('터널 모드는 --tunnel 단독으로 127.0.0.1:4174에서만 실행하세요. QR 모드에서는 4174를 사용할 수 없습니다.')
  process.exit(1)
}
const appPolicy = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
const appFiles = new Set([
  '/index.html', '/sw.js', '/manifest.webmanifest', '/sprout.svg', '/icon-192.png',
  '/icon-512.png', '/bread.webp', '/oven-mascot.webp', '/pastry.webp', '/pretendard-license.txt', '/oven-note-qr.png',
  '/lab/p.webp', '/lab/b.webp', '/lab/states.webp', '/lab/process.webp', '/lab/extra.webp',
])
const builtAsset = /^\/assets\/(?:index-[\w-]{8}\.(?:js|css)|PretendardVariable-[\w-]{8}\.woff2)$/
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const types = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon',
}))

// Serve a single build snapshot. Request paths are map keys only, never filesystem paths.
const files = new Map()
async function loadAssets(dir, prefix = '') {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    if (item.name.startsWith('.')) continue
    const path = join(dir, item.name)
    const key = prefix + '/' + item.name
    if (item.isDirectory() && (!tunnel || key === '/assets' || key === '/lab')) await loadAssets(path, key)
    if (tunnel && !appFiles.has(key) && !builtAsset.test(key)) continue
    const type = types.get(extname(item.name).toLowerCase())
    if (item.isFile() && type) {
      const data = await readFile(path)
      const gzip = type.startsWith('text/') && data.length > 1024 ? gzipSync(data) : null
      files.set(key, { type, data, gzip })
    }
  }
}

const loopback = address => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address)
const privateIPv4 = /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/
function phoneUrls(bindAddress) {
  const urls = new Set()
  for (const [name, entries] of Object.entries(networkInterfaces())) {
    if (/vEthernet|virtualbox|docker|vmware|tailscale|zerotier|^br-/i.test(name)) continue
    for (const { family, address, internal } of entries ?? []) {
      if (internal || family !== 'IPv4' || !privateIPv4.test(address)) continue
      if (['0.0.0.0', '::', address].includes(bindAddress)) urls.add(`http://${address}:${port}/`)
    }
  }
  return [...urls]
}

async function connectPage(bindAddress) {
  const urls = phoneUrls(bindAddress)
  const codes = await Promise.all(urls.map(async url => {
    const svg = await QRCode.toString(url, { type: 'svg', margin: 4, color: { dark: '#36231a' } })
    return `<figure><div role="img" aria-label="${url} 접속 QR 코드">${svg}</div>
      <figcaption><a href="${url}">${url}</a></figcaption></figure>`
  }))
  const help = loopback(bindAddress)
    ? '지금은 이 PC에서만 열 수 있어요. 모바일 기기에서도 사용하려면 HOST 설정을 해제하고 다시 실행해 주세요.'
    : '연결된 사설 네트워크를 찾지 못했어요. PC의 Wi-Fi 또는 유선 연결을 확인한 뒤 새로고침해 주세요.'
  return `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#fffdf8">
<link rel="icon" href="/sprout.svg">
<title>기기 연결 · 오븐노트</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#fcf8f1;color:#38231b;font:16px/1.65 "Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all}
main{max-width:720px;margin:auto;padding:clamp(24px,6vh,68px) 16px;text-align:center}
header{display:flex;align-items:center;justify-content:center;gap:8px;font-size:22px;font-weight:800;letter-spacing:-1px}
h1{font-size:clamp(24px,5vw,32px);letter-spacing:-1.3px;margin:22px 0 6px}
p{margin:0 auto;color:#594236}
section{display:flex;justify-content:center;flex-wrap:wrap;gap:16px;margin:26px 0}
figure{width:min(100%,288px);margin:0;padding:14px 18px 22px;background:white;border:1px solid #ede2d4;border-radius:24px;box-shadow:0 6px 20px #6734130d}
svg{display:block;width:100%;height:auto}
figcaption a{color:#863711;font:600 15px/1.5 monospace;overflow-wrap:anywhere;text-underline-offset:4px}
aside{color:#715c4e;font-size:14px}
.pc{display:inline-block;background:#ae4816;color:white;font-weight:bold;text-decoration:none;margin-top:22px;padding:13px 28px;border-radius:14px}
a:focus-visible{outline:3px solid #863711;outline-offset:5px}
.pc:hover{background:#863711}
</style></head><body><main>
<header><img src="/sprout.svg" alt="" width="44" height="44">오븐노트</header>
${urls.length ? `<h1>휴대폰과 태블릿에서 공부하기</h1>
<p>PC와 같은 공유기의 Wi-Fi에 연결하세요.<br>카메라로 QR 코드를 비추거나 브라우저에 주소를 입력하세요.</p>
<section aria-label="모바일 접속 주소">${codes.join('')}</section>
<aside>${urls.length > 1 ? '연결되지 않으면 다른 QR 코드로 시도해 보세요.<br>' : ''}
공부하는 동안 PC와 실행 창을 켜 두세요.<br>학습 기록은 사용한 기기의 브라우저에 저장돼요.</aside>`
    : `<h1>모바일 연결 안내</h1><p>${help}</p>`}
<a class="pc" href="/">이 PC에서 공부하기</a>
</main></body></html>`
}

const server = createServer(async (req, res) => {
  function send(status, data, type = 'text/plain; charset=utf-8', cache = 'no-store') {
    res.writeHead(status, {
      'Content-Type': type,
      'Content-Length': Buffer.byteLength(data),
      'Cache-Control': cache,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    })
    res.end(req.method === 'HEAD' ? undefined : data)
  }
  const local = req.socket.localAddress?.replace(/^::ffff:/, '') || ''
  const peer = req.socket.remoteAddress?.replace(/^::ffff:/, '') || ''
  if (![local, peer].every(ip => loopback(ip) || privateIPv4.test(ip))) {
    return send(403, '이 PC 또는 같은 사설 네트워크에서만 접속할 수 있습니다.')
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    return send(405, 'GET 또는 HEAD 요청만 사용할 수 있습니다.')
  }
  try {
    const path = decodeURIComponent(req.url.split('?')[0])
    if (!tunnel && (path === '/connect' || path === '/connect/')) {
      if (!loopback(req.socket.remoteAddress)) return send(403, '이 안내는 실행 중인 PC에서만 열 수 있습니다.')
      res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'")
      return send(200, await connectPage(server.address().address), types.get('.html'))
    }
    if (tunnel) res.setHeader('Content-Security-Policy', appPolicy)
    const file = files.get(path === '/' ? '/index.html' : path)
    if (!file) return send(404, '요청한 파일을 찾을 수 없습니다.')
    const fresh = file.type === types.get('.html') || path === '/sw.js'
    const hashed = /^\/assets\/[^/]+-[\w-]{8,}\.\w+$/.test(path)
    const cache = fresh ? 'no-store' : hashed ? 'max-age=31536000, immutable' : 'no-cache'
    if (file.gzip) {
      res.setHeader('Vary', 'Accept-Encoding')
      const encodings = (req.headers['accept-encoding'] ?? '').toLowerCase().split(',')
      if (encodings.some(token => token.trim() === 'gzip')) {
        res.setHeader('Content-Encoding', 'gzip')
        return send(200, file.gzip, file.type, cache)
      }
    }
    send(200, file.data, file.type, cache)
  } catch (error) {
    if (error instanceof URIError) return send(400, '요청 주소를 확인해 주세요.')
    send(500, '페이지를 열 수 없습니다. 잠시 후 다시 시도해 주세요.')
  }
})

function openBrowser(url) {
  const [command, ...args] = process.platform === 'win32'
    ? ['rundll32.exe', 'url.dll,FileProtocolHandler', url]
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', url]
  const child = spawn(command, args, { stdio: 'ignore', windowsHide: true, detached: true })
  child.on('error', () => console.warn('브라우저에 위 주소를 입력하세요.'))
  child.unref()
}

try {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT는 1~65535 사이 정수로 지정하세요.')
  await loadAssets(dist)
  if (!files.has('/index.html')) throw new Error('npm run build 명령으로 먼저 앱을 빌드하세요.')
  server.on('error', async error => {
    if (error.code === 'EADDRINUSE' && process.argv.includes('--open')) {
      const url = 'http://localhost:' + port + '/connect'
      try {
        const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(2500) })
        if (res.ok && (await res.text()).includes('<title>기기 연결 · 오븐노트</title>')) {
          openBrowser(url)
          return
        }
      } catch { /* Report the port conflict below. */ }
    }
    console.error(error.code === 'EADDRINUSE'
      ? `${port}번 포트가 사용 중입니다. 기존 실행 창을 확인하거나 다른 PORT로 실행하세요.`
      : `서버를 시작할 수 없습니다. HOST와 PORT 설정을 확인하세요. (${error.code})`)
    process.exitCode = 1
  })
  server.listen(port, host, () => {
    if (tunnel) {
      console.log(preview ? '오븐노트 미리보기 http://127.0.0.1:4194/' : '오븐노트 터널 연결 대상 http://127.0.0.1:4174/')
      return
    }
    const { address, family } = server.address()
    const local = loopback(address) || address === '::' || address === '0.0.0.0'
    const displayHost = local ? 'localhost' : family === 'IPv6' ? `[${address}]` : address
    const pc = `http://${displayHost}:${port}/${local ? 'connect' : ''}`
    console.log('오븐노트 PC 접속', pc)
    for (const url of phoneUrls(address)) console.log('모바일 접속', url)
    console.log('공부하는 동안 이 창을 열어 두세요. Ctrl+C로 종료할 수 있습니다.')
    if (process.argv.includes('--open')) openBrowser(pc)
  })
} catch (error) {
  console.error(error.code === 'ENOENT' ? 'npm run build 명령으로 먼저 앱을 빌드하세요.' : error.message)
  process.exitCode = 1
}
