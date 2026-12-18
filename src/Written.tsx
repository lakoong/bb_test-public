import { useState } from 'react'
import { ArrowLeft, ArrowRight, Bookmark, Check, ChevronDown, ChevronRight, CircleCheck, CircleX, Clock3, ExternalLink, RotateCcw, Share2, Timer } from 'lucide-react'
import { Sheet } from './Access'
import { ResultCard } from './Share'
import { activeSet, answer, available, byId, clock, dateKey, expiry, labels, names, questionAt, rate, retired, retiredSet, selectDaily, submit, taken, toggle, wrong } from './study'
import type { Day, Question, Session, Slot } from './study'
import { go, useStudy } from './store'

export function Written() {
  const { pool, start, study, now } = useStudy()
  const [category, choose] = useState('전체')
  const options = ['전체', ...new Set(pool.map(q => q.category))]
  const [n, size] = useState(10)
  const qs = pool.filter(q => category === '전체' || q.category === category)
  const active = activeSet(study.session)
  return <div className="stack">
    <p className="caption">오븐노트가 AI를 활용해 만든 비공식 연습문제 {pool.length}개예요. 실제 필기 기출문제는 제공하지 않아요.</p>
    {retiredSet(study.session) && <a className="link" href="#quiz">이전 필기 세트 기록 보기<ChevronRight/></a>}
    {active && <a className="resume spread" href="#quiz"><span>{labels[active.type]} 이어 풀기 · {taken(active)} / {active.rows.length}</span><ChevronRight/></a>}
    <div className="columns">
      <section className="panel box">
        <h2>유형별 문제 풀이</h2>
        <p className="caption">답을 고르면 정답과 해설을 바로 볼 수 있어요.</p>
        <h3>문제 유형</h3>
        <div className="chips">{options.map(cat => <button key={cat} aria-pressed={category === cat} onClick={() => choose(cat)}>{cat}</button>)}</div>
        <h3>문제 수</h3>
        <div className="chips">{[5,10,20,0].map(x => <button key={x} aria-pressed={(n > qs.length ? 0 : n) === x} disabled={x > qs.length} onClick={() => size(x)}>{x ? x + '문제' : '전체 ' + qs.length + '문제'}</button>)}</div>
        <button className="primary full" onClick={() => start('practice', selectDaily(qs, study, dateKey(now), n || qs.length))}>{Math.min(n || qs.length, qs.length)}문제 풀기<ArrowRight/></button>
      </section>
      <div className="stack">
        <section className="panel box mock">
          <span className="tile examTile"><Timer/></span>
          <h2>실전 모의고사</h2>
          <h3>60문제 · 60분 · 4지선다</h3>
          <p>제한 시간 안에 답을 고르고 제출하세요. 36문제 이상 맞히면 합격 기준인 60점에 도달해요. 시간이 끝나면 자동 채점되고 미응답은 오답으로 처리됩니다.</p>
          <button className="secondary full" onClick={() => active?.type === 'mock' ? go('quiz') : start('mock')}>{active?.type === 'mock' ? '모의고사 이어 풀기' : '모의고사 시작'}<ArrowRight/></button>
          {study.session?.type === 'mock' && study.session.done && !retiredSet(study.session) &&
            <a className="link center" href="#quiz">최근 모의고사 결과 보기<ChevronRight/></a>}
        </section>
      </div>
    </div>
  </div>
}

function Save({id}: {id: string}) {
  const { study, update } = useStudy()
  const saved = study.bookmarks.includes(id)
  return <button aria-label="문제 북마크" className="icon save" aria-pressed={saved}
    onClick={() => update(s => ({...s, bookmarks: toggle(s.bookmarks, id)}))}>
    <Bookmark fill={saved ? 'currentColor' : 'none'}/>
  </button>
}

function Reference({ q }: { q: Question }) {
  const legacy = q.version !== byId[q.id].version
  if (legacy) return <small>이전 버전의 연습문제예요. 다시 풀 때는 수정된 문제가 나와요.</small>
  return <div className="reference">
    <small>창작 연습문제 · {q.reviewed.replaceAll('-', '.')} 자료 확인</small>
    <a className="link" href={q.reference[1]} target="_blank" rel="noreferrer">참고 자료 · {q.reference[0]}<ExternalLink/></a>
  </div>
}

