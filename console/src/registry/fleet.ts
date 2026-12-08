import { realWorkspace } from '@/auth/workspace'
import type { EventRecord } from './types'

/**
 * Fleet-level data: the sites a head-office user navigates between, and the
 * evidence library they review.
 *
 * Head office never receives live video. A camera costs 3.81 Mbps on the wire
 * and a plant runs dozens, so video stays on the plant LAN; what crosses the
 * WAN is events, thumbnails and clips that somebody asked for. Live viewing is
 * a plant-floor capability, for the safety officer sitting on site.
 */

export interface PlantSummary {
  id: string
  name: string
  city: string
  state: string
  /** Optional street address or industrial estate / landmark for exact site location. */
  address?: string
  /** Decimal degrees. Drives the map, which projects them directly. */
  lat: number
  lon: number
  cameras: number
  camerasArmed: number
  gpuPct: number
  appliance: string
  /** Rolled up over the last 24 hours. */
  openAlarms: number
  criticalAlarms: number
  status: 'online' | 'degraded' | 'offline'
  shift: string
}

export const PLANTS: PlantSummary[] = [
  {
    id: 'chakan', name: 'Precast Plant — Chakan', city: 'Chakan', state: 'Maharashtra',
    lat: 18.76, lon: 73.86, cameras: 32, camerasArmed: 12, gpuPct: 15.7,
    appliance: 'DGX Spark GB10', openAlarms: 7, criticalAlarms: 2, status: 'online', shift: 'A',
  },
  {
    id: 'wada', name: 'Precast Plant — Wada', city: 'Wada', state: 'Maharashtra',
    lat: 19.65, lon: 73.11, cameras: 16, camerasArmed: 6, gpuPct: 12.8,
    appliance: '3x RTX 4500 Ada', openAlarms: 3, criticalAlarms: 0, status: 'online', shift: 'A',
  },
  {
    id: 'hosur', name: 'Precast Plant — Hosur', city: 'Hosur', state: 'Tamil Nadu',
    lat: 12.74, lon: 77.83, cameras: 24, camerasArmed: 0, gpuPct: 0, appliance: 'not commissioned',
    openAlarms: 0, criticalAlarms: 0, status: 'offline', shift: '—',
  },
  {
    id: 'bhiwadi', name: 'Precast Plant — Bhiwadi', city: 'Bhiwadi', state: 'Rajasthan',
    lat: 28.21, lon: 76.86, cameras: 20, camerasArmed: 18, gpuPct: 61.4,
    appliance: 'DGX Spark GB10', openAlarms: 14, criticalAlarms: 4, status: 'degraded', shift: 'B',
  },
  {
    id: 'sanand', name: 'Precast Plant — Sanand', city: 'Sanand', state: 'Gujarat',
    lat: 22.99, lon: 72.38, cameras: 28, camerasArmed: 22, gpuPct: 44.0,
    appliance: 'DGX Spark GB10', openAlarms: 5, criticalAlarms: 1, status: 'online', shift: 'A',
  },
  {
    id: 'kharagpur', name: 'Precast Plant — Kharagpur', city: 'Kharagpur', state: 'West Bengal',
    lat: 22.35, lon: 87.32, cameras: 18, camerasArmed: 14, gpuPct: 33.2,
    appliance: '3x RTX 4500 Ada', openAlarms: 2, criticalAlarms: 0, status: 'online', shift: 'C',
  },
]

/* ---------- evidence ----------------------------------------------------- */

/**
 * Event categories.
 *
 * These are what the review library filters on, so they are deliberately the
 * operator's vocabulary rather than the model's. One category is usually fed
 * by several capabilities across several modules.
 */
export interface EventCategory {
  id: string
  name: string
  description: string
  severity: 'critical' | 'warning' | 'info'
  moduleIds: string[]
}

