'use client'

import { useEffect, useState } from 'react'
import { Calculator } from './calculator'
import { CustomPanel } from './custom-panel'

type Tab = 'calc' | 'custom'

const items: { id: Tab; label: string }[] = [
  { id: 'calc', label: 'Hesap makinesi' },
  { id: 'custom', label: 'Crypto' },
]

export function AppShell() {
  const [tab, setTab] = useState<Tab>('custom')
  const [menuOpen, setMenuOpen] = useState(false)
  const [startSignal, setStartSignal] = useState(0)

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

  const current = items.find((i) => i.id === tab)!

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
        <span className="topbar-title">En iyi performans için ekranı olabildiğince küçült</span>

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
