import { z } from 'zod'
import { available, byId, retired, tasks, tracks } from './catalog'
import { formulas } from './data/formulas'
import type { Track } from './types'

export const key = 'oven-note:v2'
export const oldKey = 'oven-note:v1'
const int = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
const positive = int.positive()
const timestamp = int.max(253402214399999)
const day = z.iso.date()
const choice = int.max(3)
const unique = (arr: unknown[]) => new Set(arr).size === arr.length
const mode = z.enum(['practice', 'daily', 'mock', 'review'])
const mark = z.strictObject({
  attempts: positive, correct: int, chain: int, due: day, last: choice.nullable(), at: timestamp,
})
const counter = z.strictObject({ total: int, correct: int, practical: int })
const taskLog = z.strictObject({
  checks: z.array(int), weighed: z.array(int), note: z.string().max(3000),
  timer: z.strictObject({ elapsed: int, started: timestamp.nullable() }),
  finished: z.boolean(), times: int, saved: z.boolean(),
})
const row = z.strictObject({
  id: z.string(), order: z.array(choice).length(4).refine(unique), pick: choice.nullable(),
})
const quiz = z.strictObject({
  type: mode, started: timestamp, index: int, done: z.boolean(),
  rows: z.array(row).min(1).max(500),
})
const session = quiz.extend({
  rows: z.array(row.extend({ rev: positive, attempt: int })).min(1).max(500),
}).refine(s => s.index < s.rows.length && unique(s.rows.map(r => r.id))
  && (s.type === 'mock' ? s.rows.length === 60 : s.rows.every((r, i) =>
    s.done || i < s.index ? r.pick !== null : i === s.index || r.pick === null)))
const miss = z.strictObject({ count: positive, last: choice.positive().nullable(), rev: positive })
const daily = counter.extend({
  misses: z.record(z.string(), miss), completed: z.record(z.string(), positive),
  legacy: z.strictObject({ wrong: int, practical: int }).optional(),
}).refine(d => d.total >= d.correct && d.total + d.practical > 0
  && Object.values(d.misses).reduce((sum, m) => sum + m.count, d.legacy?.wrong ?? 0) === d.total - d.correct
  && Object.values(d.completed).reduce((sum, n) => sum + n, d.legacy?.practical ?? 0) === d.practical)

const v1Study = z.strictObject({
  marks: z.record(z.string(), mark), bookmarks: z.array(z.string()).refine(unique),
  days: z.record(day, counter), work: z.record(z.string(), taskLog), session: quiz.nullable(),
  exams: z.array(z.strictObject({ at: timestamp, correct: int.max(60) })).max(100),
})
const progress = v1Study.extend({
  marks: z.record(z.string(), mark.extend({ rev: positive }).refine(m =>
    m.chain <= m.correct && m.correct <= m.attempts && (m.last === 0) === (m.chain > 0)
    && (m.last === 0 || m.correct < m.attempts))),
  days: z.record(day, daily),
  session: session.nullable(), review: session.nullable(),
})

export type Study = z.infer<typeof progress>
export type Session = z.infer<typeof session>
export type Mode = Session['type']
export type Log = z.infer<typeof taskLog>
export type Day = z.infer<typeof daily>
export type Slot = 'session' | 'review'

