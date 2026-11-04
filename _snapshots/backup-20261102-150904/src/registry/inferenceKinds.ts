import type { InferenceKind, InferenceKindId } from './types'

/**
 * Ways of running inference.
 *
 * `baseCost` is relative to the PPE detector at 1.0, which is the one stage we
 * have a full DeepStream capacity curve for. Everything else is scaled against
 * it, so a new kind only needs a plausible ratio to start budgeting correctly.
 */
export const INFERENCE_KINDS: Record<InferenceKindId, InferenceKind> = {
  'detector': {
    id: 'detector',
    name: 'Box detector',
    consumes: 'frame',
    emits: 'boxes',
    baseCost: 1.0,
    note: 'One pass over the whole frame. The capacity baseline.',
  },
  'obb-detector': {
    id: 'obb-detector',
    name: 'Oriented-box detector',
    consumes: 'region',
    emits: 'oriented-boxes',
    baseCost: 0.35,
    note: 'Runs inside a crop, so it is cheap despite the extra angle head.',
  },
  'classifier': {
    id: 'classifier',
    name: 'Region classifier',
    consumes: 'region',
    emits: 'label',
    baseCost: 0.2,
    note: 'One label for one crop.',
  },
  'patch-classifier': {
    id: 'patch-classifier',
    name: 'Tiled patch classifier',
    consumes: 'tiles',
    emits: 'tile-labels',
    baseCost: 2.2,
    note: 'Cost scales with tile count, which is set by physical tile size and mm/px.',
  },
  'keypoint-geometry': {
    id: 'keypoint-geometry',
    name: 'Keypoint geometry',
    consumes: 'region',
    emits: 'scalar',
    baseCost: 0.55,
    note: 'Detect the parts, then compute the value from their geometry.',
  },
  'sequence-ocr': {
    id: 'sequence-ocr',
    name: 'Sequence recogniser',
    consumes: 'region',
    emits: 'text',
    baseCost: 0.3,
    note: 'Image to string. Small input, runs on a crop.',
  },
  'symbol-decoder': {
    id: 'symbol-decoder',
    name: 'Symbol decoder',
    consumes: 'region',
    emits: 'symbol',
    baseCost: 0.1,
    note: 'Deterministic decode of a barcode, QR or DataMatrix.',
  },
  'cascade': {
    id: 'cascade',
    name: 'Cascade',
    consumes: 'frame',
    emits: 'text',
    baseCost: 0,
    note: 'Ordered stages. Cost is the sum of its stages, never its own figure.',
  },
  'tracker-rule': {
    id: 'tracker-rule',
    name: 'Rule over tracks',
    consumes: 'tracks',
    emits: 'event',
    baseCost: 0.05,
    note: 'No network. Geometry and state over entities the tracker already gives us.',
  },
  'geometric-rule': {
    id: 'geometric-rule',
    name: 'Geometric rule',
    consumes: 'readings',
    emits: 'event',
    baseCost: 0.02,
    note: 'Deterministic measurement against a calibrated scale.',
  },
}
