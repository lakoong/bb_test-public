import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Check, CircleCheck, CircleHelp, CloudDownload, Download, ExternalLink, MessageSquareText, RefreshCw, Share2, WifiOff, X } from 'lucide-react'
import { useInstall, useOffline } from './pwa'
import { useStudy } from './store'
import { ShareApp } from './Share'

type Device = ReturnType<typeof useInstall> & ReturnType<typeof useOffline>
const Access = createContext<Device | null>(null)
export function AccessProvider({children}: {children: ReactNode}) {
  const device = { ...useInstall(), ...useOffline() }
  return <Access.Provider value={device}>{children}</Access.Provider>
}

export function Sheet({title, close, children}: {title:string, close:()=>void, children:ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog className="accessSheet" ref={ref} aria-label={title} onClose={close}>
    <div className="spread"><h2>{title}</h2><button className="icon" aria-label="닫기" onClick={() => ref.current?.close()}><X/></button></div>
    {children}
  </dialog>
}

function OfflineLabel() {
  const {offline, online} = useContext(Access)!
  const Icon = offline === 'ready' ? online ? CircleCheck : WifiOff : offline === 'checking' ? CloudDownload : CircleHelp
  return <span className={'offlineLabel ' + offline} aria-live="polite">
    <Icon/>{offline === 'ready' ? online ? '오프라인 사용 가능' : '오프라인 학습 중'
      : offline === 'checking' ? '오프라인 준비 중' : '오프라인 준비 안 됨'}
  </span>
}

function InstallGuide() {
  const {installed, available, install, offline} = useContext(Access)!
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const [apple, setApple] = useState(ios)
  return <>
    {installed ? <p className="installed"><Check/>홈 화면 앱을 사용 중이거나 설치를 마쳤어요.</p> : <>
      <p>홈 화면에서 오븐노트 아이콘을 눌러 바로 공부할 수 있어요. 설치 없이도 모든 학습 기능을 쓸 수 있습니다.</p>
      {available && <button className="primary full" onClick={install}><Download/>지금 설치하기</button>}
      <div className="chips devices" role="group" aria-label="설치할 기기">
        <button aria-pressed={apple} onClick={() => setApple(true)}>아이폰·아이패드</button>
        <button aria-pressed={!apple} onClick={() => setApple(false)}>갤럭시·안드로이드</button>
      </div>
      {apple ? <ol>
        <li><b>Safari</b>에서 오븐노트를 열고 <b>공유</b>를 누르세요. 공유가 안 보이면 더 보기 메뉴를 여세요.</li>
        <li><b>홈 화면에 추가</b>를 선택하세요.</li>
        <li><b>웹 앱으로 열기</b>가 보이면 켠 다음 <b>추가</b>를 누르세요.</li>
      </ol> : <ol>
        <li><b>Chrome</b>에서 오븐노트를 열고 오른쪽 위 <b>⋮</b> 메뉴를 누르세요.</li>
        <li><b>설치 및 바로가기 만들기</b> 또는 <b>홈 화면에 추가</b>를 선택하세요.</li>
        <li><b>설치</b> 또는 <b>추가</b>를 누르세요.</li>
      </ol>}
      <p>홈 화면 앱에서 기록이 보이지 않으면 기존 브라우저의 설정에서 기록을 내보낸 뒤 앱에서 가져오세요.</p>
    </>}
    <div className="offlineHelp">
      <OfflineLabel/>
      <p>{offline === 'ready' ? '문제 풀이와 실기 연습을 인터넷 없이 이어 갈 수 있어요. 외부 참고 자료는 연결이 필요해요.'
        : offline === 'checking' ? '앱이 학습 자료를 저장하고 있어요. 이 화면에서 잠시 기다려 주세요.'
        : '인터넷에 연결하고 공개 앱을 일반 브라우저에서 다시 열어 보세요. 저장 공간과 사이트 데이터 허용 여부도 확인하세요. PC의 와이파이 주소로 접속할 때는 서버를 켜 두세요.'}</p>
    </div>
  </>
}

export function AccessSettings() {
  return <>
    <h3>설치와 오프라인 학습</h3>
    <InstallGuide/>
    <h3>의견과 오류 제보</h3>
    <p>GitHub 로그인 후 직접 제출하면 내용이 공개됩니다. 개인정보나 백업 파일은 올리지 마세요.</p>
    <a className="link" href="https://github.com/lakoong/bb_test-public/issues/new" target="_blank" rel="noreferrer">
      <MessageSquareText/>의견 보내기 · 오류 제보<ExternalLink/>
    </a>
  </>
}

export function HomeTools() {
  const {installed, update, apply} = useContext(Access)!
  const {storageWarning} = useStudy()
  const [panel, setPanel] = useState<'install'|'share'|null>(null)
  const requested = useRef(false)
  useEffect(() => {
    if (requested.current && update === 'reload' && !storageWarning) location.reload()
    if (update === 'failed') requested.current = false
  }, [update, storageWarning])

  return <>
    {update !== 'none' && <div className="updateNotice" aria-live="polite">
      <p>{storageWarning ? '업데이트 전에 설정에서 학습 기록을 내보내세요.'
        : update === 'failed' ? '업데이트를 마치지 못했어요. 오븐노트 탭을 모두 닫고 다시 열어 주세요.'
        : update === 'reload' ? '새 버전으로 바뀌었어요. 이 탭을 새로고침하세요.'
        : '새 버전이 준비됐어요. 업데이트하면 홈을 다시 엽니다.'}</p>
      {!storageWarning && <button className="link" disabled={update === 'applying'} onClick={() => {
        requested.current = true
        apply()
      }}><RefreshCw/>{update === 'reload' ? '새로고침' : update === 'applying' ? '적용 중' : update === 'failed' ? '다시 시도' : '업데이트'}</button>}
    </div>}
    <div className="accessBar">
      <button className="link installLink" onClick={() => setPanel('install')}>
        {installed ? <><Check/>설치 완료</> : <><Download/>오븐노트 설치하기</>}
      </button>
      <OfflineLabel/>
      <button className="link shareLink" onClick={() => setPanel('share')}><Share2/>친구에게 공유</button>
    </div>
    {panel === 'install' && <Sheet title={installed ? '설치와 오프라인 학습' : '오븐노트 설치하기'} close={() => setPanel(null)}><InstallGuide/></Sheet>}
    {panel === 'share' && <Sheet title="친구에게 공유" close={() => setPanel(null)}><ShareApp/></Sheet>}
  </>
}
