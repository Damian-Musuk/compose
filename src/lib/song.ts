// The song structure compose keeps under "compose" in public/songs/<id>/meta.json.
// See the "Compose webapp plan" doc: parts are defined once, the form is the running order.
import type { LrcSection } from './lrc'

export type Bar = { chords: string[]; melody?: string }
/**
 * One sung line. `beat` is where it starts, in beats from the start of its section, so it stays in time when the
 * tempo changes; `time` is the seconds a line imported from lyrics.lrc had. `screen` marks the first line of a screen.
 */
export type LyricLine = { text: string; time?: number; beat?: number; screen?: boolean }
export type Part = { label: string; bars: Bar[]; drums?: string; bass?: string; verses?: LyricLine[][] }
export type FormEntry = { part: string; label?: string; verse?: number; ending?: number }

export type Structure = {
  version: 1
  bpm: number
  timeSignature: [number, number]
  key: string
  /** Seconds of audio before bar 1. */
  startOffset: number
  parts: Record<string, Part>
  form: FormEntry[]
  /** The whole lyric as pasted: [Headings], and a line break for each screen. */
  lyrics?: string
  /** Before files: the one official recording. Read as a mix by songFiles(); a change to the files drops it. */
  recording?: { file: string; length: number }
  /** The song's files: its mix, stems and cover art. The files themselves are kept in this browser until Publish. */
  files?: SongFile[]
  /** The id of the audio file the transport plays; the mix when unset. */
  playWith?: string
  /** On the songs site: one of the songs written here, or a cover of someone else's. */
  group?: 'original' | 'cover'
  /** Who first recorded a cover. */
  artist?: string
  /** Where the song is published: its page, and its video. */
  links?: { page?: string; video?: string }
}

/** A mix is the whole song (mix.mp3), a stem one instrument of it (stems/<stem>.mp3), the cover its artwork. */
export type FileKind = 'mix' | 'stem' | 'cover'
export type SongFile = { id: string; name: string; kind: FileKind; stem?: string; length?: number }
/** The stems the songs player knows, in its order. */
export const stemNames = ['vocals', 'backing-vocals', 'drums', 'bass', 'guitar', 'keyboard', 'other']
export const stemLabel = (stem: string) => stem.charAt(0).toUpperCase() + stem.slice(1).replace(/-/g, ' ')

/** The song's files, with a recording from before files counted as its mix. */
export function songFiles(structure: Structure): SongFile[] {
  if (structure.files) return structure.files
  const { recording } = structure
  return recording ? [{ id: 'recording', name: recording.file, kind: 'mix', length: recording.length }] : []
}

/** The audio the transport plays: the one picked, else the mix, else the first audio file. */
export function playedFile(structure: Structure) {
  const audio = songFiles(structure).filter((file) => file.kind !== 'cover')
  return audio.find((file) => file.id === structure.playWith) ?? audio.find((file) => file.kind === 'mix') ?? audio[0]
}

/** The official length: the mix's, else that of the audio the transport plays. */
export const officialLength = (structure: Structure) =>
  (songFiles(structure).find((file) => file.kind === 'mix') ?? playedFile(structure))?.length

export const partNames = ['Intro', 'Verse', 'Pre-Chorus', 'Chorus', 'Post-Chorus', 'Bridge', 'Interlude', 'Instrumental', 'Outro', 'End']
export const keys = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B',
  'Cm', 'C#m', 'Dm', 'D#m', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm']

export const emptyBars = (count: number): Bar[] => Array.from({ length: count }, () => ({ chords: [] }))

export function newStructure(): Structure {
  return {
    version: 1, bpm: 90, timeSignature: [4, 4], key: 'C', startOffset: 0,
    parts: {
      intro: { label: 'Intro', bars: emptyBars(4) },
      verse: { label: 'Verse', bars: emptyBars(8) },
      chorus: { label: 'Chorus', bars: emptyBars(8) },
    },
    form: [{ part: 'intro' }, { part: 'verse', verse: 1 }, { part: 'chorus' }, { part: 'verse', verse: 2 }, { part: 'chorus' }],
  }
}

export const barSeconds = (structure: Structure) => structure.timeSignature[0] * 60 / structure.bpm

