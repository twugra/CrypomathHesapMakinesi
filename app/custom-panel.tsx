'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { custom_on_start, custom_running, type CustomCtx } from '@/lib/custom'

// Ekran hesap makinesiyle aynı: üstte küçük satır, altta büyük satır.
//  - soru bekleniyorsa ve bir şey yazılmadıysa: soru altta (büyük), üstte son girilen
//  - yazmaya başlayınca: soru üste çıkar, yazılan alta iner
//  - çok satırlı çıktı: iki satır birden kullanılır, Enter ile 2'şer satır ilerler
const CHUNK = 28 // alt satıra en küçük puntoda sığan karakter sayısı
const CHAR_W = 0.6 // monospace: karakter genişliği ≈ 0.6em
const MIN_FONT = 10

class Cancelled extends Error {}

type Row = { text: string; src: number }
type Pending = { resolve: (v: string) => void; reject: (e: Error) => void }

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return
  } catch {
    // iOS / izinsiz ortam: eski yöntem
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'
  document.body.appendChild(ta)
  ta.select()
  ta.setSelectionRange(0, text.length)
  const ok = document.execCommand('copy')
  document.body.removeChild(ta)
  if (!ok) throw new Error('copy failed')
}

// uzun satırı ekrana sığan parçalara böl (mümkünse boşluktan)
function wrap(text: string, size = CHUNK): string[] {
  let rest = [...text.replace(/\s+$/, '')]
  const out: string[] = []
  while (rest.length > size) {
    let cut = -1
    for (let i = size; i > size / 2; i--) {
      if (rest[i] === ' ') {
        cut = i
        break
      }
    }
    if (cut > 0) {
      out.push(rest.slice(0, cut).join('').trimEnd())
      rest = rest.slice(cut + 1)
    } else {
      out.push(rest.slice(0, size).join(''))
      rest = rest.slice(size)
    }
  }
  out.push(rest.join(''))
  return out
}

// hesap makinesiyle aynı 4×5 tuş takımı
const KEYS: readonly (readonly [string, string])[] = [
  ['AC', 'ac'], ['⌫', 'back'], ['◀', 'prev'], ['▶', 'next'],
  ['7', 'ch'], ['8', 'ch'], ['9', 'ch'], ['Kopyala', 'copy'],
  ['4', 'ch'], ['5', 'ch'], ['6', 'ch'], ['Yapıştır', 'paste'],
  ['1', 'ch'], ['2', 'ch'], ['3', 'ch'], ['Klavye', 'kbd'],
  ['Menü', 'menu'], ['0', 'ch'], ['.', 'ch'], ['↵', 'enter'],
]

const KEY_CLASS: Record<string, string> = {
  ch: 'key-digit',
  menu: 'key-clear key-text',
  back: 'key-clear',
  ac: 'key-clear',
  prev: 'key-clear',
  next: 'key-clear',
  copy: 'key-operator key-text',
  paste: 'key-operator key-text',
  kbd: 'key-operator key-text',
  enter: 'key-equals',
}

const KEY_LABEL: Record<string, string> = {
  ac: 'Temizle / iptal',
  back: 'Sil',
  prev: 'Önceki sayfa',
  next: 'Sonraki sayfa',
  menu: 'Komut menüsü',
  enter: 'Enter',
}

