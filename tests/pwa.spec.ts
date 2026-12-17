import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'

const button = (page:Page, name:string) => page.getByRole('button', {name, exact:true})
const home = 'https://lakoong.github.io/bb_test-public/'

test('기기별 수동 안내, 설치 요청과 완료 이벤트 구분', async ({page}) => {
  await page.goto('/')
  await expect(page.getByText('오프라인 사용 가능')).toBeVisible()
  await button(page,'오븐노트 설치하기').click()
  await button(page,'아이폰·아이패드').click()
  await expect(page.locator('dialog ol')).toContainText('Safari')
  await button(page,'갤럭시·안드로이드').click()
  await expect(page.locator('dialog ol')).toContainText('Chrome')
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt', {cancelable:true}), {
      prompt: async () => { document.body.dataset.prompted = 'true' },
      userChoice: Promise.resolve({outcome:'accepted'}),
    })
    window.dispatchEvent(event)
  })
  await button(page,'지금 설치하기').click()
  await expect(page.locator('body')).toHaveAttribute('data-prompted','true')
  await expect(button(page,'지금 설치하기')).toHaveCount(0)
  await expect(button(page,'설치 완료')).toHaveCount(0)
  await page.evaluate(() => { window.dispatchEvent(new Event('appinstalled')) })
  await button(page,'닫기').click()
  await expect(button(page,'설치 완료')).toBeVisible()
  await button(page,'설정').click()
  await expect(page.getByRole('link',{name:/오류 제보/})).toHaveAttribute('href','https://github.com/lakoong/bb_test-public/issues/new')
})

test('저장소 접근이 차단되어도 온라인 학습과 링크 복사 안내 제공', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator,'serviceWorker',{get(){throw new DOMException('blocked','SecurityError')}})
    Object.defineProperty(navigator,'clipboard',{value:undefined})
    Object.defineProperty(navigator,'share',{value:undefined})
  })
  await page.goto('/')
  await expect(page.getByText('오프라인 준비 안 됨')).toBeVisible()
  await button(page,'친구에게 공유').click()
  await button(page,'링크 복사').click()
  await expect(page.getByRole('dialog')).toContainText('길게 눌러 복사')
  await expect(page.getByText(home,{exact:true})).toBeVisible()
  await button(page,'닫기').click()
  await button(page,'문제 풀기').click()
  await expect(page.locator('.choice')).toHaveCount(4)
})

test('공유 링크와 QR은 공개 홈으로 연결하고 학습 결과는 PNG로 저장', async ({page,context}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator,'share',{value:async (payload:ShareData) => {
      document.body.dataset.shared = JSON.stringify(payload)
    }})
  })
  await page.goto('/?private=local#home')
  await expect(page.getByText('오프라인 사용 가능')).toBeVisible()
  await context.setOffline(true)
  await expect(page.getByText('오프라인 학습 중')).toBeVisible()
  await button(page,'친구에게 공유').click()
  await button(page,'공유하기').click()
  const shared = await page.locator('body').getAttribute('data-shared')
  expect(JSON.parse(shared!).url).toBe(home)
  expect(shared).not.toMatch(/private|127\.0\.0\.1/)
  const qr = page.waitForEvent('download')
  await page.getByRole('link',{name:'QR 코드 저장'}).click()
  expect(await readFile(await (await qr).path())).toEqual(await readFile('public/oven-note-qr.png'))
  await button(page,'닫기').click()
  await button(page,'제빵기능사').click()
  await page.locator('nav a[href="#written"]').click()
  await button(page,'5문제').click()
  await button(page,'5문제 풀기').click()
  for (let i=1;i<=5;i++) {
    await page.locator('.choice').first().click()
    await button(page,i===5 ? '결과 보기' : '다음 문제').click()
  }
  const score = await page.locator('.result h1').innerText()
  await button(page,'결과 이미지 공유').click()
  const card = page.getByRole('img',{name:/제빵기능사 문제 풀이/})
  await expect(card).toHaveAttribute('alt',new RegExp(' ' + score + ', 5문제 중'))
  await expect.poll(() => card.evaluate((img:HTMLImageElement) => img.naturalWidth)).toBe(1080)
  const download = page.waitForEvent('download')
  await page.getByRole('link',{name:'이미지 저장'}).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('oven-note-result.png')
  const bytes = await readFile(await file.path())
  expect(bytes.subarray(1,4).toString()).toBe('PNG')
  expect(bytes.readUInt32BE(16)).toBe(1080)
  expect(bytes.readUInt32BE(20)).toBe(1080)
})
