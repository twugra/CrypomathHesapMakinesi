'use client'

import { useCallback, useEffect, useState } from 'react'
type Operator = '+' | '−' | '×' | '÷'

const keys = [
  ['AC', 'clear'], ['±', 'sign'], ['%', 'percent'], ['÷', 'operator'],
  ['7', 'digit'], ['8', 'digit'], ['9', 'digit'], ['×', 'operator'],
  ['4', 'digit'], ['5', 'digit'], ['6', 'digit'], ['−', 'operator'],
  ['1', 'digit'], ['2', 'digit'], ['3', 'digit'], ['+', 'operator'],
  ['', 'spacer'], ['0', 'digit'], ['.', 'decimal'], ['=', 'equals'],
] as const

export function Calculator({ active = true }: { active?: boolean }) {
  const [display, setDisplay] = useState('0')
  const [stored, setStored] = useState<number | null>(null)
  const [operator, setOperator] = useState<Operator | null>(null)
  const [waiting, setWaiting] = useState(false)
  const [expression, setExpression] = useState('')
  const [history, setHistory] = useState<string[]>([])

  const remember = (value: string) => setHistory((items) => [...items.slice(-19), value])
  const clear = () => { setDisplay('0'); setStored(null); setOperator(null); setWaiting(false); setExpression('') }
  const inputDigit = (digit: string) => {
    setDisplay((current) => waiting || current === '0' ? digit : current.length < 14 ? current + digit : current)
    setWaiting(false)
  }
  const calculate = (a: number, b: number, op: Operator) => {
    if (op === '+') return a + b
    if (op === '−') return a - b
    if (op === '×') return a * b
    return b === 0 ? NaN : a / b
  }
  const chooseOperator = (next: Operator) => {
    const value = Number(display)
    if (operator && !waiting && stored !== null) {
      const result = calculate(stored, value, operator)
      const formatted = Number.isFinite(result) ? String(Number(result.toPrecision(10))) : 'Hata'
      setDisplay(formatted); setStored(Number.isFinite(result) ? result : null)
      setExpression(`${formatted} ${next}`)
    } else {
      setStored(value); setExpression(`${display} ${next}`)
    }
    setOperator(next); setWaiting(true)
  }
  const equals = () => {
    if (operator === null || stored === null) return
    const result = calculate(stored, Number(display), operator)
    const formatted = Number.isFinite(result) ? String(Number(result.toPrecision(10))) : 'Hata'
    remember(`${expression} ${display} = ${formatted}`)
    setDisplay(formatted); setStored(null); setOperator(null); setWaiting(true); setExpression('')
  }
  const activate = useCallback((label: string, type: string) => {
    if (type === 'digit') inputDigit(label)
    else if (type === 'clear') clear()
    else if (type === 'operator') chooseOperator(label as Operator)
    else if (type === 'decimal') { if (waiting) { setDisplay('0.'); setWaiting(false) } else if (!display.includes('.')) setDisplay(display + '.') }
    else if (type === 'equals') equals()
    else if (type === 'sign' && display !== '0' && display !== 'Hata') setDisplay(String(-Number(display)))
    else if (type === 'percent' && display !== 'Hata') setDisplay(String(Number(display) / 100))
    else if (type === 'undo') { if (history.length) { setDisplay(history[history.length - 1].split(' = ').pop() || '0'); setHistory(history.slice(0, -1)) } else setDisplay(display.length > 1 ? display.slice(0, -1) : '0') }
  }, [display, expression, history, operator, stored, waiting])

  useEffect(() => {
    if (!active) return
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if ((event.target as HTMLElement | null)?.closest('[data-no-calc], input, textarea')) return
      if (/^[0-9]$/.test(event.key)) activate(event.key, 'digit')
      else if (event.key === '.') activate('.', 'decimal')
      else if (event.key === 'Enter' || event.key === '=') activate('=', 'equals')
      else if (event.key === 'Escape') activate('AC', 'clear')
      else if (event.key === 'Backspace') activate('↶', 'undo')
      else if (event.key === '+') activate('+', 'operator')
      else if (event.key === '-') activate('−', 'operator')
      else if (event.key === '*') activate('×', 'operator')
      else if (event.key === '/') { event.preventDefault(); activate('÷', 'operator') }
      else if (event.key === '%') activate('%', 'percent')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activate, active])

  return (
    <section className="pane pane-calc" aria-label="Hesap makinesi">
      <section className="display-panel" aria-live="polite" aria-atomic="true">
        <span className="display-label">sonuç</span>
        {expression && <p className="expression-line">{expression}</p>}
        <output className="calculator-display" aria-label={`Sonuç: ${display}`}>{display}</output>
      </section>

      <div className="keypad" aria-label="Hesap makinesi tuşları">
        {keys.map(([label, type]) => type === 'spacer' ? (
          <span key="spacer" aria-hidden="true" />
        ) : (
          <button
            key={label}
            type="button"
            className={`calc-key key-${type}${operator === label && waiting ? ' key-selected' : ''}`}
            onClick={() => activate(label, type)}
            aria-label={label === 'AC' ? 'Temizle' : label === '±' ? 'İşaret değiştir' : label === '×' ? 'Çarpı' : label === '÷' ? 'Bölü' : label}
          >
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}
