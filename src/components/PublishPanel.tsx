import { Check, Circle } from 'lucide-react'
import { timedLyrics } from '../lib/lyrics'
import type { Structure } from '../lib/song'

type Props = { structure: Structure; title: string }

/** What publishing will send to the songs site, and what is still to do. */
export default function PublishPanel({ structure, title }: Props) {
  const lines = timedLyrics(structure)
  const parts = Object.values(structure.parts)
  const checks = [
    { done: parts.length > 0 && parts.every((part) => part.bars.some((bar) => bar.chords.length)), text: 'Every part has chords' },
    { done: Boolean(structure.lyrics?.trim()), text: 'The lyric is pasted in' },
    { done: structure.form.length > 0 && lines.length > 0, text: 'The running order has the words in it' },
    { done: lines.length > 0 && lines.every((line) => !line.guessed), text: 'Every line is timed' },
  ]
  return (
    <section className="card coming">
      <h2>Publish</h2>
      <p>Publishing {title} to the songs site comes in a later step: it will write the structure into meta.json and the timed words into lyrics.lrc. Until then, this draft stays on this device.</p>
      <ul className="checklist">
        {checks.map((check) => (
          <li key={check.text} className={check.done ? 'is-done' : ''}>{check.done ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />}{check.text}</li>
        ))}
      </ul>
    </section>
  )
}
