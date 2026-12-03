import { useRef } from 'react'
import { ExternalLink, FileAudio, Trash2, Upload } from 'lucide-react'
import { clockTime as clock } from '../lib/lrc'
import { timeline, type Structure } from '../lib/song'

export type RecordingStatus = 'loading' | 'ready' | 'none' | 'failed'

type Props = {
  structure: Structure
  update: (structure: Structure) => void
  status: RecordingStatus
  onUpload: (file: File) => void
  onRemove: () => void
}

/** Info: the official recording (its length is the song's official length), and where the song is published. */
export default function RecordingCard({ structure, update, status, onUpload, onRemove }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const { recording, links = {} } = structure
  const bars = timeline(structure).length
  const gap = recording ? recording.length - bars : 0
  const setLink = (name: keyof NonNullable<Structure['links']>, value: string) =>
    update({ ...structure, links: { ...links, [name]: value.trim() || undefined } })

  return (
    <section className="card recording">
      <h2>Official recording</h2>
      <input ref={input} type="file" accept="audio/*,.mp3,.m4a,.wav" hidden
        onChange={(event) => { const file = event.target.files?.[0]; if (file) onUpload(file); event.target.value = '' }} />

      {recording ? (
        <div className="recording-file">
          <FileAudio aria-hidden="true" />
          <div>
            <b>{recording.file}</b>
            <span className="muted">
              {status === 'loading' ? 'Opening…'
                : status === 'ready' ? 'Plays with the transport above.'
                  : status === 'failed' ? <span className="warn-text">This browser could not read it. Try uploading it again.</span>
                    : <span className="warn-text">Not on this device. Upload it again here to play along.</span>}
            </span>
          </div>
          <div className="recording-length"><span className="muted">Official length</span><b>{clock(recording.length)}</b></div>
          <div className="row-actions">
            <button type="button" className="chip" onClick={() => input.current?.click()}><Upload aria-hidden="true" />Replace</button>
            <button type="button" className="icon-button" onClick={onRemove} aria-label="Remove the recording" title="Remove"><Trash2 aria-hidden="true" /></button>
          </div>
        </div>
      ) : (
        <button type="button" className="upload-drop" disabled={status === 'loading'} onClick={() => input.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => { event.preventDefault(); const file = event.dataTransfer.files[0]; if (file) onUpload(file) }}>
          <Upload aria-hidden="true" />
          <b>{status === 'loading' ? 'Opening…' : 'Upload the mp3'}</b>
          <span className="muted">{status === 'failed' ? 'That file could not be read as audio. Try an mp3.' : 'Or drop it here. Its length becomes the official length, and it plays along with the click.'}</span>
        </button>
      )}

      {recording && Math.abs(gap) >= 1 && (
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
      <p className="hint">The recording is kept in this browser for now. It goes to the songs site with Publish.</p>
    </section>
  )
}
