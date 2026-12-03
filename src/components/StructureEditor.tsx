import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, FastForward, GripVertical, ListRestart, Minus, Pause, Play, Plus, Rewind, SkipBack, Square, Trash2 } from 'lucide-react'
import { audioContext, songLength, startPlayback, type Playback } from '../lib/click'
import { clockTime, formatTime } from '../lib/lrc'
import { startDrag } from '../lib/drag'
import { deleteRecording, loadRecording, saveRecording } from '../lib/recording'
import RecordingCard, { type RecordingStatus } from './RecordingCard'
import ChordGrid from './ChordGrid'
import MidiChords from './MidiChords'
import LyricsPanel from './LyricsPanel'
import TimingPanel from './TimingPanel'
import PreviewPanel from './PreviewPanel'
import PublishPanel from './PublishPanel'
import { orderFromLyrics, parseLyrics } from '../lib/lyrics'
import { barSeconds, emptyBars, entryLabel, keys, moveBar, partKey, partNames, timeline, type Structure } from '../lib/song'

const signatures: Array<[number, number]> = [[4, 4], [3, 4], [6, 8], [2, 4]]

/** Everything the click track's timing depends on, to tell a timing change from any other edit. */
const timing = (structure: Structure) => JSON.stringify([structure.bpm, structure.timeSignature, structure.startOffset,
  structure.form.map((entry) => structure.parts[entry.part]?.bars.length ?? 0)])

export type Tab = 'info' | 'chords' | 'melody' | 'lyrics' | 'order' | 'timing' | 'preview' | 'publish'

type Props = {
  songId: string
  structure: Structure
  onChange: (structure: Structure) => void
  tab: Tab
  title: string
  /** The song's lyrics.lrc on the songs site, if it has one. */
  lrc: string
  hasDraft: boolean
  onDiscard: () => void
}

type NumberFieldProps = { value: number; min: number; max?: number; step?: number; onCommit: (value: number) => void }

/**
 * A number input you can type into freely: what you type stays in the box, and the value is applied as soon
 * as it is a number in range. Leaving the box puts it back to the nearest allowed value.
 */
function NumberField({ value, min, max = Infinity, step, onCommit }: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const inRange = (number: number) => Number.isFinite(number) && number >= min && number <= max
  return (
    <input type="number" min={min} max={Number.isFinite(max) ? max : undefined} step={step} value={draft ?? String(value)}
      onChange={(event) => {
        const text = event.target.value
        setDraft(text)
        if (text.trim() !== '' && inRange(Number(text)) && Number(text) !== value) onCommit(Number(text))
      }}
      onBlur={() => {
        const number = Number(draft)
        if (draft !== null && draft.trim() !== '' && Number.isFinite(number) && !inRange(number)) onCommit(Math.min(max, Math.max(min, number)))
        setDraft(null)
      }} />
  )
}

/**
 * Tap along to the song and the tempo follows: the average gap between the last few taps.
 * A pause of over two seconds starts the count again.
 */
function TapTempo({ onTempo }: { onTempo: (bpm: number) => void }) {
  const taps = useRef<number[]>([])
  const [count, setCount] = useState(0)
  const tap = (at: number) => {
    const last = taps.current.at(-1)
    taps.current = last !== undefined && at - last < 2000 ? [...taps.current, at].slice(-8) : [at]
    setCount(taps.current.length)
    if (taps.current.length < 2) return
    const gap = (taps.current.at(-1)! - taps.current[0]) / (taps.current.length - 1)
    onTempo(Math.min(260, Math.max(30, Math.round(60000 / gap))))
  }
  return (
    <button type="button" className={`tap-button${count ? ' is-tapping' : ''}`} title="Tap along to set the tempo"
      onPointerDown={(event) => { if (event.button === 0) tap(event.timeStamp) }}
      onKeyDown={(event) => { if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) { event.preventDefault(); tap(event.timeStamp) } }}
      onBlur={() => { taps.current = []; setCount(0) }}>
      Tap
    </button>
  )
}

const clickSetting = 'compose-click'

