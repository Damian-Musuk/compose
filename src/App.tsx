import { useEffect, useState } from 'react'
import { Route, Routes, useParams } from 'react-router'
import SignIn from './components/SignIn'
import SongList from './components/SongList'
import SongPage from './components/SongPage'
import { checkToken, savedToken, saveToken } from './lib/github'

type Session = { token: string; login: string }

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [checking, setChecking] = useState(() => Boolean(savedToken()))

  // A token saved on this device is checked again on every visit, in case it was revoked.
  useEffect(() => {
    const token = savedToken()
    if (!token) return
    checkToken(token)
      .then((login) => setSession({ token, login }))
      .catch(() => saveToken(null))
      .finally(() => setChecking(false))
  }, [])

  if (checking) return <p className="status">Signing in…</p>
  if (!session) return <SignIn onSignedIn={(token, login) => { saveToken(token); setSession({ token, login }) }} />

  const signOut = () => { saveToken(null); setSession(null) }
  return (
    <Routes>
      <Route path="/" element={<SongList token={session.token} login={session.login} onSignOut={signOut} />} />
      <Route path="/song/:id" element={<SongRoute token={session.token} />} />
    </Routes>
  )
}

/** A fresh song page for each song, so one song's draft never shows on another. */
function SongRoute({ token }: { token: string }) {
  const { id = '' } = useParams()
  return <SongPage key={id} token={token} />
}
