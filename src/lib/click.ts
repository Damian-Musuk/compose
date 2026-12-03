// A click track over the song's bars: accent on beat 1, played with Web Audio so it stays in time.
import { barSeconds, timeline, type Structure } from './song'

let context: AudioContext | null = null

export type Click = { stop: () => void; position: () => number }

/** Plays from `fromTime` (seconds on the song's clock) to the end; position() reads the song clock. */
export function playClick(structure: Structure, fromTime: number, onEnd: () => void): Click {
  context ??= new AudioContext()
  const audio = context
  void audio.resume()
  const beat = barSeconds(structure) / structure.timeSignature[0]
  const { length } = timeline(structure)
  const startedAt = audio.currentTime + 0.1
  const songStart = structure.startOffset
  let nextBeat = Math.max(0, Math.ceil((fromTime - songStart) / beat - 1e-6))
  let stopped = false

  const schedule = () => {
    if (stopped) return
    const horizon = audio.currentTime + 0.25
    for (;;) {
      const songTime = songStart + nextBeat * beat
      if (songTime >= length) break
      const at = startedAt + songTime - fromTime
      if (at > horizon) break
      const accent = nextBeat % structure.timeSignature[0] === 0
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      oscillator.frequency.value = accent ? 1500 : 1000
      gain.gain.setValueAtTime(accent ? 0.5 : 0.28, at)
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.05)
      oscillator.connect(gain).connect(audio.destination)
      oscillator.start(at)
      oscillator.stop(at + 0.06)
      nextBeat += 1
    }
    if (audio.currentTime - startedAt + fromTime >= length) { stopped = true; onEnd(); return }
    timer = window.setTimeout(schedule, 60)
  }
  let timer = window.setTimeout(schedule, 0)

  return {
    stop: () => { stopped = true; window.clearTimeout(timer) },
    position: () => Math.max(fromTime, fromTime + audio.currentTime - startedAt),
  }
}
