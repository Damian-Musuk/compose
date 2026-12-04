// The song's files (its mix, stems and cover art), kept in this browser's IndexedDB: too big for localStorage.
// Each is stored under "<song id>/<file id>". A recording saved before there were several files is under the
// song id alone, and is read as the file "recording". Publishing them to the songs site comes with the Publish step.

const dbName = 'compose'
const storeName = 'recordings'

export type SavedFile = { blob: Blob; name: string; saved: number }

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = act(db.transaction(storeName, mode).objectStore(storeName))
      request.onsuccess = () => resolve(request.result as T)
      request.onerror = () => reject(request.error)
    })
  } finally { db.close() }
}

const key = (songId: string, fileId: string) => `${songId}/${fileId}`

export async function loadSongFile(songId: string, fileId: string) {
  const get = (name: string) => run<SavedFile | undefined>('readonly', (store) => store.get(name)).catch(() => undefined)
  return (await get(key(songId, fileId))) ?? (fileId === 'recording' ? get(songId) : undefined)
}

export const saveSongFile = (songId: string, fileId: string, file: File) =>
  run<IDBValidKey>('readwrite', (store) => store.put({ blob: file, name: file.name, saved: Date.now() } satisfies SavedFile, key(songId, fileId)))

export async function deleteSongFile(songId: string, fileId: string) {
  await run<undefined>('readwrite', (store) => store.delete(key(songId, fileId))).catch(() => undefined)
  if (fileId === 'recording') await run<undefined>('readwrite', (store) => store.delete(songId)).catch(() => undefined)
}

/** Every file of a song, for discarding its draft. */
export async function deleteSongFiles(songId: string) {
  await run<undefined>('readwrite', (store) => store.delete(songId)).catch(() => undefined)
  await run<undefined>('readwrite', (store) => store.delete(IDBKeyRange.bound(`${songId}/`, `${songId}/￿`))).catch(() => undefined)
}