export const EVENT_CATEGORIES: EventCategory[] = [
  { id: 'ppe', name: 'PPE violation', description: 'Missing helmet, vest, gloves, shoes, shield or mask.', severity: 'critical', moduleIds: ['ppe'] },
  { id: 'fire', name: 'Fire and smoke', description: 'Flame or smoke anywhere in frame. Always escalated.', severity: 'critical', moduleIds: ['ppe'] },
  { id: 'nearmiss', name: 'Near miss', description: 'A person inside the swept path of a moving vehicle.', severity: 'critical', moduleIds: ['vehicles'] },
  { id: 'spill', name: 'Spill', description: 'Wet or granular spill in a walkway.', severity: 'warning', moduleIds: ['ppe'] },
  { id: 'crowding', name: 'Crowding', description: 'Person count over the limit set for a zone.', severity: 'warning', moduleIds: ['ppe'] },
  { id: 'defect', name: 'Surface defect', description: 'Crack, honeycomb, bughole or metal finish fault on an element.', severity: 'warning', moduleIds: ['defects'] },
  { id: 'zone', name: 'Zone breach', description: 'Entry into a restricted polygon beyond the dwell threshold.', severity: 'warning', moduleIds: ['vehicles'] },
  { id: 'overspeed', name: 'Overspeed', description: 'Yard vehicle above the site speed limit.', severity: 'warning', moduleIds: ['vehicles'] },
  { id: 'access', name: 'Unlisted vehicle', description: 'A plate with no matching gate pass.', severity: 'warning', moduleIds: ['access'] },
  { id: 'reading', name: 'Reading out of band', description: 'Instrument value outside its setpoint window.', severity: 'warning', moduleIds: ['instruments'] },
  { id: 'measure', name: 'Out of tolerance', description: 'Dimensional check failed against the drawing.', severity: 'warning', moduleIds: ['metrology'] },
  { id: 'housekeeping', name: 'Housekeeping', description: 'Obstructed walkway or blocked emergency exit.', severity: 'info', moduleIds: ['ppe'] },
]

export interface EvidenceClip extends EventRecord {
  date: string
  categoryId: string
  siteId: string
  cameraRef: string
  cameraName: string
  durationSec: number
  /** Pass 2 re-scores the clip at 6-9 fps and can overturn pass 1. */
  pass2: 'upheld' | 'overturned' | 'pending' | 'n/a'
  acknowledgedBy?: string
}

