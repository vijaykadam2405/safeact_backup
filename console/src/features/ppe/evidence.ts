const STORE = 'captures'
const MAX_BYTES = 50 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']
export const PPE_EVIDENCE_TYPES = TYPES.join(',')

interface CaseCapture {
  siteId: string
  caseId: string
  file: File
}

export function validatePpeCapture(file: Pick<File, 'type' | 'size'>) {
  if (!TYPES.includes(file.type)) return 'Choose a JPG, PNG, WebP, MP4, or WebM file.'
  if (!file.size || file.size > MAX_BYTES) return 'Choose a non-empty file up to 50 MB.'
  return ''
}

// Keep photos and clips in browser storage without encoding them in incident metadata.
function withCaptures<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('Browser storage is unavailable.')); return }
    const request = indexedDB.open('safeact-ppe-evidence', 1)
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: ['siteId', 'caseId'] })
      store.createIndex('byPlant', 'siteId')
    }
    request.onerror = () => reject(request.error ?? new Error('Could not open evidence storage.'))
    request.onblocked = () => reject(new Error('Close other SafeAct tabs and retry.'))
    request.onsuccess = () => {
      const database = request.result
      try {
        const transaction = database.transaction(STORE, mode)
        const operation = run(transaction.objectStore(STORE))
        transaction.oncomplete = () => { database.close(); resolve(operation.result) }
        transaction.onabort = () => { database.close(); reject(transaction.error ?? new Error('Could not save the capture.')) }
      } catch (reason) {
        database.close()
        reject(reason)
      }
    }
  })
}

export async function listPpeCaptures(siteId: string) {
  const keys = await withCaptures('readonly', store => store.index('byPlant').getAllKeys(siteId))
  return new Set(keys.map(key => (key as [string, string])[1]))
}

export async function getPpeCapture(siteId: string, caseId: string): Promise<CaseCapture | undefined> {
  return withCaptures('readonly', store => store.get([siteId, caseId]))
}

export async function savePpeCapture(siteId: string, caseId: string, file: File) {
  const error = validatePpeCapture(file)
  if (error) throw new Error(error)
  await withCaptures('readwrite', store => store.put({ siteId, caseId, file } satisfies CaseCapture))
}
