import type { CSSProperties } from 'react'

export interface DesignNode {
  tag: string
  id?: string
  name?: string
  className?: string
  children: (DesignNode | string)[]
  src?: string
  alt?: string
  style?: CSSProperties
  geometry?: { width: number; height: number; top: number }
  control?: 'input' | 'select' | 'textarea' | 'checkbox'
  label?: string
  value?: string
  action?: string
  tableBody?: boolean
  row?: boolean
  attributes?: Record<string, string | number>
}

export const SCREENS: Record<string, { id: string; title: string; content?: string }> = {
  dashboard: { id: '1:648', title: 'Admin Operator Console' },
  'inbound/capture': { id: '1:1190', title: 'Inbound Operations' },
  'inbound/captured': { id: '1:9353', title: 'Inbound Operations' },
  'inbound/verify': { id: '1:1404', title: 'Inbound Operations' },
  'inbound/material': { id: '1:1927', title: 'Inbound Operations' },
  'inbound/review': { id: '38:1087', title: 'Review & Confirm Entry' },
  'outbound/capture': { id: '1:3213', title: 'Outbound Operations' },
  'outbound/captured': { id: '1:9767', title: 'Outbound Operations' },
  'outbound/documents': { id: '1:3435', title: 'Outbound Operations' },
  'outbound/weight': { id: '59:6747', title: 'Outbound Operations', content: '59:6810' },
  'outbound/match': { id: '1:5334', title: 'Match Transaction Details' },
  'outbound/review': { id: '1:5594', title: 'Review & Confirm Exit' },
  cameras: { id: '1:8934', title: 'Gate Camera Monitoring' },
  vehicles: { id: '1:6177', title: 'Administrative Intelligence Console' },
  'vehicles/new': { id: '1:6675', title: 'Create New Vehicle Profile' },
  'vehicles/detail': { id: '1:7148', title: 'Vehicle Profile' },
  drivers: { id: '1:10614', title: 'Driver Directory' },
  'drivers/new': { id: '1:10985', title: 'Register New Driver Profile' },
  'drivers/detail': { id: '1:11240', title: 'Driver Credentials & Logs' },
  security: { id: '1:7431', title: 'Security Management' },
  reports: { id: '1:12029', title: 'System Intelligence Reporting' },
  'reports/monthly': { id: '1:7691', title: 'System Intelligence Reporting' },
  'reports/yearly': { id: '1:12472', title: 'System Intelligence Reporting' },
  audit: { id: '1:8105', title: 'Audit Log Registry' },
  users: { id: '1:8542', title: 'Users & Roles Management' },
  transaction: { id: '1:13588', title: 'Transaction Ledger Detail' },
  login: { id: '1:612', title: 'Sign In' },
}

const cache = new Map<string, Promise<DesignNode>>()
export function loadDesign(id: string): Promise<DesignNode> {
  if (!cache.has(id)) cache.set(id, fetch(`/anpr/design/${id.replace(':', '-')}.json`)
    .then(r => { if (!r.ok) throw new Error('The design could not be loaded.'); return r.json() as Promise<DesignNode> })
    .catch(e => { cache.delete(id); throw e }))
  return cache.get(id)!
}
export function nodeText(n: DesignNode | string): string {
  return typeof n === 'string' ? n : n.children.map(nodeText).join(' ').replace(/\s+/g, ' ').trim()
}
export function findNode(n: DesignNode, predicate: (n: DesignNode) => boolean): DesignNode | undefined {
  if (predicate(n)) return n
  for (const child of n.children) if (typeof child !== 'string') { const found = findNode(child, predicate); if (found) return found }
}

export function contentOf(root: DesignNode, id?: string): DesignNode {
  const content = findNode(root, n => id ? n.id === id : n.name === 'Main' || n.name === 'Main Content') ?? root
  if (root.id === '1:5334') {
    const body = findNode(root, n => n.id === '1:5491')
    if (body) return { ...content, className: 'anpr-content-root', style: { minHeight: 1040 }, children: [...content.children, { ...body, style: { position: 'absolute', left: 10, right: 10, top: 82, width: 'calc(100% - 20px)' } }] }
  }
  return { ...content, className: 'anpr-content-root', style: { minHeight: Math.max(content.geometry?.height ?? 0, id === '59:6810' ? 1120 : 900) } }
}
