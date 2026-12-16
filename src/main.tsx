import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, ChartNoAxesColumn, ChefHat, House, NotebookTabs, Settings, Flame, CakeSlice, Croissant } from 'lucide-react'
import { Provider, useStudy, go } from './store'
import { names, streak, tasks, tracks } from './study'
import { Home, Records, Options } from './Overview'
import { Written, Review, Quiz } from './Written'
import { Practice, Workshop } from './Practice'
import './styles.css'

const pages = [
  { key: 'home', label: '홈', icon: House, view: Home },
  { key: 'written', label: '필기 학습', icon: BookOpen, view: Written },
  { key: 'practice', label: '실기 연습', icon: ChefHat, view: Practice },
  { key: 'review', label: '복습 노트', icon: NotebookTabs, view: Review },
  { key: 'records', label: '학습 기록', icon: ChartNoAxesColumn, view: Records },
]
function App() {
  const [path, setPath] = useState(location.hash.slice(1))
  const [options, show] = useState(false)
  const { study, track, switchTrack, now } = useStudy()
  const task = path.startsWith(track) && Object.hasOwn(tasks, path) ? tasks[path] : null
  const quiz = path === 'review-quiz' ? study.review : path === 'quiz' ? study.session ?? study.review : null
  const section = task ? 'practice' : quiz ? (quiz.type === 'review' ? 'review' : 'written') : path
  const page = pages.find(p => p.key === section) ?? pages[0]
  useEffect(() => {
    function navigate() {
      setPath(location.hash.slice(1))
      show(false)
      window.scrollTo(0, 0)
      document.getElementById('content')?.focus({ preventScroll: true })
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  useEffect(() => {
    document.title = (task?.name ?? (quiz ? '문제 풀이' : page.label)) + ' · ' + names[track] + ' | 오븐노트'
  }, [task, quiz, page, track])
  return <>
    <header className="topbar"><div className="wrap head">
      <a className="brand" href="#home"><img src="./sprout.svg" alt="" width="42" height="42"/>오븐노트</a>
      <nav aria-label="주요 메뉴" className={quiz ? 'quizNav' : ''}>
        {pages.map(({key, label, icon: Icon}) => <a key={key} href={'#' + key} aria-current={key === page.key ? 'page' : undefined}><Icon/>{label}</a>)}
      </nav>
      <div className="tools">
        <button className="streak" onClick={() => go('records')}><Flame fill="currentColor" />{streak(study, now)}일 연속</button>
        <button className="icon" aria-label="설정" onClick={() => show(true)}><Settings/></button>
      </div>
    </div></header>
    <main id="content" tabIndex={-1} className={'wrap main' + (quiz ? ' quizMain' : '')}>
      {!quiz && !task && <div className="pageHeading">
        <h1>{page.key === 'home' ? '오늘의 학습' : page.label}</h1>
        <div className="switch" role="group" aria-label="시험 종목">
          {tracks.map(t => { const Icon = t === 'p' ? CakeSlice : Croissant
            return <button key={t} onClick={() => switchTrack(t)} aria-pressed={track === t}><Icon/>{names[t]}</button>
          })}
        </div>
      </div>}
      {quiz ? <Quiz key={quiz.started} session={quiz}/> : task ? <Workshop key={task.id} task={task}/> : <page.view key={track}/>}
    </main>
    {options && <Options close={() => show(false)}/>}
  </>
}

createRoot(document.getElementById('root')!).render(<Provider><App/></Provider>)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => console.warn('오프라인 저장을 사용할 수 없습니다.'))
}
