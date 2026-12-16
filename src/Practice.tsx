import { Fragment, useEffect, useState } from 'react'
import { ArrowLeft, Check, ChevronDown, ChevronRight, Clock3, Dices, ExternalLink, Lightbulb, Pause, Play, RotateCcw, Search } from 'lucide-react'
import { practical } from './data/practical'
import { formulas } from './data/formulas'
import { examRules, laterIngredients } from './data/guidance'
import { TaskSave } from './Overview'
import { go, useClock, useStudy } from './store'
import { clock, elapsed, emptyLog, saveTask, sources, toggle } from './study'
import type { Practical } from './types'
import type { Log } from './study'
import { Brief, Compare, Product, Recall, Simulation, StepDetail, Submission } from './Lab'

function ExamGuide() {
  const { track } = useStudy()
  return <details className="panel rules">
    <summary className="spread">시험 전 확인할 위생·실격·감점 기준<ChevronDown/></summary>
    <div>
      {examRules.map(([title, text]) => <p key={title}><strong>{title}</strong>{text}</p>)}
      <a className="link" href={sources[track]} rel="noreferrer" target="_blank">2026년 큐넷 실기 공개문제<ExternalLink/></a>
    </div>
  </details>
}

export function Practice() {
  const { track, study } = useStudy()
  const [mode, setMode] = useState(0)
  const [filter, select] = useState('전체')
  const [query, search] = useState('')
  const products = practical.filter(task => task.id.startsWith(track))
  const now = useClock(products.some(t => study.work[t.id]?.timer.started != null))
  const normalized = (s: string) => s.replaceAll(/\s/g, '').replace('마들렌', '마드레느').replace('쉬폰','시퐁').replace('시폰','시퐁')
  const results = products.filter(t => {
    const log = study.work[t.id]
    return normalized(t.name + t.method).includes(normalized(query))
      && (filter === '전체' || (filter === '즐겨찾기' && log?.saved) || (filter === '연습 완료' && log?.times)
        || (filter === '연습 중' && log && !log.finished && (log.checks.length || log.weighed.length || log.timer.started || log.timer.elapsed)))
  })
  return <div className="stack">
    <div className="labModes" role="group" aria-label="실기 학습 방식">
      {['품목 도감','상태 비교','모의시험','암기 퀴즈'].map((label,i)=>
        <button key={label} aria-pressed={mode===i} onClick={()=>setMode(i)}>{label}</button>)}
    </div>
    <div hidden={mode!==2}><Simulation products={products} recipe={task=><MockRecipe task={task}/>}/></div>
    {mode===1 ? <Compare/> : mode===2 ? null : mode===3 ? <Recall products={products}/> : <>
    <div className="spread filters">
      <label className="search"><Search/><input type="search" aria-label="품목 검색" value={query} onChange={e => search(e.target.value)} placeholder="품목이나 제조법 검색"/></label>
      <button disabled={!results.length} className="secondary" onClick={() => go(results[Math.floor(Math.random() * results.length)].id)}><Dices/>랜덤 뽑기</button>
    </div>
    <div className="chips">{['전체','즐겨찾기','연습 중','연습 완료'].map(f =>
      <button key={f} onClick={() => select(f)} aria-pressed={filter === f}>{f}{f === '전체' ? ' ' + products.length : ''}</button>)}</div>
    <ExamGuide/>
    <div className="spread labCount"><b>품목 {results.length}개</b><small>AI 완성 예시 · 실제 제출 모양은 문제지 확인</small></div>
    {results.length ? <section className="taskGrid">{results.map(t => {
      const log = study.work[t.id]
      return <article className="panel task" key={t.id}>
        <a href={'#' + t.id}>
          <Product task={t}/>
          <div><small className="accent">{log?.finished ? '✓ 완료' : '과제 '+t.id.slice(1)}{log?.times ? ' · '+log.times+'회':''}</small>
            <h3>{t.name}</h3><p><Clock3/>{t.minutes}분 · {t.method}</p>
            {log?.timer.started != null && (elapsed(log.timer, now) < t.minutes * 60000
              ? <small className="accent">타이머 진행 중</small> : <small className="overdue">제한 시간 종료</small>)}
          </div>
        </a>
        <TaskSave id={t.id}/>
      </article>
    })}</section> : <div className="panel empty"><h2>해당하는 품목이 없어요</h2>
      <button className="secondary" onClick={() => {search('');select('전체')}}>모든 품목 보기</button></div>}
    <a className="link center" href={sources[track]} target="_blank" rel="noreferrer">2026년 큐넷 실기 공개문제<ExternalLink/></a>
    </>}
  </div>
}