/** "Verse 2" → "verse", "Pre-Chorus" → "pre-chorus". */
export const partKey = (label: string) => label.toLowerCase().replace(/\s+\d+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'part'

/** The label a form entry shows: its own, else the part's with the verse number ("Verse 2"). */
export function entryLabel(structure: Structure, entry: FormEntry) {
  if (entry.label) return entry.label
  const part = structure.parts[entry.part]
  const numbered = entry.verse && structure.form.some((other) => other.part === entry.part && (other.verse ?? 1) !== entry.verse)
  return `${part?.label ?? entry.part}${numbered ? ` ${entry.verse}` : ''}`
}

/** Where each form entry starts, in bars and seconds. */
export function timeline(structure: Structure) {
  const seconds = barSeconds(structure)
  let bar = 0
  const entries = structure.form.map((entry) => {
    const bars = structure.parts[entry.part]?.bars.length ?? 0
    const start = { entry, bar, bars, time: structure.startOffset + bar * seconds }
    bar += bars
    return start
  })
  return { entries, bars: bar, length: structure.startOffset + bar * seconds }
}

/**
 * A first structure from a song's timed lyrics: each heading becomes a form entry, repeated headings
 * ("Chorus", "Chorus 2") share one part, each part's bar count comes from its first occurrence at the
 * given bpm, and every lyric line keeps the time it already has.
 */
export function structureFromLrc(sections: LrcSection[], bpm: number, songLength?: number): Structure {
  const structure: Structure = { ...newStructure(), bpm, parts: {}, form: [], startOffset: sections[0]?.time ?? 0 }
  const seconds = barSeconds(structure)
  sections.forEach((section, index) => {
    const end = sections[index + 1]?.time ?? songLength ?? section.time + (section.lines.length || 1) * 2 * seconds
    const bars = Math.max(1, Math.round((end - section.time) / seconds))
    const key = partKey(section.name)
    const part = structure.parts[key] ??= {
      label: section.name.replace(/\s+\d+$/, ''), bars: emptyBars(bars), verses: [],
    }
    const entry: FormEntry = { part: key }
    if (section.lines.length) {
      part.verses!.push(section.lines.map((line) => ({ text: line.text, time: line.time })))
      entry.verse = part.verses!.length
    }
    if (section.name !== part.label && !/^(verse|chorus)\s+\d+$/i.test(section.name)) entry.label = section.name
    structure.form.push(entry)
  })
  for (const part of Object.values(structure.parts)) if (!part.verses?.length) delete part.verses
  return structure
}

const draftKey = (id: string) => `compose-draft-${id}`
const draftIndexKey = 'compose-drafts'

export type DraftSummary = { id: string; title: string; saved: number; isNew: boolean }
type DraftIndex = Record<string, { title: string; saved: number; isNew: boolean }>

const readIndex = (): DraftIndex => {
  try { return JSON.parse(localStorage.getItem(draftIndexKey) ?? '{}') as DraftIndex } catch { return {} }
}

/** Drafts live on this device until publish is built. */
export function loadDraft(id: string): Structure | null {
  try {
    const saved = localStorage.getItem(draftKey(id))
    return saved ? JSON.parse(saved) as Structure : null
  } catch { return null }
}

/** Saves (or with null, drops) a song's draft, and keeps its title so the song list can show it. */
export function saveDraft(id: string, structure: Structure | null, about?: { title: string; isNew: boolean }) {
  try {
    const index = readIndex()
    if (structure) {
      localStorage.setItem(draftKey(id), JSON.stringify(structure))
      index[id] = { title: about?.title ?? index[id]?.title ?? id, isNew: about?.isNew ?? index[id]?.isNew ?? false, saved: Date.now() }
    } else {
      localStorage.removeItem(draftKey(id))
      delete index[id]
    }
    localStorage.setItem(draftIndexKey, JSON.stringify(index))
  } catch { /* Not saved: private browsing or storage full. */ }
}

/** "three-second-rule" → "Three Second Rule", for drafts saved before their title was kept. */
const titleFromId = (id: string) => id.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')

/** Every song with a draft on this device, most recently changed first. */
export function listDrafts(): DraftSummary[] {
  try {
    const index = readIndex()
    const ids = Object.keys(localStorage)
      .filter((key) => key.startsWith('compose-draft-'))
      .map((key) => key.slice('compose-draft-'.length))
    return ids
      .map((id) => ({ id, title: index[id]?.title ?? titleFromId(id), saved: index[id]?.saved ?? 0, isNew: index[id]?.isNew ?? false }))
      .sort((a, b) => b.saved - a.saved)
  } catch { return [] }
}

export type BarPlace = { part: string; index: number }

/**
 * Moves one bar to before `to.index` (which may be one past the last bar), in its own part or another.
 * Across parts, the words keep their place in the song: the lines after the bar that left come a bar earlier in
 * its part, and the lines from where it went in come a bar later in the other.
 */
export function moveBar(structure: Structure, from: BarPlace, to: BarPlace): Structure {
  const source = structure.parts[from.part]
  const target = structure.parts[to.part]
  if (!source?.bars[from.index] || !target) return structure
  if (from.part === to.part) {
    const at = to.index > from.index ? to.index - 1 : to.index
    if (at === from.index) return structure
    const bars = [...source.bars]
    const [bar] = bars.splice(from.index, 1)
    bars.splice(at, 0, bar)
    return { ...structure, parts: { ...structure.parts, [from.part]: { ...source, bars } } }
  }
  if (source.bars.length <= 1 || target.bars.length >= 64) return structure
  const perBar = structure.timeSignature[0]
  const shift = (verses: LyricLine[][] | undefined, move: (beat: number) => number) =>
    verses?.map((lines) => lines.map((line) => line.beat === undefined ? line : { ...line, beat: move(line.beat) }))
  const leftAt = from.index * perBar
  const cameAt = to.index * perBar
  const sourceBars = source.bars.filter((_, index) => index !== from.index)
  const targetBars = [...target.bars.slice(0, to.index), source.bars[from.index], ...target.bars.slice(to.index)]
  return {
    ...structure,
    parts: {
      ...structure.parts,
      [from.part]: { ...source, bars: sourceBars, verses: shift(source.verses, (beat) => beat >= leftAt + perBar ? beat - perBar : Math.min(beat, leftAt)) },
      [to.part]: { ...target, bars: targetBars, verses: shift(target.verses, (beat) => beat >= cameAt ? beat + perBar : beat) },
    },
  }
}
