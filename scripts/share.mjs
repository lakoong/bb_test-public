import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { access } from 'node:fs/promises'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'

const ngrok = join(process.env.LOCALAPPDATA, 'Microsoft', 'WindowsApps', 'ngrok.exe')
const origin = 'http://127.0.0.1:4174'
let server, tunnel
function stop() {
  tunnel?.kill()
  server?.kill()
}
process.on('exit', stop)
process.on('SIGINT', () => process.exit(0))

async function share() {
  await access(ngrok)
  await access('dist/sw.js')
  if (!process.stdin.isTTY) throw new Error('터미널에서 share.cmd를 실행하세요.')
  let hidden = false
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!hidden) process.stdout.write(chunk)
      done()
    },
  })
  const prompt = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 })
  prompt.on('SIGINT', () => process.exit(0))
  let token, emails
  try {
    const line = await prompt.question('허용할 Google 이메일 1~3개를 쉼표로 구분해 입력하세요.\n> ')
    emails = line.split(',').map(value => value.trim().toLowerCase())
    if (emails.length > 3 || new Set(emails).size !== emails.length ||
        emails.some(email => !/^[a-z0-9._+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email))) {
      throw new Error('중복 없이 정확한 이메일 주소를 입력하세요.')
    }
    console.log('https://dashboard.ngrok.com/get-started/your-authtoken')
    console.log('ngrok Authtoken을 붙여넣고 Enter를 누르면 공유가 시작됩니다. 입력은 보이지 않습니다.')
    hidden = true
    token = (await prompt.question('')).trim()
    if (!token || /\s/.test(token)) throw new Error('Authtoken을 확인하세요.')
  } finally {
    prompt.close()
  }

  server = spawn(process.execPath, ['scripts/serve.mjs', '--tunnel'], {
    stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true,
  })
  // Only our own server can signal readiness. Never attach to an occupied port.
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.once('exit', () => {
      tunnel?.kill()
      reject(new Error('전용 서버를 시작하지 못했습니다. 4174 포트를 확인하세요.'))
    })
    server.stdout.once('data', resolve)
  })
  console.log('Forwarding의 https 주소를 확인하세요. 종료하려면 Ctrl+C를 누르세요.')
  tunnel = spawn(ngrok, [
    'http', origin, '--inspect=false', '--oauth=google',
    ...emails.map(email => '--oauth-allow-email=' + email),
  ], { stdio: 'inherit', env: { ...process.env, NGROK_AUTHTOKEN: token } })
  const [code] = await once(tunnel, 'exit')
  process.exitCode = code ?? 1
}

try {
  await share()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  stop()
}
