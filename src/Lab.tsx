import { useState } from 'react'
import { Check, ChevronDown, RotateCcw } from 'lucide-react'
import { cards, checkpoints, comparisons, plan, recall } from './data/lab'
import { clock, elapsed, emptyLog, saveTask, shuffle, toggle } from './study'
import { useClock, useStudy } from './store'
import type { Practical } from './types'
import './lab.css'

const replacements: Record<string, number> = { p09:0,b02:1,b10:2,b08:3,b15:4,b17:5,p20:6,b14:7,b04:8 }
function Picture({sheet, index, label}: {sheet:string, index:number, label:string}) {
  const cols = sheet === 'extra' || sheet === 'states' ? 3 : 4
  const rows = sheet === 'extra' ? 3 : cols === 3 || sheet === 'process' ? 4 : 5
  return <span className="labImage" role="img" aria-label={label + ' · AI 학습 예시'}>
    <img alt="" src={'./lab/'+sheet+'.webp'} style={{width:cols*100+'%',height:rows*100+'%',
      left:-(index%cols)*100+'%',top:-Math.floor(index/cols)*100+'%'}}/>
  </span>
}

export function Product({task}:{task:Practical}) {
  const index = replacements[task.id]
  return <Picture sheet={index == null ? task.id[0] : 'extra'} index={index ?? Number(task.id.slice(1))-1} label={task.name}/>
}

export function Brief({task}:{task:Practical}) {
  const [temp, tools, condition, ...items] = cards[task.id]
  return <section className="brief">
    <Product task={task}/>
    <div><strong>공개문제 핵심 조건</strong>
      <p>{temp && '표준 반죽 온도 '+temp+'℃ · '}{condition}</p>
      <p>{items.join(' · ')}</p>
      <p className="caption">연습 도구 예시 · {tools}</p></div>
    <small>AI 완성 예시 · 실제 모양과 수량은 당일 문제지와 감독위원 지시를 따르세요.</small>
  </section>
}

