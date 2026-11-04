/**
 * Registry schema.
 *
 * The console knows nothing about any particular model. It reads this registry,
 * derives what is available, and renders whatever it finds. Adding a module, a
 * capability, a model, a class or a new way of running inference is a data edit
 * in `src/registry/*`, never a component change.
 *
 * The one rule that makes that work: availability is DERIVED, never stored.
 * A capability is offerable when every model it requires resolves and is not
 * `absent`. A module's readiness is a summary of its capabilities. So dropping
 * a trained model into `models.ts` lights up its capabilities on its own.
 */

/** How a model turns pixels into an answer. Add a kind to support a new one. */
export type InferenceKindId =
  | 'detector'
  | 'obb-detector'
  | 'classifier'
  | 'patch-classifier'
  | 'keypoint-geometry'
  | 'sequence-ocr'
  | 'symbol-decoder'
  | 'cascade'
  | 'tracker-rule'
  | 'geometric-rule'

export interface InferenceKind {
  id: InferenceKindId
  name: string
  /** What the stage is handed. */
  consumes: 'frame' | 'region' | 'tiles' | 'tracks' | 'readings'
  /** What it hands on. */
  emits: 'boxes' | 'oriented-boxes' | 'label' | 'tile-labels' | 'scalar' | 'text' | 'symbol' | 'event'
  /** Relative cost per camera-frame against the PPE detector baseline of 1.0. */
  baseCost: number
  note: string
}

export type Licence =
  | 'apache-2.0'
  | 'bsd-3-clause'
  | 'mit'
  | 'cc-by-4.0'
  | 'agpl-3.0'
  | 'research-only'
  | 'unknown'

/** Shippability is a property of the licence, not an opinion held per model. */
export const SHIPPABLE: Record<Licence, boolean> = {
  'apache-2.0': true,
  'bsd-3-clause': true,
  mit: true,
  'cc-by-4.0': true,
  'agpl-3.0': false,
  'research-only': false,
  unknown: false,
}

export type ModelStatus =
  /** engine built, wired into a running pipeline */
  | 'deployed'
  /** weights exist and score; not yet exported or wired */
  | 'trained'
  /** trained, ONNX exists, no TensorRT engine */
  | 'exported'
  /** exists but does not work on the target domain */
  | 'degraded'
  /** nothing trained */
  | 'absent'

export interface Metric {
  value: number | null
  /** Rendered as given: '0.510', '95.4%'. Null value renders as an em dash. */
  display: string
  label: string
  dataset?: string
}

export interface Artefacts {
  weights?: string
  onnx?: string
  engine?: string
  host?: string
}

export interface ModelDef {
  id: string
  name: string
  kind: InferenceKindId
  arch: string
  /** Class vocabulary. Free-form: the console never switches on these strings. */
  classes: string[]
  metric: Metric
  licence: Licence
  status: ModelStatus
  artefacts?: Artefacts
  /** Cost override when this model is unusually cheap or dear for its kind. */
  costOverride?: number
  note?: string
}

export interface CapabilityDef {
  id: string
  name: string
  description: string
  /** Model ids. Empty means a pure rule with no model behind it. */
  requires: string[]
  /** Event types this capability can raise. */
  emits: string[]
  /** Extra cost on top of the models it requires (zone maths, tracking, etc). */
  overhead?: number
  defaultOn?: boolean
  /** Capability is real work but produces no new inference pass of its own. */
  sharesPassWith?: string
}

export interface ModuleDef {
  id: string
  name: string
  icon: IconId
  tagline: string
  blurb: string
  capabilities: CapabilityDef[]
}

export type IconId =
  | 'deck'
  | 'anpr'
  | 'ppe'
  | 'vehicle'
  | 'defect'
  | 'meter'
  | 'metrology'
  | 'registry'
  | 'camera'

export interface ApplianceDef {
  id: string
  name: string
  host: string
  detail: string
  /**
   * Percent of the whole appliance consumed by one camera running one cost unit
   * at one frame per second. Measured, not assumed — see SCALING.md.
   */
  pctPerUnitFps: number
  /** Network interface, Mbps. */
  linkMbps: number
  /** Streams above which a single pipeline process stops flowing buffers. */
  shardAbove: number
  evidence: string
}

export interface CameraDef {
  id: string
  name: string
  zone: string
  /** Megabits per second actually observed on the wire, including RTSP overhead. */
  ingestMbps: number
  /** Millimetres per pixel at the working plane. Required by tiling + metrology. */
  mmPerPx?: number
}

export interface EventRecord {
  id: string
  time: string
  severity: 'critical' | 'warning' | 'info'
  moduleId: string
  headline: string
  detail: string
  verdict: 'confirmed' | 'review' | 'pass'
}

/* ---------- derived, computed by the resolver ---------------------------- */

export type Availability = 'available' | 'unlicensed' | 'degraded' | 'unbuilt'

export interface ResolvedCapability extends CapabilityDef {
  moduleId: string
  models: ModelDef[]
  /** Model ids named in `requires` that are not in the registry at all. */
  missing: string[]
  availability: Availability
  /** Total cost units per camera-frame. */
  cost: number
}

export interface ResolvedModule extends Omit<ModuleDef, 'capabilities'> {
  capabilities: ResolvedCapability[]
  models: ModelDef[]
  readiness: 'ready' | 'partial' | 'planned'
  counts: { total: number; available: number; blocked: number }
}
