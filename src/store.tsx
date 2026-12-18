import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { activeSet, bank, dateKey, expiry, initial, key, makeQuiz, retiredSet, selectDaily, selectMock, submit, tracks } from './study'
import type { Data, Mode, Question, Study } from './study'
import { oldKey, readBackup } from './storage'
import type { Track } from './types'

export function go(page: string) {
  if (location.hash !== '#' + page) location.hash = page
  window.scrollTo(0, 0)
}
export function useClock(running = true, interval = 1000) {
  const [, render] = useState(0)
  useEffect(() => {
    if (!running) return
    const refresh = () => render(n => n + 1)
    const id = window.setInterval(refresh, interval)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', refresh) }
  }, [running, interval])
  return Date.now()
}

function load() {
  try {
    const raw = localStorage.getItem(key)
    const legacy = raw === null ? localStorage.getItem(oldKey) : null
    const source = raw ?? legacy
    const data = source === null ? initial() : readBackup(JSON.parse(source))
    return { data, raw, legacy, error: '' }
  } catch {
    return { data: initial(), raw: null, legacy: null,
      error: '저장된 기록을 읽을 수 없어 임시로 학습 중입니다. 기존 기록은 유지됩니다. 새 기록은 설정에서 내보내세요.' }
  }
}

function expire(study: Study, at: number) {
  const s = activeSet(study.session)
  return s?.type === 'mock' && at >= expiry(s) ? submit(study, at) : study
}
interface Store {
  data: Data
  storageWarning: boolean
  track: Track
  study: Study
  now: number
  pool: Question[]
  update: (change: (study: Study) => Study) => void
  switchTrack: (track: Track) => void
  restore: (data: Data) => void
  start: (mode: Mode, ids?: string[]) => void
}
const StudyContext = createContext<Store | null>(null)
export function useStudy() {
  const store = useContext(StudyContext)
  if (!store) throw new Error('학습 기록을 불러오지 못했습니다.')
  return store
}

export function Provider({ children }: { children: ReactNode }) {
  const [loaded] = useState(load)
  const [data, set] = useState(loaded.data)
  const [error, setError] = useState(loaded.error)
  const [legacyChanged, warnLegacy] = useState(false)
  const raw = useRef(loaded.raw)
  const track = data.track
  const study = data[track]
  const pool = bank[track]
  const timed = tracks.some(t => activeSet(data[t].session)?.type === 'mock')
  const now = useClock(true, timed ? 1000 : 30000)

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.storageArea === localStorage && event.key === oldKey) warnLegacy(true)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Persist before the results screen is painted, including a timed submission on page load.
  useLayoutEffect(() => {
    if (error || (data === loaded.data && loaded.legacy === null)) return
    try {
      if (localStorage.getItem(key) !== raw.current ||
        (raw.current === null && localStorage.getItem(oldKey) !== loaded.legacy)) {
        setError('다른 탭에서 기록이 변경되어 자동 저장을 중지했습니다. 최신 기록을 보려면 새로고침하세요.')
        return
      }
      const json = JSON.stringify(data)
      localStorage.setItem(key, json)
      raw.current = json
    } catch {
      setError('자동 저장에 실패했습니다. 창을 닫기 전 설정에서 기록을 내보내세요.')
    }
  }, [data, error, loaded])

  useEffect(() => {
    for (const t of tracks) {
      const s = activeSet(data[t].session)
      if (s?.type === 'mock' && now >= expiry(s)) {
        set(prev => prev[t].session === s ? { ...prev, [t]: submit(prev[t], now) } : prev)
      }
    }
  }, [data, now])

  const update: Store['update'] = change => {
    const at = Date.now()
    set(prev => ({ ...prev, [track]: change(expire(prev[track], at)) }))
  }
  const start: Store['start'] = (type, ids) => {
    const slot = type === 'review' ? 'review' : 'session'
    const current = expire(study, Date.now())[slot]
    const message = retiredSet(current)
      ? '이전 문제는 풀이가 종료됐어요. 새 세트로 바꾸면 미제출 답안은 사라지고 채점 기록과 북마크는 남아요. 시작할까요?'
      : slot === 'review'
      ? '진행 중인 복습을 새 복습으로 바꿀까요? 채점한 기록과 필기 세트는 유지됩니다.'
      : '진행 중인 필기 세트를 종료할까요? 채점한 기록은 남고 미제출 모의고사 답안은 사라집니다.'
    if (current && !current.done && !window.confirm(message)) return
    if (type === 'mock' && !window.confirm('60분 동안 60문제를 풉니다. 화면을 나가도 시간이 흐르며 종료 시 자동 채점합니다. 시작할까요?')) return
    const selection = ids ?? (type === 'mock' ? selectMock(pool, study)
      : selectDaily(pool, study, dateKey(), 10))
    if (!selection.length) return
    const session = makeQuiz(type, selection)
    update(s => ({ ...s, [slot]: session }))
    go(slot === 'review' ? 'review-quiz' : 'quiz')
  }

  function restore(input: Data) {
    const at = Date.now()
    const next = { ...input, p: expire(input.p, at), b: expire(input.b, at) }
    const json = JSON.stringify(next)
    localStorage.setItem(key, json)
    raw.current = json
    setError('')
    warnLegacy(false)
    set(next)
    go('home')
  }
  return <StudyContext.Provider value={{data, study, track, now, pool, update, start, restore, storageWarning: !!error || legacyChanged,
    switchTrack: t => set(prev => ({...prev, track: t}))}}>
    {error && <aside className="error" role="alert">{error}</aside>}
    {!error && legacyChanged && <aside className="error" role="alert">이전 버전 탭의 추가 기록은 여기에 합쳐지지 않아요. 이전 탭에서 내보낸 뒤 그 탭을 닫아 주세요.</aside>}
    {children}
  </StudyContext.Provider>
}
