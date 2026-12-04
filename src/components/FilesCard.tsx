import { useRef, useState } from 'react'
import { ExternalLink, FileAudio, Headphones, Image, Trash2, Upload } from 'lucide-react'
import { clockTime as clock } from '../lib/lrc'
import { officialLength, playedFile, songFiles, stemLabel, stemNames, timeline, type FileKind, type SongFile, type Structure } from '../lib/song'

export type FileStatus = 'loading' | 'ready' | 'missing' | 'failed'
export type LoadedFile = { status: FileStatus; buffer?: AudioBuffer; url?: string }

type Props = {
  structure: Structure
  update: (structure: Structure) => void
  loaded: Record<string, LoadedFile>
  busy: boolean
  onUpload: (files: File[]) => void
  onRemove: (file: SongFile) => void
  onKind: (file: SongFile, kind: FileKind) => void
  onStem: (file: SongFile, stem: string) => void
  onPlayWith: (file: SongFile) => void
}

const kindLabels: Record<FileKind, string> = { mix: 'Mix', stem: 'Stem', cover: 'Cover' }
const kindHelp: Record<FileKind, string> = {
  mix: 'The whole song. The songs site plays it.',
  stem: 'One part of the song, to turn up or down on the songs site.',
  cover: 'The artwork the songs site shows.',
}

