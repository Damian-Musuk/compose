// Talks to GitHub straight from the browser with the token you signed in with.
// The token is kept on this device only (localStorage) and sent to GitHub and to compose's own /api.

export const songsRepo = 'Damian-Musuk/songs'
export const songsBranch = 'main'
const tokenKey = 'compose-github-token'

export function savedToken(): string | null {
  try { return localStorage.getItem(tokenKey) } catch { return null }
}

export function saveToken(token: string | null) {
  try {
    if (token) localStorage.setItem(tokenKey, token)
    else localStorage.removeItem(tokenKey)
  } catch { /* Private browsing: stays signed in until the tab closes. */ }
}

export class GitHubError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function github(token: string, path: string, accept = 'application/vnd.github+json') {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: accept, 'X-GitHub-Api-Version': '2022-11-28' },
  })
  if (!response.ok) {
    const message = response.status === 401 ? 'GitHub did not accept this token.'
      : response.status === 404 ? `Not found on GitHub, or this token can't see it (${path}).`
        : `GitHub answered ${response.status}.`
    throw new GitHubError(message, response.status)
  }
  return response
}

/** Checks the token can write to the songs repo; returns your GitHub login. */
export async function checkToken(token: string): Promise<string> {
  const [repo, user] = await Promise.all([
    github(token, `/repos/${songsRepo}`).then((response) => response.json()),
    github(token, '/user').then((response) => response.json()),
  ])
  if (!repo.permissions?.push) throw new GitHubError(`This token can read ${songsRepo} but not write to it.`, 403)
  return user.login as string
}

export type SongSummary = {
  id: string
  title: string
  artist?: string
  group: 'original' | 'cover'
  order?: number
  /** File names in public/songs/<id>/. */
  files: string[]
  /** Already has compose structure in meta.json. */
  composed: boolean
}

/** Every song folder in the songs repo, read from main. */
export async function listSongs(token: string): Promise<SongSummary[]> {
  const tree = await github(token, `/repos/${songsRepo}/git/trees/${songsBranch}?recursive=1`).then((response) => response.json())
  const files = new Map<string, string[]>()
  for (const entry of tree.tree as Array<{ path: string; type: string }>) {
    const match = entry.type === 'blob' && entry.path.match(/^public\/songs\/([^/]+)\/([^/]+)$/)
    if (match) files.set(match[1], [...(files.get(match[1]) ?? []), match[2]])
  }

  const songs = await Promise.all([...files].map(async ([id, names]) => {
    const meta = names.includes('meta.json') ? await readSongFile(token, id, 'meta.json').then(JSON.parse).catch(() => ({})) : {}
    return {
      id,
      title: meta.title ?? id,
      artist: meta.artist,
      group: meta.group === 'original' ? 'original' as const : 'cover' as const,
      order: meta.order,
      files: names.sort(),
      composed: Boolean(meta.compose),
    }
  }))
  return songs.sort((a, b) => a.group !== b.group ? (a.group === 'original' ? -1 : 1)
    : (a.order ?? 999) - (b.order ?? 999) || a.title.localeCompare(b.title))
}

export async function readSongFile(token: string, id: string, name: string): Promise<string> {
  const path = `/repos/${songsRepo}/contents/public/songs/${encodeURIComponent(id)}/${encodeURIComponent(name)}?ref=${songsBranch}`
  return github(token, path, 'application/vnd.github.raw+json').then((response) => response.text())
}

/** "I Trust In You" → "i-trust-in-you", the folder name songs uses. */
export function songId(title: string) {
  return title.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}
