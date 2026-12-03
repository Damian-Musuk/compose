import { TriangleAlert } from 'lucide-react'
import { applyLyrics, lyricsFromLrc, parseLyrics, pastedLyrics } from '../lib/lyrics'
import type { Structure } from '../lib/song'

/** The songs Screen view splits a screen of more lines than this over two. */
const linesPerScreen = 6

type Props = { structure: Structure; update: (structure: Structure) => void; lrc: string }

/** Paste the whole lyric: [Headings], and a line break wherever a new screen starts. */
export default function LyricsPanel({ structure, update, lrc }: Props) {
  const text = structure.lyrics ?? ''
  const sections = parseLyrics(text)
  const screens = sections.reduce((count, section) => count + section.screens.length, 0)
  const set = (next: string) => update(applyLyrics(structure, next))

  return (
    <div className="lyrics-panel">
      <section>
        <h2>Lyrics</h2>
        <p className="hint">
          Paste the whole lyric. Each section's name goes in square brackets, like [Verse 1] or [Chorus]. A blank line
          starts a new screen in the Screen view, and each line is one sung line. Pasted from Pages or TextEdit, a return
          starts a screen and a soft return (Shift-Return) a line.
        </p>
        {!text && lrc.trim() && (
          <button type="button" className="chip" onClick={() => set(lyricsFromLrc(lrc))}>Start from the words in lyrics.lrc</button>
        )}
        <textarea className="lyrics-input" value={text} onChange={(event) => set(event.target.value)} spellCheck
          onPaste={(event) => {
            // A paste into an empty box (or over all of it) is tidied into one line per sung line.
            const area = event.currentTarget
            const all = area.selectionStart === 0 && area.selectionEnd === area.value.length
            const pasted = event.clipboardData.getData('text/plain')
            if (!all || !pasted.trim()) return
            event.preventDefault()
            set(pastedLyrics(pasted))
          }}
          placeholder={'[Verse 1]\nWhere would my life be, Jehovah,\nWithout you by my side?\n…\n\nLife brings fears, pain, and tears;\n…\n\n[Chorus]\nYou are my rock—you’re ever true—\n…'} />
      </section>

      {sections.length > 0 && (
        <section>
          <h2>Screens</h2>
          <p className="hint">{sections.length} {sections.length === 1 ? 'section' : 'sections'} · {screens} {screens === 1 ? 'screen' : 'screens'}, as the Screen view will show them.</p>
          <ol className="screens">
            {sections.map((section, sectionIndex) => section.screens.map((lines, screenIndex) => (
              <li key={`${sectionIndex}-${screenIndex}`} className="card screen">
                <span className="screen-name">
                  {section.name}{section.screens.length > 1 ? ` · ${screenIndex + 1}/${section.screens.length}` : ''}
                  {lines.length > linesPerScreen && <span className="warn"><TriangleAlert aria-hidden="true" /> {lines.length} lines: shown on two screens</span>}
                </span>
                {lines.map((line, index) => <span key={index} className="screen-line">{line}</span>)}
              </li>
            )))}
          </ol>
        </section>
      )}
    </div>
  )
}
