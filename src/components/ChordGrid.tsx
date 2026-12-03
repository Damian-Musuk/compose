import { useRef, useState, type ClipboardEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { GripVertical } from 'lucide-react'
import { startDrag } from '../lib/drag'
import { emptyBars, type Bar, type BarPlace } from '../lib/song'

/** A chord symbol (G, F#m7, Bbmaj7, Dsus4, C/E, Am(add9)), N.C. for no chord, or % for "same as last bar". */
const chordPattern = /^(?:N\.?C\.?|%|[A-G][#b♯♭]?(?:maj|min|m|M|dim|aug|sus|add|alt|[°ø+\-#b♯♭()\d])*(?:\/[A-G][#b♯♭]?)?)$/

const isChord = (symbol: string) => chordPattern.test(symbol)
const chordsOf = (text: string) => text.split(/\s+/).filter(Boolean)
const maxBars = 64

type Props = {
  id: string
  label: string
  bars: Bar[]
  onChange: (bars: Bar[]) => void
  /** Drag a bar by its grip and drop it before or after any bar, in this part or another. */
  onMoveBar?: (from: BarPlace, to: BarPlace) => void
  /** The bar the click track is on, or -1. */
  playingBar?: number
}

export default function ChordGrid({ id, label, bars, onChange, onMoveBar, playingBar = -1 }: Props) {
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
          onNext={() => inputs.current[index + 1]?.focus()}
          onGrab={onMoveBar && ((event) => startDrag(event, {
            selector: '.chord-cell',
            axis: 'x',
            place: (cell, after) => cell.dataset.cellPart ? { part: cell.dataset.cellPart, index: Number(cell.dataset.cellBar) + (after ? 1 : 0) } : null,
            onDrop: (to) => onMoveBar({ part: id, index }, to),
          }))} />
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
  onGrab?: (event: ReactPointerEvent<HTMLElement>) => void
}

function ChordCell({ part, isNow, index, bar, label, inputRef, onChords, onPasteBars, onNext, onGrab }: CellProps) {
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
    <label className={`chord-cell${unknown.length ? ' is-unknown' : ''}${isNow ? ' is-now' : ''}`} title={unknown.length ? `Not a chord: ${unknown.join(', ')}` : undefined}
      data-cell-part={part} data-cell-bar={index}>
      <span className="bar-number">{index + 1}</span>
      {onGrab && (
        <span className="bar-grip" title="Drag to move this bar" aria-hidden="true"
          onPointerDown={onGrab} onClick={(event) => event.preventDefault()}><GripVertical /></span>
      )}
      <input ref={inputRef} value={text} data-part={part} data-bar={index} aria-label={`${label} bar ${index + 1} chords`} autoCapitalize="words"
        autoComplete="off" autoCorrect="off" spellCheck={false}
        onChange={(event) => { setDraft(event.target.value); onChords(chordsOf(event.target.value)) }}
        onBlur={() => setDraft(null)} onPaste={paste} onKeyDown={key} />
    </label>
  )
}
