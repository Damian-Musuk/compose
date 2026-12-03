import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ChevronLeft, TriangleAlert } from 'lucide-react'
import { GitHubError, readSongFile } from '../lib/github'
import { formatTime, lrcSections, type LrcSection } from '../lib/lrc'
import { loadDraft, newStructure, saveDraft, structureFromLrc, type Structure } from '../lib/song'
import StructureEditor from './StructureEditor'

/** A screen holds about this many lines in the songs Screen view before a section is split. */
const linesPerScreen = 6

type Loaded = { meta: Record<string, unknown>; sections: LrcSection[]; isNew: boolean }

export default function SongPage({ token }: { token: string }) {
  const { id = '' } = useParams()
  const [search] = useSearchParams()
  const [song, setSong] = useState<Loaded | null>(null)
  const [error, setError] = useState('')
  const [structure, setStructure] = useState<Structure | null>(() => loadDraft(id))
  const [hasDraft, setHasDraft] = useState(() => Boolean(loadDraft(id)))
  const [importBpm, setImportBpm] = useState(90)

  useEffect(() => {
    const missing = (failure: unknown) => failure instanceof GitHubError && failure.status === 404
    Promise.all([
      readSongFile(token, id, 'meta.json').then(JSON.parse).catch((failure) => { if (missing(failure)) return null; throw failure }),
      readSongFile(token, id, 'lyrics.lrc').catch((failure) => { if (missing(failure)) return ''; throw failure }),
    ])
      .then(([meta, lrc]) => {
        const loaded = meta
          ? { meta, sections: lrcSections(lrc), isNew: false }
          : { meta: { title: search.get('title') ?? id, group: 'original' }, sections: [], isNew: true }
        setSong(loaded)
        // A draft on this device wins; then what is published; a brand new song starts from a simple shape.
        setStructure((current) => current ?? (meta?.compose as Structure | undefined) ?? (loaded.isNew ? newStructure() : null))
        // A new song is kept as a draft straight away, so it shows under "In development" on the song list.
        if (loaded.isNew && !loadDraft(id)) {
          saveDraft(id, newStructure(), { title: String(loaded.meta.title), isNew: true })
          setHasDraft(true)
        }
      })
      .catch((failure: Error) => setError(failure.message))
  }, [token, id, search])

  const change = (next: Structure) => {
    setStructure(next)
    saveDraft(id, next, song ? { title: String(song.meta.title ?? id), isNew: song.isNew } : undefined)
    setHasDraft(true)
  }
  const discard = () => {
    saveDraft(id, null)
    setHasDraft(false)
    setStructure((song?.meta.compose as Structure | undefined) ?? (song?.isNew ? newStructure() : null))
  }

  return (
    <main className="page">
      <header className="page-header">
        <Link to="/" className="icon-button" aria-label="All songs"><ChevronLeft aria-hidden="true" /></Link>
        <h1>{String(song?.meta.title ?? id)}</h1>
        {song?.isNew && <span className="tag is-on">New</span>}
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {!song && !error && <p className="status">Loading…</p>}

      {song && hasDraft && (
        <p className="draft-bar">
          <span>Draft saved on this device. Publishing to the songs site comes in a later step.</span>
          <button type="button" className="link-button" onClick={discard}>Discard draft</button>
        </p>
      )}

      {song && !structure && (
        <section className="card start-from-lyrics">
          {song.sections.length ? (
            <>
              <p>Start this song's structure from its timed lyrics. Each heading becomes a section, and its bar count is worked out at this tempo. Every line keeps its time.</p>
              <div className="inline-form">
                <label><span>Tempo (bpm)</span><input type="number" min="30" max="260" value={importBpm} onChange={(event) => setImportBpm(Number(event.target.value))} /></label>
                <button type="submit" disabled={importBpm < 30 || importBpm > 260} onClick={() => change(structureFromLrc(song.sections, importBpm))}>Start from lyrics</button>
              </div>
            </>
          ) : <p>This song has no timed lyrics to start from.</p>}
          <button type="button" className="link-button" onClick={() => change(newStructure())}>Start from a blank structure instead</button>
        </section>
      )}

      {structure && <StructureEditor structure={structure} onChange={change} />}

      {song && !song.isNew && song.sections.length > 0 && (
        <details className="lyrics-sections">
          <summary>Sections in lyrics.lrc</summary>
          <ol className="sections">
            {song.sections.map((section, index) => (
              <li key={`${section.time}-${index}`}>
                <div className="section-head">
                  <b>{section.name}</b>
                  <span className="muted">{formatTime(section.time)} · {section.lines.length} {section.lines.length === 1 ? 'line' : 'lines'}</span>
                  {section.lines.length > linesPerScreen && (
                    <span className="warn" title="Over 6 lines is split across two screens in the Screen view">
                      <TriangleAlert aria-hidden="true" /> Too long for one screen
                    </span>
                  )}
                </div>
                {section.lines.length > 0 && <p className="lines">{section.lines.map((line) => line.text).join(' / ')}</p>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </main>
  )
}
