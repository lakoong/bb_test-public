import { pastry, pastrySources } from './data/pastry'
import { bread, breadSources } from './data/bread'
import { pastryRefs, pastryPractice } from './data/pastryNext'
import { breadRefs, breadPractice } from './data/breadNext'
import { breadHygiene, pastryHygiene, hygieneRefs } from './data/safetyNext'
import { breadMath, pastryMath, mathRefs } from './data/calculations'
import { practical } from './data/practical'
import { previous } from './data/revisions'
import type { Item } from './types'

export const tasks = Object.fromEntries(practical.map(task => [task.id, task]))
export const tracks = ['p', 'b'] as const

export type Question = {
  id: string
  version: number
  category: string
  prompt: string
  answers: string[]
  why: string
  origin: { kind: 'practice', year: null, round: null }
  reference: [label: string, url: string]
  reviewed: string
}

function questions(items: Item[], references: Record<string, [string, string]>, reviewed: string): Question[] {
  return items.map(([id, ref, category, prompt, correct, b, c, d, why]) => ({
    id, version: previous[id] ? 2 : 1, category, prompt, answers: [correct, b, c, d], why,
    origin: { kind: 'practice', year: null, round: null },
    reference: references[ref], reviewed,
  }))
}

// Only this pool can start a new daily set, practice or mock exam.
export const bank = {
  p: questions([...pastryPractice, ...pastryHygiene, ...pastryMath],
    {...pastryRefs, ...hygieneRefs, ...mathRefs}, '2026-12-18'),
  b: questions([...breadPractice, ...breadHygiene, ...breadMath],
    {...breadRefs, ...hygieneRefs, ...mathRefs}, '2026-12-18'),
}

// IDs 101–280 were issued once (revision 1). Backups retain their scores and
// selected indices, but this edition contains no text for those IDs.
export const retired = (id: string) => /^[pb](?:10[1-9]|1[1-9]\d|2[0-7]\d|280)$/.test(id)
export const available = (id: string) => Object.hasOwn(byId, id)

// Saved rows, bookmarks and past mistakes still refer to the original IDs and choices.
const archived = [
  ...questions(pastry, pastrySources, '2026-12-15'),
  ...questions(bread, breadSources, '2026-12-15'),
]
export const byId = Object.fromEntries([...archived, ...bank.p, ...bank.b].map(q => [q.id, q]))

// A selected index always refers to the choices shown at grading time.
export function questionAt(id: string, version: number): Question {
  if (!available(id)) throw new Error('제공이 종료되었거나 알 수 없는 문제예요.')
  const q = byId[id]
  if (version === q.version) return q
  if (version !== 1 || !previous[id]) throw new Error('지원하지 않는 문항 버전입니다.')
  const fields = [q.category, q.prompt, ...q.answers, q.why]
  for (const [index, text] of previous[id]) fields[index] = text
  return { ...q, version, category: fields[0], prompt: fields[1], answers: fields.slice(2, 6), why: fields[6] }
}
