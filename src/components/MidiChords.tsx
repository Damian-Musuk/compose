import { useEffect, useRef, useState } from 'react'
import { KeyboardMusic, Square } from 'lucide-react'
import { nameChord, noteName, usesFlats } from '../lib/chords'
import { listenToMidi, midiSupported, type MidiListener } from '../lib/midi'

type Props = {
  musicKey: string
  /** Puts a played chord into the bar being edited; false when no bar is. */
  onChord: (chord: string) => boolean
}

type State =
  | { kind: 'off' }
  | { kind: 'asking' }
  | { kind: 'failed'; message: string }
  | { kind: 'listening'; inputs: string[] }

/** "Play chords in": click a bar, play a chord on a MIDI keyboard, and it fills that bar and moves to the next. */
export default function MidiChords({ musicKey, onChord }: Props) {
  const [state, setState] = useState<State>({ kind: 'off' })
  const [hearing, setHearing] = useState('')
  const [note, setNote] = useState('')
  const listener = useRef<MidiListener | null>(null)
  // The listener lives across renders, so it reads the latest song through these.
  const latest = useRef({ musicKey, onChord })
  useEffect(() => { latest.current = { musicKey, onChord } })
  useEffect(() => () => listener.current?.stop(), [])

  const describe = (notes: number[]) => {
    const flats = usesFlats(latest.current.musicKey)
    return nameChord(notes, flats) ?? notes.map((played) => noteName(played, flats)).join(' ')
  }

  const start = async () => {
    if (!midiSupported()) {
      setState({ kind: 'failed', message: "This browser can't read a MIDI keyboard. Open compose in Chrome or Edge." })
      return
    }
    setState({ kind: 'asking' })
    try {
      listener.current = await listenToMidi({
        onHeld: (notes) => setHearing(notes.length ? describe(notes) : ''),
        onChord: (notes) => {
          const flats = usesFlats(latest.current.musicKey)
          const chord = nameChord(notes, flats)
          if (!chord) setNote(`${describe(notes)} isn't a chord compose knows. Type it in instead.`)
          else if (!latest.current.onChord(chord)) setNote(`Heard ${chord}. Click a bar first, then play.`)
          else setNote('')
        },
        onInputsChange: (inputs) => setState({ kind: 'listening', inputs }),
      })
      setState({ kind: 'listening', inputs: listener.current.inputs() })
    } catch {
      setState({ kind: 'failed', message: 'The browser was not allowed to use MIDI. Allow it for this site in the address bar, then try again.' })
    }
  }
  const stop = () => {
    listener.current?.stop()
    listener.current = null
    setState({ kind: 'off' })
    setHearing('')
    setNote('')
  }

  if (state.kind !== 'listening') {
    return (
      <div className="midi">
        <button type="button" className="chip" onClick={start} disabled={state.kind === 'asking'}>
          <KeyboardMusic aria-hidden="true" />{state.kind === 'asking' ? 'Asking for MIDI…' : 'Play chords in'}
        </button>
        {state.kind === 'failed' && <span className="error">{state.message}</span>}
      </div>
    )
  }

  return (
    <div className="midi is-on" role="status">
      <button type="button" className="chip" onClick={stop}><Square aria-hidden="true" />Stop</button>
      <span className="midi-text">
        {state.inputs.length
          ? <>Listening to {state.inputs.join(', ')}. Click a bar, then play each chord: it fills the bar and moves on.</>
          : <>No MIDI keyboard found. Plug one in and it will be picked up.</>}
        {note && <span className="warn-text"> {note}</span>}
      </span>
      <b className="midi-hearing" aria-label="Hearing">{hearing}</b>
    </div>
  )
}