function validStudy(track: Track, s: Study) {
  const validQuestion = (id: string, rev = 1) =>
    id.startsWith(track) && (retired(id) ? rev === 1 : available(id) && rev <= byId[id].version)
  if (!s.bookmarks.every(id => validQuestion(id))) return false
  if (s.session?.type === 'review' || (s.review && s.review.type !== 'review')) return false
  for (const [id, m] of Object.entries(s.marks)) if (!validQuestion(id, m.rev)) return false
  for (const [id, log] of Object.entries(s.work)) {
    if (!id.startsWith(track) || !Object.hasOwn(tasks, id) || !unique(log.checks) || !unique(log.weighed)
      || log.checks.some(i => i >= tasks[id].steps.length) || log.weighed.some(i => i >= formulas[id].length)
      || (log.finished && (log.checks.length !== tasks[id].steps.length || !log.times || log.timer.started !== null))) return false
  }
  // A new attempt in the other slot can supersede a graded row without changing its answer.
  const attempts = new Set<string>()
  for (const current of [s.session, s.review]) {
    if (!current) continue
    for (const r of current.rows) {
      if (!validQuestion(r.id, r.rev)) return false
      const graded = current.type === 'mock' ? current.done : r.pick !== null
      if (!graded) {
        if (r.attempt !== 0) return false
        continue
      }
      const m = s.marks[r.id]
      const token = r.id + '/' + r.attempt
      if (attempts.has(token)) return false
      attempts.add(token)
      if (!m || !r.attempt || r.attempt > m.attempts ||
        (r.attempt === m.attempts && (r.pick !== m.last || r.rev !== m.rev))) return false
    }
  }
  const wrong = new Map<string, number>()
  const completed = new Map<string, number>()
  let total = 0, correct = 0, practical = 0
  for (const d of Object.values(s.days)) {
    total += d.total
    correct += d.correct
    practical += d.practical
    for (const [id, m] of Object.entries(d.misses)) {
      if (!validQuestion(id, m.rev) || !s.marks[id]) return false
      const mark = s.marks[id]
      if (mark.attempts - mark.correct === 1 && mark.last !== 0 &&
          (m.last !== mark.last || m.rev !== mark.rev)) return false
      const n = (wrong.get(id) ?? 0) + m.count
      if (n > mark.attempts - mark.correct) return false
      wrong.set(id, n)
    }
    for (const [id, count] of Object.entries(d.completed)) {
      const n = (completed.get(id) ?? 0) + count
      if (!Object.hasOwn(s.work, id) || n > s.work[id].times) return false
      completed.set(id, n)
    }
  }
  if (s.session?.type === 'mock' && s.session.done &&
      s.exams[0]?.correct !== s.session.rows.filter(r => r.pick === 0).length) return false
  const examCorrect = s.exams.reduce((n, e) => n + e.correct, 0)
  if (correct < examCorrect || total - correct < s.exams.length * 60 - examCorrect) return false
  const marks = Object.values(s.marks)
  return total === marks.reduce((n, m) => n + m.attempts, 0)
    && correct === marks.reduce((n, m) => n + m.correct, 0)
    && practical === Object.values(s.work).reduce((n, log) => n + log.times, 0)
}

const v1 = z.strictObject({ version: z.literal(1), track: z.enum(tracks), p: v1Study, b: v1Study })
export const schema = z.strictObject({
  version: z.literal(2), track: z.enum(tracks),
  p: progress.refine(s => validStudy('p', s)), b: progress.refine(s => validStudy('b', s)),
})
export type Data = z.infer<typeof schema>

function migrateStudy(s: z.infer<typeof v1Study>): Study {
  const quiz = s.session
  const session = quiz && { ...quiz, rows: quiz.rows.map(r => ({
    ...r, rev: 1, attempt: (quiz.type === 'mock' ? quiz.done : r.pick !== null) ? s.marks[r.id]?.attempts : 0,
  })) }
  return {
    ...s,
    session: session?.type === 'review' ? null : session,
    review: session?.type === 'review' ? session : null,
    marks: Object.fromEntries(Object.entries(s.marks).map(([id, m]) => [id, { ...m, rev: 1 }])),
    days: Object.fromEntries(Object.entries(s.days).map(([date, d]) => [date, {
      ...d, misses: {}, completed: {}, legacy: { wrong: d.total - d.correct, practical: d.practical },
    }])),
  }
}

export function readBackup(input: unknown): Data {
  if (typeof input === 'object' && input && 'version' in input && input.version === 1) {
    const old = v1.parse(input)
    return schema.parse({ version: 2, track: old.track, p: migrateStudy(old.p), b: migrateStudy(old.b) })
  }
  return schema.parse(input)
}

export const emptyLog = (): Log => ({
  checks: [], weighed: [], note: '', finished: false, saved: false, times: 0,
  timer: { started: null, elapsed: 0 },
})
const emptyStudy = (): Study => ({ marks: {}, bookmarks: [], days: {}, work: {}, exams: [], session: null, review: null })
export const initial = (): Data => ({ version: 2, track: 'p', p: emptyStudy(), b: emptyStudy() })
export const emptyDay = (): Day => ({ total: 0, correct: 0, practical: 0, misses: {}, completed: {} })
