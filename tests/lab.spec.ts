import { test, expect } from '@playwright/test'
import { practical } from '../src/data/practical'
import { key } from '../src/storage'

test.beforeEach(async ({page})=>{
  page.on('pageerror', error=>{throw error})
  await page.goto('/#practice')
  await expect(page.locator('.task')).toHaveCount(20)
})

test('도감, 공정, 상태 비교와 퀴즈 오답 재시도',async ({page})=>{
  const button = (name:string)=>page.getByRole('button',{name,exact:true})
  await page.locator('a[href="#p17"]').click()
  await expect(page.locator('.brief')).toContainText('장미 모양')
  await page.getByText('깍지 조절 자세히 보기').click()
  await expect(page.locator('.stepHelp[open] p')).toContainText('힘을')
  await page.locator('.submission summary').click()
  await page.locator('.submission input').first().check()
  await expect(page.locator('.submission summary')).toContainText('1 /')
  await page.locator('nav a[href="#practice"]').click()
  await button('상태 비교').click()
  await expect(page.locator('.triplet')).toHaveCount(2)
  await expect(page.locator('.compare')).toContainText('머랭')
  await button('제빵기능사').click()
  await button('상태 비교').click()
  await expect(page.locator('.compare')).toContainText('1차 발효')
  await expect(page.locator('.compare')).not.toContainText('머랭')
  await expect.poll(()=>page.locator('.compare img').evaluateAll(imgs=>imgs.every(i=>(i as HTMLImageElement).naturalWidth>0))).toBe(true)
  await button('암기 퀴즈').click()
  for(let i=0;i<10;i++) {
    await expect(page.locator('.recall h2')).toContainText(new RegExp('^('+practical.slice(20).map(t=>t.name.split('(')[0]).join('|')+')'))
    await expect(page.locator('.recall .choice')).toHaveCount(4)
    await page.locator('.recall .choice').first().click()
    await expect(page.locator('.choice.correct')).toHaveCount(1)
    await button(i===9?'결과 보기':'다음 문제').click()
  }
  await expect(page.getByRole('heading',{name:/정답/})).toBeVisible()
  if(await button('틀린 문제 다시 풀기').isVisible()) {
    await button('틀린 문제 다시 풀기').click()
    await expect(page.locator('.choice')).toHaveCount(4)
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})

test('모의시험은 일반 체크와 타이머를 유지하고 결과만 메모에 추가한다',async ({page})=>{
  const mock = page.locator('.mock')
  const click = (name:string)=>mock.getByRole('button',{name,exact:true}).click()
  await page.getByRole('button',{name:'모의시험',exact:true}).click()
  const title = await mock.locator('h2').innerText()
  const task = practical.find(t=>t.name===title)!
  await mock.locator('summary').click()
  await mock.locator('.recipe input').first().check()
  await expect(mock).toContainText('초기 계량 1 /')
  await click('모의시험 시작')
  await click('계량 확인으로 일시정지')
  await click('계속하기')
  for (const [stage] of task.steps) await click(stage+' 완료')
  for (const input of await mock.locator('.submission input').all()) await input.check()
  await click('제출하고 결과 보기')
  await expect(mock).toContainText('자가점검 완료')
  await click('연습 메모에 결과 추가')
  await expect.poll(()=>page.evaluate(([k,id])=>JSON.parse(localStorage.getItem(k)!).p.work[id], [key,task.id]))
    .toMatchObject({note:expect.stringContaining('시간 내 제출'),checks:[],weighed:[],timer:{started:null,elapsed:0},times:0})
  await click('다시 뽑기')
  await expect(mock.locator('h2')).not.toHaveText(title)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
