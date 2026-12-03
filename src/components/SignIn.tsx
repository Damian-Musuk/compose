import { useState, type FormEvent } from 'react'
import { KeyRound } from 'lucide-react'
import { checkToken, songsRepo } from '../lib/github'

const newTokenUrl = 'https://github.com/settings/personal-access-tokens/new'

/** Compose's password is a GitHub token that can write to the songs repo. */
export default function SignIn({ onSignedIn }: { onSignedIn: (token: string, login: string) => void }) {
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const value = token.trim()
      onSignedIn(value, await checkToken(value))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not sign in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="sign-in">
      <form onSubmit={submit}>
        <img src="/favicon.svg" alt="" width="56" height="56" />
        <h1>Compose</h1>
        <p>Sign in with a GitHub token that can write to <b>{songsRepo}</b>. It stays on this device.</p>
        <label>
          <span>GitHub token</span>
          <input type="password" autoComplete="current-password" value={token} onChange={(event) => setToken(event.target.value)} placeholder="github_pat_…" required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={busy || !token.trim()}><KeyRound aria-hidden="true" />{busy ? 'Checking…' : 'Sign in'}</button>
        <details>
          <summary>Making a token</summary>
          <ol>
            <li>Open <a href={newTokenUrl} target="_blank" rel="noreferrer">GitHub: new fine-grained token</a>.</li>
            <li>Repository access: <b>Only select repositories</b>, then <b>songs</b>.</li>
            <li>Permissions: <b>Contents</b>, Read and write.</li>
            <li>Generate, copy it, and paste it here. Your password manager can keep it.</li>
          </ol>
        </details>
      </form>
    </main>
  )
}