const photos: Record<string, [number, string, string]> = {
  weigh:[0,'영점 맞추기','빈 용기를 올리고 영점을 맞춰요. 재료를 바꿀 때마다 단위와 영점을 다시 살펴요.'],
  sift:[1,'가루 준비','덩어리가 남지 않게 체에 내려요. 서로 다른 가루는 계량 확인을 받은 뒤에 섞어요.'],
  temp:[2,'온도 확인','온도계 끝이 볼에 닿지 않도록 반죽 안쪽을 재요. 표면과 중심부의 차이도 살펴요.'],
  foam:[3,'전란 거품','거품기를 들어 반죽을 떨어뜨려요. 리본처럼 이어지고 자국이 잠시 남는지 봐요.'],
  fold:[4,'가루 섞기','볼을 돌리면서 주걱으로 바닥을 떠올려요. 마른 가루가 보이지 않으면 불필요하게 휘젓지 않아요.'],
  pan:[5,'팬에 나누기','팬별 중량과 표면 높이를 비교해요. 같은 팬에서도 한쪽에 몰리면 익는 속도가 달라져요.'],
  pipe:[6,'깍지 조절','깍지 높이와 누르는 힘을 일정하게 유지해요. 끝에서 먼저 힘을 뺀 뒤 깍지를 들어요.'],
  roll:[7,'두께 맞추기','중앙에서 바깥으로 밀고 방향을 돌려요. 가장자리와 가운데 두께를 비교해요.'],
  divide:[8,'분할','스크레이퍼로 끊어 저울에 올려요. 부족한 조각은 안쪽으로 감싸 표면을 매끄럽게 해요.'],
  rest:[9,'중간 발효','먼저 나눈 순서대로 놓고 마르지 않게 덮어요. 밀 때 자꾸 돌아오면 조금 더 쉬게 해요.'],
  loaf:[10,'말기','큰 기포를 정리하고 폭을 맞춰 말아요. 이음매가 풀리지 않게 붙여요.'],
  tin:[11,'식빵 팬 정렬','이음매를 아래로 향하게 해요. 서로 다른 높이로 부풀지 않게 말림과 간격을 맞춰요.'],
  mix:[12,'믹싱','한 덩이로 모이면서 볼 벽이 깨끗해지는 순간을 살펴요. 유지 투입 시점은 품목별 지시를 따라요.'],
  cream:[13,'크림 충전','가장자리에는 크림이 묻지 않게 여백을 둬요. 봉합한 부분이 벌어지지 않는지 살펴요.'],
  bake:[14,'굽기 관찰','오븐 창을 통해 색이 먼저 나는 곳을 살펴요. 바닥색과 옆면까지 확인해요.'],
  rack:[15,'식힘','식힘망에 간격을 두고 놓아 바닥에 수증기가 차는 것을 줄여요.'],
}
// Explicitly map photo lessons to the five saved manufacturing steps after weighing.
// A dash means the product's own written instructions are more specific than the photo.
const lessons: Record<string,string> = {
  p01:'butter emulsion fold temp -', p02:'- peaks fold temp pan',
  p03:'foam fold - - -', p04:'- peaks temp - -',
  p05:'foam fold - temp rack', p06:'sift - temp - rack',
  p07:'- - roll - rack', p08:'sift - - rack -',
  p09:'- - fold - rack', p10:'- peaks fold temp rack',
  p11:'butter emulsion temp - -', p12:'peaks fold - rack -',
  p13:'butter - roll - -', p14:'foam temp rack - -',
  p15:'- peaks temp - -', p16:'butter temp - - -',
  p17:'butter emulsion - pipe rack', p18:'- sift peaks temp -',
  p19:'- - - roll rack', p20:'foam temp rack - -',
  b01:'mix divide - proof -', b02:'mix - divide - bake',
  b03:'mix rise divide tin bake', b04:'mix rise divide - bake',
  b05:'mix divide - proof bake', b06:'mix - divide loaf bake',
  b07:'mix divide - - bake', b08:'mix - - - bake',
  b09:'mix divide loaf tin bake', b10:'mix divide - - bake',
  b11:'mix divide cream - bake', b12:'mix divide loaf proof rack',
  b13:'mix - divide - bake', b14:'mix divide rest tin rack',
  b15:'mix divide - proof bake', b16:'mix divide loaf proof rack',
  b17:'mix divide tin proof rack', b18:'mix - divide - bake',
  b19:'mix divide - - bake', b20:'mix divide loaf proof bake',
}
const states: typeof photos = {
  butter:[4,'버터 풀기','주걱으로 볼 벽에 눌러 단단한 덩어리를 풀어요. 설탕을 넣은 뒤 밝고 부드러운 결이 생기는지 봐요.'],
  emulsion:[5,'달걀 분리 예방','사진처럼 물기와 알갱이가 따로 보이면 다음 달걀을 넣기 전에 볼 벽을 긁어 고르게 섞어요. 버터와 달걀의 온도 차도 줄여요.'],
  peaks:[1,'머랭 확인','거품기를 멈추고 들어 올려 윤기와 뿔 모양을 확인해요. 사진은 끝이 휘는 예시예요. 단단한 뿔이 필요하면 짧게 더 올리며 확인해요.'],
  rise:[10,'1차 발효 관찰','처음 높이를 표시하고 부피가 커지는 속도를 관찰해요. 시간만 보고 다음 공정으로 넘어가지 않도록 표면의 긴장감과 탄력도 확인해요.'],
  proof:[11,'과발효 징후','사진은 발효가 지나쳐 꺼진 반죽의 예시예요. 부풀던 표면이 주름지기 전에 상태를 확인해요. 다음에는 더 짧은 간격으로 팽창과 탄력을 살펴요.'],
}

export function StepDetail({task, index}:{task:Practical,index:number}) {
  const key = index===0 ? 'weigh' : lessons[task.id].split(' ')[index-1]
  if (key==='-') return null
  const [pic, name, help] = states[key] ?? photos[key]
  return <details className="stepHelp"><summary className="spread">{name} 자세히 보기<ChevronDown/></summary>
    <div><Picture sheet={states[key]?'states':'process'} index={pic} label={name}/><p>{help}<small>AI 공정 예시</small></p></div>
  </details>
}

export function Compare() {
  const {track} = useStudy()
  const offset = track === 'p' ? 0 : 2
  return <section className="stack compare">
    <p className="caption">AI로 만든 상태 비교 예시예요. 품목마다 필요한 정도가 달라요.</p>
    {comparisons.slice(offset,offset+2).map(([name,a,b,c,tip],i) =>
      <article className="panel box" key={name}><h2>{name}</h2>
        <div className="triplet">{[a,b,c].map((label,j) => <div key={label}>
          <Picture sheet="states" index={(offset+i)*3+j} label={label}/><strong>{label}</strong>
        </div>)}</div><p>{tip}</p></article>)}
  </section>
}

