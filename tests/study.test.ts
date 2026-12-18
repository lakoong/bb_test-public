import { createHash } from 'node:crypto'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { StepDetail } from '../src/Lab'
import { cards, checkpoints, plan, recall } from '../src/data/lab'
import { examRules, laterIngredients } from '../src/data/guidance'
import { emptyDay, readBackup } from '../src/storage'
import { describe, expect, it } from 'vitest'
import { formulas } from '../src/data/formulas'
import { practical } from '../src/data/practical'
import {
  answer, bank, byId, clock, dateKey, elapsed, emptyLog, expiry, initial,
  makeQuiz, questionAt, rate, saveTask, schema, selectDaily, selectMock, streak, submit, taken,
  tasks, totals, tracks, weekOf, wrong,
} from '../src/study'
import type { Data, Session, Study } from '../src/study'
import type { Track } from '../src/types'

const start = new Date(2026, 11, 31, 22, 30).getTime()
const midnight = new Date(2027, 0, 1).getTime()
const hour = 3_600_000

it('채점 기록과 다른 선택지나 모순된 실기 완료 기록은 복원하지 않는다', () => {
  const data = initial()
  data.p = practice(data.p, 'p1', 1)
  data.p.session!.rows[0].pick = 2
  expect(schema.safeParse(data).success).toBe(false)
  data.p.session!.rows[0].pick = 1
  const task = { ...emptyLog(), checks: tasks.p01.steps.map((_,i) => i), finished:true }
  data.p.work.p01 = task
  expect(schema.safeParse(data).success).toBe(false)
  task.times = 1
  data.p.days[dateKey(start)].practical = 1
  data.p.days[dateKey(start)].completed.p01 = 1
  expect(schema.safeParse(data).success).toBe(true)
  task.timer.started = start
  expect(schema.safeParse(data).success).toBe(false)
})

function practice(study: Study, id: string, pick: number, at = start) {
  const session = makeQuiz('practice', [id], at)
  return submit(answer({ ...study, session }, 0, pick, at), at)
}

function mock(track: Track = 'p'): Study & { session: Session } {
  const ids = bank[track].slice(0, 60).map(q => q.id)
  return { ...initial()[track], session: makeQuiz('mock', ids, start) }
}

