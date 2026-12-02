'use client'

import { useEffect, useState, type ReactNode } from 'react'

// Uygulama sadece iOS'ta, "Ana Ekrana Ekle" ile açılmış web app (standalone) olarak çalışır.
// Geliştirme modunda (next dev) kapı kapalıdır ki masaüstünde denenebilsin.
type State = { kind: 'checking' } | { kind: 'ok' } | { kind: 'blocked'; reason: 'not-ios' | 'not-standalone' }

function detect(): State {
  if (process.env.NODE_ENV !== 'production') return { kind: 'ok' }
  const ua = navigator.userAgent
  // iPadOS 13+ kendini "Macintosh" olarak tanıtır: dokunmatik ekranından ayırt edilir
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (!ios) return { kind: 'blocked', reason: 'not-ios' }
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  return standalone ? { kind: 'ok' } : { kind: 'blocked', reason: 'not-standalone' }
}

export function IosGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ kind: 'checking' })

  useEffect(() => {
    setState(detect())
  }, [])

  if (state.kind === 'checking') return null
  if (state.kind === 'ok') return <>{children}</>

  return (
    <main className="gate">
      {state.reason === 'not-ios' ? (
        <>
          <h1>Sadece iOS</h1>
          <p>Bu uygulama yalnızca iPhone / iPad&apos;de, ana ekrana eklenmiş web app olarak çalışır.</p>
        </>
      ) : (
        <>
          <h1>Ana ekrana ekle</h1>
          <p>Bu uygulama sadece web app olarak çalışır.</p>
          <ol>
            <li>Safari&apos;de Paylaş düğmesine bas</li>
            <li>&quot;Ana Ekrana Ekle&quot;yi seç</li>
            <li>Ana ekrandaki simgeden aç</li>
          </ol>
        </>
      )}
    </main>
  )
}
