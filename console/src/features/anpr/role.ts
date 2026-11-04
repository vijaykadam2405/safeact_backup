export type Role = 'admin' | 'security';

export function getRole(): Role {
  try {
    const saved = localStorage.getItem('gt_role');
    if (saved === 'admin' || saved === 'security') return saved;
    return 'admin';
  } catch {
    return 'admin';
  }
}

export function setRole(role: Role): void {
  try {
    localStorage.setItem('gt_role', role);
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

export function getOperatorInfo(role: Role): OperatorInfo {
  return role === 'admin'
    ? {
        name: 'A. K. Sharma',
        role: 'admin',
        badge: 'ADMIN',
        initials: 'AK',
        avatarBg: 'bg-blue-600',
        badgeColor: 'text-blue-600',
        gate: 'GATE-04 (NORTH ENTRY)',
      }
    : {
        name: 'Security Officer R. Prasad',
        role: 'security',
        badge: 'DUTY GUARD',
        initials: 'RP',
        avatarBg: 'bg-slate-700',
        badgeColor: 'text-slate-500',
        gate: 'GATE-04 (NORTH ENTRY)',
      };
}

