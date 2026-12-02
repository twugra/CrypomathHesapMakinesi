'use client'

import { useEffect, useState } from 'react'
import { Calculator } from './calculator'
import { CustomPanel } from './custom-panel'

type Tab = 'calc' | 'custom'

const items: { id: Tab; label: string }[] = [
  { id: 'calc', label: 'Hesap makinesi' },
  { id: 'custom', label: 'Crypto' },
]

// Hesap makinesi sekmesinin doğal boyutu (px):
//   genişlik : .stage padding 16×2 + .pane-calc 360                      = 392
//   yükseklik: topbar 48 + padding 16 + ekran 124 + boşluk 12 + tuşlar 296 + padding 16 = 512
const TARGET = { w: 392, h: 512 }
const TOL = 10

function useSizeHint() {
  const [hint, setHint] = useState<{ ok: boolean; text: string } | null>(null)
  useEffect(() => {
    const coarse = window.matchMedia('(pointer: coarse)')
    const check = () => {
      if (coarse.matches) {
        setHint(null) // telefon / tablet: pencere boyutu ayarlanamaz
        return
      }
      const w = window.innerWidth
      const h = window.innerHeight
      const dw = w - TARGET.w
      const dh = h - TARGET.h
      if (Math.abs(dw) <= TOL && Math.abs(dh) <= TOL) {
        setHint({ ok: true, text: 'boyut tamam ✓' })
        return
      }
      const big = dw > TOL || dh > TOL
      const small = dw < -TOL || dh < -TOL
      const verb = big && small ? 'ayarla' : big ? 'küçült' : 'büyüt'
      setHint({ ok: false, text: `ekranı ${verb}: ${w}×${h} → ${TARGET.w}×${TARGET.h}` })
    }
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])
  return hint
}

export function AppShell() {
  const [tab, setTab] = useState<Tab>('custom')
  const [menuOpen, setMenuOpen] = useState(false)
  const [startSignal, setStartSignal] = useState(1) // 1: ilk açılışta da custom_on_start çalışsın

  const select = (next: Tab) => {
    setMenuOpen(false)
    if (next === tab) return
    setTab(next)
    if (next === 'custom') setStartSignal((s) => s + 1) // custom-on-start
  }

  // iOS: klavye açılınca görünür alana sığ
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const root = document.documentElement
    const sync = () => {
      root.style.setProperty('--app-h', `${vv.height}px`)
      root.style.setProperty('--app-top', `${vv.offsetTop}px`)
    }
    sync()
    vv.addEventListener('resize', sync)
    vv.addEventListener('scroll', sync)
    return () => {
      vv.removeEventListener('resize', sync)
      vv.removeEventListener('scroll', sync)
    }
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const sizeHint = useSizeHint()

  return (
    <div className="app">
      <header className="topbar" data-no-calc>
        <button
          type="button"
          className="menu-btn"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span className="menu-icon" aria-hidden="true" />
          <span>Menü</span>
        </button>
        <span className={`topbar-title${sizeHint && !sizeHint.ok ? ' is-warn' : ''}`} role="status">
          {sizeHint ? sizeHint.text : 'En iyi performans için ekranı olabildiğince küçült'}
        </span>

        {menuOpen && (
          <>
            <div className="menu-scrim" onClick={() => setMenuOpen(false)} />
            <nav className="menu" role="menu" aria-label="Menü">
              {items.map((i) => (
                <button
                  key={i.id}
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  aria-current={i.id === tab ? 'page' : undefined}
                  onClick={() => select(i.id)}
                >
                  {i.label}
                </button>
              ))}
            </nav>
          </>
        )}
      </header>

      <main className="stage">
        <div className="stage-slot" hidden={tab !== 'calc'}>
          <Calculator active={tab === 'calc'} />
        </div>
        <div className="stage-slot stage-slot-custom" hidden={tab !== 'custom'}>
          <CustomPanel active={tab === 'custom'} startSignal={startSignal} />
        </div>
      </main>
    </div>
  )
}
