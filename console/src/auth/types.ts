export type Role = 'Admin' | 'User'
export type Permission = 'plant.view' | 'analytics.view' | 'anpr.analytics.view' | 'reports.view' | 'operations.manage' | 'evidence.view' | 'discovery.review' | 'registry.view' | 'access.manage'
export type SharedPermission = 'analytics.view' | 'anpr.analytics.view' | 'reports.view'

export interface Session {
  expiresAt?: number
  userId: string
  name: string
  role: Role
  homePlantId: string
}

export interface AccessGrant {
  id: string
  sourcePlantId: string
  recipientId: string
  recipientPlantId: string
  permissions: SharedPermission[]
  createdAt: string
  expiresAt?: string
  revokedAt?: string
}

export interface AccessActivity {
  id: string
  siteId: string
  at: string
  actorId: string
  action: string
  reference: string
}