describe('종목별 학습 자료', () => {
  it.each(tracks)('%s 문항마다 고유한 ID와 질문, 서로 다른 보기 네 개와 해설이 있다', track => {
    const pool = bank[track]
    expect(pool).toHaveLength(180)
    const prompts = Object.values(byId).map(q => q.prompt.replace(/\s+/g, ''))
    expect(new Set(prompts).size).toBe(560)
    expect(pool.map(q => q.id)).toEqual(Array.from({length:180}, (_,i) => track + (281+i)))
    expect(new Set(pool.map(q => q.id)).size).toBe(pool.length)
    for (const q of pool) {
      expect(q.id).toMatch(new RegExp('^' + track + '[1-9][0-9]*$'))
      expect(q.origin).toEqual({kind:'practice',year:null,round:null})
      expect(q.reviewed).toBe('2026-12-18')
      expect(q.version).toBe(1)
      expect(q.reference[0].trim()).toBeTruthy()
      const source = new URL(q.reference[1])
      expect(source.protocol).toBe('https:')
      expect(['opentextbc.ca', 'www.mdpi.com', 'fermentology.pubpub.org', 'www.law.go.kr'], q.id).toContain(source.hostname)
      expect(byId[q.id]).toEqual(q)
      expect(q.answers).toHaveLength(4)
      expect(new Set(q.answers.map(a => a.trim())).size, q.id).toBe(4)
      for (const value of [q.category, q.prompt, ...q.answers, q.why]) {
        expect(value.trim().length, q.id).toBeGreaterThan(0)
      }
    }
  })

  it('배합 계산 48문항의 정답을 기준량과 단위에 맞춰 다시 계산한다', () => {
    // IDs 437–460. Compute from the quantities in the prompts, independently of the explanations.
    const p = [
      144 / 32 * (56 - 32), Math.ceil(210*8/500)*500 - 210*8, (2340-18*55)/15,
      1700*70/340, 750*92/100, 15*48*100/80,
      (960-72)*100/960, 1600-375-450, Math.floor(Math.min(350/96,180/60)),
      640*3/8, 480*75/1000, (80-6)%8,
      (1125/5-45)*8, (3*750-1875)/1000, 36*85*100/90,
      4.5/2, 640*105/160, 32*42/28-42,
      (18+12)*100/(450+18+12), 7*(100+60+35+1), 1980*(3-1)/6,
      120*5+340, (400-25)*90/225, (2000-250-70)*100/2000,
    ]
    const b = [
      1350*68/100-840, 84*35*100/(100+65+2+1), 1600*65/100,
      (1600+400)*18/1000, (240+420)*100/(300+700), 1120/28*45+100,
      960/12-69, 560*(8-5)/8, (12500-3750-4250)/1000,
      378*100/(12+9), 900*(19-14)/100, (3600-72)*100/3600,
      (4200-75*24)/50, Math.ceil(145/(9*4)), 325*100/25,
      18-6.5, 425*100/85, Math.ceil(100/(54/2))/2,
      3*100/(3+5), (60-(4+3-1))*100/60, 450*16/(10+16+10),
      1500*(60+18-12)/100, (4*13+2)*54/18, (5000-100)*88/100,
    ]
    const units = {
      p: 'g g g g g g % mL 번 g g 개 g kg g - g 개 % g g g 개 %',
      b: 'g g g g % g g g kg g g % 개 번 g g g 배합 % % g g g g',
    }
    for (const track of tracks) {
      const answers = track === 'p' ? p : b
      const suffix = units[track].split(' ')
      expect(answers).toHaveLength(24)
      answers.forEach((value, i) => {
        const id = track + (437+i)
        const correct = value.toLocaleString('en-US') + (suffix[i] === '-' ? '' : suffix[i])
        expect(byId[id].answers[0], id).toBe(correct)
      })
    }
  })

  it.each(tracks)('%s 이전 180문항 기록은 보존하고 해당 번호로 다시 출제하지 않는다', track => {
    const data = initial()
    const ids = Array.from({length:180}, (_,i) => track+(101+i))
    const s = data[track]
    s.bookmarks = ids
    s.session = { type:'mock', started:start, index:0, done:false,
      rows:ids.slice(0,60).map(id => ({id, order:[2,1,3,0], pick:1, rev:1, attempt:0})) }
    expect(readBackup(JSON.parse(JSON.stringify(data)))).toEqual(data)
    expect(answer(s, 0, 0, start)).toBe(s)
    expect(submit(s, start+hour)).toBe(s)
    expect(() => makeQuiz('review', ids)).toThrow()
    for (const id of ids) {
      expect(byId[id]).toBeUndefined()
      expect(() => questionAt(id,1)).toThrow()
    }
    const invalid = structuredClone(data)
    invalid[track].session!.rows[0].rev = 2
    expect(() => readBackup(invalid)).toThrow()
  })

  it('두 종목의 실기 과제마다 시간, 단계, 주의점과 배합표가 연결된다', () => {
    const ids = tracks.flatMap(t => Array.from({ length: 20 }, (_, i) => t + String(i + 1).padStart(2, '0')))
    expect(practical.map(task => task.id).sort()).toEqual([...ids].sort())
    expect(Object.keys(formulas).sort()).toEqual([...ids].sort())
    for (const task of practical) {
      const { id, minutes, measuringMinutes, steps, tips } = task
      expect(tasks[id]).toEqual(task)
      expect(measuringMinutes, id).toBeGreaterThan(0)
      expect(minutes, id).toBeGreaterThan(measuringMinutes)
      expect(steps.length, id).toBeGreaterThan(1)
      expect(tips.length, id).toBeGreaterThan(0)
      const fields = [task.name, task.method, ...steps.flat(), ...tips]
      expect(fields.every(field => field.trim()), id).toBe(true)
      expect(formulas[id].length, id).toBeGreaterThan(0)
      for (const [name, grams, percent] of formulas[id]) {
        expect(name.trim(), id).toBeTruthy()
        // 공개 배합표의 단일값, 반올림 병기, 괄호 중량과 범위를 그대로 검사한다.
        for (const value of percent === '–' ? [grams] : [grams, percent]) {
          expect(value, id + name).toMatch(/^(?:\d+(?:\.\d+)?(?:~\d+(?:\.\d+)?|\(\d+\))?|\(\d+\))$/)
          const amounts = value.match(/\d+(?:\.\d+)?/g)!.map(Number)
          expect(amounts.every(n => n > 0), id + name).toBe(true)
          if (value.includes('~')) expect(amounts[1], id + name).toBeGreaterThan(amounts[0])
        }
      }
    }
  })
})

