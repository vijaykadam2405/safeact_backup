import { realWorkspace } from '@/auth/workspace'
export interface TransactionTimelineStep {
  label: string
  time: string
  done: boolean
}

export interface TransactionAuditEntry {
  action: string
  by: string
  time: string
}

export interface GateTransactionRecord {
  id: string
  plate: string
  status: 'Inside' | 'Exited' | 'On Hold'
  statusBadge: string
  flowType: 'Inbound' | 'Outbound Completed' | 'On Hold'
  date: string
  entryTime: string
  exitTime?: string
  gate: string
  detail?: string
  timeline: TransactionTimelineStep[]
  vehicle: {
    type: string
    owner: string
    databaseMatch: string
  }
  driver: {
    name: string
    licenseNo: string
    contact: string
  }
  decision: {
    badge: string
    notes: string
    operator: string
  }
  evidenceImages: {
    entry: string
    exit: string
  }
  auditTrail: TransactionAuditEntry[]
  material: {
    declared: string
    challanQty: string
    challanNo: string
    verificationUnit: string
  }
  weighbridge: {
    entryWeight: string
    exitWeight: string
    netDifference: string
    isExactMatch: boolean
  }
  documents?: string[]
}

export const SEED_TRANSACTIONS: GateTransactionRecord[] = realWorkspace ? [] : [
  {
    id: 'GT-2026-00481',
    plate: 'MH 12 AB 1234',
    status: 'Exited',
    statusBadge: 'CLOSED TRANSACTION',
    flowType: 'Outbound Completed',
    date: '05 Dec 2026',
    entryTime: '09:14 AM',
    exitTime: '01:46 PM',
    gate: 'GATE-04',
    detail: 'Coal (Grade-A) · Exit completed cleanly',
    timeline: [
      { label: 'Entry Recorded', time: '09:14 AM', done: true },
      { label: 'Security Check', time: '09:15 AM', done: true },
      { label: 'Material Rec.', time: '09:16 AM', done: true },
      { label: 'Weight Captured', time: '09:17 AM', done: true },
      { label: 'Entry Confirmed', time: '09:18 AM', done: true },
      { label: 'Exit Initiated', time: '01:44 PM', done: true },
      { label: 'Exit Weight', time: '01:45 PM', done: true },
      { label: 'Exit Confirmed', time: '01:46 PM', done: true },
    ],
    vehicle: {
      type: 'Dumper Truck',
      owner: 'ABC Transport Pvt. Ltd.',
      databaseMatch: 'Active Contractor',
    },
    driver: {
      name: 'A. K. Sharma',
      licenseNo: 'DL-142021008',
      contact: '+91 98765 43210',
    },
    decision: {
      badge: 'AUTHORIZED BY OPERATOR',
      notes: 'Driver submitted challan no. CH-9908. Photo matched license registry. Material load inspected visually.',
      operator: 'R. Prasad',
    },
    evidenceImages: {
      entry: 'ANPR_CAM_01_IN.PNG',
      exit: 'ANPR_CAM_04_OUT.PNG',
    },
    auditTrail: [
      { action: 'Exit Confirmed', by: 'R. Prasad', time: '13:46' },
      { action: 'Weighbridge Out', by: 'SYS_WB4', time: '13:45' },
      { action: 'ANPR Cam Exit', by: 'SYS_ANPR4', time: '13:44' },
      { action: 'Weight Verified', by: 'R. Prasad', time: '09:18' },
    ],
    material: {
      declared: 'Coal (Grade-A)',
      challanQty: '12.50 Tons',
      challanNo: 'CH-9908',
      verificationUnit: 'WEIGHBRIDGE-02',
    },
    weighbridge: {
      entryWeight: '24.80 Tons',
      exitWeight: '12.30 Tons',
      netDifference: '12.50 Tons (Exact Match)',
      isExactMatch: true,
    },
  },
  {
    id: 'GT-2026-00479',
    plate: 'RJ 14 CV 0002',
    status: 'Inside',
    statusBadge: 'ACTIVE INSIDE YARD',
    flowType: 'Inbound',
    date: '05 Dec 2026',
    entryTime: '10:12 AM',
    gate: 'GATE-01',
    detail: 'Iron Ore (Grade-A) · Unloading at Blast Furnace Yard 2',
    timeline: [
      { label: 'Entry Recorded', time: '10:12 AM', done: true },
      { label: 'Security Check', time: '10:13 AM', done: true },
      { label: 'Material Rec.', time: '10:14 AM', done: true },
      { label: 'Weight Captured', time: '10:15 AM', done: true },
      { label: 'Entry Confirmed', time: '10:16 AM', done: true },
      { label: 'Exit Initiated', time: 'Pending', done: false },
      { label: 'Exit Weight', time: 'Pending', done: false },
      { label: 'Exit Confirmed', time: 'Pending', done: false },
    ],
    vehicle: {
      type: 'Heavy Commercial Trailer',
      owner: 'ABC Transport Pvt. Ltd.',
      databaseMatch: 'Active Contractor',
    },
    driver: {
      name: 'Rajesh Kumar',
      licenseNo: 'RJ-2418-2031-2345',
      contact: '+91 98765 43210',
    },
    decision: {
      badge: 'AUTHORIZED BY OPERATOR',
      notes: 'All tie-down straps secured. Tarpaulin cover in place. Seal intact — SL-2026-04871.',
      operator: 'Gate Operator 01',
    },
    evidenceImages: {
      entry: 'ANPR_CAM_01_IN.PNG',
      exit: 'PENDING_EXIT_CAPTURE',
    },
    auditTrail: [
      { action: 'Entry Confirmed', by: 'Gate Operator 01', time: '10:16' },
      { action: 'Weight Captured', by: 'SYS_WB1', time: '10:15' },
      { action: 'ANPR Cam Entry', by: 'SYS_ANPR1', time: '10:12' },
    ],
    material: {
      declared: 'Iron Ore (Grade-A)',
      challanQty: '12.00 Tons',
      challanNo: 'CDR-2026-00487',
      verificationUnit: 'WEIGHBRIDGE-01',
    },
    weighbridge: {
      entryWeight: '20.45 Tons',
      exitWeight: 'Pending exit',
      netDifference: '12.00 Tons declared',
      isExactMatch: true,
    },
  },
  {
    id: 'GT-2026-00477',
    plate: 'MP 09 SD 7700',
    status: 'On Hold',
    statusBadge: 'HOLD FOR REVIEW',
    flowType: 'On Hold',
    date: '05 Dec 2026',
    entryTime: '09:10 AM',
    gate: 'GATE-01',
    detail: 'Steel Coil · Secondary document check requested',
    timeline: [
      { label: 'Entry Recorded', time: '09:10 AM', done: true },
      { label: 'Security Check', time: '09:12 AM', done: true },
      { label: 'Material Rec.', time: 'Pending', done: false },
      { label: 'Weight Captured', time: 'Pending', done: false },
      { label: 'Entry Confirmed', time: 'Pending', done: false },
      { label: 'Exit Initiated', time: 'Pending', done: false },
      { label: 'Exit Weight', time: 'Pending', done: false },
      { label: 'Exit Confirmed', time: 'Pending', done: false },
    ],
    vehicle: {
      type: 'Container Truck',
      owner: 'Central Freight Carriers',
      databaseMatch: 'Active Contractor',
    },
    driver: {
      name: 'Prakash Singh',
      licenseNo: 'UP-1506-2026-7761',
      contact: '+91 65432 10987',
    },
    decision: {
      badge: 'PENDING VERIFICATION',
      notes: 'Challan serial discrepancy flagged at Gate-01. Operator verifying amended delivery challan.',
      operator: 'Gate Operator 01',
    },
    evidenceImages: {
      entry: 'ANPR_CAM_01_IN.PNG',
      exit: 'PENDING_EXIT_CAPTURE',
    },
    auditTrail: [
      { action: 'Held for Review', by: 'Gate Operator 01', time: '09:13' },
      { action: 'ANPR Cam Entry', by: 'SYS_ANPR1', time: '09:10' },
    ],
    material: {
      declared: 'Steel Coil (CR)',
      challanQty: '18.20 Tons',
      challanNo: 'DC-88421',
      verificationUnit: 'WEIGHBRIDGE-01',
    },
    weighbridge: {
      entryWeight: 'Pending weight',
      exitWeight: 'Pending exit',
      netDifference: 'Pending verification',
      isExactMatch: false,
    },
  },
  {
    id: 'GT-2026-00475',
    plate: 'HR 26 BC 9901',
    status: 'Exited',
    statusBadge: 'CLOSED TRANSACTION',
    flowType: 'Outbound Completed',
    date: '04 Dec 2026',
    entryTime: '08:12 AM',
    exitTime: '10:58 AM',
    gate: 'GATE-04',
    detail: 'Flyash Dispatch · Exit cleared at weighbridge',
    timeline: [
      { label: 'Entry Recorded', time: '08:12 AM', done: true },
      { label: 'Security Check', time: '08:14 AM', done: true },
      { label: 'Material Rec.', time: '08:15 AM', done: true },
      { label: 'Weight Captured', time: '08:18 AM', done: true },
      { label: 'Entry Confirmed', time: '08:20 AM', done: true },
      { label: 'Exit Initiated', time: '10:52 AM', done: true },
      { label: 'Exit Weight', time: '10:55 AM', done: true },
      { label: 'Exit Confirmed', time: '10:58 AM', done: true },
    ],
    vehicle: {
      type: 'Bulker Tanker',
      owner: 'FastFreight Logistics',
      databaseMatch: 'Active Contractor',
    },
    driver: {
      name: 'Rajesh Yadav',
      licenseNo: 'HR-2211-2030-5598',
      contact: '+91 54321 09876',
    },
    decision: {
      badge: 'AUTHORIZED BY OPERATOR',
      notes: 'Tare recorded at 8,450 kg. Gate pass GP-475 signed and sealed.',
      operator: 'Gate Operator 03',
    },
    evidenceImages: {
      entry: 'ANPR_CAM_02_IN.PNG',
      exit: 'ANPR_CAM_04_OUT.PNG',
    },
    auditTrail: [
      { action: 'Exit Confirmed', by: 'Gate Operator 03', time: '10:58' },
      { action: 'Weighbridge Out', by: 'SYS_WB2', time: '10:55' },
      { action: 'Weight Verified', by: 'Gate Operator 01', time: '08:20' },
    ],
    material: {
      declared: 'Processed Flyash',
      challanQty: '16.00 Tons',
      challanNo: 'DC-10390',
      verificationUnit: 'WEIGHBRIDGE-02',
    },
    weighbridge: {
      entryWeight: '24.45 Tons',
      exitWeight: '8.45 Tons',
      netDifference: '16.00 Tons (Exact Match)',
      isExactMatch: true,
    },
  },
  {
    id: 'GT-2026-00466',
    plate: 'UP 16 AT 7732',
    status: 'Exited',
    statusBadge: 'CLOSED TRANSACTION',
    flowType: 'Outbound Completed',
    date: '04 Dec 2026',
    entryTime: '06:08 AM',
    exitTime: '09:40 AM',
    gate: 'GATE-04',
    detail: 'Limestone Aggregates · Closed after 3h 32m',
    timeline: [
      { label: 'Entry Recorded', time: '06:08 AM', done: true },
      { label: 'Security Check', time: '06:10 AM', done: true },
      { label: 'Material Rec.', time: '06:12 AM', done: true },
      { label: 'Weight Captured', time: '06:14 AM', done: true },
      { label: 'Entry Confirmed', time: '06:15 AM', done: true },
      { label: 'Exit Initiated', time: '09:36 AM', done: true },
      { label: 'Exit Weight', time: '09:38 AM', done: true },
      { label: 'Exit Confirmed', time: '09:40 AM', done: true },
    ],
    vehicle: {
      type: 'Tipper',
      owner: 'NorthStar Infra Carriers',
      databaseMatch: 'Active Contractor',
    },
    driver: {
      name: 'Vipin Kumar',
      licenseNo: 'UP-1620-2028-4412',
      contact: '+91 98112 33445',
    },
    decision: {
      badge: 'AUTHORIZED BY OPERATOR',
      notes: 'Clean exit after 3h 32m yard dwell. All weighbridge readings verified.',
      operator: 'Gate Operator 01',
    },
    evidenceImages: {
      entry: 'ANPR_CAM_01_IN.PNG',
      exit: 'ANPR_CAM_04_OUT.PNG',
    },
    auditTrail: [
      { action: 'Exit Confirmed', by: 'Gate Operator 01', time: '09:40' },
      { action: 'Weighbridge Out', by: 'SYS_WB4', time: '09:38' },
      { action: 'Entry Confirmed', by: 'Gate Operator 01', time: '06:15' },
    ],
    material: {
      declared: 'Limestone Aggregates',
      challanQty: '14.20 Tons',
      challanNo: 'CH-9811',
      verificationUnit: 'WEIGHBRIDGE-02',
    },
    weighbridge: {
      entryWeight: '23.10 Tons',
      exitWeight: '8.90 Tons',
      netDifference: '14.20 Tons (Exact Match)',
      isExactMatch: true,
    },
  },
]

