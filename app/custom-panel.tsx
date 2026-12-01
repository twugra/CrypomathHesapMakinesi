'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { custom_on_start, custom_running, type CustomCtx } from '@/lib/custom'

type Line = { id: number; kind: 'out' | 'in' | 'ask' | 'err'; text: string }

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

export function CustomPanel({ active, startSignal }: { active: boolean; startSignal: number }) {
  const [lines, setLines] = useState<Line[]>([])
  const [value, setValue] = useState('')
  const [prompt, setPrompt] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState('')

  const inputRef = useRef<HTMLInputElement>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const idRef = useRef(0)
  const pendingAsk = useRef<((v: string) => void) | null>(null)
  const lastStart = useRef(0)
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const push = useCallback((kind: Line['kind'], text: string) => {
    setLines((l) => [...l.slice(-199), { id: ++idRef.current, kind, text }])
  }, [])

  const flash = useCallback((text: string) => {
    setStatus(text)
    if (statusTimer.current) clearTimeout(statusTimer.current)
    statusTimer.current = setTimeout(() => setStatus(''), 1600)
  }, [])

  const ctx: CustomCtx = useMemo(
    () => ({
      print: (text) => push('out', String(text)),
      clear: () => setLines([]),
      ask: (q) =>
        new Promise<string>((resolve) => {
          setPrompt(String(q))
          push('ask', String(q))
          pendingAsk.current = resolve
        }),
      copy: async (text) => {
        await writeClipboard(text)
        flash('kopyalandı')
      },
    }),
    [push, flash],
  )

  // custom-on-start: sekme açılınca
  useEffect(() => {
    if (!startSignal || startSignal === lastStart.current) return
    lastStart.current = startSignal
    setLines([])
    custom_on_start(ctx).catch((e) => push('err', String(e?.message ?? e)))
  }, [startSignal, ctx, push])

  // sekmeden çıkınca klavyeyi kapat
  useEffect(() => {
    if (!active) inputRef.current?.blur()
  }, [active])

  // log hep en alta
  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [lines, prompt])

  // custom-running: enter
  const submit = useCallback(async () => {
    const text = value
    setValue('')
    if (pendingAsk.current) {
      const resolve = pendingAsk.current
      pendingAsk.current = null
      setPrompt(null)
      push('in', text)
      resolve(text)
      return
    }
    push('in', text)
    try {
      await custom_running(ctx, { kb: text })
    } catch (e) {
      push('err', String((e as Error)?.message ?? e))
    }
  }, [value, ctx, push])

  const toggleKeyboard = () => {
    const el = inputRef.current
    if (!el) return
    if (open) el.blur()
    else el.focus() // kullanıcı jestinin içinde olmalı ki iOS klavyeyi açsın
  }

  const copy = async () => {
    const lastLine = [...lines].reverse().find((l) => l.kind === 'out' || l.kind === 'in')
    const text = value || lastLine?.text || ''
    if (!text) return flash('boş')
    try {
      await writeClipboard(text)
      flash('kopyalandı')
    } catch {
      flash('kopyalanamadı')
    }
  }

  const paste = async () => {
    const el = inputRef.current
    try {
      const text = await navigator.clipboard.readText()
      if (!text) return flash('pano boş')
      const start = el?.selectionStart ?? value.length
      const end = el?.selectionEnd ?? value.length
      setValue(value.slice(0, start) + text + value.slice(end))
      flash('yapıştırıldı')
    } catch {
      el?.focus()
      flash('izin yok: inputa uzun bas > yapıştır')
    }
  }

  // butonlar inputtan odağı çalmasın (klavye kapanmasın / toggle şaşmasın)
  const keepFocus = (e: React.MouseEvent) => e.preventDefault()

  return (
    <section className="pane pane-custom" aria-label="Custom">
      <div className="screen">
        <div className="screen-head">
          <span>custom</span>
          <span className="screen-status" aria-live="polite">{status}</span>
        </div>
        <div className="log" ref={logRef}>
          {lines.map((l) => (
            <p key={l.id} className={`log-line log-${l.kind}`}>
              {l.kind === 'in' ? '> ' : l.kind === 'ask' ? '? ' : l.kind === 'err' ? '! ' : ''}
              {l.text}
            </p>
          ))}
        </div>
        <label className="prompt-row">
          <span className="prompt-mark">{prompt ? `${prompt} ` : '>'}</span>
          <input
            ref={inputRef}
            className="prompt-input"
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void submit()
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
        </label>
      </div>

      <div className="actions">
        <div className="actions-top">
          <button type="button" className="act" onMouseDown={keepFocus} onClick={copy}>Kopyala</button>
          <button type="button" className="act" onMouseDown={keepFocus} onClick={paste}>Yapıştır</button>
        </div>
        <button type="button" className="act act-main" onMouseDown={keepFocus} onClick={toggleKeyboard}>
          {open ? 'Klavyeyi kapat' : 'Klavyeyi aç'}
        </button>
      </div>
    </section>
  )
}
