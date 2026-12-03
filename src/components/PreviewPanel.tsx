import { useState } from 'react'
import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { timedLyrics } from '../lib/lyrics'
import { entryLabel, timeline, type Structure } from '../lib/song'

type Props = { structure: Structure; now: number; playing: boolean; play: (from: number) => void }

/** The songs Screen view, run by the click track: one screen at a time, the sung line lit. */
export default function PreviewPanel({ structure, now, playing, play }: Props) {
  const lines = timedLyrics(structure)
  const { entries } = timeline(structure)
  const [picked, setPicked] = useState(0)

  const screens: Array<{ label: string; time: number; lines: typeof lines }> = []
  for (const line of lines) {
    if (line.screen || !screens.length) screens.push({ label: entryLabel(structure, entries[line.entryIndex].entry), time: line.time, lines: [] })
    screens[screens.length - 1].lines.push(line)
  }
  if (!screens.length) {
    return <section className="card coming"><h2>Preview</h2><p>Paste the lyric in Lyrics and fill the running order, and the screens show here in time with the click.</p></section>
  }

  const followed = playing ? Math.max(0, screens.findLastIndex((screen) => screen.time <= now + 0.02)) : -1
  const index = followed >= 0 ? followed : Math.min(picked, screens.length - 1)
  const screen = screens[index]
  const lit = playing ? screen.lines.findLastIndex((line) => line.time <= now + 0.02) : -1
  const go = (to: number) => { setPicked(to); if (playing) play(screens[to].time) }

  return (
    <section className="preview">
      <div className="preview-screen">
        <div className="preview-lines" key={index}>
          {screen.lines.map((line, at) => (
            <button key={at} type="button" className={`preview-line${at === lit ? ' is-lit' : ''}`} onClick={() => play(line.time)}>{line.text}</button>
          ))}
        </div>
        <div className="preview-footer">
          <span>{screen.label}</span>
          <span className="preview-nav">
            <button type="button" className="icon-button" disabled={index === 0} onClick={() => go(index - 1)} aria-label="Previous screen"><ChevronLeft aria-hidden="true" /></button>
            {index + 1} / {screens.length}
            <button type="button" className="icon-button" disabled={index === screens.length - 1} onClick={() => go(index + 1)} aria-label="Next screen"><ChevronRight aria-hidden="true" /></button>
          </span>
        </div>
      </div>
      {!playing && <button type="button" className="chip" onClick={() => play(screen.time)}><Play aria-hidden="true" />Play from this screen</button>}
      <p className="hint">Tap a line to play from it.</p>
    </section>
  )
}
