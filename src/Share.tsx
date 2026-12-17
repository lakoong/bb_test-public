import { useEffect, useState } from 'react'
import { Copy, Download, Share2 } from 'lucide-react'

// Neither a local network address nor the learner's current route belongs in a shared link.
const home = 'https://lakoong.github.io/bb_test-public/'
const qr = './oven-note-qr.png'

// A URL download can bypass the service worker on iOS. Save the local bytes instead.
function SaveImage({file, qrCode = false}: {file:File, qrCode?:boolean}) {
  const [href, setHref] = useState('')
  useEffect(() => {
    const url = URL.createObjectURL(file)
    setHref(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  if (!href) return null
  return <a className={qrCode ? 'link center' : 'secondary'} href={href} download={file.name}>
    <Download/>{qrCode ? 'QR 코드 저장' : '이미지 저장'}
  </a>
}

export function ShareApp() {
  const [message, report] = useState('')
  const [code, setCode] = useState<File>()
  useEffect(() => {
    fetch(qr).then(async response => {
      if (!response.ok) throw new Error('QR unavailable')
      setCode(new File([await response.blob()], 'oven-note-qr.png', {type:'image/png'}))
    }).catch(() => report('QR 코드를 저장할 수 없어요. 아래 주소를 복사해 주세요.'))
  }, [])
  async function copy() {
    try {
      await navigator.clipboard.writeText(home)
      report('링크를 복사했어요.')
    } catch {
      report('위 주소를 길게 눌러 복사하세요.')
    }
  }
  async function share() {
    report('')
    try {
      await navigator.share({title:'오븐노트', text:'제과·제빵기능사 필기와 실기, 오븐노트에서 함께 연습해요.', url:home})
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) report('공유 창을 열지 못했어요. 링크를 복사해 보내세요.')
    }
  }
  return <div className="appShare">
    <p>카메라로 QR 코드를 비추면 오븐노트가 열려요. 내 학습 기록은 공유되지 않아요.</p>
    <img src={qr} alt="오븐노트 공개 앱 접속 QR 코드"/>
    {code && <SaveImage file={code} qrCode/>}
    <div className="publicUrl">{home}</div>
    <div className="actions">
      <button className="secondary" onClick={copy}><Copy/>링크 복사</button>
      {typeof navigator.share === 'function' && <button className="primary" onClick={share}><Share2/>공유하기</button>}
    </div>
    <p aria-live="polite">{message}</p>
  </div>
}

interface Result {
  track: string
  mode: string
  score: number
  correct: number
  total: number
}

async function picture(path:string) {
  const image = new Image()
  image.src = path
  await image.decode()
  return image
}

async function drawCard({track, mode, score, correct, total}: Result) {
  const [mascot, code] = await Promise.all([picture('./oven-mascot.webp'), picture(qr), document.fonts.ready])
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1080
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  function text(value:string, x:number, y:number, size:number, weight = 700, color = '#38231b') {
    ctx!.fillStyle = color
    ctx!.font = weight + ' ' + size + 'px "Oven Note Sans", sans-serif'
    ctx!.fillText(value, x, y)
  }
  ctx.fillStyle = '#ffebc6'
  ctx.fillRect(0, 0, 1080, 1080)
  ctx.fillStyle = '#fffdf8'
  ctx.fillRect(0, 772, 1080, 308)
  text(track + '  /  ' + mode, 80, 134, 51)
  text('필기 연습 결과', 82, 209, 36, 600, '#715c4e')
  text(score + '점', 68, 475, 181, 850, '#ae4816')
  text(total + '문제 중 ' + correct + '문제 정답', 81, 585, 47)
  ctx.drawImage(mascot, 510, 315, 570, 380)
  text('오븐노트', 80, 920, 74, 850, '#863711')
  text('제과·제빵기능사 필기와 실기 함께 연습해요', 82, 990, 35, 550)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(code, 772, 803, 246, 246)
  const src = canvas.toDataURL('image/png')
  const bytes = Uint8Array.from(atob(src.split(',')[1]), char => char.charCodeAt(0))
  const file = new File([bytes], 'oven-note-result.png', {type:'image/png'})
  return {src, file}
}

export function ResultCard({track, mode, score, correct, total}: Result) {
  const [image, setImage] = useState<Awaited<ReturnType<typeof drawCard>>>()
  const [message, report] = useState('')
  useEffect(() => {
    let closed = false
    drawCard({track, mode, score, correct, total}).then(card => {
      if (!closed) setImage(card)
    }).catch(() => report('이미지를 만들지 못했어요. 결과 화면을 캡처해 주세요.'))
    return () => { closed = true }
  }, [track, mode, score, correct, total])
  async function share() {
    if (!image) return
    report('')
    try {
      await navigator.share({files:[image.file]})
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) report('이미지를 저장한 뒤 보내세요.')
    }
  }
  if (!image) return <p aria-live="polite">{message || '결과 이미지를 만들고 있어요.'}</p>
  return <>
    <img className="resultCard" src={image.src} alt={track + ' ' + mode + ' ' + score + '점, ' + total + '문제 중 ' + correct + '문제 정답'}/>
    <p>위 이미지에 보이는 내용만 공유돼요. QR 코드는 오븐노트 홈으로 연결됩니다.</p>
    <div className="actions">
      <SaveImage file={image.file}/>
      {navigator.canShare?.({files:[image.file]}) && <button className="primary" onClick={share}><Share2/>공유하기</button>}
    </div>
    <p aria-live="polite">{message}</p>
  </>
}
