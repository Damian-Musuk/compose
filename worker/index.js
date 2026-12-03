// Cloudflare Worker for compose.damian-mus.uk.
// /api/* needs a GitHub token that can write to the songs repo (it is the app's password);
// everything else is the built app, which shows nothing useful without one.

/** Tokens already checked with GitHub, by hash, so each request doesn't ask GitHub again. */
const checked = new Map()
const checkFor = 5 * 60 * 1000

async function hash(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Returns the GitHub login when the token can push to the songs repo, otherwise null. */
async function verify(token, env) {
  const key = await hash(token)
  const cached = checked.get(key)
  if (cached && cached.until > Date.now()) return cached.login

  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'compose-worker' }
  const [repoResponse, userResponse] = await Promise.all([
    fetch(`https://api.github.com/repos/${env.SONGS_REPO}`, { headers }),
    fetch('https://api.github.com/user', { headers }),
  ])
  if (!repoResponse.ok || !userResponse.ok) return null
  const repo = await repoResponse.json()
  if (!repo.permissions?.push) return null
  const { login } = await userResponse.json()
  checked.set(key, { login, until: Date.now() + checkFor })
  return login
}

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)

    const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim()
    const login = token ? await verify(token, env) : null
    if (!login) return json({ error: 'Sign in with a GitHub token that can write to the songs repo.' }, 401)

    if (url.pathname === '/api/me') return json({ login, repo: env.SONGS_REPO })
    return json({ error: 'Not found' }, 404)
  },
}
