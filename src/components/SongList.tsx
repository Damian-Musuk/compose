import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { LogOut, Music, Plus } from 'lucide-react'
import { listSongs, songId, type SongSummary } from '../lib/github'

type Props = { token: string; login: string; onSignOut: () => void }

export default function SongList({ token, login, onSignOut }: Props) {
  const [songs, setSongs] = useState<SongSummary[] | null>(null)
  const [error, setError] = useState('')
  const [title, setTitle] = useState('')
  const navigate = useNavigate()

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
    { name: 'Originals', songs: songs?.filter((song) => song.group === 'original') ?? [] },
    { name: 'Covers', songs: songs?.filter((song) => song.group === 'cover') ?? [] },
  ]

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
      {groups.filter((group) => group.songs.length).map((group) => (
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
