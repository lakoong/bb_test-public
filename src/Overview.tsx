import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bookmark, BookOpenText, Check, ChevronDown, ChevronRight, Clock3, Download, ExternalLink, FilePenLine, NotebookPen, Timer, Upload, X, Zap } from 'lucide-react'
import { activeSet, available, dateKey, emptyLog, labels, names, rate, saveTask, sources, taken, tasks, totals, weekOf } from './study'
import type { Day } from './study'
import { readBackup } from './storage'
import { ReviewList } from './Written'
import { go, useStudy } from './store'
import { AccessSettings, HomeTools } from './Access'

const featured = { p: ['p06','p01','p11','p17'], b: ['b09','b07','b13','b19'] }
export function Photo({id}: {id: string}) {
  const track = id.startsWith('p') ? 'p' : 'b'
  const pos = featured[track].indexOf(id)
  if (pos < 0) return null
  return <div className="photo" aria-hidden="true" style={{
    backgroundImage: 'url(./' + (track === 'p' ? 'pastry' : 'bread') + '.webp)',
    backgroundPosition: (pos % 2 ? '99%' : '1%') + (pos < 2 ? ' 8%' : ' 92%'),
  }}/>
}
export function TaskSave({id}: {id: string}) {
  const { study, update } = useStudy()
  const log = study.work[id] ?? emptyLog()
  return <button className="icon save" aria-label={tasks[id].name + ' 즐겨찾기'} aria-pressed={log.saved}
    onClick={() => update(s => saveTask(s, id, { ...log, saved: !log.saved }))}>
    <Bookmark fill={log.saved ? 'currentColor' : 'none'}/>
  </button>
}
function Weekly() {
  const { study, now } = useStudy()
  const week = weekOf(now)
  const v = totals(study, week)
  return <a href="#records" className="panel weekly">
    <div className="spread"><h2>이번 주 학습</h2><ChevronRight/></div>
    <div className="days">{week.map((day, i) => <div key={day} className={day === dateKey(now) ? 'today' : ''}>
      {'월화수목금토일'[i]}<span className={study.days[day] ? 'studied' : ''}>
        {study.days[day] ? <Check aria-label="학습 완료"/> : Number(day.slice(-2))}
      </span>
    </div>)}</div>
    <div className="metrics">
      <div>채점 문항<strong>{v.total}<small>문제</small></strong></div>
      <div>정답률<strong>{rate(v.correct, v.total)}<small>%</small></strong></div>
      <div>실기 연습<strong>{v.practical}<small>회</small></strong></div>
    </div>
  </a>
}
export function Home() {
  const { study, track, start } = useStudy()
  const active = activeSet(study.session)
  const n = Object.keys(study.marks).filter(id => available(id) && study.marks[id].last !== 0).length
  const links = [
    { name: '유형별 문제 풀이', text: '과목별로 집중 학습', icon: FilePenLine, tile: 'studyTile', action: () => go('written') },
    { name: '실전 모의고사', text: '60문제 · 60분', icon: Timer, tile: 'examTile', action: () => active?.type === 'mock' ? go('quiz') : start('mock') },
    { name: '오답 노트', text: '복습할 문제 ' + n + '개', icon: NotebookPen, tile: 'reviewTile', action: () => go('review') },
  ]
  return <>
    <div className="dashboard">
      <section className="hero">
        <div className="heroText">
          <span className="heroTag"><Zap size={15} fill="currentColor"/>{active ? '이어서 학습' : '데일리 퀴즈'}</span>
          <h2>{active ? labels[active.type] : <>오늘의 필기 <em>10문제</em></>}</h2>
          <p>{active ? names[track] + ' · ' + taken(active) + ' / ' + active.rows.length + '문제 풀이' : '연습문제를 풀고 틀린 문제만 다시 보세요.'}</p>
          <button className="primary" onClick={() => active ? go('quiz') : start('daily')}>{active ? '이어 풀기' : '문제 풀기'}<ArrowRight/></button>
        </div>
        <img className="mascot" src="./oven-mascot.webp" alt="" fetchPriority="high"/>
      </section>
      <Weekly/>
    </div>
    <HomeTools/>
    <section className="homeSection">
      <h2>빠른 학습</h2>
      <div className="quickGrid">{links.map(({name,text,icon: Icon,tile,action}) =>
        <button className="panel quick" key={name} onClick={action}>
          <span className={'tile ' + tile}><Icon/></span>
          <span><strong>{name}</strong><small>{text}</small></span>
          <ChevronRight className="chev"/>
        </button>)}</div>
    </section>
    <section className="homeSection">
      <div className="spread"><h2>실기 품목 연습</h2><a className="more" href="#practice">전체 보기<ChevronRight/></a></div>
      <div className="gallery">{featured[track].map(id => {
        const [name, alias] = tasks[id].name.split(/(?=\()/)
        return <div className="panel product" key={id}>
          <a href={'#' + id}>
            <Photo id={id}/>
            <div className="productText"><h3>{name}{alias && <><wbr/>{alias}</>}</h3>
              <span><Clock3/>{tasks[id].minutes}분</span>
            </div>
          </a>
          <TaskSave id={id}/>
        </div>
      })}</div>
    </section>
  </>
}

function DayDetail({ day }: { day: Day }) {
  const { start } = useStudy()
  const ids = Object.keys(day.misses).sort((a,b) => day.misses[b].count - day.misses[a].count)
  const practice = ids.filter(available)
  const products = Object.entries(day.completed)
  const old = day.legacy
  return <div className="dayDetail stack compact">
    {old && (old.wrong > 0 || old.practical > 0) && <p className="caption">
      이전 버전에서 기록한 {[old.wrong && '오답 ' + old.wrong + '회', old.practical && '실기 ' + old.practical + '회'].filter(Boolean).join(' · ')}의 세부 내역은 없어요. 합계에는 포함됩니다.
    </p>}
    {!!products.length && <div className="completed">
      {products.map(([id,n]) => <a key={id} href={'#'+id} className="spread">
        <span><Check/>{tasks[id].name}</span><b>{n}회<ChevronRight/></b>
      </a>)}
    </div>}
    {ids.length ? <>
      <div className="spread reviewHead">
        <strong>틀린 문제 {ids.length}개</strong>
        {!!practice.length && <button className="primary" onClick={() => start('review', practice)}>이날 오답 다시 풀기<ArrowRight/></button>}
      </div>
      <ReviewList ids={ids} misses={day.misses}/>
    </> : day.total > 0 && day.total === day.correct && <p className="caption">이날 푼 문제를 모두 맞혔어요.</p>}
  </div>
}

function History() {
  const { study, now } = useStudy()
  const days = Object.keys(study.days).sort().reverse()
  const [limit, setLimit] = useState(10)
  const [open, setOpen] = useState('')
  return <section className="panel box history">
    <h2>날짜별 학습</h2>
    {!days.length ? <p className="caption">문제를 풀거나 실기 연습을 완료하면 이곳에 기록돼요.</p> : <>
      <p className="caption">날짜를 누르면 이날 틀린 문제와 완료한 실기 품목을 볼 수 있어요.</p>
      <div className="dayRow headings" aria-hidden="true">
        <span>학습일</span><span>풀이</span><span>정답</span><span>오답</span><span>실기</span>
      </div>
      {days.slice(0,limit).map(date => {
        const d = study.days[date]
        const wrong = d.total - d.correct
        const expanded = date === open
        const label = date.replaceAll('-', '.')
        return <div key={date} className="entry">
          <button className="dayRow" aria-expanded={expanded} onClick={() => setOpen(expanded ? '' : date)}
            aria-label={label + ' 풀이 ' + d.total + '회 정답 ' + d.correct + '회 오답 ' + wrong + '회 실기 ' + d.practical + '회'}>
            <time dateTime={date} className={date === dateKey(now) ? 'accent' : ''}>{label}</time>
            <span>{d.total}</span><span>{d.correct}</span>
            <span className={wrong ? 'overdue' : ''}>{wrong}</span><span>{d.practical}</span><ChevronDown/>
          </button>
          {expanded && <DayDetail day={d}/>}
        </div>
      })}
      {limit < days.length && <button className="link center" onClick={() => setLimit(n => n + 10)}>이전 기록 보기<ChevronDown/></button>}
    </>}
  </section>
}

export function Records() {
  const { study, pool } = useStudy()
  const t = totals(study)
  const count = pool.filter(q => study.marks[q.id]).length
  return <div className="stack">
    <section className="panel box"><h2>누적 학습 기록</h2>
      <div className="metrics tall">
        <div>학습 일수<strong>{Object.keys(study.days).length}일</strong></div>
        <div>풀이 횟수<strong>{t.total}회</strong></div>
        <div>정답률<strong>{rate(t.correct,t.total)}%</strong></div>
        <div>실기 완료<strong>{t.practical}회</strong></div>
      </div>
    </section>
    <div className="columns records">
      <History/>
      <div className="stack">
        <section className="panel box">
          <div className="spread"><h2>필기 진도</h2><b className="accent">{count} / {pool.length}문제</b></div>
          <p className="caption">현재 문제 중 한 번 이상 채점한 수예요. 모의고사 미응답도 포함해요.</p>
          {Object.keys(study.marks).length > count &&
            <p className="caption">이전 문제는 누적 기록과 복습 노트에 남아 있어요.</p>}
          {Array.from(new Set(pool.map(q => q.category))).map(cat => {
            const qs = pool.filter(q => q.category === cat)
            const n = qs.filter(q => study.marks[q.id]).length
            return <div className="bar" key={cat}><div className="spread">{cat}<span>{n} / {qs.length}</span></div><progress value={n} max={qs.length}/></div>
          })}
          <a className="secondary full" href="#written">필기 학습하기<ArrowRight/></a>
        </section>
        <section className="panel box">
          <h2>최근 모의고사</h2>
          {!study.exams.length && <p className="caption">모의고사를 제출하면 점수와 합격 기준 달성 여부를 볼 수 있어요.</p>}
          {study.exams.slice(0,10).map(({at, correct}, i) => <div className="spread exam" key={i}>
            <span>{dateKey(at)}</span><span>{correct} / 60문제</span><b>{rate(correct,60)}점 · {correct >= 36 ? '기준 달성' : '기준 미달'}</b>
          </div>)}
        </section>
      </div>
    </div>
  </div>
}

export function Options({ close }: {close: () => void}) {
  const { data, restore, track, pool } = useStudy()
  const dialog = useRef<HTMLDialogElement>(null)
  const [message, report] = useState('')
  useEffect(() => { dialog.current?.showModal() }, [])
  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], {type:'application/json'}))
    link.download = 'oven-note-' + dateKey() + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  async function upload(file: File) {
    try {
      // JSON uses UTF-8 bytes, while browser storage can count UTF-16 code units.
      if (file.size > 16 * 1024 * 1024) {
        report('백업 파일은 16MB까지 가져올 수 있어요. 기존 기록은 그대로입니다.')
        return
      }
      const next = readBackup(JSON.parse(await file.text()))
      if (confirm('두 종목의 학습 기록을 이 파일 내용으로 교체할까요? 기존 기록을 유지하려면 먼저 내보내세요.')) {
        restore(next)
        close()
      }
    } catch {
      report('가져올 수 없습니다. 오븐노트 백업 파일과 저장 공간을 확인하세요. 기존 기록은 그대로입니다.')
    }
  }
  return <dialog ref={dialog} onClose={close} aria-label="설정">
    <div className="spread"><h2>설정 및 이용 안내</h2><button className="icon" aria-label="닫기" onClick={close}><X/></button></div>
    <h3>학습 기록 백업</h3>
    <p>기록은 현재 기기의 이 브라우저에만 저장되며 자동 동기화되지 않아요. 다른 기기로 옮기거나 브라우저 데이터를 지우기 전 파일로 내보내세요.</p>
    <div className="actions">
      <button className="secondary" onClick={download}><Download/>내보내기</button>
      <button className="secondary" onClick={() => document.getElementById('restore')?.click()}><Upload/>가져오기</button>
      <input id="restore" type="file" hidden accept=".json,application/json" onChange={e => {
        const file = e.target.files?.[0]
        if (file) void upload(file)
        e.target.value = ''
      }}/>
    </div>
    <div role="status">{message}</div>
    <AccessSettings/>
    <h3>학습 자료</h3>
    <p>현재 종목의 필기 {pool.length}문제는 큐넷 출제기준에 맞춰 AI로 새로 만든 비공식 연습문제예요. 배합 계산과 이론을 복습할 수 있도록 모의고사의 유형별 문항 수도 직접 정했어요.</p>
    <a href="https://github.com/lakoong/bb_test-public/blob/main/_reference/written.md" target="_blank" rel="noreferrer" className="link"><BookOpenText/>문제 제작 방법과 교재 이용 조건<ExternalLink/></a>
    <a href={'https://www.q-net.or.kr/crf005.do?id=crf00503s02&jmCd=' + (track === 'p' ? '7892' : '7893') + '&jmInfoDivCcd=B0'} target="_blank" rel="noreferrer" className="link"><BookOpenText/>{names[track]} 큐넷 출제기준<ExternalLink/></a>
    <p>실기 안내는 2026년 공개문제를 바탕으로 정리했습니다. 품목 이미지는 AI로 만든 예시이며 시험에서는 당일 문제지와 감독위원의 지시를 따르세요.</p>
    <a href={sources[track]} target="_blank" rel="noreferrer" className="link"><BookOpenText/>{names[track]} 실기 공개문제<ExternalLink/></a>
  </dialog>
}
