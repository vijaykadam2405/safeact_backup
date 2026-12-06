export type NoticeTone = 'success' | 'warning' | 'error'
export interface Notice { id: number; tone: NoticeTone; message: string }

let nextId = 0
let notices: Notice[] = []
const listeners = new Set<() => void>()
function update(next: Notice[]) {
  notices = next
  listeners.forEach(listener => listener())
}
export const getNotices = () => notices
export function subscribeNotices(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export function notify(tone: NoticeTone, message: string) {
  if (notices.some(item => item.tone === tone && item.message === message)) return
  update([...notices, { id: ++nextId, tone, message }])
}
export function dismissNotice(id: number) {
  update(notices.filter(item => item.id !== id))
}
export function clearNotices() { update([]) }

export function reportFailure(reason: unknown) {
  notify('error', reason instanceof Error ? reason.message : 'The action could not be completed. Check the current state and try again.')
}