describe('현지 학습일과 시간', () => {
  it('자정에 날짜가 바뀌고 일요일도 같은 월요일부터 집계한다', () => {
    expect(dateKey(midnight - 1)).toBe('2026-12-31')
    expect(dateKey(midnight)).toBe('2027-01-01')
    expect(dateKey(new Date(2028, 2, 1).getTime(), -1)).toBe('2028-02-29')
    expect(weekOf(new Date(2027, 0, 3).getTime())).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ])
  })

  it('오늘 학습 전에는 어제까지의 연속 기록을 유지하고 하루를 거르면 중단한다', () => {
    const yesterday = practice(initial().p, 'p1', 0, midnight - 1)
    expect(streak(yesterday, midnight)).toBe(1)
    const today = practice(yesterday, 'p2', 1, midnight)
    expect(streak(today, midnight)).toBe(2)
    expect(streak(today, new Date(2027, 0, 3).getTime())).toBe(0)
    expect(totals(today, ['2027-01-01'])).toEqual({ total: 1, correct: 0, practical: 0 })
  })

  it('정지한 타이머의 누적값을 보존하고 재개 시 경과분만 합산한다', () => {
    expect(elapsed({ started: null, elapsed: 3000 }, midnight)).toBe(3000)
    expect(elapsed({ started: start, elapsed: 3000 }, start + 2000)).toBe(5000)
    expect(elapsed({ started: start, elapsed: 3000 }, start - 500)).toBe(3000)
    expect(clock(1)).toBe('00:01')
    expect(clock(-1)).toBe('00:00')
    expect(clock(hour)).toBe('60:00')
    expect(clock(2 * hour + 900_000, true)).toBe('02:15:00')
  })
})

describe('반복 학습', () => {
  it('일반 풀이의 중복 탭과 건너뛰기, 미완료 제출은 학습 기록을 바꾸지 않는다', () => {
    const session = makeQuiz('daily', ['p1', 'p2'], start)
    const study = { ...initial().p, session }
    expect(answer(study, 1, 0, start)).toEqual(study)
    expect(answer(study, 0, 4, start)).toEqual(study)
    const first = answer(study, 0, 2, start)
    expect(taken(session)).toBe(0)
    expect(taken(first.session!)).toBe(1)
    expect(answer(first, 0, 0, start)).toEqual(first)
    expect(submit(first, start)).toEqual(first)
    expect(totals(first)).toEqual({ total: 1, correct: 0, practical: 0 })
  })

  it('연속 정답이면 복습 간격을 늘리며 틀리면 당일 복습으로 돌아간다', () => {
    let study = initial().p
    for (const [i, gap] of [1, 3, 7, 14, 30, 30].entries()) {
      const now = new Date(2026, 11, 31 + i).getTime()
      study = practice(study, 'p1', 0, now)
      expect(study.marks.p1).toMatchObject({ chain: i + 1, due: dateKey(now, gap) })
    }
    const now = new Date(2027, 0, 10).getTime()
    const retry = practice(study, 'p1', 3, now)
    expect(retry.marks.p1).toMatchObject({ attempts: 7, correct: 6, chain: 0, due: '2027-01-10' })
    expect(practice(retry, 'p1', 0, now).marks.p1.due).toBe('2027-01-11')
  })

  it('오늘의 문제는 복습일에 도달한 문항과 새 문항을 중복 없이 섞는다', () => {
    const pool = bank.p.slice(0, 10)
    let study = initial().p
    for (const q of pool.slice(0, 6)) study = practice(study, q.id, 2)
    study = practice(study, pool[6].id, 0)
    const selected = selectDaily(pool, study, dateKey(start), 6)
    expect(new Set(selected).size).toBe(6)
    expect(selected.filter(id => !study.marks[id])).toHaveLength(3)
    expect(selected).not.toContain(pool[6].id)
    expect(selectDaily(pool, study, dateKey(start), 12).sort()).toEqual(pool.map(q => q.id).sort())
  })
})