export function normalizeTransactionRecord(raw: Record<string, unknown>): GateTransactionRecord {
  const id = String(raw.id ?? 'GT-UNKNOWN')
  const plate = String(raw.plate ?? raw.name ?? 'RJ 14 CV 0002')
  const rawStatus = String(raw.status ?? 'Inside')
  const status: GateTransactionRecord['status'] =
    rawStatus === 'Exited' ? 'Exited' : rawStatus === 'On Hold' ? 'On Hold' : 'Inside'
  const isExited = status === 'Exited'
  const detail = String(raw.detail ?? (isExited ? 'Exit authorised at Gate 04' : 'Entry authorised at Gate 01'))
    .replace(/\s*\(demo\)/gi, '')
    .trim()

  const rawVehicle = (typeof raw.vehicle === 'object' && raw.vehicle ? raw.vehicle : {}) as Partial<GateTransactionRecord['vehicle']>
  const rawDriver = (typeof raw.driver === 'object' && raw.driver ? raw.driver : {}) as Partial<GateTransactionRecord['driver']>
  const rawDecision = (typeof raw.decision === 'object' && raw.decision ? raw.decision : {}) as Partial<GateTransactionRecord['decision']>
  const rawEvidence = (typeof raw.evidenceImages === 'object' && raw.evidenceImages ? raw.evidenceImages : {}) as Partial<GateTransactionRecord['evidenceImages']>
  const rawMaterial = (typeof raw.material === 'object' && raw.material ? raw.material : {}) as Partial<GateTransactionRecord['material']>
  const rawWeighbridge = (typeof raw.weighbridge === 'object' && raw.weighbridge ? raw.weighbridge : {}) as Partial<GateTransactionRecord['weighbridge']>

  return {
    id,
    plate,
    status,
    statusBadge: typeof raw.statusBadge === 'string' && raw.statusBadge
      ? raw.statusBadge
      : isExited ? 'CLOSED TRANSACTION' : status === 'On Hold' ? 'HOLD FOR REVIEW' : 'ACTIVE INSIDE YARD',
    flowType: raw.flowType === 'Outbound Completed' || raw.flowType === 'Inbound' || raw.flowType === 'On Hold'
      ? raw.flowType
      : isExited ? 'Outbound Completed' : status === 'On Hold' ? 'On Hold' : 'Inbound',
    date: String(raw.date ?? '05 Dec 2026'),
    entryTime: String(raw.entryTime ?? '09:14 AM'),
    exitTime: isExited ? String(raw.exitTime ?? '01:46 PM') : (typeof raw.exitTime === 'string' ? raw.exitTime : undefined),
    gate: String(raw.gate ?? (isExited ? 'GATE-04' : 'GATE-01')),
    detail,
    timeline: Array.isArray(raw.timeline) && raw.timeline.length > 0
      ? raw.timeline
      : [
          { label: 'Entry Recorded', time: '09:14 AM', done: true },
          { label: 'Security Check', time: '09:15 AM', done: true },
          { label: 'Material Rec.', time: '09:16 AM', done: true },
          { label: 'Weight Captured', time: '09:17 AM', done: true },
          { label: 'Entry Confirmed', time: '09:18 AM', done: true },
          { label: 'Exit Initiated', time: isExited ? '01:44 PM' : 'Pending', done: isExited },
          { label: 'Exit Weight', time: isExited ? '01:45 PM' : 'Pending', done: isExited },
          { label: 'Exit Confirmed', time: isExited ? '01:46 PM' : 'Pending', done: isExited },
        ],
    vehicle: {
      type: String(rawVehicle.type ?? 'Heavy Commercial Trailer'),
      owner: String(rawVehicle.owner ?? 'ABC Transport Pvt. Ltd.'),
      databaseMatch: String(rawVehicle.databaseMatch ?? 'Active Contractor'),
    },
    driver: {
      name: String(rawDriver.name ?? 'Rajesh Kumar'),
      licenseNo: String(rawDriver.licenseNo ?? 'RJ-2418-2031-2345'),
      contact: String(rawDriver.contact ?? '+91 98765 43210'),
    },
    decision: {
      badge: String(rawDecision.badge ?? 'AUTHORIZED BY OPERATOR'),
      notes: String(rawDecision.notes ?? (detail || 'Vehicle and documents verified by gate operator.')),
      operator: String(rawDecision.operator ?? 'Admin'),
    },
    evidenceImages: {
      entry: String(rawEvidence.entry ?? 'ANPR_CAM_01_IN.PNG'),
      exit: String(rawEvidence.exit ?? (isExited ? 'ANPR_CAM_04_OUT.PNG' : 'PENDING_EXIT_CAPTURE')),
    },
    auditTrail: Array.isArray(raw.auditTrail) && raw.auditTrail.length > 0
      ? raw.auditTrail
      : isExited
        ? [
            { action: 'Exit Confirmed', by: 'Admin', time: '13:46' },
            { action: 'Weighbridge Out', by: 'SYS_WB2', time: '13:45' },
            { action: 'ANPR Cam Exit', by: 'SYS_ANPR4', time: '13:44' },
            { action: 'Weight Verified', by: 'Admin', time: '09:18' },
          ]
        : [
            { action: 'Entry Confirmed', by: 'Admin', time: '09:18' },
            { action: 'Weight Verified', by: 'SYS_WB1', time: '09:17' },
            { action: 'ANPR Cam Entry', by: 'SYS_ANPR1', time: '09:14' },
          ],
    material: {
      declared: String(rawMaterial.declared ?? 'Iron Ore — Grade A'),
      challanQty: String(rawMaterial.challanQty ?? '12.00 Tons'),
      challanNo: String(rawMaterial.challanNo ?? 'CDR-2026-00487'),
      verificationUnit: String(rawMaterial.verificationUnit ?? 'WEIGHBRIDGE-02'),
    },
    weighbridge: {
      entryWeight: String(rawWeighbridge.entryWeight ?? '20.45 Tons'),
      exitWeight: String(rawWeighbridge.exitWeight ?? (isExited ? '8.45 Tons' : 'Pending exit')),
      netDifference: String(rawWeighbridge.netDifference ?? (isExited ? '12.00 Tons (Exact Match)' : '12.00 Tons declared')),
      isExactMatch: typeof rawWeighbridge.isExactMatch === 'boolean' ? rawWeighbridge.isExactMatch : true,
    },
    ...(Array.isArray(raw.documents) ? { documents: raw.documents.map(String) } : {}),
  }
}

export function mergeTransactionLedger(savedRaw: Record<string, unknown>[]): GateTransactionRecord[] {
  const byId = new Map<string, GateTransactionRecord>()
  const savedNormalized = savedRaw.map(normalizeTransactionRecord)
  for (const item of savedNormalized) {
    byId.set(item.id, item)
  }
  for (const seed of SEED_TRANSACTIONS) {
    if (!byId.has(seed.id)) byId.set(seed.id, seed)
  }
  return [...byId.values()]
}
