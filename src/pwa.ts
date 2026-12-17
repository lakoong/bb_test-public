import { useEffect, useState } from 'react'

interface InstallEvent extends Event {
  prompt(): Promise<void>
}

const standalone = window.matchMedia('(display-mode: standalone)')
const inApp = () => standalone.matches || (navigator as Navigator & {standalone?:boolean}).standalone === true

// Keep the one-use prompt even if the browser offers installation before React mounts.
let promptEvent: InstallEvent | null = null
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault()
  promptEvent = event as InstallEvent
})
export function useInstall() {
  const [installed, setInstalled] = useState(inApp)
  const [available, setAvailable] = useState(!!promptEvent)
  useEffect(() => {
    function installedNow() {
      promptEvent = null
      setAvailable(false)
      setInstalled(true)
    }
    const offered = () => { setInstalled(false); setAvailable(true) }
    const modeChanged = () => setInstalled(inApp())
    window.addEventListener('appinstalled', installedNow)
    window.addEventListener('beforeinstallprompt', offered)
    standalone.addEventListener('change', modeChanged)
    return () => {
      window.removeEventListener('appinstalled', installedNow)
      window.removeEventListener('beforeinstallprompt', offered)
      standalone.removeEventListener('change', modeChanged)
    }
  }, [])
  async function install() {
    const offer = promptEvent
    if (!offer) return
    promptEvent = null
    setAvailable(false)
    try {
      await offer.prompt()
    } catch {
      // The manual steps remain available when a browser withdraws its prompt.
    }
  }
  return { installed, available, install }
}

type Offline = 'checking' | 'ready' | 'unavailable'
type Update = 'none' | 'waiting' | 'applying' | 'reload' | 'failed'

function serviceWorkers() {
  // Some browsers expose the property but block access when site data is disabled.
  try { return navigator.serviceWorker } catch { return undefined }
}

export function useOffline() {
  const [offline, setOffline] = useState<Offline>('checking')
  const [online, setOnline] = useState(navigator.onLine)
  const [update, setUpdate] = useState<Update>('none')
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>()

  useEffect(() => {
    const sw = serviceWorkers()
    if (!import.meta.env.PROD || !sw) {
      setOffline('unavailable')
      return
    }
    let reg: ServiceWorkerRegistration | undefined
    let active = sw.controller
    const listeners = new AbortController()
    const options = { signal: listeners.signal }
    let channel: MessageChannel | undefined
    let timeout: number
    const checkCache = () => {
      clearTimeout(timeout)
      channel?.port1.close()
      timeout = window.setTimeout(() => setOffline('unavailable'), 15000)
      if (!sw.controller) return
      channel = new MessageChannel()
      channel.port1.onmessage = event => {
        clearTimeout(timeout)
        channel?.port1.close()
        setOffline(event.data === true ? 'ready' : 'unavailable')
      }
      sw.controller.postMessage('CHECK_OFFLINE', [channel.port2])
    }
    const controllerChanged = () => {
      // Another tab can activate the worker. Never reload an open quiz or workshop.
      if (active && sw.controller !== active) setUpdate('reload')
      active = sw.controller
      checkCache()
    }
    const observe = () => {
      const worker = reg?.installing
      if (reg?.waiting && sw.controller) setUpdate('waiting')
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && sw.controller) setUpdate('waiting')
        if (worker.state === 'redundant' && !sw.controller) setOffline('unavailable')
      }, options)
    }
    const refresh = () => {
      if (document.hidden) return
      setOnline(navigator.onLine)
      checkCache()
      if (navigator.onLine) void reg?.update().catch(() => {})
    }
    sw.addEventListener('controllerchange', controllerChanged, options)
    window.addEventListener('online', refresh, options)
    window.addEventListener('offline', refresh, options)
    document.addEventListener('visibilitychange', refresh, options)
    checkCache()
    sw.register('./sw.js', {updateViaCache:'none'}).then(result => {
      if (listeners.signal.aborted) return
      reg = result
      setRegistration(reg)
      reg.addEventListener('updatefound', observe, options)
      observe()
    }).catch(() => { if (!sw.controller) setOffline('unavailable') })
    return () => {
      listeners.abort()
      clearTimeout(timeout)
      channel?.port1.close()
    }
  }, [])

  useEffect(() => {
    if (update !== 'applying') return
    const timeout = window.setTimeout(() => setUpdate('failed'), 15000)
    return () => clearTimeout(timeout)
  }, [update])

  function apply() {
    if (update === 'reload') return location.reload()
    if (!registration?.waiting) return setUpdate('failed')
    setUpdate('applying')
    registration.waiting.postMessage('APPLY_UPDATE')
  }
  return { offline, online, update, apply }
}
