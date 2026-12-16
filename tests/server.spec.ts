import { spawnSync } from 'node:child_process'
import { test, expect } from '@playwright/test'

test('QR 안내는 기존 서버에서만 제공한다', async ({ request }) => {
  for (const path of ['/connect', '/connect/']) {
    const qr = await request.get('http://127.0.0.1:4193' + path)
    expect(qr.status()).toBe(200)
    expect(await qr.text()).toContain('기기 연결')
    expect((await request.get(path)).status()).toBe(404)
  }
  for (const path of ['/hero.webp', '/toast.svg', '/package.json', '/scripts/serve.mjs']) {
    expect((await request.get(path)).status()).toBe(404)
  }
  for (const path of ['/', '/sw.js']) {
    const response = await request.get(path)
    expect(response.status()).toBe(200)
    expect(response.headers()['cache-control']).toBe('no-store')
    expect(response.headers()['content-security-policy']).toContain("script-src 'self'")
    expect(response.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
  }
})

test('터널 주소 변경과 QR 서버의 터널 포트 사용을 거부한다', async ({}, info) => {
  test.skip(info.project.name !== 'Galaxy', '서버 설정 검사는 한 번 실행')
  for (const [args, HOST, PORT] of [
    [['--tunnel'], '0.0.0.0', '4174'],
    [['--tunnel'], '127.0.0.1', '4173'],
    [['--tunnel', '--open'], '127.0.0.1', '4174'],
    [['--tunel'], '127.0.0.1', '4173'],
    [[], '127.0.0.1', '4174'],
  ] as const) {
    const result = spawnSync(process.execPath, ['scripts/serve.mjs', ...args], {
      env: { ...process.env, HOST, PORT }, encoding: 'utf8', timeout: 5000,
    })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('127.0.0.1:4174')
  }
})
