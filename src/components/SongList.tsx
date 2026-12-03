import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ChevronDown, ChevronUp, LogOut, Music, PencilLine, Plus } from 'lucide-react'
import { listSongs, songId, type SongSummary } from '../lib/github'
import { listDrafts } from '../lib/song'

type Props = { token: string; login: string; onSignOut: () => void }

export default function SongList({ token, login, onSignOut }: Props) {
  const [songs, setSongs] = useState<SongSummary[] | null>(null)
  const [error, setError] = useState('')
  const [title, setTitle] = useState('')
  const navigate = useNavigate()
  // Which lists are open is kept in the address, so coming back from a song shows the same lists.
  const [search, setSearch] = useSearchParams()
  const open = new Set(search.getAll('show'))
  const toggle = (name: string) => {
    const next = new Set(open)
    if (next.has(name)) next.delete(name)
    else next.add(name)
    setSearch([...next].map((show): [string, string] => ['show', show]), { replace: true })
  }
  const [drafts] = useState(listDrafts)

  useEffect(() => {
    listSongs(token).then(setSongs).catch((failure: Error) => setError(failure.message))
  }, [token])

  const id = songId(title)
  const taken = songs?.some((song) => song.id === id)
  const create = (event: FormEvent) => {
    event.preventDefault()
    if (!id || taken) return
    navigate(`/song/${id}?title=${encodeURIComponent(title.trim())}`)
  }

  const groups = [
    { name: 'Originals', show: 'originals', songs: songs?.filter((song) => song.group === 'original') ?? [] },
    { name: 'Covers', show: 'covers', songs: songs?.filter((song) => song.group === 'cover') ?? [] },
  ]
  // A draft of a song already on GitHub shows that song's title; any other draft is a new song.
  const inDevelopment = drafts.map((draft) => {
    const published = songs?.find((song) => song.id === draft.id)
    return { ...draft, title: published?.title ?? draft.title, isNew: songs ? !published : draft.isNew }
  })

  return (
    <main className="page">
      <header className="page-header">
        <img src="/favicon.svg" alt="" width="36" height="36" />
        <h1>Compose</h1>
        <span className="muted">{login}</span>
        <button type="button" className="icon-button" onClick={onSignOut} aria-label="Sign out" title="Sign out"><LogOut aria-hidden="true" /></button>
      </header>

      <form className="new-song" onSubmit={create}>
        <label>
          <span>New song</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Song title" />
        </label>
        <button type="submit" disabled={!id || taken || !songs}><Plus aria-hidden="true" />Start</button>
        {id && <p className={taken ? 'error' : 'muted'}>{taken ? `There is already a song called ${id}.` : `Folder: public/songs/${id}/`}</p>}
      </form>

      {error && <p className="error" role="alert">{error}</p>}
      {!songs && !error && <p className="status">Loading songs from GitHub…</p>}
      {inDevelopment.length > 0 && (
        <section>
          <h2>In development</h2>
          <ul className="song-list">
            {inDevelopment.map((draft) => (
              <li key={draft.id}>
                <Link to={draft.isNew ? `/song/${draft.id}?title=${encodeURIComponent(draft.title)}` : `/song/${draft.id}`}>
                  <PencilLine aria-hidden="true" className="song-icon" />
                  <span className="song-name">
                    <b>{draft.title}</b>
                    {draft.saved > 0 && <small>Changed {new Date(draft.saved).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</small>}
                  </span>
                  <span className="tags">
                    {draft.isNew ? <span className="tag is-on">New</span> : <span className="tag">Draft</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {songs && (
        <div className="view-lists">
          {groups.map((group) => (
            <button key={group.show} type="button" className="chip" aria-expanded={open.has(group.show)} onClick={() => toggle(group.show)}>
              {open.has(group.show) ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
              {open.has(group.show) ? 'Hide' : 'View'} {group.name} <span className="muted">{group.songs.length}</span>
            </button>
          ))}
        </div>
      )}
      {groups.filter((group) => open.has(group.show) && group.songs.length).map((group) => (
        <section key={group.name}>
          <h2>{group.name}</h2>
          <ul className="song-list">
            {group.songs.map((song) => (
              <li key={song.id}>
                <Link to={`/song/${song.id}`}>
                  {song.files.some((name) => name.startsWith('cover.'))
                    ? <Music aria-hidden="true" className="song-icon" />
                    : <Music aria-hidden="true" className="song-icon is-faint" />}
                  <span className="song-name">
                    <b>{song.title}</b>
                    {song.artist && <small>{song.artist}</small>}
                  </span>
                  <span className="tags">
                    {song.composed && <span className="tag is-on">Composed</span>}
                    {song.files.includes('lyrics.lrc') && <span className="tag">Timed</span>}
                    {song.files.includes('sheet.txt') && <span className="tag">Chords</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  )
}
