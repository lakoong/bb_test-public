export type Track = 'p' | 'b'
export type Item = [
  id: string, ref: string, category: string, question: string, correctAnswer: string,
  distractor1: string, distractor2: string, distractor3: string, explanation: string,
]
export type Practical = {
  id: string
  name: string
  minutes: number
  measuringMinutes: number
  method: string
  steps: [title: string, instruction: string][]
  tips: string[]
}
