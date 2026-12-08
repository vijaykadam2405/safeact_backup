export const inspectionTabs = {
  ppe: [
    { slug: 'dashboard', label: 'Dashboard' },
    { slug: 'incidents', label: 'Violations & proof' },
    { slug: 'zones', label: 'Zones & policies' },
    { slug: 'coverage', label: 'Cameras' },
    { slug: 'sub-models', label: 'Sub-models' },
  ],
  vehicles: [
    { slug: 'dashboard', label: 'Dashboard' },
    { slug: 'incidents', label: 'Incidents & proof' },
    { slug: 'zones', label: 'Bays, zones & rules' },
    { slug: 'coverage', label: 'Cameras' },
    { slug: 'sub-models', label: 'Sub-models' },
  ],
  defects: [
    { slug: 'dashboard', label: 'Live & Dashboard' },
    { slug: 'incidents', label: 'Defects & proof' },
    { slug: 'zones', label: 'QC rules & checklist' },
    { slug: 'coverage', label: 'Stations' },
    { slug: 'sub-models', label: 'Sub-models' },
  ],
  instruments: [
    { slug: 'dashboard', label: 'Live & Dashboard' },
    { slug: 'incidents', label: 'Alarms & proof' },
    { slug: 'zones', label: 'Setpoints & channels' },
    { slug: 'coverage', label: 'Cameras' },
    { slug: 'sub-models', label: 'Sub-models' },
  ],
  metrology: [
    { slug: 'dashboard', label: 'Live & Dashboard' },
    { slug: 'incidents', label: 'Tolerance & proof' },
    { slug: 'zones', label: 'Tolerances & calibration' },
    { slug: 'coverage', label: 'Cameras' },
    { slug: 'sub-models', label: 'Sub-models' },
  ],
} as const

export function inspectionSections(id: string) {
  return Object.hasOwn(inspectionTabs, id) ? inspectionTabs[id as keyof typeof inspectionTabs] : []
}
