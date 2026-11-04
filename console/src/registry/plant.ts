import type { ApplianceDef, CameraDef, EventRecord } from './types'

/**
 * Site configuration. Replace wholesale per deployment — the console reads
 * these the same way it reads the model registry.
 */

export const APPLIANCES: ApplianceDef[] = [
  {
    id: 'spark',
    name: 'DGX Spark GB10',
    host: '192.168.6.61',
    detail: 'GB10 Grace-Blackwell · sm_121 · 121 GB unified',
    // 64 cameras at 1 fps with key-frame decode measured 43% GPU -> 0.672 %/unit-fps
    pctPerUnitFps: 0.672,
    linkMbps: 1000,
    shardAbove: 128,
    evidence: '64 cams @ 1 fps = 43% GPU, measured on an idle GB10',
  },
  {
    id: 'ada',
    name: '3x RTX 4500 Ada',
    host: '192.168.6.63',
    detail: '3 x 24 GB · x86_64 · shared box',
    pctPerUnitFps: 0.448,
    linkMbps: 1000,
    shardAbove: 128,
    evidence: 'extrapolated from native PyTorch — no DeepStream image built for x86 yet',
  },
]

export const CAMERAS: CameraDef[] = [
  { id: 'C-01', name: 'Gate 1 — inbound', zone: 'Gate', ingestMbps: 3.81 },
  { id: 'C-02', name: 'Gate 1 — outbound', zone: 'Gate', ingestMbps: 3.81 },
  { id: 'C-03', name: 'Weighbridge', zone: 'Gate', ingestMbps: 3.81 },
  { id: 'C-04', name: 'Casting bay A', zone: 'Production', ingestMbps: 3.81, mmPerPx: 0.42 },
  { id: 'C-05', name: 'Casting bay B', zone: 'Production', ingestMbps: 3.81, mmPerPx: 0.44 },
  { id: 'C-06', name: 'Demoulding line', zone: 'Production', ingestMbps: 3.81, mmPerPx: 0.38 },
  { id: 'C-07', name: 'Curing yard north', zone: 'Yard', ingestMbps: 3.81 },
  { id: 'C-08', name: 'Curing yard south', zone: 'Yard', ingestMbps: 3.81 },
  { id: 'C-09', name: 'Rebar cage shop', zone: 'Production', ingestMbps: 3.81 },
  { id: 'C-10', name: 'Batching plant', zone: 'Production', ingestMbps: 3.81 },
  { id: 'C-11', name: 'Stockyard crane bay', zone: 'Yard', ingestMbps: 3.81 },
  { id: 'C-12', name: 'Despatch ramp', zone: 'Despatch', ingestMbps: 3.81 },
]

export const SITE = {
  name: 'Precast Plant — Chakan',
  cameraBudget: 32,
}

/** Default module-to-camera assignment. */
export const DEFAULT_ASSIGNMENT: Record<string, string[]> = {
  access: ['C-01', 'C-02', 'C-03'],
  ppe: ['C-04', 'C-05', 'C-06', 'C-07', 'C-08', 'C-09', 'C-10', 'C-12'],
  vehicles: ['C-07', 'C-11', 'C-12'],
  defects: ['C-04', 'C-06'],
  instruments: ['C-10'],
  metrology: [],
}

/** Sample feed so the console opens in a working state rather than empty. */
export const EVENTS: EventRecord[] = [
  { id: 'e1', time: '11:42:07', severity: 'critical', moduleId: 'ppe', headline: 'No helmet — 2 persons', detail: 'C-06 Demoulding line · conf 0.91 · clip 18 s', verdict: 'confirmed' },
  { id: 'e2', time: '11:41:52', severity: 'warning', moduleId: 'vehicles', headline: 'Person inside swept path', detail: 'C-12 Despatch ramp · 1.4 m · 11 km/h', verdict: 'confirmed' },
  { id: 'e3', time: '11:39:18', severity: 'info', moduleId: 'access', headline: 'MH12HN4507 — inbound', detail: 'C-01 Gate 1 · gate pass GP-2291 · matched', verdict: 'pass' },
  { id: 'e4', time: '11:37:44', severity: 'warning', moduleId: 'defects', headline: 'Honeycomb — 4.2% of panel', detail: 'C-04 Casting bay A · 11 tiles · element PC-884', verdict: 'review' },
  { id: 'e5', time: '11:35:03', severity: 'info', moduleId: 'instruments', headline: 'Batcher pressure 6.42 bar', detail: 'C-10 Batching plant · in band 5.5–7.0', verdict: 'pass' },
  { id: 'e6', time: '11:33:29', severity: 'critical', moduleId: 'ppe', headline: 'Smoke detected', detail: 'C-09 Rebar cage shop · conf 0.78 · escalated', verdict: 'confirmed' },
  { id: 'e7', time: '11:30:16', severity: 'warning', moduleId: 'defects', headline: 'Crack — 1 tile', detail: 'C-06 Demoulding line · element PC-881', verdict: 'review' },
  { id: 'e8', time: '11:28:55', severity: 'info', moduleId: 'access', headline: 'MH14GK2210 — outbound', detail: 'C-02 Gate 1 · dwell 41 min', verdict: 'pass' },
]
