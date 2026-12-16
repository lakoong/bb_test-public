import { pastry, pastrySources } from './data/pastry'
import { bread, breadSources } from './data/bread'
import { practical } from './data/practical'
import { previous } from './data/revisions'
import type { Item } from './types'

export const tasks = Object.fromEntries(practical.map(task => [task.id, task]))
export const tracks = ['p', 'b'] as const

type Origin = { kind: 'practice', year: null, round: null }
  | { kind: 'official' | 'reconstructed', year: number, round: string }

export type Question = {
  id: string
  version: number
  category: string
  prompt: string
  answers: string[]
  why: string
  origin: Origin
  reference: [label: string, url: string]
  reviewed: string
}

function questions(items: Item[], references: Record<string, [string, string]>): Question[] {
  return items.map(([id, ref, category, prompt, correct, b, c, d, why]) => ({
    id, version: previous[id] ? 2 : 1, category, prompt, answers: [correct, b, c, d], why,
    origin: { kind: 'practice', year: null, round: null },
    reference: references[ref], reviewed: '2026-12-15',
  }))
}

export const bank = { p: questions(pastry, pastrySources), b: questions(bread, breadSources) }
export const byId = Object.fromEntries([...bank.p, ...bank.b].map(q => [q.id, q]))

// A selected index always refers to the choices shown at grading time.
export function questionAt(id: string, version: number): Question {
  const q = byId[id]
  if (version === q.version) return q
  if (version !== 1 || !previous[id]) throw new Error('지원하지 않는 문항 버전입니다.')
  const fields = [q.category, q.prompt, ...q.answers, q.why]
  for (const [index, text] of previous[id]) fields[index] = text
  return { ...q, version, category: fields[0], prompt: fields[1], answers: fields.slice(2, 6), why: fields[6] }
}
