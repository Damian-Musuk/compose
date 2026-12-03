// The transport: the official recording (if there is one) and a click track over the song's bars, both played
// on one Web Audio clock so they stay locked together. The click is accented on beat 1 and can be muted live.
import { barSeconds, timeline, type Structure } from './song'

let context: AudioContext | null = null

/** The one audio context: recordings are decoded on it, so they play back on the same clock as the click. */
export const audioContext = () => (context ??= new AudioContext())

export type Playback = { stop: () => void; position: () => number; setClick: (on: boolean) => void }

type Options = {
  structure: Structure
  /** Seconds on the song's clock: 0 is the start of the recording; bar 1 is at structure.startOffset. */
  from: number
  recording?: AudioBuffer | null
  click: boolean
  onEnd: () => void
}

/** The song's length: the end of its last bar, or of the recording if that is longer. */
export const songLength = (structure: Structure, recording?: AudioBuffer | null) =>
  Math.max(timeline(structure).length, recording?.duration ?? 0)

export function startPlayback({ structure, from, recording, click, onEnd }: Options): Playback {
  const audio = audioContext()
  void audio.resume()
  const beat = barSeconds(structure) / structure.timeSignature[0]
  const clickEnd = timeline(structure).length
  const end = songLength(structure, recording)
  const startedAt = audio.currentTime + 0.1
  const songStart = structure.startOffset
  let nextBeat = Math.max(0, Math.ceil((from - songStart) / beat - 1e-6))
  let stopped = false

  const clickBus = audio.createGain()
  clickBus.gain.value = click ? 1 : 0
  clickBus.connect(audio.destination)

  let source: AudioBufferSourceNode | null = null
  if (recording && from < recording.duration) {
    source = audio.createBufferSource()
    source.buffer = recording
    source.connect(audio.destination)
    source.start(startedAt, from)
  }

  const schedule = () => {
    if (stopped) return
    const horizon = audio.currentTime + 0.25
    for (;;) {
      const songTime = songStart + nextBeat * beat
      if (songTime >= clickEnd) break
      const at = startedAt + songTime - from
      if (at > horizon) break
      const accent = nextBeat % structure.timeSignature[0] === 0
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      oscillator.frequency.value = accent ? 1500 : 1000
      gain.gain.setValueAtTime(accent ? 0.5 : 0.28, at)
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.05)
      oscillator.connect(gain).connect(clickBus)
      oscillator.start(at)
      oscillator.stop(at + 0.06)
      nextBeat += 1
    }
    if (audio.currentTime - startedAt + from >= end) { halt(); onEnd(); return }
    timer = window.setTimeout(schedule, 60)
  }
  let timer = window.setTimeout(schedule, 0)

  function halt() {
    stopped = true
    window.clearTimeout(timer)
    try { source?.stop() } catch { /* Not started yet. */ }
    source?.disconnect()
    clickBus.disconnect()
  }

  return {
    stop: halt,
    position: () => Math.min(end, Math.max(from, from + audio.currentTime - startedAt)),
    setClick: (on) => clickBus.gain.setTargetAtTime(on ? 1 : 0, audio.currentTime, 0.01),
  }
}
