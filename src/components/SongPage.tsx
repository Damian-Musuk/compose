import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ChevronLeft, CloudUpload, Info, ListOrdered, MicVocal, MonitorPlay, Music, Piano, Timer, type LucideIcon } from 'lucide-react'
import { GitHubError, readSongFile } from '../lib/github'
import { lrcSections, type LrcSection } from '../lib/lrc'
import { deleteSongFiles } from '../lib/recording'
import { loadDraft, newStructure, saveDraft, structureFromLrc, type Structure } from '../lib/song'
import StructureEditor, { type Tab } from './StructureEditor'

type Loaded = { meta: Record<string, unknown>; sections: LrcSection[]; lrc: string; isNew: boolean }

/** The steps of composing a song, in order, along the bottom of the screen. */
const tabs: Array<{ id: Tab; label: string; icon: LucideIcon }> = [
  { id: 'info', label: 'Info', icon: Info },
  { id: 'chords', label: 'Chords', icon: Music },
  { id: 'melody', label: 'Melody', icon: Piano },
  { id: 'lyrics', label: 'Lyrics', icon: MicVocal },
  { id: 'order', label: 'Order', icon: ListOrdered },
  { id: 'timing', label: 'Timing', icon: Timer },
  { id: 'preview', label: 'Preview', icon: MonitorPlay },
  { id: 'publish', label: 'Publish', icon: CloudUpload },
]

export default function SongPage({ token }: { token: string }) {
  const { id = '' } = useParams()
  const [search, setSearch] = useSearchParams()
  const titleParam = search.get('title')
  const tab = tabs.find((item) => item.id === search.get('tab'))?.id ?? 'info'
  const openTab = (next: Tab) => {
    const params = new URLSearchParams(search)
    params.set('tab', next)
    setSearch(params, { replace: true })
    window.scrollTo({ top: 0 })
  }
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
          ? { meta, sections: lrcSections(lrc), lrc, isNew: false }
          : { meta: { title: titleParam ?? id, group: 'original' }, sections: [], lrc: '', isNew: true }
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
  }, [token, id, titleParam])

  const change = (next: Structure) => {
    setStructure(next)
    saveDraft(id, next, song ? { title: String(song.meta.title ?? id), isNew: song.isNew } : undefined)
    setHasDraft(true)
  }
  const discard = () => {
    saveDraft(id, null)
    void deleteSongFiles(id)
    setHasDraft(false)
    setStructure((song?.meta.compose as Structure | undefined) ?? (song?.isNew ? newStructure() : null))
  }

  return (
    <main className={`page${structure && song ? ' has-tabs' : ''}`}>
      <header className="page-header">
        <Link to="/" className="icon-button" aria-label="All songs"><ChevronLeft aria-hidden="true" /></Link>
        <h1>{String(song?.meta.title ?? id)}</h1>
        {song?.isNew && <span className="tag is-on">New</span>}
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {!song && !error && <p className="status">Loading…</p>}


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

      {structure && song && (
        <StructureEditor songId={id} structure={structure} onChange={change} tab={tab} title={String(song.meta.title ?? id)}
          lrc={song.lrc} hasDraft={hasDraft} onDiscard={discard}
          published={{ group: song.meta.group === 'cover' ? 'cover' : 'original', artist: typeof song.meta.artist === 'string' ? song.meta.artist : undefined }} />
      )}

      {structure && song && (
        <nav className="tab-bar" aria-label="Steps">
          {tabs.map(({ id: key, label, icon: Icon }) => (
            <button key={key} type="button" className={key === tab ? 'is-on' : ''} aria-current={key === tab ? 'page' : undefined} onClick={() => openTab(key)}>
              <Icon aria-hidden="true" /><span>{label}</span>
            </button>
          ))}
        </nav>
      )}

    </main>
  )
}