describe('60문제 모의고사', () => {
  it.each(tracks)('%s 새 모의고사 세 번은 유형별 비중을 지키고 예전 문항이나 중복 없이 180개를 다룬다', track => {
    const data = initial()
    const oldId = track + '1'
    data[track] = practice(data[track], oldId, 2)
    data[track].bookmarks = [oldId]
    const seen = new Set<string>()
    for (let round = 0; round < 3; round++) {
      const ids = selectMock(bank[track], data[track])
      expect(ids).toHaveLength(60)
      const counts: Record<string, number> = {}
      for (const id of ids) {
        expect(seen.has(id)).toBe(false)
        seen.add(id)
        const category = byId[id].category
        counts[category] = (counts[category] ?? 0) + 1
      }
      expect(counts).toEqual({
        '재료 과학':13, [track === 'p' ? '제과 이론' : '제빵 이론']:10,
        '제조 공정':14, '위생 관리':15, '배합 계산':8,
      })
      data[track] = submit({ ...data[track], session:makeQuiz('mock', ids, start) }, start)
    }
    expect(seen).toEqual(new Set(bank[track].map(q => q.id)))
    expect(readBackup(JSON.parse(JSON.stringify(data)))).toEqual(data)
    expect(data[track].marks[oldId].last).toBe(2)
    expect(selectMock(bank[track], data[track])).toHaveLength(60)
  })

  it('제출 전 답을 바꿀 수 있고 미응답은 오답으로 한 번만 채점한다', () => {
    const exam = mock()
    const [first, skipped, third] = exam.session.rows
    const changed = answer(answer(exam, 0, 1, start), 0, 0, start + 10)
    const jumped = { ...changed, session: { ...changed.session!, index: 2 } }
    const pending = answer(jumped, 2, 3, start + 20)
    expect(taken(pending.session!)).toBe(2)
    expect(totals(pending).total).toBe(0)
    const result = submit(pending, start + 30)
    expect(result.exams).toEqual([{ correct: 1, at: start + 30 }])
    expect(result.marks[first.id].last).toBe(0)
    expect(result.marks[skipped.id].last).toBeNull()
    expect(result.marks[third.id].last).toBe(3)
    expect(wrong(result.session!)).toHaveLength(59)
    expect(totals(result)).toEqual({ total: 60, correct: 1, practical: 0 })
    expect(submit(result, midnight)).toEqual(result)
    expect(answer(result, 2, 0, midnight)).toEqual(result)
  })

  it('60분 직전까지의 답만 반영하고 다음 날 복귀해도 종료 시각으로 기록한다', () => {
    const exam = mock('b')
    const deadline = start + hour
    expect(expiry(exam.session)).toBe(deadline)
    const pending = answer(exam, 0, 0, deadline - 1)
    const atDeadline = answer(pending, 0, 1, deadline)
    expect(atDeadline.session?.done).toBe(true)
    expect(atDeadline.exams).toEqual([{ correct: 1, at: deadline }])
    expect(submit(pending, midnight)).toEqual(atDeadline)
    expect(totals(atDeadline, ['2026-12-31']).total).toBe(60)
    expect(totals(atDeadline, ['2027-01-01']).total).toBe(0)
  })

  it('36문제를 맞히면 60점으로 기록한다', () => {
    const study = mock()
    study.session.rows.forEach((row, i) => { row.pick = i < 36 ? 0 : 1 })
    const result = submit(study, start)
    expect(result.exams[0].correct).toBe(36)
    expect(rate(result.exams[0].correct, 60)).toBe(60)
  })
})

