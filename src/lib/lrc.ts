// Reads a songs-style lyrics.lrc into sections, the starting point for composing an existing song.
// Section names match songs' src/lib/lrc.ts, which turns them into headings.

export const sectionNames = /^(?:intro|verse(?:\s+\d+)?|chorus(?:\s+\d+)?|pre-chorus|post-chorus|bridge|outro|interlude|instrumental|end)$/i

export type TimedLine = { time: number; text: string }
export type LrcSection = { name: string; time: number; lines: TimedLine[] }

export function lrcSections(source: string): LrcSection[] {
  const sections: LrcSection[] = []
  const stamp = /^\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]\s*(.*)$/
  for (const raw of source.split(/\r?\n/)) {
    const match = raw.trim().match(stamp)
    if (!match) continue
    const time = Number(match[1]) * 60 + Number(match[2]) + Number((match[3] ?? '0').padEnd(3, '0').slice(0, 3)) / 1000
    const text = match[4].replace(/\{[^}]*\}/g, '').trim()
    if (!text) continue
    const heading = text.match(/^[([]([^)\]]+)[)\]]$/)
    if (heading && sectionNames.test(heading[1].trim())) sections.push({ name: heading[1].trim(), time, lines: [] })
    else {
      if (!sections.length) sections.push({ name: '(before the first heading)', time, lines: [] })
      sections[sections.length - 1].lines.push({ time, text })
    }
  }
  return sections
}

export function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${(seconds % 60).toFixed(1).padStart(4, '0')}`
}

/** Whole seconds, "4:10": for lengths and the transport. */
export function clockTime(seconds: number) {
  const whole = Math.max(0, Math.round(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
