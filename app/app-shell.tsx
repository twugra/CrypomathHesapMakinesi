'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import { Calculator } from './calculator'
import { CustomPanel } from './custom-panel'

type Tab = 'calc' | 'custom'

const items: { id: Tab; label: string }[] = [
  { id: 'calc', label: 'Hesap makinesi' },
  { id: 'custom', label: 'Crypto' },
]

const TOL = 6 // px

type Refs = {
  topbar: RefObject<HTMLElement | null>
  stage: RefObject<HTMLElement | null>
  calc: RefObject<HTMLElement | null>
}

// Hesap makinesi sekmesinin doğal boyutunu DOM'dan ölç: topbar + stage padding + hesap makinesi panosu.
// (hesap makinesi sekmesi gizliyken de yerleşimde kalır, bkz. .stage-slot.is-off)
function measureTarget({ topbar, stage, calc }: Refs) {
  const pane = calc.current?.querySelector<HTMLElement>('.pane-calc')
  if (!pane || !topbar.current || !stage.current) return null
  const st = getComputedStyle(stage.current)
  const padX = parseFloat(st.paddingLeft) + parseFloat(st.paddingRight)
  const padY = parseFloat(st.paddingTop) + parseFloat(st.paddingBottom)
  const natW = parseFloat(getComputedStyle(pane).maxWidth) || pane.offsetWidth // pane pencereye göre daralır, max-width doğal genişlik
  return {
    w: Math.ceil(natW + padX),
    h: Math.ceil(topbar.current.offsetHeight + padY + pane.offsetHeight),
  }
}

function useSizeHint(refs: Refs) {
  const [hint, setHint] = useState<{ ok: boolean; text: string } | null>(null)
  useEffect(() => {
    const check = () => {
      const standalone =
        (navigator as Navigator & { standalone?: boolean }).standalone === true ||
        window.matchMedia('(display-mode: standalone)').matches
      if (window.screen.width <= 600 || standalone) {
        setHint(null) // telefon / web app: pencere boyutu ayarlanamaz
        return
      }
      const t = measureTarget(refs)
      if (!t) return
      const w = window.innerWidth
      const h = window.innerHeight
      const dw = w - t.w
      const dh = h - t.h
      if (Math.abs(dw) <= TOL && Math.abs(dh) <= TOL) {
        setHint({ ok: true, text: 'boyut tamam ✓' })
        return
      }
      const big = dw > TOL || dh > TOL
      const small = dw < -TOL || dh < -TOL
      const verb = big && small ? 'ayarla' : big ? 'küçült' : 'büyüt'
      setHint({ ok: false, text: `Pencereyi ${verb}: şu an ${w}×${h}, olması gereken ${t.w}×${t.h}` })
    }
    check()
    window.addEventListener('resize', check)
    const ro = new ResizeObserver(check)
    if (refs.calc.current) ro.observe(refs.calc.current)
    if (refs.topbar.current) ro.observe(refs.topbar.current)
    return () => {
      window.removeEventListener('resize', check)
      ro.disconnect()
    }
  }, [refs])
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

  const topbarRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLElement>(null)
  const calcRef = useRef<HTMLDivElement>(null)
  const refs = useRef<Refs>({ topbar: topbarRef, stage: stageRef, calc: calcRef }).current
  const sizeHint = useSizeHint(refs)

  return (
    <div className="app">
      <header className="topbar" data-no-calc ref={topbarRef}>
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

      {sizeHint && !sizeHint.ok && (
        <div className="size-warn" role="alert">
          {sizeHint.text}
        </div>
      )}

      <main className="stage" ref={stageRef}>
        <div className={`stage-slot${tab !== 'calc' ? ' is-off' : ''}`} ref={calcRef}>
          <Calculator active={tab === 'calc'} />
        </div>
        <div className="stage-slot stage-slot-custom" hidden={tab !== 'custom'}>
          <CustomPanel active={tab === 'custom'} startSignal={startSignal} />
        </div>
      </main>
    </div>
  )
}