type ListProps = { ids: string[], session?: Session, misses?: Day['misses'] }
export function ReviewList({ ids, session, misses }: ListProps) {
  const { study } = useStudy()
  const history = ids.filter(retired)
  return <div className="stack compact">{ids.filter(available).map(id => {
    const m = study.marks[id]
    const row = session?.rows.find(r => r.id === id)
    const miss = misses?.[id]
    const q = questionAt(id, row?.rev ?? miss?.rev ?? m?.rev ?? byId[id].version)
    const last = row ? row.pick : miss ? miss.last : m?.last
    return <div key={id} className="panel reviewItem">
      <Save id={id}/>
      <details>
        <summary><small>{q.category}{miss && ' · 오답 ' + miss.count + '회'}</small><span>{q.prompt}<ChevronDown/></span></summary>
        <div className="explain">
          {last !== undefined && last !== 0 && <p>{miss ? '이날 마지막 오답' : '내 답'} · {last === null ? '미응답' : q.answers[last]}</p>}
          <strong>정답 · {q.answers[0]}</strong>
          <p>{q.why}</p>
          {m && !miss && <small>누적 {m.attempts}회 풀이 · {m.correct}회 정답</small>}
          <Reference q={q}/>
        </div>
      </details>
    </div>
  })}
    {history.length > 0 && <details className="panel box">
      <summary>제공이 끝난 문제 {history.length}개 · 기록 보기</summary>
      <p className="caption">문제 내용은 더 이상 제공하지 않아요. 기존 번호와 풀이 기록은 그대로 남아 있어요.</p>
      {history.map(id => {
        const mark = study.marks[id]
        const miss = misses?.[id]
        return <div key={id} className="spread">
          <span>{id} · {miss ? '이날 오답 ' + miss.count + '회' : mark
            ? '누적 ' + mark.attempts + '회 풀이 · ' + mark.correct + '회 정답' : '풀이 전'}</span>
          {study.bookmarks.includes(id) && <Save id={id}/>}
        </div>
      })}
    </details>}
  </div>
}

export function Review() {
  const { study, start } = useStudy()
  const [tab, change] = useState(0)
  const ids = Object.keys(study.marks).sort((a,b) => study.marks[b].at - study.marks[a].at)
  const tabs = [
    {name:'오답 노트', ids: ids.filter(id => study.marks[id].last !== 0), info:'마지막에 틀린 문제예요. 다시 맞히면 오답 노트에서 빠져요.'},
    {name:'북마크', ids: [...study.bookmarks].reverse(), info:'문제를 풀 때 북마크를 누르면 여기에 모여요.'},
  ]
  const list = tabs[tab]
  const active = activeSet(study.review)
  const practice = list.ids.filter(available)
  return <div className="stack">
    {retiredSet(study.review) && <a className="link" href="#review-quiz">이전 복습 세트 기록 보기<ChevronRight/></a>}
    {active && <a className="resume spread" href="#review-quiz"><span>복습 이어 풀기 · {taken(active)} / {active.rows.length}</span><ChevronRight/></a>}
    <div className="chips">{tabs.map((t,i) => <button key={i} aria-pressed={i === tab} onClick={() => change(i)}>{t.name} {t.ids.length}</button>)}</div>
    {list.ids.length ? <>
      {!!practice.length && <div className="spread reviewHead"><p className="caption">{list.info}</p><button className="primary" onClick={() => start('review', practice)}>{practice.length}문제 다시 풀기<ArrowRight/></button></div>}
      <ReviewList key={tab} ids={list.ids}/>
    </> : <section className="panel empty">
      <span className="tile studyTile"><CircleCheck/></span>
      <h2>{tab ? '북마크한 문제가 없어요' : '오답 노트가 비어 있어요'}</h2>
      <p>{list.info}</p><a href="#written" className="secondary">필기 학습하기<ArrowRight/></a>
    </section>}
  </div>
}

