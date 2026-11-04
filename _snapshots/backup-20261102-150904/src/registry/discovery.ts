/**
 * Discovery review types.
 *
 * The unit of decision is a BOX, not a frame. A frame with three proposals is
 * three judgements, and a reviewer who has to think "which of these did I mean
 * to keep" is slower and less accurate than one answering yes or no about one
 * highlighted box at a time.
 */

export interface ProposalBox {
  /** [x0, y0, x1, y1] in the coordinates of the served (960 px wide) image. */
  xyxy: [number, number, number, number]
  score: number
  uncertainty: number
}

export interface ProposalFrame {
  file: string
  camera: string
  sceneId: number
  offsetSec: number
  w: number
  h: number
  boxes: ProposalBox[]
}

export interface ProposalRun {
  prompt: string
  model: string
  threshold: number
  frames: ProposalFrame[]
}

export type Decision = 'accepted' | 'rejected' | 'adjusted' | 'unsure'

export interface Verdict {
  decision: Decision
  /** Present when the reviewer moved or resized the box. */
  xyxy?: [number, number, number, number]
  at: string
}

/** One reviewable item: a single box, or a whole frame with nothing proposed. */
export interface QueueItem {
  key: string
  frameIndex: number
  boxIndex: number | null
  frame: ProposalFrame
  box: ProposalBox | null
}

export function buildQueue(run: ProposalRun): QueueItem[] {
  const out: QueueItem[] = []
  run.frames.forEach((frame, frameIndex) => {
    if (frame.boxes.length === 0) {
      // Kept on purpose. A frame the model found nothing in is a negative
      // example, and confirming a sample of them is how we learn whether the
      // prompt is missing things entirely.
      out.push({ key: `${frame.file}#none`, frameIndex, boxIndex: null, frame, box: null })
      return
    }
    frame.boxes.forEach((box, boxIndex) => {
      out.push({ key: `${frame.file}#${boxIndex}`, frameIndex, boxIndex, frame, box })
    })
  })
  return out
}

export const STORAGE_KEY = 'safeact.review.phone.v1'

export function loadVerdicts(): Record<string, Verdict> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
  } catch {
    // Private window, blocked storage, or corrupt JSON. Starting empty is
    // correct: losing progress beats refusing to open the queue.
    return {}
  }
}

export function saveVerdicts(v: Record<string, Verdict>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v))
  } catch {
    /* reviewing still works for this session */
  }
}
