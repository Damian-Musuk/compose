import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import { emptyBars, type Bar } from '../lib/song'

/** A chord symbol (G, F#m7, Bbmaj7, Dsus4, C/E, Am(add9)), N.C. for no chord, or % for "same as last bar". */
const chordPattern = /^(?:N\.?C\.?|%|[A-G][#b♯♭]?(?:maj|min|m|M|dim|aug|sus|add|alt|[°ø+\-#b♯♭()\d])*(?:\/[A-G][#b♯♭]?)?)$/

const isChord = (symbol: string) => chordPattern.test(symbol)
const chordsOf = (text: string) => text.split(/\s+/).filter(Boolean)
const maxBars = 64

type Props = { id: string; label: string; bars: Bar[]; onChange: (bars: Bar[]) => void; /** The bar the click track is on, or -1. */ playingBar?: number }

/**
 * A part's bars, four to a row, each holding its chords. Type chords with spaces between them ("G D" is two
 * in one bar). Enter moves to the next bar. Pasting "G | D | Em | C" (or one bar per line) fills bars from
 * the one you paste into, adding bars if the part runs out.
 */
export default function ChordGrid({ id, label, bars, onChange, playingBar = -1 }: Props) {
  const inputs = useRef<Array<HTMLInputElement | null>>([])

  const setChords = (index: number, chords: string[]) =>
    onChange(bars.map((bar, at) => at === index ? { ...bar, chords } : bar))

  const pasteBars = (index: number, text: string) => {
    const pasted = text.split(/[|\n]/).map((part) => part.trim()).filter(Boolean)
    const needed = Math.min(maxBars, index + pasted.length)
    const next = needed > bars.length ? [...bars, ...emptyBars(needed - bars.length)] : [...bars]
    pasted.slice(0, needed - index).forEach((chords, offset) => { next[index + offset] = { ...next[index + offset], chords: chordsOf(chords) } })
    onChange(next)
    requestAnimationFrame(() => inputs.current[Math.min(needed, next.length - 1)]?.focus())
  }

  return (
    <div className="chord-grid" role="group" aria-label={`${label} chords`}>
      {bars.map((bar, index) => (
        <ChordCell key={index} part={id} index={index} bar={bar} label={label} isNow={index === playingBar}
          inputRef={(element) => { inputs.current[index] = element }}
          onChords={(chords) => setChords(index, chords)}
          onPasteBars={(text) => pasteBars(index, text)}
          onNext={() => inputs.current[index + 1]?.focus()} />
      ))}
    </div>
  )
}

type CellProps = {
  part: string
  isNow: boolean
  index: number
  bar: Bar
  label: string
  inputRef: (element: HTMLInputElement | null) => void
  onChords: (chords: string[]) => void
  onPasteBars: (text: string) => void
  onNext: () => void
}

function ChordCell({ part, isNow, index, bar, label, inputRef, onChords, onPasteBars, onNext }: CellProps) {
  // While you type, the box keeps exactly what you typed (a trailing space included); the bar gets the chords.
  // A chord played in from a keyboard changes the bar under the draft, and then the bar wins.
  const [draft, setDraft] = useState<string | null>(null)
  const saved = bar.chords.join(' ')
  const text = draft !== null && chordsOf(draft).join(' ') === saved ? draft : saved
  const unknown = chordsOf(text).filter((symbol) => !isChord(symbol))

  const paste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text')
    if (!/[|\n]/.test(pasted.trim())) return
    event.preventDefault()
    setDraft(null)
    onPasteBars(pasted)
  }
  const key = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') { event.preventDefault(); onNext() }
  }

  return (
    <label className={`chord-cell${unknown.length ? ' is-unknown' : ''}${isNow ? ' is-now' : ''}`} title={unknown.length ? `Not a chord: ${unknown.join(', ')}` : undefined}>
      <span>{index + 1}</span>
      <input ref={inputRef} value={text} data-part={part} data-bar={index} aria-label={`${label} bar ${index + 1} chords`} autoCapitalize="words"
        autoComplete="off" autoCorrect="off" spellCheck={false}
        onChange={(event) => { setDraft(event.target.value); onChords(chordsOf(event.target.value)) }}
        onBlur={() => setDraft(null)} onPaste={paste} onKeyDown={key} />
    </label>
  )
}