describe('실기 기록과 백업', () => {
  it('공정 완료는 회차당 한 번만 집계하고 다음 회차와 필기 기록을 함께 보존한다', () => {
    const study = practice(initial().p, 'p1', 0)
    const log = { ...emptyLog(), checks: [0], weighed: [0] }
    const partial = saveTask(study, 'p01', log, start)
    expect(totals(partial).practical).toBe(0)
    const done = { ...log, checks: tasks.p01.steps.map((_, i) => i), finished: true, times: 1 }
    const first = saveTask(partial, 'p01', done, start)
    const edited = saveTask(first, 'p01', { ...done, note: '다음 연습 메모' }, midnight)
    expect(totals(edited)).toEqual({ total: 1, correct: 1, practical: 1 })
    const next = saveTask(edited, 'p01', { ...emptyLog(), times: 1 }, midnight)
    const second = saveTask(next, 'p01', { ...done, times: 2 }, midnight)
    expect(totals(second, ['2027-01-01'])).toEqual({ total: 0, correct: 0, practical: 1 })
    expect(totals(second).practical).toBe(2)
  })

  it('종목별 풀이 위치, 보기 순서, 타이머와 메모가 JSON 복원 후에도 분리된다', () => {
    const data = initial()
    data.p = practice(data.p, 'p1', 1)
    data.p.bookmarks = ['p1']
    data.b = answer(mock('b'), 0, 2, start)
    data.b.session!.index = 12
    data.b.work.b01 = { ...emptyLog(), checks: [0], weighed: [1], note: '반죽 온도', timer: { started: start, elapsed: 500 } }
    data.track = 'b'
    const restored = schema.parse(JSON.parse(JSON.stringify(data)))
    expect(restored).toEqual(data)
    expect(restored.b.bookmarks).toEqual([])
    expect(restored.p.work).toEqual({})
  })

  it('안전한 정수라도 날짜로 변환할 수 없는 기록 시각은 복원하지 않는다', () => {
    const data = initial()
    data.p = practice(data.p, 'p1', 0)
    data.p.work.p01 = { ...emptyLog(), timer: { started: start, elapsed: 0 } }
    data.b = submit(mock('b'), start + hour)
    expect(schema.safeParse(data).success).toBe(true)
    const timestamps: ((copy: Data) => void)[] = [
      d => { d.p.marks.p1.at = Number.MAX_SAFE_INTEGER },
      d => { d.p.session!.started = Number.MAX_SAFE_INTEGER },
      d => { d.p.work.p01.timer.started = Number.MAX_SAFE_INTEGER },
      d => { d.b.exams[0].at = Number.MAX_SAFE_INTEGER },
    ]
    for (const corrupt of timestamps) {
      const copy = structuredClone(data)
      corrupt(copy)
      expect(schema.safeParse(copy).success).toBe(false)
    }
  })

  it.each(['daily', 'practice', 'review'] as const)('%s에서 답을 고른 문항의 채점 기록이 빠지면 복원을 거부한다', mode => {
    const data = initial()
    const slot = mode === 'review' ? 'review' : 'session'
    data.p[slot] = makeQuiz(mode, ['p1'], start)
    expect(schema.safeParse(data).success).toBe(true)
    const answered = answer(data.p, 0, 2, start, slot)
    for (const study of [answered, submit(answered, start, slot)]) {
      expect(schema.safeParse({ ...data, p: study }).success).toBe(true)
      expect(schema.safeParse({ ...data, p: { ...study, marks: {} } }).success).toBe(false)
    }
  })

  it('종목이 섞였거나 문항, 날짜, 배합, 공정 기록이 손상된 백업은 거부한다', () => {
    const invalid = (edit: (data: Data) => void) => {
      const data = initial()
      edit(data)
      expect(schema.safeParse(data).success).toBe(false)
    }
    expect(schema.safeParse({ ...initial(), version: 3 }).success).toBe(false)
    invalid(d => { d.p.bookmarks = ['b1'] })
    invalid(d => { d.p.bookmarks = ['b101'] })
    invalid(d => { d.b.bookmarks = ['b461'] })
    invalid(d => { d.p.session = makeQuiz('practice', ['p281'], start); d.p.session.rows[0].rev = 2 })
    invalid(d => { d.b.bookmarks = ['b1', 'b1'] })
    invalid(d => { d.p.days['2026-02-29'] = { ...emptyDay(), total: 1, correct: 0, practical: 0 } })
    invalid(d => { d.p.days['2026-12-31'] = { ...emptyDay(), total: 1, correct: 2, practical: 0 } })
    invalid(d => { d.p.session = makeQuiz('review', ['p1', 'p1'], start) })
    invalid(d => { d.b.session = makeQuiz('practice', ['p1'], start) })
    invalid(d => { d.p.session = makeQuiz('mock', ['p1'], start) })
    invalid(d => { d.p = mock(); d.p.session!.rows[0].order = [1, 1, 2, 3] })
    invalid(d => { d.p = mock(); d.p.session!.index = 60 })
    invalid(d => { d.b.work.p01 = emptyLog() })
    invalid(d => { d.b.work.b99 = emptyLog() })
    invalid(d => { d.p.work.p01 = { ...emptyLog(), weighed: [formulas.p01.length] } })
    invalid(d => { d.p.work.p01 = { ...emptyLog(), checks: [tasks.p01.steps.length] } })
    invalid(d => { d.p.work.p01 = { ...emptyLog(), finished: true } })
  })
})