export default function StructureEditor({ songId, structure, onChange, tab, title, lrc, hasDraft, onDiscard }: Props) {
  const [playingFrom, setPlayingFrom] = useState<number | null>(null)
  // Where the transport is: the playing position, or where it was paused.
  const [now, setNow] = useState(0)
  const [clickOn, setClickOn] = useState(() => localStorage.getItem(clickSetting) !== 'off')
  const [audio, setAudio] = useState<AudioBuffer | null>(null)
  const [audioStatus, setAudioStatus] = useState<RecordingStatus>('loading')
  const playbackRef = useRef<Playback | null>(null)
  const { entries, bars } = timeline(structure)
  const recording = structure.recording ? audio : null
  const total = songLength(structure, recording)

  // The recording is kept in this browser; decode it once, onto the clock the click plays on.
  useEffect(() => {
    let live = true
    loadRecording(songId)
      .then(async (saved) => {
        if (!saved) { if (live) setAudioStatus('none'); return }
        const buffer = await audioContext().decodeAudioData(await saved.blob.arrayBuffer())
        if (live) { setAudio(buffer); setAudioStatus('ready') }
      })
      .catch(() => { if (live) setAudioStatus('failed') })
    return () => { live = false }
  }, [songId])

  const halt = () => { playbackRef.current?.stop(); playbackRef.current = null; setPlayingFrom(null) }
  const start = (song: Structure, from: number, sound: AudioBuffer | null) => {
    playbackRef.current?.stop()
    const at = Math.max(0, from)
    playbackRef.current = startPlayback({ structure: song, from: at, recording: sound, click: clickOn, onEnd: stop })
    setPlayingFrom(at)
    setNow(at)
  }
  const play = (from: number) => start(structure, from, recording)
  /** Stops and goes back to the start. */
  function stop() { halt(); setNow(0) }
  /** Stops where it is, to carry on from there. */
  const pause = () => { if (playbackRef.current) setNow(playbackRef.current.position()); halt() }
  const position = () => playbackRef.current?.position() ?? now
  const seek = (to: number) => {
    const at = Math.min(Math.max(0, to), total)
    if (playbackRef.current) play(at); else setNow(at)
  }
  const toggleClick = (on: boolean) => {
    setClickOn(on)
    playbackRef.current?.setClick(on)
    localStorage.setItem(clickSetting, on ? 'on' : 'off')
  }
  useEffect(() => () => playbackRef.current?.stop(), [])
  useEffect(() => {
    if (playingFrom === null) return
    let frame = requestAnimationFrame(function follow() {
      if (playbackRef.current) setNow(playbackRef.current.position())
      frame = requestAnimationFrame(follow)
    })
    return () => cancelAnimationFrame(frame)
  }, [playingFrom])
  // A change to the timing while it plays restarts it from the same place, in the new timing.
  // Chords, names and keys don't touch the timing, so typing them leaves the playback alone.
  const update = (next: Structure) => {
    onChange(next)
    if (playbackRef.current && timing(next) !== timing(structure)) start(next, playbackRef.current.position(), next.recording ? audio : null)
  }

  const uploadRecording = async (file: File) => {
    halt()
    setAudioStatus('loading')
    try {
      const buffer = await audioContext().decodeAudioData(await file.arrayBuffer())
      await saveRecording(songId, file)
      setAudio(buffer)
      setAudioStatus('ready')
      update({ ...structure, recording: { file: file.name, length: Math.round(buffer.duration * 100) / 100 } })
    } catch {
      setAudioStatus(structure.recording && audio ? 'ready' : 'failed')
    }
  }
  const removeRecording = () => {
    halt()
    void deleteRecording(songId)
    setAudio(null)
    setAudioStatus('none')
    const next = { ...structure }
    delete next.recording
    update(next)
  }

  const playing = playingFrom !== null
  const playingIndex = playing ? entries.findLastIndex((entry) => entry.time <= now) : -1
  // Where the transport is: the section, the bar within it, and the beat within the bar.
  const atIndex = entries.findLastIndex((entry) => entry.time <= now)
  const current = playing ? entries[playingIndex] : undefined
  const here = entries[atIndex]
  const hereBar = here ? Math.floor((now - here.time) / barSeconds(structure)) : -1
  const beats = structure.timeSignature[0]
  const beatLength = barSeconds(structure) / beats
  const sinceStart = now - structure.startOffset
  const barInPart = current ? Math.floor((now - current.time) / barSeconds(structure)) : -1
  const beatInBar = playing && sinceStart >= 0 ? Math.floor(sinceStart / beatLength + 1e-6) % beats : -1
  const beatFade = playing && sinceStart >= 0 ? (sinceStart / beatLength) % 1 : 0
  const lyricSections = parseLyrics(structure.lyrics ?? '').length
  const usage = (key: string) => structure.form.filter((entry) => entry.part === key).length

  const setPart = (key: string, change: Partial<Structure['parts'][string]>) =>
    update({ ...structure, parts: { ...structure.parts, [key]: { ...structure.parts[key], ...change } } })
  const setBarCount = (key: string, count: number) => {
    const bars = structure.parts[key].bars
    const next = Math.max(1, Math.min(64, count))
    setPart(key, { bars: next <= bars.length ? bars.slice(0, next) : [...bars, ...emptyBars(next - bars.length)] })
  }
  const addPart = (label: string) => {
    let key = partKey(label)
    for (let number = 2; structure.parts[key]; number += 1) key = `${partKey(label)}-${number}`
    const name = key === partKey(label) ? label : `${label} ${key.split('-').pop()}`
    update({ ...structure, parts: { ...structure.parts, [key]: { label: name, bars: emptyBars(8) } }, form: [...structure.form, { part: key }] })
  }
  const removePart = (key: string) => {
    const parts = { ...structure.parts }
    delete parts[key]
    update({ ...structure, parts, form: structure.form.filter((entry) => entry.part !== key) })
  }
  /** A chord played on a MIDI keyboard goes into the bar being edited, and the next bar takes over. */
  const playChord = (chord: string) => {
    const input = document.activeElement
    if (!(input instanceof HTMLInputElement) || !input.dataset.part || !structure.parts[input.dataset.part]) return false
    const key = input.dataset.part
    const index = Number(input.dataset.bar)
    setPart(key, { bars: structure.parts[key].bars.map((bar, at) => at === index ? { ...bar, chords: [chord] } : bar) })
    const cells = [...document.querySelectorAll<HTMLInputElement>('.chord-cell input')]
    cells[cells.indexOf(input) + 1]?.focus()
    return true
  }
  const setForm = (form: Structure['form']) => update({ ...structure, form })
  /** Moves a section of the running order to before `to` (which may be one past the end). */
  const moveEntryTo = (index: number, to: number) => {
    const at = to > index ? to - 1 : to
    if (at === index) return
    const form = [...structure.form]
    const [entry] = form.splice(index, 1)
    form.splice(at, 0, entry)
    setForm(form)
  }
  const moveEntry = (index: number, by: number) => moveEntryTo(index, by > 0 ? index + by + 1 : index + by)

  return (
    <div className="structure">
      <div className={`transport${playing ? ' is-playing' : ''}`}>
        <div className="transport-buttons" role="group" aria-label="Transport">
          <button type="button" className="transport-button" onClick={() => seek(0)} aria-label="Start from the beginning" title="Start from the beginning"><SkipBack aria-hidden="true" /></button>
          <button type="button" className="transport-button" onClick={() => seek(position() - 5)} aria-label="Back 5 seconds" title="Back 5 seconds"><Rewind aria-hidden="true" /></button>
          <button type="button" className="play-button" onClick={() => playing ? pause() : play(now >= total ? 0 : now)} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : 'Play'}>
            {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          </button>
          <button type="button" className="transport-button" onClick={() => seek(position() + 5)} aria-label="Forward 5 seconds" title="Forward 5 seconds"><FastForward aria-hidden="true" /></button>
          <button type="button" className="transport-button" onClick={stop} disabled={!playing && now === 0} aria-label="Stop" title="Stop, back to the start"><Square aria-hidden="true" /></button>
        </div>
        <div className="beats" aria-hidden="true">
          {Array.from({ length: beats }, (_, beat) => (
            <span key={beat} className={`beat${beat === 0 ? ' is-one' : ''}${beat === beatInBar ? ' is-on' : ''}`}
              style={beat === beatInBar ? { opacity: 1 - beatFade * 0.65 } : undefined} />
          ))}
        </div>
        <span className="transport-text">
          {here && now < timeline(structure).length ? <><b>{entryLabel(structure, here.entry)}</b> · bar {hereBar + 1} of {here.bars}</>
            : playing && now < structure.startOffset ? 'Counting in…'
              : `${structure.bpm} bpm · ${structure.timeSignature.join('/')}${recording ? ' · with recording' : ''}`}
        </span>
        <span className="muted transport-time">{clockTime(now)} / {clockTime(total)}</span>
        <label className="click-toggle" title="Play the click track">
          <input type="checkbox" checked={clickOn} onChange={(event) => toggleClick(event.target.checked)} />Click
        </label>
      </div>
      {tab === 'info' && <>
      <section className="card info-title">
        <span className="muted">Title</span>
        <b>{title}</b>
      </section>
      <section className="card settings">
        <label><span>Tempo (bpm)</span>
          <span className="tempo-input">
            <NumberField value={structure.bpm} min={30} max={260} onCommit={(bpm) => update({ ...structure, bpm })} />
            <TapTempo onTempo={(bpm) => { if (bpm !== structure.bpm) update({ ...structure, bpm }) }} />
          </span>
        </label>
        <label><span>Key</span>
          <select value={structure.key} onChange={(event) => update({ ...structure, key: event.target.value })}>
            {keys.map((key) => <option key={key}>{key}</option>)}
          </select>
        </label>
        <label><span>Time</span>
          <select value={structure.timeSignature.join('/')}
            onChange={(event) => update({ ...structure, timeSignature: event.target.value.split('/').map(Number) as [number, number] })}>
            {signatures.map((signature) => <option key={signature.join('/')}>{signature.join('/')}</option>)}
          </select>
        </label>
        <p className="muted summary">{bars} bars · {clockTime(timeline(structure).length)}</p>
      </section>
      <RecordingCard structure={structure} update={update} status={audioStatus} onUpload={uploadRecording} onRemove={removeRecording} />
      {hasDraft && (
        <p className="draft-bar">
          <span>Draft saved on this device. Publishing to the songs site comes in a later step.</span>
          <button type="button" className="link-button" onClick={onDiscard}>Discard draft</button>
        </p>
      )}
      </>}

      {tab === 'chords' && <>
      <section>
        <h2>Parts</h2>
        <p className="hint">Each part is written once. Its bars, chords and drums are shared by every time it comes round. Drag a bar by its grip to move it, even into another part.</p>
        <MidiChords musicKey={structure.key} onChord={playChord} />
        <ul className="parts">
          {Object.entries(structure.parts).map(([key, part]) => (
            <li key={key} className="card">
              <input className="part-name" value={part.label} aria-label="Part name" onChange={(event) => setPart(key, { label: event.target.value })} />
              <div className="stepper" role="group" aria-label={`${part.label} bars`}>
                <button type="button" onClick={() => setBarCount(key, part.bars.length - 1)} aria-label="One bar fewer"><Minus aria-hidden="true" /></button>
                <input type="number" min="1" max="64" value={part.bars.length} aria-label="Bars" onChange={(event) => setBarCount(key, Number(event.target.value))} />
                <button type="button" onClick={() => setBarCount(key, part.bars.length + 1)} aria-label="One bar more"><Plus aria-hidden="true" /></button>
                <span className="muted">bars</span>
              </div>
              <span className="muted used">{usage(key)}×{part.verses?.length ? ` · ${part.verses.length} ${part.verses.length === 1 ? 'verse' : 'verses'} of words` : ''}</span>
              <button type="button" className="icon-button" onClick={() => removePart(key)} aria-label={`Remove ${part.label}`} title="Remove part"><Trash2 aria-hidden="true" /></button>
              <ChordGrid id={key} label={part.label} playingBar={current?.entry.part === key ? barInPart : -1} bars={part.bars} onChange={(bars) => setPart(key, { bars })}
                onMoveBar={(from, to) => update(moveBar(structure, from, to))} />
            </li>
          ))}
        </ul>
        <div className="add-part">
          {partNames.map((name) => <button key={name} type="button" className="chip" onClick={() => addPart(name)}><Plus aria-hidden="true" />{name}</button>)}
        </div>
      </section>

      </>}

      {tab === 'melody' && (
        <section className="card coming">
          <h2>Melody</h2>
          <p>Coming next: play the melody in on your MIDI keyboard against the click, bar by bar. Slow the tempo down for a tricky part and it still lands on the right beats at full speed, because notes are kept in beats, not seconds.</p>
        </section>
      )}

      {tab === 'lyrics' && <LyricsPanel structure={structure} update={update} lrc={lrc} />}

      {tab === 'order' && <>
      <section>
        <div className="section-title">
          <h2>Running order</h2>
          <button type="button" className="chip" disabled={!lyricSections} onClick={() => setForm(orderFromLyrics(structure))}
            title={lyricSections ? 'Set the running order from the sections in the lyric' : 'Paste the lyric in Lyrics first'}>
            <ListRestart aria-hidden="true" />Fill from lyrics
          </button>
        </div>
        <p className="hint">{lyricSections
          ? `The lyric has ${lyricSections} ${lyricSections === 1 ? 'section' : 'sections'}. Fill from lyrics puts them in this order; an intro or outro without words stays where it is.`
          : 'Paste the lyric in Lyrics, and Fill from lyrics can put the sections in order for you.'} Drag a section by its grip to move it.</p>
        <ol className="form">
          {entries.map(({ entry, bars: count, time }, index) => {
            const part = structure.parts[entry.part]
            return (
              <li key={index} className={`card${index === playingIndex ? ' is-playing' : ''}`} data-form-index={index}>
                <div className="form-lead">
                  <span className="row-grip" title="Drag to move this section" aria-hidden="true"
                    onPointerDown={(event) => startDrag(event, {
                      selector: '.form li',
                      axis: 'y',
                      place: (row, after) => row.dataset.formIndex ? Number(row.dataset.formIndex) + (after ? 1 : 0) : null,
                      onDrop: (to) => moveEntryTo(index, to),
                    })}><GripVertical /></span>
                  <button type="button" className="icon-button" onClick={() => play(time)} aria-label={`Play from ${entryLabel(structure, entry)}`}><Play aria-hidden="true" /></button>
                </div>
                <div className="form-main">
                  <select value={entry.part} aria-label="Part" onChange={(event) => setForm(structure.form.map((item, at) => at === index ? { part: event.target.value } : item))}>
                    {Object.entries(structure.parts).map(([key, option]) => <option key={key} value={key}>{option.label}</option>)}
                  </select>
                  {(part?.verses?.length ?? 0) > 1 && (
                    <select value={entry.verse ?? 1} aria-label="Words" onChange={(event) => setForm(structure.form.map((item, at) => at === index ? { ...item, verse: Number(event.target.value) } : item))}>
                      {part!.verses!.map((_, verse) => <option key={verse} value={verse + 1}>Words {verse + 1}</option>)}
                    </select>
                  )}
                  <span className="muted">{entryLabel(structure, entry)} · {count} bars · {formatTime(time).replace(/\.\d$/, '')}</span>
                </div>
                <div className="row-actions">
                  <button type="button" className="icon-button" disabled={index === 0} onClick={() => moveEntry(index, -1)} aria-label="Move up"><ArrowUp aria-hidden="true" /></button>
                  <button type="button" className="icon-button" disabled={index === entries.length - 1} onClick={() => moveEntry(index, 1)} aria-label="Move down"><ArrowDown aria-hidden="true" /></button>
                  <button type="button" className="icon-button" onClick={() => setForm(structure.form.filter((_, at) => at !== index))} aria-label="Remove from running order"><Trash2 aria-hidden="true" /></button>
                </div>
              </li>
            )
          })}
        </ol>
        {Object.keys(structure.parts).length > 0 && (
          <button type="button" className="chip" onClick={() => setForm([...structure.form, { part: structure.form.at(-1)?.part ?? Object.keys(structure.parts)[0] }])}>
            <Plus aria-hidden="true" />Add to running order
          </button>
        )}
      </section>
      </>}

      {tab === 'timing' && (
        <TimingPanel structure={structure} update={update} now={now} playing={playing} play={play} stop={pause}
          startsAt={<NumberField value={structure.startOffset} min={0} step={0.01} onCommit={(startOffset) => update({ ...structure, startOffset })} />} />
      )}

      {tab === 'preview' && <PreviewPanel structure={structure} now={now} playing={playing} play={play} />}

      {tab === 'publish' && <PublishPanel structure={structure} title={title} />}
    </div>
  )
}