function MockRecipe({task}:{task:Practical}) {
  const [log,set] = useState(emptyLog)
  return <Recipe task={task} log={log} patch={partial=>set({...log,...partial})}/>
}

function Recipe({task, log, patch}: {task: Practical, log: Log, patch: (partial: Partial<Log>) => void}) {
  const rows = formulas[task.id]
  const later = laterIngredients[task.id]
  const initial = later?.[0] ?? rows.length
  const weighed = log.weighed.filter(i => i < initial).length
  const [hide, flip] = useState(false)
  const [revealed, reveal] = useState<number[]>([])
  return <>
    <div className="spread"><strong>초기 계량 {weighed} / {initial}</strong>
      <button className="link" onClick={() => {flip(!hide);reveal([])}}>{hide ? '모두 보기' : '중량 가리기'}</button></div>
    {later && <p className="weighNote">{later[1]}</p>}
    {hide && <p className="caption">중량을 떠올린 다음 가려진 칸을 눌러 확인하세요.</p>}
    <table className="recipe">
      <thead><tr><th>재료</th><th>비율(%)</th><th>중량(g)</th></tr></thead>
      <tbody>{rows.map(([name, g, percent, section], i) => <Fragment key={i}>
        {i === initial && <tr className="separate"><th colSpan={3}>별도 계량 {log.weighed.length - weighed} / {rows.length - initial}</th></tr>}
        {section && <tr><th colSpan={3}>{section}</th></tr>}
        <tr>
          <td><label><input type="checkbox" disabled={log.finished} checked={log.weighed.includes(i)}
            onChange={() => patch({weighed:toggle(log.weighed,i)})}/>{name}</label></td>
          <td>{percent}</td><td>{hide ? <button className="link" onClick={() => reveal(toggle(revealed,i))}>{revealed.includes(i) ? g : '확인'}</button> : g}</td>
        </tr>
      </Fragment>)}</tbody>
    </table>
    <p className="caption">괄호 속 숫자는 공개문제에 함께 표시된 중량입니다. 두 수를 더하지 마세요. 실제 계량은 당일 문제지와 감독위원 안내를 따르세요.</p>
  </>
}

