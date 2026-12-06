export const OPERATIONS_WORKSPACES = {
  vehicles: {
    description: 'Review yard incidents and verify camera coverage around vehicle routes, loading bays, and exclusion zones.',
    records: 'Yard incidents', coverage: 'Yard camera coverage', primary: 'records',
    focus: ['proximity', 'speed', 'zone-entry', 'bay-cycle'],
    missing: 'No yard incidents match this view.',
  },
  defects: {
    description: 'Review flagged surfaces and welds with their inspection evidence and model readiness.',
    records: 'Defect findings', coverage: 'Inspection stations', primary: 'records',
    focus: ['concrete', 'metal', 'weld', 'severity', 'clean'],
    missing: 'No defect findings match this view.',
  },
  instruments: {
    description: 'Check reading channels and review out-of-band values with their source camera and expected range.',
    records: 'Reading exceptions', coverage: 'Instrument cameras', primary: 'capabilities',
    focus: ['digital', 'analog', 'roller', 'trend'],
    missing: 'No reading exceptions match this view.',
  },
  metrology: {
    description: 'Check camera scale calibration and review measurements against the drawing tolerance.',
    records: 'Tolerance exceptions', coverage: 'Camera calibration', primary: 'coverage',
    focus: ['calibration', 'linear', 'squareness', 'inserts', 'verdict'],
    missing: 'No tolerance exceptions match this view.',
  },
} as const

export type OperationsModuleId = keyof typeof OPERATIONS_WORKSPACES

export function isOperationsModule(id: string): id is OperationsModuleId {
  return Object.hasOwn(OPERATIONS_WORKSPACES, id)
}

export function operationsSections(id: OperationsModuleId) {
  const workspace = OPERATIONS_WORKSPACES[id]
  return [
    { id: 'overview', label: 'Overview' },
    { id: 'records', label: workspace.records },
    { id: 'coverage', label: workspace.coverage },
    { id: 'configuration', label: 'Models & specs' },
  ]
}