function Results({s}: {s: Session}) {
  const { start, track } = useStudy()
  const [sharing, setSharing] = useState(false)
  const misses = wrong(s)
  const n = s.rows.length
  const score = rate(n - misses.length, n)
  const [all, setAll] = useState(!misses.length)
  return <div className="narrow stack">
    <section className="panel box result">
      <span className="tag">{labels[s.type]} 완료</span>
      <h1>{score}점</h1>
      <h3>{n}문제 중 {n - misses.length}문제 정답</h3>
      {s.type === 'mock' && <p>{score >= 60 ? '합격 기준을 달성했어요.' : '합격 기준은 60점이에요.'} 미응답 {n - taken(s)}문제</p>}
      <div className="actions">
        <a href="#home" className="secondary">홈으로</a>
        <button className="primary" onClick={() => start('review', misses.length ? misses : s.rows.map(r => r.id))}><RotateCcw/>{misses.length ? '오답만 다시 풀기' : '다시 풀기'}</button>
      </div>
      <button className="link resultShare" onClick={() => setSharing(true)}><Share2/>결과 이미지 공유</button>
    </section>
    {sharing && <Sheet title="결과 이미지 공유" close={() => setSharing(false)}>
      <ResultCard track={names[track]} mode={labels[s.type]} score={score} correct={n - misses.length} total={n}/>
    </Sheet>}
    <div className="spread"><h2>문제 해설</h2>{!!misses.length && <button className="link" onClick={() => setAll(!all)}>{all ? '오답만 보기' : '전체 보기'}</button>}</div>
    <ReviewList ids={all ? s.rows.map(r => r.id) : misses} session={s}/>
  </div>
}
export function Quiz({session:s}: {session: Session}) {
  const slot: Slot = s.type === 'review' ? 'review' : 'session'
  const { update, now, track, study } = useStudy()
  if (retiredSet(s)) return <section className="narrow panel box stack">
    <h1>이전 {labels[s.type]} 기록</h1>
    <p>제공이 끝난 문제가 있어 이 세트는 다시 풀 수 없어요. 채점된 결과는 누적 기록에 남아요.</p>
    <p>{s.rows.length}문제 중 {taken(s)}문제에 답했어요. {s.done
      ? '정답 ' + (s.rows.length - wrong(s).length) + '개'
      : '새 세트를 시작하기 전까지 선택한 답안은 백업에 남아요.'}</p>
    <a href="#written" className="primary">새 연습문제 보기<ArrowRight/></a>
    <a className="link" href="#records">학습 기록 보기</a>
  </section>
  if (s.done) return <Results s={s}/>
  const mock = s.type === 'mock'
  const i = s.index
  const row = s.rows[i]
  const q = questionAt(row.id, row.rev)
  const reveal = !mock && row.pick !== null
  const last = i === s.rows.length - 1
  const n = taken(s)
  function move(index: number) {
    update(prev => prev[slot] === s ? {...prev, [slot]: {...s,index}} : prev)
    window.scrollTo(0, 0)
  }
  function finish() {
    if (!mock || confirm('답안을 제출할까요? 미응답 ' + (60-n) + '문제는 오답으로 처리됩니다.')) {
      const at = Date.now()
      update(prev => prev[slot] === s ? submit(prev, at, slot) : prev)
      window.scrollTo(0, 0)
    }
  }
  return <div className="narrow stack quiz">
    <div className="spread"><a className="link" href={slot === 'review' ? '#review' : '#written'}><ArrowLeft/>나가기</a><strong>{names[track]} · {labels[s.type]}</strong>
      {mock ? <span className="link countdown"><Clock3/>{clock(expiry(s) - now)}</span> : <Save id={row.id}/>}
    </div>
    {slot === 'review' && study.session?.type === 'mock' && !retiredSet(study.session) && <a className="link center" href="#quiz">
      {study.session.done ? '채점된 모의고사 보기' : '모의고사 진행 중 · ' + clock(expiry(study.session) - now)}<ChevronRight/>
    </a>}
    <section className="panel box" key={s.started + '-' + i}>
      <div className="spread"><strong className="accent">문제 {i+1} / {s.rows.length}</strong><span className="tag">{q.category}</span></div>
      <progress value={n} max={s.rows.length}/>
      <h1>{q.prompt}</h1>
      <div className="stack compact">{row.order.map((idx,k) => {
        const correct = reveal && idx === 0
        const picked = row.pick === idx
        return <button key={k} aria-pressed={picked} disabled={reveal} onClick={() => {
          const at = Date.now()
          update(prev => prev[slot] === s ? answer(prev, i, idx, at, slot) : prev)
        }}
          className={'choice ' + (correct ? 'correct' : picked ? reveal ? 'incorrect' : 'selected' : '')}>
          <span>{k+1}</span>{q.answers[idx]}{correct ? <CircleCheck/> : picked && reveal ? <CircleX/> : null}
        </button>
      })}</div>
      {reveal && <div className="explain" role="status">
        <strong>{row.pick === 0 ? '정답이에요!' : '정답은 ' + (row.order.indexOf(0)+1) + '번이에요.'}</strong>
        <p>{q.why}</p>
        <Reference q={q}/>
      </div>}
      <div className="actions">
        {mock && <button className="secondary" disabled={!i} onClick={() => move(i-1)}>이전</button>}
        <button className="primary" disabled={!mock && !reveal} onClick={() => last ? finish() : move(i+1)}>
          {last ? mock ? '답안 제출' : '결과 보기' : '다음 문제'}<ArrowRight/>
        </button>
      </div>
    </section>
    {mock && <section className="panel box">
      <div className="spread"><b>답안지 · {n} / 60</b><button className="link" onClick={finish}>답안 제출</button></div>
      <div className="sheet">{s.rows.map((r,k) => <button key={r.id} onClick={() => move(k)} aria-current={k === i} className={r.pick !== null ? 'filled' : ''}>{k+1}{r.pick !== null && <Check size={12}/>}</button>)}</div>
    </section>}
    <p className="caption center">{mock ? '화면을 나가도 시간이 흐릅니다. 미응답 문제는 번호를 눌러 다시 풀 수 있어요.'
      : slot === 'review' ? '복습 노트에서 이어 풀 수 있어요.' : '홈이나 필기 학습에서 이어 풀 수 있어요.'}</p>
  </div>
}