function questions(products:Practical[]) {
  return shuffle(products).slice(0,10).map((task,i) => {
    const [temp] = cards[task.id]
    const [prompt,correct,...others] = recall[task.id]
    const types = [
      ['초기 계량 시간은?',task.measuringMinutes+'분',products.map(t=>t.measuringMinutes+'분')],
      ['시험 시간은?',task.minutes+'분',products.map(t=>t.minutes+'분')],
      [prompt,correct,others],
      ['표준 반죽 온도는?',temp+'℃',[20,22,23,24,25,27,30].map(x=>x+'℃')],
    ] as const
    const [title,answer,pool] = types[i%2===0 ? 2 : i===1 ? 0 : i===3 ? 1 : temp ? 3 : 2]
    const distractors = shuffle([...new Set(pool)].filter(x=>x!==answer)).slice(0,3)
    return {task,title,answer,options:shuffle([answer,...distractors])}
  })
}

export function Recall({products}:{products:Practical[]}) {
  const [set,replace] = useState(()=>questions(products))
  const [answers,pick] = useState<string[]>([])
  const [index,next] = useState(0)
  const wrong = set.filter((q,i)=>answers[i]!==q.answer)
  function restart(list:typeof set) { replace(list); pick([]); next(0) }
  if (index===set.length) return <section className="panel box stack">
    <h2>정답 {set.length-wrong.length} / {set.length}</h2>
    {wrong.map(q=><p key={q.task.id}><strong>{q.task.name} · {q.title}</strong><br/>{q.answer}</p>)}
    {!!wrong.length && <button className="primary" onClick={()=>restart(wrong)}>틀린 문제 다시 풀기</button>}
    <button className="secondary" onClick={()=>restart(questions(products))}>새 10문제</button>
  </section>
  const {task,title,answer,options} = set[index]
  const selected = answers[index]
  return <section className="panel box stack compact recall">
    <div className="spread"><b>실기 암기 퀴즈 · 연습용</b>{index+1} / {set.length}</div>
    <progress value={index+1} max={set.length}/>
    <h2>{task.name}의 {title}</h2>
    {options.map((opt,i)=><button key={opt} disabled={!!selected} onClick={()=>pick([...answers,opt])}
      className={'choice '+(!selected?'':opt===answer?'correct':selected===opt?'incorrect':'')}>
      <span>{i+1}</span>{opt}</button>)}
    {selected && <><p role="status">{answer===selected?'정답이에요.':'다시 기억해 두세요.'} 정답은 {answer}입니다.</p>
      <p className="caption">{cards[task.id].slice(2).join(' · ')}</p>
      <button className="primary" onClick={()=>next(index+1)}>{index+1===set.length?'결과 보기':'다음 문제'}</button></>}
  </section>
}

export function Submission({task}:{task:Practical}) {
  const [checked,set] = useState<number[]>([])
  const list = checkpoints(task)
  return <details className="submission">
    <summary className="spread">제출 전 자가점검 {checked.length} / {list.length}<ChevronDown/></summary>
    {list.map((item,i)=><label key={item}><input type="checkbox" checked={checked.includes(i)}
      onChange={()=>set(toggle(checked,i))}/>{item}</label>)}
    <small>이번 화면에서만 확인해요. 시험장 지시가 우선이에요.</small>
  </details>
}

