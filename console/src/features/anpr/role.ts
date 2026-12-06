export type Role = 'admin' | 'security';

export function getRole(): Role {
  return 'admin';
}

export function setRole(role: Role): void {
  try {
    localStorage.setItem('gt_role', role === 'security' ? 'admin' : role);
  } catch {
    // Storage unavailable
  }
}

export interface OperatorInfo {
  name: string;
  role: Role;
  badge: string;
  initials: string;
  avatarBg: string;
  badgeColor: string;
  gate: string;
}

export function getOperatorInfo(_role: Role): OperatorInfo {
  return {
    name: 'A. K. Sharma',
    role: 'admin',
    badge: 'ADMIN',
    initials: 'AK',
    avatarBg: 'bg-blue-600',
    badgeColor: 'text-blue-600',
    gate: 'GATE-04 (NORTH ENTRY)',
  };
}