export const EVIDENCE: EvidenceClip[] = realWorkspace ? [] : [
  { id: 'v1', date: '2026-12-05', time: '11:42:07', severity: 'critical', moduleId: 'ppe', categoryId: 'ppe', siteId: 'chakan', cameraRef: 'C-06', cameraName: 'Demoulding line', headline: 'No helmet — 2 persons', detail: '2 of 5 persons without head protection for 14 s', verdict: 'confirmed', durationSec: 18, pass2: 'upheld' },
  { id: 'v2', date: '2026-12-05', time: '11:41:52', severity: 'critical', moduleId: 'vehicles', categoryId: 'nearmiss', siteId: 'chakan', cameraRef: 'C-12', cameraName: 'Despatch ramp', headline: 'Person inside swept path', detail: 'Closest approach 1.4 m at 11 km/h', verdict: 'confirmed', durationSec: 22, pass2: 'upheld' },
  { id: 'v3', date: '2026-12-05', time: '11:39:44', severity: 'critical', moduleId: 'ppe', categoryId: 'fire', siteId: 'bhiwadi', cameraRef: 'C-09', cameraName: 'Rebar cage shop', headline: 'Smoke detected', detail: 'Escalated to the hooter after 6 s', verdict: 'confirmed', durationSec: 40, pass2: 'upheld', acknowledgedBy: 'R. Mehta' },
  { id: 'v4', date: '2026-12-05', time: '11:37:44', severity: 'warning', moduleId: 'defects', categoryId: 'defect', siteId: 'chakan', cameraRef: 'C-04', cameraName: 'Casting bay A', headline: 'Honeycomb — 4.2% of panel', detail: '11 tiles flagged on element PC-884', verdict: 'review', durationSec: 8, pass2: 'n/a' },
  { id: 'v5', date: '2026-12-05', time: '11:35:03', severity: 'warning', moduleId: 'vehicles', categoryId: 'crowding', siteId: 'bhiwadi', cameraRef: 'C-02', cameraName: 'Canteen approach', headline: 'Crowding — 19 persons', detail: 'Zone limit is 12, exceeded for 3 min', verdict: 'confirmed', durationSec: 35, pass2: 'upheld' },
  { id: 'v6', date: '2026-12-05', time: '11:31:18', severity: 'warning', moduleId: 'access', categoryId: 'access', siteId: 'sanand', cameraRef: 'C-01', cameraName: 'Main gate', headline: 'MH04DK9931 — no gate pass', detail: 'Plate read at 0.93, no register match', verdict: 'confirmed', durationSec: 12, pass2: 'n/a' },
  { id: 'v7', date: '2026-12-04', time: '16:28:55', severity: 'warning', moduleId: 'ppe', categoryId: 'spill', siteId: 'chakan', cameraRef: 'C-10', cameraName: 'Batching plant', headline: 'Spill in walkway', detail: 'Approx 2.1 m of walkway affected', verdict: 'review', durationSec: 15, pass2: 'pending' },
  { id: 'v8', date: '2026-12-04', time: '15:22:40', severity: 'warning', moduleId: 'vehicles', categoryId: 'overspeed', siteId: 'bhiwadi', cameraRef: 'C-07', cameraName: 'Yard road', headline: 'Tipper at 24 km/h', detail: 'Site limit 15 km/h', verdict: 'confirmed', durationSec: 11, pass2: 'n/a' },
  { id: 'v9', date: '2026-12-04', time: '14:18:02', severity: 'critical', moduleId: 'ppe', categoryId: 'ppe', siteId: 'wada', cameraRef: 'C-03', cameraName: 'Mould line 1', headline: 'No safety vest', detail: 'Single person, 21 s', verdict: 'confirmed', durationSec: 24, pass2: 'overturned' },
  { id: 'v10', date: '2026-12-04', time: '11:12:37', severity: 'warning', moduleId: 'instruments', categoryId: 'reading', siteId: 'chakan', cameraRef: 'C-10', cameraName: 'Batching plant', headline: 'Batcher pressure 7.4 bar', detail: 'Band is 5.5 to 7.0 bar', verdict: 'confirmed', durationSec: 6, pass2: 'n/a' },
  { id: 'v11', date: '2026-12-04', time: '11:04:19', severity: 'warning', moduleId: 'defects', categoryId: 'defect', siteId: 'sanand', cameraRef: 'C-05', cameraName: 'Demould bay', headline: 'Crack — 3 tiles', detail: 'Element PC-1180, longest run 240 mm', verdict: 'review', durationSec: 9, pass2: 'n/a' },
  { id: 'v12', date: '2026-12-04', time: '10:58:51', severity: 'info', moduleId: 'ppe', categoryId: 'housekeeping', siteId: 'kharagpur', cameraRef: 'C-04', cameraName: 'Store aisle', headline: 'Walkway obstructed', detail: 'Pallet left in a marked walkway for 11 min', verdict: 'review', durationSec: 30, pass2: 'n/a' },
  { id: 'v13', date: '2026-12-03', time: '17:51:06', severity: 'critical', moduleId: 'vehicles', categoryId: 'nearmiss', siteId: 'bhiwadi', cameraRef: 'C-11', cameraName: 'Stockyard', headline: 'Person behind reversing tipper', detail: 'Closest approach 0.9 m, no spotter present', verdict: 'confirmed', durationSec: 28, pass2: 'upheld', acknowledgedBy: 'S. Pawar' },
  { id: 'v14', date: '2026-12-03', time: '14:44:28', severity: 'warning', moduleId: 'metrology', categoryId: 'measure', siteId: 'wada', cameraRef: 'C-04', cameraName: 'Mould line 2', headline: 'Diagonal delta 14 mm', detail: 'Tolerance is 8 mm on a 3.2 m panel', verdict: 'review', durationSec: 5, pass2: 'n/a' },
  { id: 'v15', date: '2026-12-03', time: '10:31:14', severity: 'warning', moduleId: 'vehicles', categoryId: 'zone', siteId: 'chakan', cameraRef: 'C-11', cameraName: 'Stockyard crane bay', headline: 'Zone breach under load', detail: 'Dwell 42 s inside the exclusion polygon', verdict: 'confirmed', durationSec: 48, pass2: 'upheld' },
  { id: 'v16', date: '2026-12-05', time: '09:14:33', severity: 'info', moduleId: 'access', categoryId: 'access', siteId: 'chakan', cameraRef: 'C-01', cameraName: 'Gate 1 — inbound', headline: 'Unlisted trailer GJ12BT4410', detail: 'Gate pass missing at inbound barrier', verdict: 'review', durationSec: 14, pass2: 'n/a' },
  { id: 'v17', date: '2026-12-03', time: '08:47:19', severity: 'critical', moduleId: 'ppe', categoryId: 'ppe', siteId: 'chakan', cameraRef: 'C-07', cameraName: 'Curing yard north', headline: 'Missing safety vest & gloves', detail: 'Crew working near gantry rail for 19 s', verdict: 'confirmed', durationSec: 21, pass2: 'overturned' },
]