describe('고정 문항 ID와 출처', () => {
  // SHA-256 of the original seven fields in v1 ID order, independent of current file order.
  it.each(tracks)('%s 구버전의 질문과 모든 보기, 해설을 원래 ID로 정확히 찾는다', track => {
    const checksums = {
      p: '8086e8ee21e5e937e9fb4ea815860c2eb98771df3589f10c23e7f5b9af074383',
      b: 'ffb1be7989f699cb7e1b9b8828400ec32f6b3ab103f93b9d780af9d8b701f4d7',
    }
    const rows = Array.from({length:100}, (_,i) => {
      const q = questionAt(track + (i + 1), 1)
      return [q.category, q.prompt, ...q.answers, q.why]
    })
    expect(createHash('sha256').update(JSON.stringify(rows)).digest('hex')).toBe(checksums[track])
  })
  it('배합 401행의 초기 343행과 별도 58행을 구분하고 시험 지침을 제공한다', () => {
    expect(Object.values(formulas).flat()).toHaveLength(401)
    expect(Object.keys(laterIngredients)).toHaveLength(18)
    let later = 0
    for (const [id,rows] of Object.entries(formulas)) {
      const index = rows.findIndex(r => !!r[3])
      if (index === -1) expect(laterIngredients[id]).toBeUndefined()
      else {
        expect(laterIngredients[id][0],id).toBe(index)
        expect(laterIngredients[id][1],id).toBeTruthy()
        later += rows.length - index
      }
    }
    expect(later).toBe(58)
    expect(examRules.flat().join(' ')).toMatch(/위생복장.*실격.*초과 생산.*10점/)
    expect(laterIngredients.p13[1]).toContain('휴지')
    expect(laterIngredients.b02[1]).toContain('휴지')
  })
})

