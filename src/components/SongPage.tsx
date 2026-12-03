import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ChevronLeft, TriangleAlert } from 'lucide-react'
import { GitHubError, readSongFile } from '../lib/github'
import { formatTime, lrcSections, type LrcSection } from '../lib/lrc'

/** A screen holds about this many lines in the songs Screen view before a section is split. */
const linesPerScreen = 6

type Loaded = { meta: Record<string, unknown>; sections: LrcSection[]; isNew: boolean }

export default function SongPage({ token }: { token: string }) {
  const { id = '' } = useParams()
  const [search] = useSearchParams()
  const [song, setSong] = useState<Loaded | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const missing = (failure: unknown) => failure instanceof GitHubError && failure.status === 404
    Promise.all([
      readSongFile(token, id, 'meta.json').then(JSON.parse).catch((failure) => { if (missing(failure)) return null; throw failure }),
      readSongFile(token, id, 'lyrics.lrc').catch((failure) => { if (missing(failure)) return ''; throw failure }),
    ])
      .then(([meta, lrc]) => setSong(meta
        ? { meta, sections: lrcSections(lrc), isNew: false }
        : { meta: { title: search.get('title') ?? id, group: 'original' }, sections: [], isNew: true }))
      .catch((failure: Error) => setError(failure.message))
  }, [token, id, search])

  return (
    <main className="page">
      <header className="page-header">
        <Link to="/" className="icon-button" aria-label="All songs"><ChevronLeft aria-hidden="true" /></Link>
        <h1>{String(song?.meta.title ?? id)}</h1>
        {song?.isNew && <span className="tag is-on">New</span>}
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {!song && !error && <p className="status">Loading…</p>}
      {song?.isNew && (
        <p className="note">This song isn't on the site yet. Next up here: bpm, key and the sections with their bar counts.</p>
      )}
      {song && !song.isNew && (
        <>
          <p className="note">
            {song.sections.length
              ? 'Sections read from lyrics.lrc. These become the song\'s structure once the editor is in.'
              : 'No timed lyrics yet, so there are no sections to read.'}
          </p>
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
        </>
      )}
    </main>
  )
}
