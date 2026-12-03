// The lyric as it is kept and edited: [Verse 1] style headings, a blank line between screens of the songs
// Screen view, and a line break between the sung lines of a screen. A screen typed as one line is split after
// each sentence or phrase (or at " / ").
import { lrcSections } from './lrc'
import { barSeconds, emptyBars, entryLabel, partKey, timeline, type FormEntry, type LyricLine, type Structure } from './song'

export type LyricSection = { name: string; screens: string[][] }

/** "CHORUS" → "Chorus"; "verse 1" → "Verse 1". */
const tidyName = (name: string) => {
  const text = name.trim().replace(/\s+/g, ' ')
  return text === text.toUpperCase() || text === text.toLowerCase()
    ? text.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (letter) => letter.toUpperCase())
    : text
}

/** A soft return (Shift-Enter in Pages or TextEdit) ends a sung line without starting a new screen. */
const softReturn = String.fromCharCode(0x2028)
const heading = /\[[^\]\n]+\]/g

/** A screen typed as one line: split at " / ", or after ? . ; ! or a dash when the next word starts with a capital. */
export function sungLines(screen: string): string[] {
  const parts = screen.includes('/') ? screen.split(/\s*\/\s*/) : screen.split(/(?<=[?.;!—–])\s+(?=["“‘']?\p{Lu})/u)
  return parts.map((line) => line.trim()).filter(Boolean)
}

/**
 * Pasted text in the editing form. From Pages or TextEdit, a return starts a screen and a soft return a line;
 * plain text with no blank lines has one screen to a line. Headings go on a line of their own.
 */
export function pastedLyrics(text: string): string {
  let tidy = text.replace(/\r\n?/g, '\n')
  if (tidy.includes(softReturn)) tidy = tidy.replace(/\n/g, '\n\n').replaceAll(softReturn, '\n')
  else if (!/\n[ \t]*\n/.test(tidy.trim())) tidy = tidy.replace(/\n/g, '\n\n')
  tidy = tidy.replace(heading, (name) => `\n\n${name}\n`)
  return tidy.split('\n').map((line) => line.trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n').replace(/(\[[^\]\n]+\])\n+/g, '$1\n').trim() + '\n'
}

export function parseLyrics(text: string): LyricSection[] {
  const sections: LyricSection[] = []
  // Headings can sit anywhere, even in the middle of a line.
  text.split(/\[([^\]\n]+)\]/).forEach((piece, index) => {
    if (index % 2) { sections.push({ name: tidyName(piece), screens: [] }); return }
    const screens = piece.split(/\n[ \t]*\n/).map((block) => {
      const lines = block.split(/[\n\u2028]/).map((line) => line.trim()).filter(Boolean)
      return lines.length === 1 ? sungLines(lines[0]) : lines
    }).filter((lines) => lines.length)
    if (!screens.length) return
    if (!sections.length) sections.push({ name: 'Verse', screens: [] })
    sections[sections.length - 1].screens.push(...screens)
  })
  return sections.filter((section) => section.screens.length)
}

const sameWords = (a: LyricLine[], b: LyricLine[]) =>
  a.length === b.length && a.every((line, index) => line.text === b[index].text && Boolean(line.screen) === Boolean(b[index].screen))

/**
 * Puts the pasted lyric into the parts: each heading's part ("Verse 1" and "Verse 2" both go to Verse) gets one set
 * of words for each different text, so a chorus sung the same each time is written once. Parts the lyric names
 * that don't exist yet are added with 8 bars. Lines keep their timing when their words haven't changed.
 */
export function applyLyrics(structure: Structure, text: string): Structure {
  const parts: Structure['parts'] = {}
  for (const [key, part] of Object.entries(structure.parts)) {
    parts[key] = { ...part }
    delete parts[key].verses
  }
  for (const section of parseLyrics(text)) {
    const key = partKey(section.name)
    const part = parts[key] ??= { label: section.name.replace(/\s+\d+$/, ''), bars: emptyBars(8) }
    const lines: LyricLine[] = section.screens.flatMap((screen) => screen.map((line, index) => index === 0 ? { text: line, screen: true } : { text: line }))
    const verses = part.verses ??= []
    if (verses.some((verse) => sameWords(verse, lines))) continue
    const before = structure.parts[key]?.verses?.[verses.length]
    lines.forEach((line, index) => {
      const old = before?.[index]
      if (old?.text === line.text && old.beat !== undefined) line.beat = old.beat
    })
    verses.push(lines)
  }
  return { ...structure, parts, lyrics: text }
}

/** The running order the lyric gives, keeping any sections without words (an intro, an outro) at either end. */
export function orderFromLyrics(structure: Structure): FormEntry[] {
  const words = parseLyrics(structure.lyrics ?? '').map((section) => {
    const key = partKey(section.name)
    const lines = section.screens.flatMap((screen) => screen.map((line, index) => ({ text: line, screen: index === 0 || undefined })))
    const verse = (structure.parts[key]?.verses ?? []).findIndex((candidate) => sameWords(candidate, lines as LyricLine[]))
    const entry: FormEntry = { part: key, verse: verse + 1 || 1 }
    if (section.name !== structure.parts[key]?.label && !/\s+\d+$/.test(section.name)) entry.label = section.name
    return entry
  })
  const wordless = (entry: FormEntry) => !structure.parts[entry.part]?.verses?.length
  const firstWords = structure.form.findIndex((entry) => !wordless(entry))
  const lead = firstWords < 0 ? structure.form.filter(wordless) : structure.form.slice(0, firstWords)
  let tailStart = structure.form.length
  while (tailStart > 0 && wordless(structure.form[tailStart - 1]) && tailStart - 1 >= lead.length) tailStart -= 1
  return [...lead, ...words, ...(firstWords < 0 ? [] : structure.form.slice(tailStart))]
}

/** The lyric to start from for a song whose words are already in lyrics.lrc: one screen for each heading. */
export function lyricsFromLrc(source: string) {
  return lrcSections(source).map((section) => `[${section.name}]\n${section.lines.map((line) => line.text).join('\n')}`).join('\n\n') + '\n'
}

export const beatSeconds = (structure: Structure) => barSeconds(structure) / structure.timeSignature[0]

export type TimedLyric = {
  entryIndex: number
  lineIndex: number
  text: string
  screen: boolean
  /** Beats from the start of the section. */
  beat: number
  time: number
  /** Not set by hand or synced yet: spread evenly over the section. */
  guessed: boolean
  /** Starts after its section has ended. */
  late: boolean
}

/** The words of a form entry, or none. */
export const entryWords = (structure: Structure, entry: FormEntry) => structure.parts[entry.part]?.verses?.[(entry.verse ?? 1) - 1] ?? []

/**
 * Every sung line in running order with its time. A line not timed yet is spread evenly over its section's bars,
 * a first guess to sync from; a line imported with a time keeps it.
 */
export function timedLyrics(structure: Structure): TimedLyric[] {
  const { entries } = timeline(structure)
  const beat = beatSeconds(structure)
  const perBar = structure.timeSignature[0]
  return entries.flatMap(({ entry, bars, time }, entryIndex) => {
    const lines = entryWords(structure, entry)
    // An imported time is counted from the first time these words come round.
    const first = entries.find((other) => other.entry.part === entry.part && (other.entry.verse ?? 1) === (entry.verse ?? 1))
    return lines.map((line, lineIndex) => {
      const guess = Math.floor(lineIndex * bars / lines.length) * perBar
      const fromTime = line.time !== undefined && first ? Math.round((line.time - first.time) / beat * 2) / 2 : undefined
      const at = line.beat ?? fromTime ?? guess
      return {
        entryIndex, lineIndex, text: line.text, screen: Boolean(line.screen) || lineIndex === 0,
        beat: at, time: time + at * beat, guessed: line.beat === undefined && fromTime === undefined, late: at >= bars * perBar,
      }
    })
  })
}

/** Sets where one line of a part's words starts. */
export function setLineBeat(structure: Structure, entry: FormEntry, lineIndex: number, beat: number): Structure {
  const part = structure.parts[entry.part]
  const verse = (entry.verse ?? 1) - 1
  if (!part?.verses?.[verse]) return structure
  const verses = part.verses.map((lines, index) => index !== verse ? lines
    : lines.map((line, at) => at === lineIndex ? { ...line, beat: Math.max(0, beat) } : line))
  return { ...structure, parts: { ...structure.parts, [entry.part]: { ...part, verses } } }
}

const stamp = (seconds: number) => {
  const centis = Math.round(Math.max(0, seconds) * 100)
  return `[${String(Math.floor(centis / 6000)).padStart(2, '0')}:${String(Math.floor(centis / 100) % 60).padStart(2, '0')}.${String(centis % 100).padStart(2, '0')}]`
}

/** lyrics.lrc for the songs site: a heading for each screen, so its Screen view shows the screens as pasted. */
export function toLrc(structure: Structure, title?: string): string {
  const { entries } = timeline(structure)
  const out: string[] = title ? [`[ti:${title}]`] : []
  for (const line of timedLyrics(structure)) {
    const { entry, time } = entries[line.entryIndex]
    if (line.screen) out.push(`${stamp(line.lineIndex === 0 ? Math.min(time, line.time) : line.time)}(${entryLabel(structure, entry)})`)
    out.push(`${stamp(line.time)}${line.text}`)
  }
  return out.join('\n')
}