describe('날짜별 기록', () => {
  it('같은 날 오답을 묶고 마지막 오답을 보존하며 다음 날 풀이와 분리한다', () => {
    const first = practice(initial().p,'p1',1)
    const second = practice(first,'p1',3)
    const fixed = practice(second,'p1',0)
    const later = practice(fixed,'p1',2,midnight)
    expect(first.days[dateKey(start)].misses.p1.last).toBe(1)
    expect(fixed.marks.p1.last).toBe(0)
    expect(later.days[dateKey(start)]).toMatchObject({
      total:3, correct:1, misses:{p1:{count:2,last:3,rev:byId.p1.version}},
    })
    expect(later.days[dateKey(midnight)].misses.p1).toMatchObject({count:1,last:2})
    expect(schema.parse({ ...initial(),p:later }).p).toEqual(later)
  })

  it('진행 중 필기와 같은 문항을 복습해도 각 세트의 보기와 풀이 위치가 남는다', () => {
    const current = answer({...initial().p,session:makeQuiz('daily',['p1'],start)},0,3,start)
    const revised = answer({...current,review:makeQuiz('review',['p1'],start)},0,0,start+5,'review')
    const study = submit(revised,start+6,'review')
    expect(study.session).toBe(current.session)
    expect(study.session?.rows[0].pick).toBe(3)
    expect(study.review?.done).toBe(true)
    expect(study.marks.p1.last).toBe(0)
    expect(study.days[dateKey(start)].misses.p1.last).toBe(3)
    expect(readBackup({...initial(),p:study}).p).toEqual(study)
  })

  it('자정을 넘긴 모의고사는 제출일에 미응답까지 기록한다', () => {
    const exam = mock()
    exam.session.started = midnight - 10000
    const pending = answer(exam,0,3,midnight-1)
    expect(pending.days).toEqual({})
    const result = submit(pending,midnight+10)
    const d = result.days[dateKey(midnight)]
    expect(d.total).toBe(60)
    expect(d.misses[exam.session.rows[0].id].last).toBe(3)
    expect(d.misses[exam.session.rows[1].id].last).toBeNull()
    expect(result.days[dateKey(start)]).toBeUndefined()
    expect(schema.parse({...initial(),p:result}).p).toEqual(result)
  })

  it('이전 합계와 새 오답·실기 데이터를 같은 날짜에 분리 보관한다', () => {
    const date = dateKey(start)
    const order = [3,2,0,1]
    const p = {
      marks:{p1:{attempts:1,correct:0,chain:0,due:date,at:start,last:1}},
      days:{[date]:{total:1,correct:0,practical:1}},
      work:{p01:{...emptyLog(),times:1,note:'다음 연습',checks:[1],weighed:[2],timer:{elapsed:55,started:start}}},
      bookmarks:['p1'],exams:[],
      session:{type:'review',started:start,done:false,index:1,rows:[{id:'p1',order,pick:1},{id:'p2',order,pick:null}]},
    }
    const exam = mock('b').session
    const b = {marks:{},days:{},work:{},bookmarks:[],exams:[],
      session:{...exam,index:2,rows:exam.rows.map(({id,order},i)=>({id,order,pick:i===2?1:null}))}}
    const old = {version:1,track:'b',p,b}
    const migrated = readBackup(old)
    expect(migrated.version).toBe(2)
    expect(migrated.p.review).toMatchObject(p.session)
    expect(migrated.p.work).toEqual(p.work)
    expect(migrated.p.bookmarks).toEqual(p.bookmarks)
    expect(migrated.b.session).toMatchObject(b.session)
    expect(migrated.p.review?.rows[0].rev).toBe(1)
    expect(migrated.p.days[date].misses).toEqual({})
    const solved = answer(migrated.p,1,2,start,'review')
    const task = {...p.work.p01,checks:tasks.p01.steps.map((_,i)=>i),finished:true,times:2,timer:{started:null,elapsed:60}}
    const study = saveTask(solved,'p01',task,start)
    expect(study.days[date]).toEqual({total:2,correct:0,practical:2,
      legacy:{wrong:1,practical:1},misses:{p2:{last:2,count:1,rev:1}},completed:{p01:1}})
    expect(readBackup({...migrated,p:study}).p).toEqual(study)
    old.p.session.rows[0].pick = 0
    expect(() => readBackup(old)).toThrow()
  })

  it('이력 변조, 종목 혼합, 누락된 문항 버전과 세트 중복을 거부한다', () => {
    const valid = practice(initial().p,'p1',2)
    const edits: Array<(s: Study) => void> = [
      s => { s.days[dateKey(start)].misses.p1.last = 1 },
      s => { s.days[dateKey(start)].misses.p1.last = 0 },
      s => { s.days[dateKey(start)].misses.p1.count = 2 },
      s => { s.days[dateKey(start)].misses.p1.rev = 10 },
      s => { s.days[dateKey(start)].misses = {b1:s.days[dateKey(start)].misses.p1} },
      s => { s.days[dateKey(start)].completed.b01 = 1 },
      s => { s.session!.rows[0].rev = 0 },
      s => { s.review = {...s.session!,type:'review'} },
      s => { s.exams.push({at:start,correct:60}) },
    ]
    for (const edit of edits) {
      const copy = structuredClone(valid)
      edit(copy)
      expect(schema.safeParse({...initial(),p:copy}).success).toBe(false)
    }
  })
})

it('두 종목의 도감과 퀴즈가 공개 과제와 대응하고 연습 시간에 계량과 정리가 포함된다', () => {
  const ids = practical.map(t=>t.id).sort()
  expect(Object.keys(cards).sort()).toEqual(ids)
  expect(Object.keys(recall).sort()).toEqual(ids)
  for (const task of practical) {
    const times = plan(task)
    expect(times).toHaveLength(task.steps.length+1)
    expect(times[0]).toBe(task.measuringMinutes)
    expect(times.every(n=>n>0)).toBe(true)
    expect(times.reduce((a,b)=>a+b)).toBe(task.minutes)
    expect(new Set(recall[task.id].slice(1)).size).toBe(4)
    const lessons = task.steps.map((_,index)=>renderToStaticMarkup(createElement(StepDetail,{task,index})))
    expect(lessons.filter(Boolean).length).toBeGreaterThanOrEqual(3)
    if (lessons.some(html=>html.includes('버터 풀기'))) expect(formulas[task.id].some(([name])=>name==='버터')).toBe(true)
    if (task.id==='p08') expect(lessons[1]).not.toContain('가루 섞기')
    const temp = cards[task.id][0]
    if (temp) expect(task.steps.flat().join('')).toContain(temp+'℃')
  }
  expect(checkpoints(tasks.b11)).toEqual(expect.arrayContaining(['반죽 46g씩 분할','크림 30g씩 넣은 제품 12개','크림 없는 반달형 12개']))
  expect(recall.b11[1]).toBe('46g')
})