export function CustomPanel({ active, startSignal }: { active: boolean; startSignal: number }) {
  const [buf, setBuf] = useState<string[]>([]) // son çalıştırmanın çıktısı
  const [echo, setEcho] = useState('') // en son girilen yazı (üst satırda "son sayı" gibi durur)
  const [question, setQuestion] = useState<string | null>(null)
  const [value, setValue] = useState('')
  const [page, setPage] = useState(0)
  const [kbOpen, setKbOpen] = useState(false)
  const [status, setStatus] = useState('')
  const [box, setBox] = useState({ w: 326, max: 48 })

  const inputRef = useRef<HTMLInputElement>(null)
  const bottomRef = useRef<HTMLOutputElement>(null)
  const pending = useRef<Pending | null>(null)
  const lastStart = useRef(0)
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const flash = useCallback((text: string) => {
    setStatus(text)
    if (statusTimer.current) clearTimeout(statusTimer.current)
    statusTimer.current = setTimeout(() => setStatus(''), 1600)
  }, [])

  const ctx: CustomCtx = useMemo(
    () => ({
      print: (text) => {
        const s = String(text)
        if (!s.trim()) return // boş satır ekranda yer kaplamasın
        setBuf((b) => [...b.slice(-199), s])
        setPage(0)
      },
      clear: () => {
        setBuf([])
        setEcho('')
        setPage(0)
      },
      ask: (q) =>
        new Promise<string>((resolve, reject) => {
          pending.current?.reject(new Cancelled())
          pending.current = { resolve, reject }
          setQuestion(String(q).trim())
          setPage(0)
        }),
      copy: async (text) => {
        await writeClipboard(text)
        flash('kopyalandı')
      },
    }),
    [flash],
  )

  // ── ölçü: alt satır sığsın diye puntoyu küçült ─────────────
  useEffect(() => {
    const measure = () => {
      setBox({
        w: bottomRef.current?.clientWidth || 326,
        max: Math.min(48, Math.max(36, window.innerWidth * 0.11)), // hesap makinesi: clamp(36px, 11vw, 48px)
      })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [active])

  // ── custom_on_start: sekme açılınca ────────────────────────
  useEffect(() => {
    if (!startSignal || startSignal === lastStart.current) return
    lastStart.current = startSignal
    pending.current?.reject(new Cancelled())
    pending.current = null
    setBuf([])
    setEcho('')
    setQuestion(null)
    setValue('')
    setPage(0)
    custom_on_start(ctx).catch((e) => ctx.print('! ' + String(e?.message ?? e)))
  }, [startSignal, ctx])

  // ── ekranda ne görünüyor ───────────────────────────────────
  const rows: Row[] = useMemo(() => {
    const r: Row[] = []
    buf.forEach((t, i) => wrap(t).forEach((c) => r.push({ text: c, src: i })))
    if (question !== null) wrap(question).forEach((c) => r.push({ text: c, src: -1 }))
    return r
  }, [buf, question])

  const pageCount = Math.max(1, Math.ceil(rows.length / 2))
  const p = Math.min(page, pageCount - 1)
  const atEnd = p >= pageCount - 1
  const typing = value !== ''
  const start = Math.max(0, Math.min(p * 2, rows.length - 2))

  let top = ''
  let bottom = ''
  let bottomSrc = -1
  if (typing) {
    top = question ?? 'komut'
    bottom = value
  } else if (rows.length >= 2) {
    top = rows[start].text
    bottom = rows[start + 1].text
    bottomSrc = rows[start + 1].src
  } else if (rows.length === 1) {
    top = echo
    bottom = rows[0].text
    bottomSrc = rows[0].src
  } else {
    top = echo
  }
  const multi = !typing && rows.length >= 2

  const chars = [...bottom]
  if (typing && chars.length > CHUNK) bottom = '…' + chars.slice(-(CHUNK - 1)).join('')
  const len = [...bottom].length
  const fontSize = Math.max(MIN_FONT, Math.min(box.max, box.w / ((len + 1) * CHAR_W)))

  const label = typing
    ? question !== null
      ? 'cevap'
      : 'komut'
    : pageCount > 1
      ? `${question !== null && atEnd ? 'soru' : 'crypto'} ${p + 1}/${pageCount}${atEnd ? '' : ' ↵'}`
      : question !== null
        ? 'soru'
        : 'crypto'

  // ── eylemler ───────────────────────────────────────────────
  const run = useCallback(
    (text: string) => {
      custom_running(ctx, { kb: text }).catch((e: unknown) => {
        if (e instanceof Cancelled) return
        ctx.print('! ' + String((e as Error)?.message ?? e))
      })
    },
    [ctx],
  )

  // Enter: yazı yoksa ve okunmamış sayfa varsa ilerlet; yoksa gönder
  const submit = useCallback(() => {
    if (value === '' && !atEnd) {
      setPage(p + 1)
      return
    }
    const waiting = pending.current
    if (!waiting && value.trim() === '') return // boş komut: bir şey yapma
    const text = value
    setValue('')
    setBuf([])
    setPage(0)
    if (text !== '') setEcho(text)
    if (waiting) {
      pending.current = null
      setQuestion(null)
      waiting.resolve(text)
    } else {
      run(text)
    }
  }, [value, atEnd, p, run])

  // AC: önce yazıyı sil, sonra soruyu iptal et, sonra ekranı temizle
  const ac = useCallback(() => {
    if (value !== '') {
      setValue('')
      return
    }
    if (pending.current) {
      pending.current.reject(new Cancelled())
      pending.current = null
      setQuestion(null)
      flash('iptal')
    }
    setBuf([])
    setEcho('')
    setPage(0)
  }, [value, flash])

  const copy = async () => {
    let text = value
    if (!text) {
      const srcLine = bottomSrc >= 0 ? buf[bottomSrc] : ''
      const i = srcLine.indexOf(': ')
      text = (i >= 0 ? srcLine.slice(i + 2) : srcLine).trim() || echo
    }
    if (!text) return flash('boş')
    try {
      await writeClipboard(text)
      flash('kopyalandı')
    } catch {
      flash('kopyalanamadı')
    }
  }

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (!text) return flash('pano boş')
      setValue((v) => v + text.replace(/\s*\r?\n\s*/g, ' '))
      flash('yapıştırıldı')
    } catch {
      inputRef.current?.focus()
      flash('izin yok: uzun bas > yapıştır')
    }
  }

  // Menü: bekleyen soruyu iptal edip komut listesini göster
  const openMenu = () => {
    pending.current?.reject(new Cancelled())
    pending.current = null
    setQuestion(null)
    setValue('')
    setBuf([])
    setPage(0)
    setEcho('menu')
    run('menu')
  }

  const toggleKeyboard = () => {
    const el = inputRef.current
    if (!el) return
    if (kbOpen) el.blur()
    else el.focus() // kullanıcı jestinin içinde olmalı ki iOS klavyeyi açsın
  }

  const press = (label: string, type: string) => {
    if (type === 'ch') setValue((v) => v + label)
    else if (type === 'menu') openMenu()
    else if (type === 'back') setValue((v) => [...v].slice(0, -1).join(''))
    else if (type === 'ac') ac()
    else if (type === 'prev') setPage(Math.max(0, p - 1))
    else if (type === 'next') setPage(Math.min(pageCount - 1, p + 1))
    else if (type === 'copy') void copy()
    else if (type === 'paste') void paste()
    else if (type === 'kbd') toggleKeyboard()
    else if (type === 'enter') submit()
  }

  // ── klavye / odak ──────────────────────────────────────────
  const latest = useRef({ submit, ac })
  useEffect(() => {
    latest.current = { submit, ac }
  })

  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    if (!active) {
      el.blur()
      return
    }
    if (!window.matchMedia('(pointer: coarse)').matches) el.focus() // masaüstü: direkt yazılsın
  }, [active])

  // masaüstü: odak input'ta değilken de tuşlar ekrana yazsın
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t === inputRef.current || t?.closest('[data-no-calc]')) return
      if (e.key === 'Enter') {
        if (t?.tagName === 'BUTTON') return
        e.preventDefault()
        latest.current.submit()
      } else if (e.key === 'Escape') latest.current.ac()
      else if (e.key.length === 1 || e.key === 'Backspace') inputRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  // butonlar inputtan odağı çalmasın (klavye kapanmasın)
  const keepFocus = (e: React.MouseEvent) => e.preventDefault()

  return (
    <section className="pane pane-custom" aria-label="Crypto">
      <section
        className="display-panel"
        aria-live="polite"
        aria-atomic="true"
        onClick={() => inputRef.current?.focus()}
      >
        <div className="display-head">
          <span className="display-label">{label}</span>
          <span className="display-status">{status}</span>
          <button
            type="button"
            className="head-btn"
            aria-pressed={kbOpen}
            onMouseDown={keepFocus}
            onClick={(e) => {
              e.stopPropagation()
              toggleKeyboard()
            }}
          >
            klavye
          </button>
        </div>
        <p className={`expression-line${multi ? ' is-multi' : ''}`}>{top}</p>
        <output ref={bottomRef} className="calculator-display" style={{ fontSize }} aria-label={`Ekran: ${bottom}`}>
          {bottom}
          <i className="caret" aria-hidden="true" />
        </output>
      </section>

      <input
        ref={inputRef}
        className="hidden-input"
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => setKbOpen(true)}
        onBlur={() => setKbOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          } else if (e.key === 'Escape') {
            ac()
          }
        }}
        enterKeyHint="go"
        inputMode="text"
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        aria-label="Yazı girişi"
      />

      <div className="keypad" aria-label="Crypto tuşları" onMouseDown={keepFocus}>
        {KEYS.map(([label, type]) => (
          <button
            key={type === 'ch' ? label : type}
            type="button"
            className={`calc-key ${KEY_CLASS[type]}`}
            onClick={() => press(label, type)}
            aria-label={KEY_LABEL[type] ?? label}
          >
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}