export function Workshop({task}: {task: Practical}) {
  const { study, update, track } = useStudy()
  const log = study.work[task.id] ?? emptyLog()
  const [tab, change] = useState(0)
  const { timer, finished, checks } = log
  const running = timer.started !== null
  const now = useClock(running)
  const elapsedMs = elapsed(timer, now)
  const left = task.minutes * 60000 - elapsedMs
  const measure = task.measuringMinutes * 60000 - elapsedMs
  const complete = checks.length === task.steps.length
  useEffect(() => {
    if (!running || left > 0) return
    update(s => {
      const current = s.work[task.id]
      if (current?.timer !== timer) return s
      return saveTask(s, task.id, { ...current, timer: { elapsed: task.minutes * 60000, started: null } })
    })
  }, [left, running, task, timer, update])
  function patch(partial: Partial<Log>) {
    update(s => saveTask(s, task.id, { ...(s.work[task.id] ?? emptyLog()), ...partial }))
  }
  function reset() {
    if (!finished && !confirm('이번 연습의 타이머와 체크 표시를 초기화할까요? 메모와 완료 횟수는 그대로 유지됩니다.')) return
    patch({...emptyLog(), note: log.note, times: log.times, saved: log.saved})
    change(0)
    window.scrollTo(0,0)
  }
  function stop() {
    return { elapsed: elapsed(timer, Date.now()), started: null }
  }
  return <div className="stack">
    <div className="spread"><a className="link" href="#practice"><ArrowLeft/>실기 연습</a><TaskSave id={task.id}/></div>
    <div><h1>{task.name}</h1><p className="caption">{task.method} · 시험 {task.minutes}분 (계량 {task.measuringMinutes}분 포함)</p></div>
    <div className="workshop">
      <aside className="stack">
        <section className={'panel box timer' + (running && left > 0 ? ' ticking' : '')}>
          <b>{finished ? '연습 완료 · 누적 ' + log.times + '회' : '실기 타이머'}</b>
          <div className={'digits' + (left <= 0 ? ' overdue' : '')}>{clock(left, true)}</div>
          <span>{left <= 0 ? '제한 시간 종료' : measure > 0 ? '계량 남은 시간 ' + clock(measure) : '계량 시간 종료 · 제조 및 정리'}</span>
          <div className="actions">
            {finished ? <button className="primary" onClick={reset}><RotateCcw/>다시 연습하기</button> : <>
              <button className="primary" disabled={left <= 0} onClick={() => patch({ timer: running ? stop() : {...timer, started:Date.now()} })}>
                {running ? <Pause/> : <Play/>}{running ? '일시정지' : timer.elapsed ? '계속하기' : '시작'}
              </button>
              <button className="secondary" onClick={() => { if (confirm('타이머만 처음으로 돌릴까요?')) patch({timer:emptyLog().timer}) }} aria-label="타이머 초기화"><RotateCcw/></button>
            </>}
          </div>
          {!finished && <p>감독위원이 계량을 확인하는 동안은 일시정지하세요.</p>}
        </section>
        <section className="panel box tips"><h3><Lightbulb/>체크 포인트</h3>
          {task.tips.map(t => <p key={t}>{t}</p>)}
          <a href={sources[track]} rel="noreferrer" target="_blank" className="link">큐넷 공개문제<ExternalLink/></a>
        </section>
        <ExamGuide/>
      </aside>
      <section className="panel box guide">
        <div className="tabs">{['작업 순서','배합표','연습 메모'].map((label,i) => <button key={label} aria-pressed={tab === i} onClick={() => change(i)}>{label}</button>)}</div>
        {tab === 0 ? <>
          <Brief task={task}/>
          <div className="spread"><b>공정 체크리스트</b><b className="accent">{checks.length} / {task.steps.length}</b></div>
          <progress value={checks.length} max={task.steps.length}/>
          {task.steps.map(([title,text],i) => <div key={i} className="labStep"><label className="step">
            <input type="checkbox" disabled={finished} checked={checks.includes(i)} onChange={() => patch({checks:toggle(checks,i)})}/>
            <span><strong>{i+1}. {title}</strong><span>{text}</span></span>
          </label><StepDetail task={task} index={i}/></div>)}
          <Submission key={String(finished)} task={task}/>
          {!finished ? <>
            <button disabled={!complete} className="primary full" onClick={() => {
              patch({timer:stop(),finished:true,times:log.times+1})
              window.scrollTo(0,0)
            }}><Check/>{complete ? '연습 완료 기록하기' : '모든 단계를 체크하면 완료할 수 있어요'}</button>
            <button className="link center" onClick={reset}>연습 초기화</button>
          </> : <button className="primary full" onClick={reset}><RotateCcw/>다시 연습하기</button>}
        </> : tab === 1 ? <Recipe task={task} log={log} patch={patch}/> : <>
          <label><b>나만의 연습 메모</b>
            <textarea placeholder="반죽 상태, 굽는 시간, 다음 연습 때 기억할 점을 적어 보세요." value={log.note} maxLength={3000} onChange={e => patch({note:e.target.value})}/>
          </label>
          <div className="spread caption"><span>이 기기에 자동 저장</span><span>{log.note.length} / 3000</span></div>
        </>}
      </section>
      <a className="link center" href="#practice">다른 품목 연습하기<ChevronRight/></a>
    </div>
  </div>
}
