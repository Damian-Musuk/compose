import { Check, Circle } from 'lucide-react'
import { timedLyrics } from '../lib/lyrics'
import { songFiles, stemLabel, type Structure } from '../lib/song'

type Props = {
  structure: Structure
  title: string
  update: (structure: Structure) => void
  /** What meta.json on the songs site says now. */
  published: { group: 'original' | 'cover'; artist?: string }
}

/** What publishing will send to the songs site, and what is still to do. */
export default function PublishPanel({ structure, title, update, published }: Props) {
  const lines = timedLyrics(structure)
  const parts = Object.values(structure.parts)
  const files = songFiles(structure)
  const mix = files.find((file) => file.kind === 'mix')
  const cover = files.find((file) => file.kind === 'cover')
  const stems = files.filter((file) => file.kind === 'stem')
  const group = structure.group ?? published.group
  const artist = structure.artist ?? published.artist ?? ''
  const checks = [
    { done: parts.length > 0 && parts.every((part) => part.bars.some((bar) => bar.chords.length)), text: 'Every part has chords' },
    { done: Boolean(structure.lyrics?.trim()), text: 'The lyric is pasted in' },
    { done: structure.form.length > 0 && lines.length > 0, text: 'The running order has the words in it' },
    { done: lines.length > 0 && lines.every((line) => !line.guessed), text: 'Every line is timed' },
    { done: Boolean(mix), text: mix ? `The mix: ${mix.name}` : 'A file is marked as the mix (in Info)' },
    { done: Boolean(cover), text: cover ? `The cover art: ${cover.name}` : 'Cover art is added (in Info)' },
    ...(group === 'cover' ? [{ done: Boolean(artist.trim()), text: 'The original artist is named' }] : []),
  ]
  return (
    <section className="card coming">
      <h2>Publish</h2>
      <div className="publish-group">
        <span className="muted">On the songs site, {title} is</span>
        <span className="kind-switch" role="group" aria-label="Original or cover">
          {(['original', 'cover'] as const).map((value) => (
            <button key={value} type="button" className={group === value ? 'is-on' : ''} aria-pressed={group === value}
              onClick={() => update({ ...structure, group: value })}>{value === 'original' ? 'Original' : 'Cover'}</button>
          ))}
        </span>
      </div>
      {group === 'cover' && (
        <label className="publish-artist"><span>Original artist</span>
          <input type="text" placeholder="Who first recorded it" defaultValue={artist}
            onBlur={(event) => update({ ...structure, artist: event.target.value.trim() || undefined })} />
        </label>
      )}
      <p className="hint">Originals are listed first on the songs site and play through like an album. Covers show their artist.</p>
      {stems.length > 0 && <p className="muted">Stems: {stems.map((stem) => stemLabel(stem.stem ?? 'other')).join(', ')}</p>}
      <p>Publishing {title} to the songs site comes in a later step: it will write the structure into meta.json, the timed words into lyrics.lrc, and send the mix, stems and cover art. Until then, this draft stays on this device.</p>
      <ul className="checklist">
        {checks.map((check) => (
          <li key={check.text} className={check.done ? 'is-done' : ''}>{check.done ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />}{check.text}</li>
        ))}
      </ul>
    </section>
  )
}
