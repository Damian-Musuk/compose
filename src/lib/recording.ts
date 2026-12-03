// The song's official recording (an mp3), kept in this browser's IndexedDB: too big for localStorage.
// Publishing it to the songs site comes with the Publish step.

const dbName = 'compose'
const storeName = 'recordings'

export type SavedRecording = { blob: Blob; name: string; saved: number }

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

export const loadRecording = (id: string) =>
  run<SavedRecording | undefined>('readonly', (store) => store.get(id)).catch(() => undefined)

export const saveRecording = (id: string, file: File) =>
  run<IDBValidKey>('readwrite', (store) => store.put({ blob: file, name: file.name, saved: Date.now() } satisfies SavedRecording, id))

export const deleteRecording = (id: string) =>
  run<undefined>('readwrite', (store) => store.delete(id)).catch(() => undefined)