export function Simulation({products,recipe}:{products:Practical[],recipe:(task:Practical)=>React.ReactNode}) {
  const [task,draw] = useState(()=>shuffle(products)[0])
  const {update,study} = useStudy()
  const [timer,setTimer] = useState(emptyLog().timer)
  const [splits,mark] = useState<number[]>([])
  const [checked,set] = useState<number[]>([])
  const [result,finish] = useState<number|null>(null)
  const [saved,save] = useState(false)
  const running = timer.started!==null
  const now = useClock(running)
  const limit = task.minutes*60000
  const time = result ?? elapsed(timer,now)
  const expired = time>=limit
  const list = checkpoints(task)
  const budgets = plan(task)
  const stages = [...task.steps.map(([title])=>title), '정리 및 제출']
  const pending = list.filter((_,i)=>!checked.includes(i))
  const started = running || timer.elapsed>0 || splits.length>0
  function reset() {
    if (started && !saved && !confirm('이번 모의시험 기록을 지우고 새로 뽑을까요?')) return
    draw(shuffle(products.filter(t=>t.id!==task.id))[0])
    setTimer(emptyLog().timer); mark([]); set([]); finish(null); save(false)
    window.scrollTo(0,0)
  }
  function total(i:number) { return clock(splits[i]-(splits[i-1]??0),true) }
  const report = ['[실기 모의시험] '+clock(time,true)+(expired?' 시간 초과':' 시간 내 제출'),
    ...splits.map((_,i)=>stages[i]+' '+total(i)),
    pending.length?'다시 확인 · '+pending.join(', '):'자가점검 완료'].join('\n')
  const note = study.work[task.id]?.note ?? ''
  const room = note.length + report.length + 1 <= 3000
  function storeResult() {
    update(s=>{
      const log = s.work[task.id] ?? emptyLog()
      const next = [log.note,report].filter(Boolean).join('\n')
      return next.length>3000 ? s : saveTask(s,task.id,{...log,note:next})
    })
    save(true)
  }
  return <div className="panel box stack mock">
    <div className="spread"><b>무작위 과제 · 연습용</b><button className="link" onClick={reset}><RotateCcw/>다시 뽑기</button></div>
    <div><h2>{task.name}</h2><p>{task.method} · 전체 {task.minutes}분 중 계량 {task.measuringMinutes}분</p></div>
    {result===null ? <>
      <Brief task={task}/>
      <div className={'mockWatch'+(started?' active':'')}>
        <strong>{expired?'제한 시간 종료':clock(limit-time,true)}</strong>
        <p>{time>=task.measuringMinutes*60000?'계량 시간 종료 · 제조와 정리':'계량 남은 시간 '+clock(task.measuringMinutes*60000-time)}</p>
        {!expired && <button className="primary" onClick={()=>setTimer({elapsed:elapsed(timer,Date.now()),started:running?null:Date.now()})}>
          {running?'계량 확인으로 일시정지':started?'계속하기':'모의시험 시작'}</button>}
      </div>
      <p className="caption">일반 연습과 별도로 진행해요. 실기 메뉴를 떠나거나 종목을 바꾸거나 새로고침하면 이번 모의시험이 종료돼요. 감독위원의 계량 확인 중에만 멈추세요.</p>
      <details className="paper" key={task.id}><summary className="spread">배합표 · 계량 확인<ChevronDown/></summary>
        <p>{task.steps[0][1]}</p>
        {recipe(task)}
      </details>
      <div><b>공정별 시간 기록</b><p className="caption">계량 외 시간은 연습용 배분 예시예요. 공정을 마칠 때마다 아래 버튼을 누르세요.</p></div>
      {stages.map((name,i)=><div key={name} className="spread stage">
        <span>{i+1}. {name}</span><b>{splits[i]!=null?total(i):'목표 '+budgets[i]+'분'}</b></div>)}
      {splits.length<task.steps.length && <button className="secondary" disabled={!running || expired}
        onClick={()=>mark([...splits,elapsed(timer,Date.now())])}><Check/>{stages[splits.length]} 완료</button>}
      <div className="submission"><b>제출 전 자가점검</b>
        {list.map((item,i)=><label key={item}><input type="checkbox" checked={checked.includes(i)} onChange={()=>set(toggle(checked,i))}/>{item}</label>)}
      </div>
      <button className="primary" disabled={!running && !expired} onClick={()=>{
        const end = elapsed(timer,Date.now())
        if (end<limit && (pending.length || splits.length<task.steps.length) && !confirm('기록하지 않은 공정이나 점검 항목이 있어요. 그대로 제출할까요?')) return
        if (splits.length===task.steps.length) mark([...splits,end])
        finish(end); setTimer({elapsed:end,started:null}); window.scrollTo(0,0)
      }}>{expired?'시간 초과 결과 확인':'제출하고 결과 보기'}</button>
    </> : <>
      <h3>자가점검 {checked.length} / {list.length}</h3>
      <p style={{whiteSpace:'pre-line'}}>{report}</p>
      <p className="caption">공식 점수와 무관한 연습 결과예요. 일반 연습 완료 횟수는 그대로 유지돼요.</p>
      <button disabled={saved || !room} className="primary" onClick={storeResult}>{saved?'연습 메모에 추가했어요':room?'연습 메모에 결과 추가':'메모 공간이 부족해요'}</button>
      <a className="link center" href={'#'+task.id}>품목별 작업 순서 복습하기</a>
    </>}
  </div>
}
