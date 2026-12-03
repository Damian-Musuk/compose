import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Copy, Crosshair, Minus, Play, Plus, Square } from 'lucide-react'
import { beatSeconds, setLineBeat, timedLyrics, toLrc } from '../lib/lyrics'
import { formatTime } from '../lib/lrc'
import { entryLabel, timeline, type Structure } from '../lib/song'

type Props = {
  structure: Structure
  update: (structure: Structure) => void
  now: number
  playing: boolean
  play: (from: number) => void
  stop: () => void
  startsAt: ReactNode
}

/** "bar 2 · beat 3½", counted within the section. */
const where = (beat: number, perBar: number) => {
  const inBar = beat % perBar
  return `bar ${Math.floor(beat / perBar) + 1} · beat ${Math.floor(inBar) + 1}${inBar % 1 ? '½' : ''}`
}

/**
 * When each sung line starts. Lines begin as an even guess over their section; nudge them by half a beat, or sync:
 * the click plays and you tap (or press space) as each line starts.
 */
export default function TimingPanel({ structure, update, now, playing, play, stop, startsAt }: Props) {
  const lines = timedLyrics(structure)
  const { entries } = timeline(structure)
  const perBar = structure.timeSignature[0]
  const beat = beatSeconds(structure)
  const [syncFrom, setSyncing] = useState<number | null>(null)
  // The click stopping (the Stop button, or the end of the song) ends a sync too.
  const syncing = playing ? syncFrom : null
  const [copied, setCopied] = useState(false)
  const current = playing ? lines.findLastIndex((line) => line.time <= now + 0.02) : -1
  const playingEntry = playing ? entries.findLastIndex((entry) => entry.time <= now) : -1

  const nudge = (index: number, by: number) => {
    const line = lines[index]
    update(setLineBeat(structure, entries[line.entryIndex].entry, line.lineIndex, line.beat + by))
  }
  const startSync = (index: number) => {
    setSyncing(index)
    // A bar of click before the section, to come in on.
    play(Math.max(0, entries[lines[index].entryIndex].time - perBar * beat))
  }
  const endSync = () => { setSyncing(null); stop() }

  // The tap reads the latest song and clock through a ref, so a key held in a listener never goes stale.
  const latest = useRef({ syncing, lines, entries, now, structure })
  useEffect(() => { latest.current = { syncing, lines, entries, now, structure } })
  const tap = () => {
    const { syncing: index, lines: all, entries: starts, now: at, structure: song } = latest.current
    if (index === null) return
    const line = all[index]
    const start = starts[line.entryIndex]
    const beats = Math.round((at - start.time) / beat * 2) / 2
    update(setLineBeat(song, start.entry, line.lineIndex, beats))
    if (index + 1 >= all.length) endSync()
    else setSyncing(index + 1)
  }
  const tapRef = useRef(tap)
  useEffect(() => { tapRef.current = tap })
  useEffect(() => {
    if (syncing === null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.repeat || (event.target instanceof Element && event.target.closest('input, textarea, select'))) return
      event.preventDefault()
      tapRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [syncing])

  if (!lines.length) {
    return (
      <section className="card coming">
        <h2>Timing</h2>
        <p>Paste the lyric in Lyrics and put the sections in order in Order. Each line then gets a first guess at its timing here, ready to sync to the click.</p>
      </section>
    )
  }

  const lrc = toLrc(structure)
  const copy = () => { void navigator.clipboard.writeText(lrc).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }) }
  const sync = syncing !== null ? lines[syncing] : null
  const guessed = lines.filter((line) => line.guessed).length

  return (
    <div className="timing-panel">
      <section className="card settings">
        <label><span>Starts at (s)</span>{startsAt}</label>
        <p className="muted summary">
          Seconds of audio before bar 1. {guessed ? `${guessed} of ${lines.length} lines are still a guess.` : 'Every line is timed.'}
        </p>
      </section>

      {sync ? (
        <div className="sync-bar" role="status">
          <span className="sync-next"><span className="muted">Next: {entryLabel(structure, entries[sync.entryIndex].entry)}</span><b>{sync.text}</b></span>
          <button type="button" className="sync-tap" onPointerDown={(event) => { if (event.button === 0) tap() }}>Tap as it starts<small>or press space</small></button>
          <button type="button" className="chip" onClick={endSync}><Square aria-hidden="true" />Done</button>
        </div>
      ) : (
        <p className="hint">Press <Crosshair aria-hidden="true" className="inline-icon" /> on a line to sync from there: a bar of click counts you in, then tap as each line starts. Slow the tempo in Info for a fast part; timings are kept in beats, so they stay right at full speed.</p>
      )}

      <ol className="timing">
        {lines.map((line, index) => {
          const { entry } = entries[line.entryIndex]
          const heading = line.lineIndex === 0
          return (
            <li key={`${line.entryIndex}-${line.lineIndex}`}>
              {heading && (
                <h3 className={`timing-section${line.entryIndex === playingEntry ? ' is-playing' : ''}`}>
                  <button type="button" className="icon-button" onClick={() => { setSyncing(null); play(entries[line.entryIndex].time) }}
                    aria-label={`Play from ${entryLabel(structure, entry)}`} title="Play from this section"><Play aria-hidden="true" /></button>
                  {entryLabel(structure, entry)} <span className="muted">· {formatTime(entries[line.entryIndex].time).replace(/\.\d$/, '')}</span>
                </h3>
              )}
              <div className={`timing-line${line.screen && !heading ? ' is-screen' : ''}${index === current ? ' is-now' : ''}${index === syncing ? ' is-next' : ''}${line.guessed ? ' is-guess' : ''}`}>
                <button type="button" className="icon-button" onClick={() => startSync(index)} aria-label={`Sync from “${line.text}”`} title="Sync from this line"><Crosshair aria-hidden="true" /></button>
                <span className="timing-text">{line.text}</span>
                <span className={`timing-at${line.late ? ' warn' : ''}`} title={line.late ? 'Starts after the section ends' : line.guessed ? 'A first guess' : undefined}>
                  {where(line.beat, perBar)}<small>{formatTime(line.time)}</small>
                </span>
                <span className="nudge">
                  <button type="button" className="icon-button" onClick={() => nudge(index, -0.5)} disabled={line.beat <= 0} aria-label="Half a beat earlier"><Minus aria-hidden="true" /></button>
                  <button type="button" className="icon-button" onClick={() => nudge(index, 0.5)} aria-label="Half a beat later"><Plus aria-hidden="true" /></button>
                </span>
              </div>
            </li>
          )
        })}
      </ol>

      <details className="lrc-output">
        <summary>lyrics.lrc</summary>
        <button type="button" className="chip" onClick={copy}><Copy aria-hidden="true" />{copied ? 'Copied' : 'Copy'}</button>
        <pre>{lrc}</pre>
      </details>
    </div>
  )
}
