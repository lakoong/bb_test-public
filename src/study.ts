import { available, byId, retired } from './catalog'
import type { Question } from './catalog'
import { emptyDay } from './storage'
import type { Log, Mode, Session, Slot, Study } from './storage'

export { available, bank, byId, questionAt, retired, tasks, tracks } from './catalog'
export type { Question } from './catalog'
export { emptyLog, initial, key, schema } from './storage'
export type { Data, Day, Log, Mode, Session, Slot, Study } from './storage'

export const names = { p: '제과기능사', b: '제빵기능사' }
export const labels = { daily: '오늘의 문제', practice: '문제 풀이', mock: '실전 모의고사', review: '복습하기' }
export const sources = {
  p: 'https://www.q-net.or.kr/cst006.do?artlSeq=5250954&brdId=Q006&code=1204&id=cst00602',
  b: 'https://www.q-net.or.kr/cst006.do?artlSeq=5250955&brdId=Q006&code=1204&id=cst00602',
}
export const toggle = <T,>(arr: T[], item: T) => arr.includes(item) ? arr.filter(i => i !== item) : [...arr, item]
export const pad = (n: number) => String(n).padStart(2, '0')

export function dateKey(time = Date.now(), offset = 0) {
  const d = new Date(time)
  d.setDate(d.getDate() + offset)
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
}
export function weekOf(time: number) {
  const monday = -((new Date(time).getDay() + 6) % 7)
  return Array.from({length: 7}, (_, i) => dateKey(time, monday + i))
}
export function streak(s: Study, time: number) {
  const offset = s.days[dateKey(time)] ? 0 : -1
  let days = 0
  while (s.days[dateKey(time, offset - days)]) days++
  return days
}
export function totals(study: Study, dates = Object.keys(study.days)) {
  return dates.reduce((acc, d) => {
    const v = study.days[d]
    return v ? { total: acc.total + v.total, correct: acc.correct + v.correct, practical: acc.practical + v.practical } : acc
  }, {total: 0, correct: 0, practical: 0})
}
export const rate = (correct: number, n: number) => n ? Math.round(100 * correct / n) : 0
export const taken = (s: Session) => s.rows.filter(r => r.pick !== null).length
export const wrong = (s: Session) => s.rows.filter(r => r.pick !== 0).map(r => r.id)
export const expiry = (s: Session) => s.started + 3600000
export const retiredSet = (s: Session | null) => !!s?.rows.some(row => retired(row.id))
export const activeSet = (s: Session | null) => s && !s.done && !retiredSet(s) ? s : null
export const elapsed = (t: Log['timer'], now: number) => t.elapsed + (t.started === null ? 0 : Math.max(now - t.started, 0))
export function clock(ms: number, hours = false) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000)
  const minutes = Math.floor(seconds / 60)
  return (hours ? pad(Math.floor(minutes / 60)) + ':' : '') + pad(hours ? minutes % 60 : minutes) + ':' + pad(seconds % 60)
}

export function shuffle<T>(source: T[]) {
  const copy = source.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const swap = copy[i]
    copy[i] = copy[j]
    copy[j] = swap
  }
  return copy
}

// Keep introducing unseen items on subsequent sets even when a learner misses most of a set.
export function selectDaily(pool: Question[], study: Study, today: string, n: number) {
  const ids = shuffle(pool.map(q => q.id))
  const due = ids.filter(id => study.marks[id]?.due <= today)
  const fresh = ids.filter(id => !study.marks[id])
  const later = ids.filter(id => study.marks[id]?.due > today)
  later.sort((a,b) => study.marks[a].at - study.marks[b].at)
  const limit = Math.ceil(n / 2)
  return [...due.slice(0, limit), ...fresh, ...due.slice(limit), ...later].slice(0, n)
}
// Each track contains three exams' worth of each category. Prefer unseen questions
// and break ties randomly so a fresh learner can finish all three without repeats.
export function selectMock(pool: Question[], study: Study) {
  const groups = new Map<string, string[]>()
  for (const { category, id } of shuffle(pool)) {
    if (!groups.has(category)) groups.set(category, [])
    groups.get(category)!.push(id)
  }
  const attempts = (id: string) => study.marks[id]?.attempts ?? 0
  return [...groups.values()].flatMap(ids =>
    ids.sort((a,b) => attempts(a) - attempts(b)).slice(0, ids.length / 3))
}

export function makeQuiz(type: Mode, ids: string[], now = Date.now()): Session {
  if (!ids.every(available)) throw new Error('현재 풀 수 있는 문제만 선택해 주세요.')
  return {
    type, started: now, index: 0, done: false,
    rows: shuffle(ids).map(id => ({ id, rev: byId[id].version, attempt: 0, order: shuffle([0, 1, 2, 3]), pick: null })),
  }
}
// Only mutate newly allocated dictionaries. Several rows can be graded together on submission.
function addMark(study: Study, row: Session['rows'][number], now: number) {
  const { id, pick, rev } = row
  const prev = study.marks[id]
  const ok = Number(pick === 0)
  const chain = ok ? (prev?.chain ?? 0) + 1 : 0
  const interval = [0, 1, 3, 7, 14, 30][Math.min(chain, 5)]
  const attempts = (prev?.attempts ?? 0) + 1
  study.marks[id] = { attempts, correct: (prev?.correct ?? 0) + ok,
    chain, last: pick, rev, at: now, due: dateKey(now, interval) }
  const today = dateKey(now)
  const d = study.days[today] ?? emptyDay()
  const misses = ok ? d.misses : { ...d.misses, [id]: { count: (d.misses[id]?.count ?? 0) + 1, last: pick, rev } }
  study.days[today] = { ...d, misses, total: d.total + 1, correct: d.correct + ok }
  return { ...row, attempt: attempts }
}

export function answer(study: Study, index: number, pick: number, now = Date.now(), slot: Slot = 'session'): Study {
  const s = activeSet(study[slot])
  if (!s || index !== s.index || !Number.isInteger(pick) || pick < 0 || pick > 3) return study
  const mock = s.type === 'mock'
  if (mock && expiry(s) <= now) return submit(study, expiry(s))
  if (!mock && s.rows[index].pick !== null) return study
  const rows = s.rows.slice()
  const row = { ...rows[index], pick }
  const next = { ...study, [slot]: { ...s, rows } }
  if (!mock) {
    next.marks = { ...study.marks }
    next.days = { ...study.days }
  }
  rows[index] = mock ? row : addMark(next, row, now)
  return next
}
export function submit(study: Study, now = Date.now(), slot: Slot = 'session'): Study {
  const s = activeSet(study[slot])
  if (!s || (s.type !== 'mock' && taken(s) !== s.rows.length)) return study
  const finished = { ...s, done: true }
  const next = { ...study, [slot]: finished }
  if (s.type === 'mock') {
    next.marks = { ...study.marks }
    next.days = { ...study.days }
    const at = Math.min(now, expiry(s))
    finished.rows = s.rows.map(row => addMark(next, row, at))
    next.exams = [{ at, correct: s.rows.length - wrong(s).length }, ...study.exams].slice(0, 100)
  }
  return next
}
export function saveTask(study: Study, id: string, log: Log, now = Date.now()): Study {
  const work = { ...study.work, [id]: log }
  if (!log.finished || study.work[id]?.finished) return { ...study, work }
  const today = dateKey(now)
  const d = study.days[today] ?? emptyDay()
  const completed = { ...d.completed, [id]: (d.completed[id] ?? 0) + 1 }
  return { ...study, work, days: { ...study.days, [today]: { ...d, practical: d.practical + 1, completed } } }
}