/** Info: the song's files (its mix, stems and cover art), and where the song is published. */
export default function FilesCard({ structure, update, loaded, busy, onUpload, onRemove, onKind, onStem, onPlayWith }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const { links = {} } = structure
  const files = songFiles(structure)
  const audio = files.filter((file) => file.kind !== 'cover')
  const played = playedFile(structure)
  const length = officialLength(structure)
  const bars = timeline(structure).length
  const gap = length ? length - bars : 0
  const mixes = files.filter((file) => file.kind === 'mix').length
  const stems = files.filter((file) => file.kind === 'stem').map((file) => file.stem ?? 'other')
  const doubled = stems.filter((stem, index) => stems.indexOf(stem) !== index)
  const setLink = (name: keyof NonNullable<Structure['links']>, value: string) =>
    update({ ...structure, links: { ...links, [name]: value.trim() || undefined } })
  const drop = (list: FileList | null) => { setDragging(false); if (list?.length) onUpload([...list]) }

  return (
    <section className="card recording">
      <div className="section-title">
        <h2>Recordings and artwork</h2>
        {files.length > 0 && <button type="button" className="chip" disabled={busy} onClick={() => input.current?.click()}><Upload aria-hidden="true" />Add files</button>}
      </div>
      <input ref={input} type="file" multiple accept="audio/*,.mp3,.m4a,.wav,image/*" hidden
        onChange={(event) => { drop(event.target.files); event.target.value = '' }} />

      {files.length > 0 && (
        <ul className="song-files"
          onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); drop(event.dataTransfer.files) }}>
          {files.map((file) => {
            const state = loaded[file.id]?.status ?? 'loading'
            const cover = file.kind === 'cover'
            const isPlayed = file.id === played?.id
            return (
              <li key={file.id} className={`song-file${isPlayed ? ' is-played' : ''}`}>
                {cover && loaded[file.id]?.url
                  ? <img className="song-file-art" src={loaded[file.id].url} alt="" />
                  : cover ? <Image className="song-file-icon" aria-hidden="true" /> : <FileAudio className="song-file-icon" aria-hidden="true" />}
                <div className="song-file-name">
                  <b title={file.name}>{file.name}</b>
                  <span className="muted">
                    {state === 'loading' ? 'Opening…'
                      : state === 'failed' ? <span className="warn-text">This browser could not read it. Try adding it again.</span>
                        : state === 'missing' ? <span className="warn-text">Not on this device. Add it again here.</span>
                          : cover ? kindHelp.cover
                            : <>{file.length ? `${clock(file.length)} · ` : ''}{isPlayed ? 'Plays with the transport above.' : kindHelp[file.kind]}</>}
                  </span>
                </div>
                <div className="song-file-kind">
                  {cover ? <span className="tag is-on">Cover</span> : (
                    <span className="kind-switch" role="group" aria-label={`What ${file.name} is`}>
                      {(['mix', 'stem'] as const).map((kind) => (
                        <button key={kind} type="button" className={file.kind === kind ? 'is-on' : ''} aria-pressed={file.kind === kind}
                          title={kindHelp[kind]} onClick={() => onKind(file, kind)}>{kindLabels[kind]}</button>
                      ))}
                    </span>
                  )}
                  {file.kind === 'stem' && (
                    <select value={file.stem ?? 'other'} onChange={(event) => onStem(file, event.target.value)} aria-label="Which stem">
                      {stemNames.map((stem) => <option key={stem} value={stem}>{stemLabel(stem)}</option>)}
                    </select>
                  )}
                </div>
                <div className="row-actions">
                  {!cover && audio.length > 1 && (
                    <button type="button" className={`icon-button${isPlayed ? ' is-on' : ''}`} onClick={() => onPlayWith(file)}
                      aria-pressed={isPlayed} aria-label={`Play ${file.name} with the transport`} title="Play this one with the transport">
                      <Headphones aria-hidden="true" />
                    </button>
                  )}
                  <button type="button" className="icon-button" onClick={() => onRemove(file)} aria-label={`Remove ${file.name}`} title="Remove"><Trash2 aria-hidden="true" /></button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {!files.length || dragging ? (
        <button type="button" className={`upload-drop${dragging ? ' is-dragging' : ''}`} disabled={busy} onClick={() => input.current?.click()}
          onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); drop(event.dataTransfer.files) }}>
          <Upload aria-hidden="true" />
          <b>{busy ? 'Opening…' : 'Add the mp3s and cover art'}</b>
          <span className="muted">Or drop them here, several at once. Mark each mp3 as the mix (the whole song) or a stem (music only, drums, vocals…). The mix's length becomes the official length.</span>
        </button>
      ) : null}

      {length !== undefined && (
        <div className="official-length"><span className="muted">Official length</span><b>{clock(length)}</b></div>
      )}
      {files.length > 0 && !mixes && audio.length > 0 && <p className="hint warn-text">No file is marked as the mix. The songs site needs one to play the song.</p>}
      {doubled.length > 0 && <p className="hint warn-text">Two stems are marked {stemLabel(doubled[0])}. Give each stem its own name.</p>}
      {length !== undefined && Math.abs(gap) >= 1 && (
        <p className="hint">The bars come to {clock(bars)}, {clock(Math.abs(gap))} {gap > 0 ? 'short of' : 'longer than'} the recording.
          {gap > 0 ? ' Add bars, or check the tempo and Starts at (in Timing).' : ' Check the tempo, or take bars off.'}</p>
      )}

      <div className="links">
        <label><span>Song page</span>
          <span className="link-input">
            <input type="url" inputMode="url" placeholder="https://" defaultValue={links.page ?? ''} onBlur={(event) => setLink('page', event.target.value)} />
            {links.page && <a className="icon-button" href={links.page} target="_blank" rel="noreferrer" aria-label="Open the song page"><ExternalLink aria-hidden="true" /></a>}
          </span>
        </label>
        <label><span>Video</span>
          <span className="link-input">
            <input type="url" inputMode="url" placeholder="https://" defaultValue={links.video ?? ''} onBlur={(event) => setLink('video', event.target.value)} />
            {links.video && <a className="icon-button" href={links.video} target="_blank" rel="noreferrer" aria-label="Open the video"><ExternalLink aria-hidden="true" /></a>}
          </span>
        </label>
      </div>
      <p className="hint">The files are kept in this browser for now. They go to the songs site with Publish.</p>
    </section>
  )
}
