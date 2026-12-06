import type { Permission } from '@/auth/types'

interface NavItem {
  target: string
  label: string
  permission: Permission
}

export const anprTabs: readonly NavItem[] = [
  { target: 'dashboard', label: 'Overview', permission: 'anpr.analytics.view' },
  { target: 'inbound/capture', label: 'Inbound', permission: 'operations.manage' },
  { target: 'outbound/capture', label: 'Outbound', permission: 'operations.manage' },
  { target: 'transactions', label: 'Transactions', permission: 'operations.manage' },
  { target: 'cameras', label: 'Gate cameras', permission: 'operations.manage' },
  { target: 'vehicles', label: 'Vehicles', permission: 'operations.manage' },
  { target: 'drivers', label: 'Drivers', permission: 'operations.manage' },
  { target: 'security', label: 'Security', permission: 'operations.manage' },
  { target: 'reports', label: 'Reports', permission: 'reports.view' },
  { target: 'audit', label: 'Activity', permission: 'operations.manage' },
  { target: 'users', label: 'Users', permission: 'operations.manage' },
  { target: 'settings', label: 'Configuration', permission: 'operations.manage' },
]
