// Listens to every MIDI keyboard the browser can see (Web MIDI: Chrome and Edge, not Safari).
// A chord is every note pressed from the first key down until all keys are up, so rolled chords count too.

export type MidiListener = {
  /** The keyboards connected right now. */
  inputs: () => string[]
  stop: () => void
}

type Handlers = {
  /** Every time a key goes down or up: the notes held now. */
  onHeld: (notes: number[]) => void
  /** When the last key comes up: every note played since the first went down. */
  onChord: (notes: number[]) => void
  /** A keyboard was plugged in or out. */
  onInputsChange: (names: string[]) => void
}

export const midiSupported = () => typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator

export async function listenToMidi({ onHeld, onChord, onInputsChange }: Handlers): Promise<MidiListener> {
  const access = await navigator.requestMIDIAccess()
  const held = new Set<number>()
  const played = new Set<number>()
  const sorted = (notes: Set<number>) => [...notes].sort((a, b) => a - b)

  const onMessage = (event: MIDIMessageEvent) => {
    const [status = 0, note = 0, velocity = 0] = event.data ?? []
    const kind = status & 0xf0
    if (kind === 0x90 && velocity > 0) {
      held.add(note)
      played.add(note)
    } else if (kind === 0x80 || kind === 0x90) {
      held.delete(note)
    } else return
    onHeld(sorted(held))
    if (!held.size && played.size) {
      onChord(sorted(played))
      played.clear()
    }
  }

  const inputs = () => [...access.inputs.values()].filter((input) => input.state === 'connected').map((input) => input.name ?? 'MIDI keyboard')
  const attach = () => { for (const input of access.inputs.values()) input.onmidimessage = onMessage }
  attach()
  access.onstatechange = () => { attach(); onInputsChange(inputs()) }

  return {
    inputs,
    stop: () => {
      access.onstatechange = null
      for (const input of access.inputs.values()) input.onmidimessage = null
    },
  }
}
